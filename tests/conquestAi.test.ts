import { expect, it, vi } from 'vitest';
import { createConquest, conquestSchema, getConquestOutcome, getConquestView, executeConquestCommand,
  type Conquest } from '../src/domain/conquest';
import { buildConquestDesigns, calculateConquestDesignScore, executeConquestAiTurn, planConquestAction } from '../src/domain/conquestAi';
import { calculateShipStats, createComponent, createComponentWithId, createDesign, installComponent, validateDesign,
  type ShipDesign } from '../src/domain/shipDesign';
import { createOperationalState } from '../src/domain/campaignOperations';
import { resolveConquestBattle } from '../src/domain/conquestBattle';
import type { CampaignShip } from '../src/domain/campaignShips';
import { getDefaultResearchTree, isCampaignDesignAvailable, researchTreeSchema } from '../src/domain/campaignResearch';
import { decodeConquestSave, encodeConquestSave } from '../src/utils/ConquestSaveManager';
import { activeOf } from './fixtures/conquestSides';

function pairedDesignMean(first: ShipDesign, second: ShipDesign): number {
  const score = (winner: string | null, firstFaction: 'player-01' | 'player-02') =>
    winner === null ? 0.5 : winner === firstFaction ? 1 : 0;
  const seeds = Array.from({ length: 30 }, (_, index) => (((index + 1) * 2654435761) >>> 0) || 1);
  let total = 0;
  for (const seed of seeds) {
    const run = (firstFaction: 'player-01' | 'player-02') => {
      const firstId = firstFaction === 'player-01' ? 1 : 2;
      const secondFaction = firstFaction === 'player-01' ? 'player-02' : 'player-01';
      const secondId = secondFaction === 'player-01' ? 1 : 2;
      const ships: CampaignShip[] = [
        { id: firstId, factionId: firstFaction, systemId: 'eden', design: first, fuel: 3000 },
        { id: secondId, factionId: secondFaction, systemId: 'eden', design: second, fuel: 3000 }
      ];
      const operations = Object.fromEntries(ships.map(ship => [String(ship.id), createOperationalState(ship.design)]));
      return resolveConquestBattle(ships, operations, seed, 'campaign-v2').winner;
    };
    total += (score(run('player-01'), 'player-01') + score(run('player-02'), 'player-02')) / 2;
  }
  return total / seeds.length;
}

function missionReadyState(): Conquest {
  const state = createConquest({ mode: 'local' }, undefined, 73);
  const anomaly = state.anomalies[0];
  const missionShip = state.session.ships.find(ship => ship.id === 1)!;
  missionShip.systemId = anomaly.systemId;
  state.surveys['player-01'][anomaly.systemId] = state.environment[anomaly.systemId];
  const researchIds = state.researchTree.nodes.map(node => node.id);
  state.research['player-01'].completed = researchIds;
  state.researchJournal['player-01'] = Object.fromEntries(researchIds.map(id => [id, 1]));
  const home = state.session.galaxy.systems.find(system => system.ownerId === 'player-01')!.id;
  state.colonyOutput.assignments[home] = { industry: 5000, research: 0, culture: 0 };
  const corvette = createDesign('corvette', true);
  state.session.production.lastOrderId = 3;
  state.session.ships.push({ id: 3, factionId: 'player-01', systemId: anomaly.systemId,
    design: corvette, fuel: 3000 });
  state.operations['3'] = createOperationalState(corvette);
  return conquestSchema.parse(state);
}

function missionBackedSupplyState(field: boolean): Conquest {
  const state = missionReadyState();
  const anomaly = state.anomalies[0];
  const home = state.session.galaxy.systems.find(system => system.ownerId === 'player-01')!.id;
  const missionShip = state.session.ships.find(ship => ship.id === 1)!;
  state.missions.lastMissionId = 1;
  state.missions.active = [{ id: 1, factionId: 'player-01', kind: 'anomaly-survey',
    anomalyId: anomaly.id, shipId: missionShip.id, progress: 0 }];
  const logisticsDesign = installComponent(createDesign('corvette', true), 'service_1',
    createComponentWithId('logistics', 'ai-logistics-test'));
  state.session.production.lastOrderId = 3;
  state.session.ships.find(ship => ship.id === 3)!.design = logisticsDesign;
  state.session.ships.find(ship => ship.id === 3)!.systemId = field ? anomaly.systemId : home;
  state.operations['3'] = { ...createOperationalState(logisticsDesign), logisticsStock: field ? 1000 : 0 };
  if (field) {
    const targetDesign = createDesign('fighter', true);
    state.session.production.lastOrderId = 4;
    state.session.ships.push({ id: 4, factionId: 'player-01', systemId: anomaly.systemId,
      design: targetDesign, fuel: 0 });
    state.operations['4'] = createOperationalState(targetDesign);
  }
  return conquestSchema.parse(state);
}

it('constructs legal deterministic candidates without clocks or random factories', () => {
  const state = createConquest();
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('clock'); });
  try {
    const designs = buildConquestDesigns(state.research['player-01'], state.researchTree);
    expect(designs.length).toBeGreaterThan(1);
    expect(designs.every(design => validateDesign(design, 'battle').length === 0)).toBe(true);
    expect(designs.every(design => isCampaignDesignAvailable(design, state.research['player-01'], state.researchTree))).toBe(true);
    expect(buildConquestDesigns(state.research['player-01'], state.researchTree)).toEqual(designs);
  } finally { clock.mockRestore(); }
});

it('rejects obsolete tree policies instead of restoring legacy AI components', () => {
  const current = getDefaultResearchTree();
  for (const version of [1, 2]) expect(() => researchTreeSchema.parse({ ...current, version })).toThrow();
});

it('builds legal candidates from completed current range effects', () => {
  const tree = getDefaultResearchTree();
  const research = { completed: ['engineering', 'support'], activeId: null, progress: {} };
  const designs = buildConquestDesigns(research, tree);
  expect(designs.every(design => isCampaignDesignAvailable(design, research, tree))).toBe(true);
  expect(designs.some(design => design.slots.some(slot => slot.component?.kind === 'beam' && slot.component.damage === 30))).toBe(true);
});

it('caps projectile output by ammo, reflects resource scarcity, defense and engagement range', () => {
  const base = createDesign('corvette', true);
  const projectile = createComponent('projectile');
  if (projectile.kind !== 'projectile') throw new Error('Invalid projectile fixture');
  const withTwentyRounds = installComponent(base, 'projectile_1', projectile);
  const withFortyRounds = installComponent(withTwentyRounds, 'projectile_1', { ...projectile, ammoCapacity: 40 });
  const treasury = { credits: 10000, minerals: 10000 };
  const standard = calculateConquestDesignScore(withTwentyRounds, treasury);
  const moreAmmo = calculateConquestDesignScore(withFortyRounds, treasury);
  const mineralScarce = calculateConquestDesignScore(withTwentyRounds, { credits: 10000, minerals: 100 });
  expect(moreAmmo.expectedDamage).toBeGreaterThan(standard.expectedDamage);
  expect(mineralScarce.resourcePressure).toBeGreaterThan(standard.resourcePressure);
  expect(mineralScarce.score).toBeLessThan(standard.score);

  const shielded = installComponent(base, 'shield_1', createComponent('shield'));
  const armored = installComponent(base, 'armor_1', createComponent('armor'));
  expect(calculateConquestDesignScore(shielded, treasury).effectiveDurability)
    .toBeGreaterThan(calculateConquestDesignScore(base, treasury).effectiveDurability);
  expect(calculateConquestDesignScore(armored, treasury).effectiveDurability)
    .toBeGreaterThan(calculateConquestDesignScore(base, treasury).effectiveDurability);

  const beam = base.slots.find(slot => slot.id === 'beam_1')!.component;
  if (beam?.kind !== 'beam') throw new Error('Invalid beam fixture');
  const longerRange = installComponent(base, 'beam_1', { ...beam, range: 900 });
  expect(calculateConquestDesignScore(longerRange, treasury).approachSeconds)
    .toBeLessThan(calculateConquestDesignScore(base, treasury).approachSeconds);
  let mixedRange = installComponent(longerRange, 'projectile_1', createComponent('projectile'));
  const engine = mixedRange.slots.find(slot => slot.id === 'engine_1')!.component;
  if (engine?.kind !== 'engine') throw new Error('Invalid engine fixture');
  mixedRange = installComponent(mixedRange, 'engine_1', { ...engine, powerGeneration: 1000 });
  const mixedStats = calculateShipStats(mixedRange);
  expect(calculateConquestDesignScore(mixedRange, treasury).approachSeconds)
    .toBeCloseTo(Math.sqrt(2 * 150 * mixedStats.mass / mixedStats.thrust));
});

it('ranks twin-beam above single-beam on mirrored dispersed seeds with campaign-v2 policy', () => {
  const state = createConquest();
  state.research['player-01'].completed = ['engineering', 'miniaturization'];
  const candidates = buildConquestDesigns(state.research['player-01'], state.researchTree).filter(design => design.hullId === 'fighter');
  const singleBeam = candidates.find(design => design.slots.find(slot => slot.id === 'beam_2')?.component === null)!;
  const twinBeam = candidates.find(design => design.slots.find(slot => slot.id === 'beam_2')?.component?.kind === 'beam')!;
  const treasury = { credits: 10000, minerals: 10000 };

  expect(validateDesign(singleBeam, 'battle')).toEqual([]);
  expect(validateDesign(twinBeam, 'battle')).toEqual([]);
  expect(calculateConquestDesignScore(twinBeam, treasury).score)
    .toBeGreaterThan(calculateConquestDesignScore(singleBeam, treasury).score);
  expect(pairedDesignMean(twinBeam, singleBeam)).toBeGreaterThan(0.5);
});

it('does not change its plan when only hidden enemy resources and research differ', () => {
  const first = createConquest(), second = structuredClone(first);
  second.session.treasuries['player-02'] = { credits: 999, minerals: 888 };
  second.research['player-02'].completed = second.researchTree.nodes.map(node => node.id);
  second.researchJournal['player-02'] = Object.fromEntries(second.research['player-02'].completed.map(id => [id, 1]));
  const firstView = getConquestView(first, 'player-01'), secondView = getConquestView(second, 'player-01');
  expect(firstView).toEqual(secondView);
  expect(planConquestAction(firstView)).toEqual(planConquestAction(secondView));
});

it('plans an anomaly expedition from own observation and advances it within the bounded AI turn', () => {
  let state = missionReadyState();
  state.session.ships = state.session.ships.filter(ship => ship.id !== 1);
  delete state.operations['1'];
  state.session.ships.find(ship => ship.id === 3)!.fuel = 0;
  state.victory.enabled = ['science', 'diplomacy'];
  state = conquestSchema.parse(state);
  const view = getConquestView(state, 'player-01');
  const anomaly = state.anomalies[0];
  const action = planConquestAction(view);
  expect(action).toMatchObject({ kind: 'startAnomalyMission', systemId: anomaly.systemId, shipId: 3 });

  const hiddenState = structuredClone(state);
  const visible = new Set(view.galaxy.systems.filter(system => system.visibility === 'explored')
    .map(system => system.id));
  const hiddenWorld = hiddenState.session.galaxy.systems.find(system =>
    !visible.has(system.id) && system.ownerId === null)!;
  hiddenState.session.production.lastOrderId = 4;
  const enemyDesign = createDesign('fighter', true);
  hiddenState.session.ships.push({ id: 4, factionId: 'player-02', systemId: hiddenWorld.id,
    design: enemyDesign, fuel: 3000 });
  hiddenState.operations['4'] = createOperationalState(enemyDesign);
  const hiddenView = getConquestView(conquestSchema.parse(hiddenState), 'player-01');
  expect(hiddenView).toEqual(view);
  expect(planConquestAction(hiddenView)).toEqual(action);

  const result = executeConquestAiTurn(state, 'player-01', state.session.schedule.turn);
  expect(result).toMatchObject({ ok: true, turnReceipt: expect.any(Object) });
  if (!result.ok) throw new Error(result.message);
  expect(result.state.missions.active).toMatchObject([{ id: 1, anomalyId: anomaly.id, shipId: 3, progress: 1 }]);
});

it('keeps combat ships available for an enabled military victory instead of starting optional expeditions', () => {
  const state = missionReadyState();
  state.session.ships = state.session.ships.filter(ship => ship.id !== 1);
  delete state.operations['1'];
  state.session.ships.find(ship => ship.id === 3)!.fuel = 0;
  state.victory.enabled = ['military'];
  const validState = conquestSchema.parse(state);
  const action = planConquestAction(getConquestView(validState, 'player-01'));
  expect(action.kind).not.toBe('startAnomalyMission');
});

it.each([
  ['loadLogistics', false],
  ['fieldSupply', true]
] as const)('uses bounded quotes when planning %s', (expectedKind, field) => {
  const state = missionBackedSupplyState(field);
  const action = planConquestAction(getConquestView(state, 'player-01'));
  expect(action.kind).toBe(expectedKind);
  if (field) {
    expect(action).toMatchObject({ kind: 'fieldSupply', systemId: state.anomalies[0].systemId,
      sourceShipId: 3, targetShipId: 4 });
    const result = executeConquestCommand(state, action);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.message);
    expect(result.state.operations['3']).toMatchObject({ logisticsStock: 0, logisticsUsedThisTurn: 1000 });
    expect(result.state.session.ships.find(ship => ship.id === 4)?.fuel).toBe(1000);
    expect(result.state.operations['4']).toEqual(state.operations['4']);
  } else {
    expect(action).toMatchObject({ kind: 'loadLogistics', systemId: 'sol', shipId: 3 });
    const result = executeConquestCommand(state, action);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.message);
    expect(result.state.operations['3']).toMatchObject({ logisticsStock: 4000 });
    expect(result.state.session.treasuries['player-01']).toEqual({ credits: 80, minerals: 42 });
  }
});

it('assigns a newly founded colony legally before AI production', () => {
  const state = createConquest();
  state.colonyOutput.assignments.sol = { industry: 4000, research: 1000, culture: 0 };
  const eden = state.session.galaxy.systems.find(system => system.id === 'eden')!;
  eden.ownerId = 'player-01'; eden.exploredBy.push('player-01');
  state.surveys['player-01'].eden = state.environment.eden;
  state.population.eden = { population: 1000, remainder: 0 };
  state.colonyOutput.assignments.eden = { industry: 0, research: 0, culture: 0 };
  const checked = conquestSchema.parse(state);
  const action = planConquestAction(getConquestView(checked, 'player-01'));
  expect(action).toMatchObject({ kind: 'assignWorkers', systemId: 'eden',
    workers: { industry: 800, research: 200, culture: 0 } });
  const result = executeConquestCommand(checked, action);
  expect(result.ok).toBe(true);
  expect(result.ok && getConquestView(result.state, 'player-01').colonyOutput.assignments.eden)
    .toMatchObject({ industry: 800, research: 200, unassigned: 0 });
});

it('plans from own observation and preserves paid production through save/load', () => {
  let state = createConquest();
  const source = structuredClone(state);
  expect(planConquestAction(getConquestView(state, 'player-01'))).toMatchObject({ kind: 'assignWorkers',
    workers: { industry: 4000, research: 1000, culture: 0 } });
  let produced = false, deployed = false, travelled = false, battles = false;
    for (let turn = 0; turn < 160 && getConquestOutcome(state).status === 'ongoing'; turn++) {
    const faction = activeOf(state);
    const result = executeConquestAiTurn(state, faction, state.session.schedule.turn);
    if (!result.ok) throw new Error(`${state.session.schedule.turn}: ${result.message}`);
    expect(result.state.session.schedule.turn).toBe(state.session.schedule.turn + Number(result.turnReceipt !== undefined));
    expect(executeConquestAiTurn(decodeConquestSave(encodeConquestSave(state)), faction, state.session.schedule.turn)).toEqual(result);
    state = result.state;
    produced ||= state.session.production.lastOrderId > 2;
    deployed ||= state.session.ships.some(ship => ship.id > 2);
    travelled ||= state.session.ships.some(ship => ship.systemId !== (ship.factionId === 'player-01' ? 'sol' : 'vega'));
    battles ||= state.battles.length > 0;
  }
  expect({ produced, deployed, travelled, battles }).toEqual({ produced: true, deployed: true, travelled: true, battles: true });
  expect(getConquestOutcome(state)).toMatchObject({ status: 'completed' });
  expect(source.session.production.lastOrderId).toBe(2);
}, 20000);

it.each(['player-01', 'player-02'] as const)('the real policy can win as %s against a passive opponent from a new start', winner => {
  let state = createConquest(winner === 'player-02' ? { mode: 'campaign', human: 'player-01', aiPolicy: 'conquest-v1' } : { mode: 'local' });
  for (let action = 0; action < 160 && getConquestOutcome(state).status === 'ongoing'; action++) {
    const faction = activeOf(state);
    const result = faction === winner ? executeConquestAiTurn(state, faction, state.session.schedule.turn) :
      executeConquestCommand(state, { kind: 'endTurn', factionId: faction, expectedTurn: state.session.schedule.turn });
    if (!result.ok) throw new Error(result.message);
    state = result.state;
  }
  expect(state.session.production.lastOrderId).toBeGreaterThan(0);
  expect(getConquestOutcome(state)).toEqual({ status: 'completed', winner, reason: 'military-targets' });
});

it('rejects human commands for AI participants and AI commands for the human before any action', () => {
  const start = createConquest({ mode: 'campaign', human: 'player-01', aiPolicy: 'conquest-v1' });
  expect(executeConquestAiTurn(start, 'player-01', 1)).toMatchObject({ ok: false, code: 'CONTROLLER_FORBIDDEN' });
  const humanTurn = executeConquestCommand(start, {
    kind: 'endTurn', factionId: 'player-01', expectedTurn: start.session.schedule.turn
  });
  if (!humanTurn.ok) throw new Error(humanTurn.message);
  const before = structuredClone(humanTurn.state);
  expect(executeConquestCommand(humanTurn.state, {
    kind: 'endTurn', factionId: 'player-02', expectedTurn: humanTurn.state.session.schedule.turn
  })).toMatchObject({ ok: false, code: 'CONTROLLER_FORBIDDEN' });
  expect(executeConquestAiTurn(humanTurn.state, 'player-01', humanTurn.state.session.schedule.turn))
    .toMatchObject({ ok: false, code: 'CONTROLLER_FORBIDDEN' });
  expect(humanTurn.state).toEqual(before);
});