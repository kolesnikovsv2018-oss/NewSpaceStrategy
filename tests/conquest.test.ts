import { diagnosticTransit } from './fixtures/colonyWork';
import { expect, it } from 'vitest';
import { createConquest, convertConquestToLocal, executeConquestCommand, getConquestOutcome, getConquestView,
  conquestSchema, type Conquest } from '../src/domain/conquest';
import { createDesign, createComponentWithId, installComponent, validateDesign } from '../src/domain/shipDesign';
import { createCombatDesign } from '../src/domain/combatPresets';
import { getDefaultResearchTree, researchTreeSchema } from '../src/domain/campaignResearch';
import { buildConquestDesigns } from '../src/domain/conquestAi';
import { createOperationalState } from '../src/domain/campaignOperations';
import { encodeConquestSave, decodeConquestSave, ConquestSaveManager } from '../src/utils/ConquestSaveManager';
import { ShipDesignManager } from '../src/utils/ShipDesignManager';
import { getColonyProductionQuote } from '../src/domain/campaignOutput';
import { activeOf } from './fixtures/conquestSides';
import { generateGalaxy } from '../src/domain/galaxyGenerator';

function end(state: Conquest): Conquest {
  const result = executeConquestCommand(state, { kind: 'endTurn', factionId: activeOf(state), expectedTurn: state.session.schedule.turn });
  if (!result.ok) throw new Error(result.message);
  return result.state;
}

it('converts any campaign participant assignment to local control without advancing or mutating the campaign', () => {
  const generated = generateGalaxy({ worldCount: 12, participantCount: 3, seed: 41,
    generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4' });
  if (!generated.ok) throw new Error(generated.message);
  const state = createConquest({ mode: 'campaign', human: 'player-03', aiPolicy: 'conquest-v1' }, undefined, 41, generated.map);
  const before = structuredClone(state);
  const local = convertConquestToLocal(state);
  expect(local).toEqual({ ...before, control: { mode: 'local' } });
  expect(state).toEqual(before);
});

it('rejects campaign control for a human outside P=3 participants', () => {
  const generated = generateGalaxy({ worldCount: 12, participantCount: 3, seed: 41,
    generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4' });
  if (!generated.ok) throw new Error(generated.message);
  expect(() => createConquest(
    { mode: 'campaign', human: 'player-08', aiPolicy: 'conquest-v1' },
    undefined, 41, generated.map)).toThrow();
});

function diagnosticServiceState() {
  const state = createConquest();
  state.session.ships = [];
  state.operations = {};
  state.research['player-01'].completed = ['engineering', 'applied', 'support', 'ordnance'];
  state.researchJournal['player-01'] = Object.fromEntries(state.research['player-01'].completed.map(id => [id, 1]));
  const design = buildConquestDesigns(state.research['player-01'], state.researchTree).find(item => item.hullId === 'frigate')!;
  design.slots.find(slot => slot.id === 'service_1')!.component = createComponentWithId('mining', 'miner');
  design.slots.find(slot => slot.id === 'service_2')!.component = createComponentWithId('repair', 'repair');
  expect(validateDesign(design, 'flight')).toEqual([]);
  state.session.production.lastOrderId = 1;
  state.session.ships.push({ id: 1, factionId: 'player-01', systemId: 'rift', fuel: 2000, design });
  state.operations['1'] = { ...createOperationalState(design), hull: 100 };
  state.surveys['player-01'].rift = 'barren';
  return conquestSchema.parse(state);
}

it('diagnostic mining earns minerals only on own endTurn and preserves damaged state through load', () => {
  const source = diagnosticServiceState(), before = structuredClone(source);
  const view = getConquestView(source, 'player-01');
  expect(view.income.minerals).toBe(5008);
  expect(view.economyForecast.ok && view.economyForecast.treasuryAfter.minerals).toBe(5058);
  const next = end(source);
  expect(next.session.treasuries['player-01'].minerals).toBe(5058);
  expect(end(next).session.treasuries['player-01'].minerals).toBe(5058);
  expect(decodeConquestSave(encodeConquestSave(next)).operations['1'].hull).toBe(100);
  expect(source).toEqual(before);
});

it('diagnostic field repair uses real module rate and debits both resources atomically', () => {
  const source = diagnosticServiceState();
  const command = { kind: 'repairShip', shipId: 1, systemId: 'rift', factionId: 'player-01', expectedTurn: 1 };
  const result = executeConquestCommand(source, command);
  if (!result.ok) throw new Error(result.message);
  expect(result.state.operations['1'].hull).toBe(105);
  expect(result.state.session.treasuries['player-01']).toEqual({ credits: 99, minerals: 49 });
  source.session.treasuries['player-01'].minerals = 0;
  const before = structuredClone(source);
  expect(executeConquestCommand(source, command).ok).toBe(false);
  expect(source).toEqual(before);
});

it('diagnostic scanner extends presence by strategic distance without exposing enemy treasury', () => {
  const source = diagnosticServiceState();
  source.session.ships[0].design.slots.find(slot => slot.id === 'service_1')!.component = createComponentWithId('scanner', 'scanner');
  const result = executeConquestCommand(source, { kind: 'explore', systemId: 'dust', factionId: 'player-01', expectedTurn: 1 });
  if (!result.ok) throw new Error(result.message);
  const view = getConquestView(result.state, 'player-01');
  expect(view.galaxy.systems.find(system => system.id === 'dust')?.visibility).toBe('explored');
  expect(view.galaxy.systems.find(system => system.id === 'vega')?.visibility).toBe('explored');
  expect(view).not.toHaveProperty('treasuries');
  source.session.ships[0].design.slots.find(slot => slot.id === 'service_1')!.component = null;
  expect(executeConquestCommand(source, { kind: 'explore', systemId: 'dust', factionId: 'player-01', expectedTurn: 1 }).ok).toBe(false);
});

it('diagnostic ammunition remains depleted after reload and is replenished only by payment at a colony', () => {
  const source = diagnosticServiceState();
  const design = buildConquestDesigns(source.research['player-01'], source.researchTree).find(item =>
    item.hullId === 'frigate' && item.slots.some(slot => slot.id === 'projectile_1' && slot.component?.kind === 'projectile'))!;
  const ammoCapacity = design.slots.find(slot => slot.id === 'projectile_1')!.component;
  if (ammoCapacity?.kind !== 'projectile') throw new Error('Missing projectile fixture');
  source.session.ships[0].design = design;
  source.operations['1'] = createOperationalState(design);
  source.operations['1'].ammunition[0].amount = 0;
  const loaded = decodeConquestSave(encodeConquestSave(source));
  expect(loaded.operations['1'].ammunition[0].amount).toBe(0);
  expect(executeConquestCommand(loaded, { kind: 'resupplyShip', shipId: 1, systemId: 'rift', factionId: 'player-01', expectedTurn: 1 }).ok).toBe(false);
  loaded.session.ships[0].systemId = 'sol';
  const result = executeConquestCommand(loaded, { kind: 'resupplyShip', shipId: 1, systemId: 'sol', factionId: 'player-01', expectedTurn: 1 });
  if (!result.ok) throw new Error(result.message);
  expect(result.state.operations['1'].ammunition[0].amount).toBe(ammoCapacity.ammoCapacity);
  expect(result.state.session.treasuries['player-01']).toEqual({ credits: 100 - ammoCapacity.ammoCapacity,
    minerals: 50 - ammoCapacity.ammoCapacity });
});
it('spends science only on own turns and preserves a detached tree through save', () => {
  const original = createConquest();
  original.colonyOutput.assignments.sol = { industry: 3500, research: 1500, culture: 0 };
  const started = executeConquestCommand(original, { kind: 'research', factionId: 'player-01', expectedTurn: 1, technologyId: 'support' });
  if (!started.ok) throw new Error(started.message);
  expect(started.state.session.treasuries['player-01'].credits).toBe(100);
  expect(original.session.treasuries['player-01'].credits).toBe(100);
  expect(executeConquestCommand(started.state, { kind: 'research', factionId: 'player-01', expectedTurn: 1, technologyId: 'support' }))
    .toMatchObject({ ok: true, state: started.state });
  const loaded = decodeConquestSave(encodeConquestSave(end(started.state)));
  expect(end(end(loaded)).research['player-01'].completed).toEqual(['support']);
  expect(end(loaded).research['player-01'].progress.support).toBe(1500);
  expect(loaded.researchTree).not.toBe(started.state.researchTree);
});
it('requires all habitable planets, not merely the enemy capital', () => {
  const state = createConquest();
  const vega = state.session.galaxy.systems.find(system => system.id === 'vega')!;
  vega.ownerId = 'player-01'; vega.exploredBy.push('player-01');
  state.surveys['player-01'].vega = state.environment.vega;
  expect(getConquestOutcome(state)).toEqual({ status: 'ongoing' });
  for (const system of state.session.galaxy.systems.filter(system => ['eden', 'nexus'].includes(system.id))) {
    system.ownerId = 'player-01'; system.exploredBy.push('player-01');
    state.surveys['player-01'][system.id] = state.environment[system.id];
  }
  expect(getConquestOutcome(conquestSchema.parse(state))).toEqual({ status: 'ongoing' });
  const resolved = executeConquestCommand(state, { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 });
  expect(resolved.ok && getConquestOutcome(resolved.state))
    .toEqual({ status: 'completed', winner: 'player-01', reason: 'military-targets' });
  expect(resolved.ok && executeConquestCommand(resolved.state, {
    kind: 'endTurn', factionId: 'player-02', expectedTurn: 2
  })).toMatchObject({ ok: false, code: 'CAMPAIGN_COMPLETED' });
});
it('rejects free remote exploration and locked library projects', () => {
  const state = createConquest();
  expect(executeConquestCommand(state, { kind: 'explore', systemId: 'eden', factionId: 'player-01', expectedTurn: 1 }).ok).toBe(false);
  expect(executeConquestCommand(state, { kind: 'enqueueProduction', systemId: 'sol', design: createDesign('frigate', true), factionId: 'player-01', expectedTurn: 1 }).ok).toBe(false);
  const view = getConquestView(state, 'player-01');
  expect(view.galaxy.systems.find(system => system.id === 'vega')).not.toHaveProperty('ownerId');
  expect(view).not.toHaveProperty('treasuries');
  expect(view.enemies).toEqual([]);
});
it('accepts current and legacy dreadnought presets for paid production after full unlock', () => {
  for (const legacy of [false, true]) {
    const state = createConquest();
    state.research['player-01'].completed = state.researchTree.nodes.map(node => node.id);
    state.researchJournal['player-01'] = Object.fromEntries(state.research['player-01'].completed.map(id => [id, 1]));
    state.session.treasuries['player-01'] = { credits: 1_000_000, minerals: 1_000_000 };
    const design = createCombatDesign('dreadnought');
    if (legacy) {
      for (const slot of design.slots) {
        const component = slot.component;
        if (component?.kind === 'beam') slot.component = { ...component, accuracy: 0.85 };
        if (component?.kind === 'projectile') slot.component = { ...component, accuracy: 0.8 };
      }
    }
    const result = executeConquestCommand(state, {
      kind: 'enqueueProduction', factionId: 'player-01', systemId: 'sol', expectedTurn: 1, design
    });
    expect(result, legacy ? 'legacy dreadnought order' : 'current dreadnought order').toMatchObject({ ok: false, code: 'INVALID_DESIGN' });
    expect(state.colonyOutput.production.orders).toEqual([]);
  }
});
it('rejects a preset order when its hull is open but an installed module family is locked', () => {
  const tree = getDefaultResearchTree();
  tree.initial.hulls.push('frigate');
  tree.nodes.find(node => node.id === 'support')!.effects = [{ kind: 'component-unlock', component: 'shield' },
    { kind: 'component-unlock', component: 'armor' }];
  const state = createConquest({ mode: 'local' }, tree);
  const before = structuredClone(state);
  const result = executeConquestCommand(state, {
    kind: 'enqueueProduction', factionId: 'player-01', systemId: 'sol', expectedTurn: 1,
    design: createCombatDesign('frigate')
  });
  expect(result.ok).toBe(false);
  expect(state).toEqual(before);
});
it('preserves unlocked variant ranges through research, production, ships and save round-trips', () => {
  const tree = getDefaultResearchTree();
  tree.variantPolicy.tiers[2] = { ...tree.variantPolicy.tiers[1], level: 3 };
  tree.variantPolicy.tiers[3] = { ...tree.variantPolicy.tiers[1], level: 4 };
  const state = createConquest({ mode: 'local' }, tree);
  state.session.ships = [];
  state.operations = {};
  state.research['player-01'].completed = ['engineering', 'support'];
  state.researchJournal['player-01'] = { engineering: 1, support: 1 };
  state.research['player-01'].activeId = 'ordnance';
  state.research['player-01'].progress.ordnance = 5999;
  state.colonyOutput.reserves['player-01'].research = 1;
  const base = createDesign('corvette', true);
  const beam = base.slots.find(slot => slot.id === 'beam_1')!.component;
  if (beam?.kind !== 'beam') throw new Error('Invalid beam fixture');
  const design = installComponent(base, 'beam_1', { ...beam, damage: 30 });
  state.session.production.lastOrderId = 3;
  const quote = getColonyProductionQuote(design, state.rules.colonyOutput);
  state.colonyOutput.production.completed.push({ id: 1, factionId: 'player-01', systemId: 'sol', design });
  state.colonyOutput.production.orders.push({ id: 3, factionId: 'player-01', systemId: 'sol', design,
    cost: quote.cost, productionCost: quote.productionCost, productionProgress: quote.productionCost - 1 });
  state.session.ships.push({ id: 2, factionId: 'player-01', systemId: 'sol', fuel: 3000, design });
  state.operations['2'] = createOperationalState(design);

  const saved = decodeConquestSave(encodeConquestSave(state));
  const inputSnapshot = structuredClone(saved);
  const result = executeConquestCommand(saved, { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 });
  if (!result.ok) throw new Error(result.message);
  expect(saved).toEqual(inputSnapshot);
  expect(result.state.research['player-01']).toEqual({ completed: ['engineering', 'support', 'ordnance'], activeId: null, progress: {} });
  expect(result.state.colonyOutput.production.orders).toEqual([]);
  expect(result.state.colonyOutput.production.completed.map(record => record.id)).toEqual([1, 3]);
  expect(result.state.session.ships[0].design).toEqual(design);
  expect(decodeConquestSave(encodeConquestSave(result.state))).toEqual(result.state);

  const blocked = structuredClone(saved);
  blocked.session.treasuries['player-01'].credits = 1_000_000_000;
  const blockedSnapshot = structuredClone(blocked);
  expect(executeConquestCommand(blocked, { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 }).ok).toBe(false);
  expect(blocked).toEqual(blockedSnapshot);
});
it('resolves arrival, captures, removes lost groups and cannot apply a stale end twice', () => {
  const state = createConquest(), design = createDesign('fighter', true);
  state.session.production.lastOrderId = 2;
  state.session.ships = [
    { id: 1, factionId: 'player-01', systemId: 'sol', fuel: 2000, design, transit: diagnosticTransit('sol', 'eden', design) },
    { id: 2, factionId: 'player-02', systemId: 'eden', fuel: 2000, design }
  ];
  state.operations = { '1': createOperationalState(design),
    '2': { hull: 1, ammunition: [], logisticsStock: 0, logisticsUsedThisTurn: 0 } };
  const command = { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 };
  const result = executeConquestCommand(state, command);
  if (!result.ok) throw new Error(result.message);
  expect(result.state.battles).toHaveLength(1);
  expect(result.state.battles[0].participants.map(ship => ship.factionId)).toEqual(['player-01', 'player-02']);
  expect(executeConquestCommand(state, command)).toEqual(result);
  expect(executeConquestCommand(result.state, command).ok).toBe(false);
  expect(decodeConquestSave(encodeConquestSave(result.state))).toEqual(result.state);
  expect(state.operations['2'].hull).toBe(1);
});
it('validates before storage access and preserves previous bytes on write failure', () => {
  let bytes = encodeConquestSave(createConquest());
  const before = bytes;
  const manager = new ConquestSaveManager({ getItem: () => bytes, setItem: (_key, value) => { if (value) throw new Error('quota'); bytes = value; } });
  expect(manager.save(createConquest()).ok).toBe(false);
  expect(bytes).toBe(before);
  expect(manager.load().ok).toBe(true);
  expect(() => decodeConquestSave(before.replace('"schemaVersion":22', '"schemaVersion":999'))).toThrow();
});

it('requires each saved battle report to describe exactly one two-participant pair', () => {
  const state = createConquest();
  state.session.schedule = { ...state.session.schedule, activeIndex: 1, turn: 2, revision: 1 };
  state.lastBattleId = 1;
  const report = { id: 1, tacticalRules: 'design-combat-v1' as const, turn: 1, systemId: 'eden' as const,
    winner: null, timedOut: true, participants: [{ id: 1, factionId: 'player-01' as const },
      { id: 2, factionId: 'player-02' as const }], destroyed: [] };
  state.battles = [report];
  expect(conquestSchema.parse(state).battles).toEqual([report]);
  state.battles[0].participants.push({ id: 3, factionId: 'player-03' });
  expect(() => conquestSchema.parse(state)).toThrow();
});

it('accepts only the current conquest save and requires explicit battle policy', () => {
  const current = createConquest();
  const currentEnvelope = JSON.parse(encodeConquestSave(current));
  expect(currentEnvelope).toMatchObject({ schemaVersion: 22, rulesVersion: 19,
    conquest: { encounterPolicy: 'conquest-encounters-v2', battlePolicy: 'campaign-v2', researchTree: { version: 12 } } });
  expect(decodeConquestSave(JSON.stringify(currentEnvelope))).toEqual(current);
  expect(() => conquestSchema.parse({ ...current, encounterPolicy: 'future-encounters' })).toThrow();
  const { encounterPolicy: _encounterPolicy, ...missingEncounterPolicy } = current;
  expect(() => conquestSchema.parse(missingEncounterPolicy)).toThrow();
  const { battlePolicy: _battlePolicy, ...oldState } = current;
  const oldEnvelope = { ...currentEnvelope, conquest: oldState };
  expect(() => decodeConquestSave(JSON.stringify(oldEnvelope))).toThrow();
  expect(() => decodeConquestSave(JSON.stringify({ ...currentEnvelope, rulesVersion: 15 }))).toThrow();
  expect(() => decodeConquestSave(JSON.stringify({ ...currentEnvelope, schemaVersion: 19, rulesVersion: 16 }))).toThrow();
  for (const schemaVersion of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
    expect(() => decodeConquestSave(JSON.stringify({ ...currentEnvelope, schemaVersion }))).toThrow();
  }
  expect(() => decodeConquestSave(JSON.stringify({ ...currentEnvelope, rulesVersion: 2 }))).toThrow();

  const currentTree = getDefaultResearchTree();
  for (const version of [1, 2]) {
    expect(() => researchTreeSchema.parse({ ...currentTree, version })).toThrow();
    expect(() => encodeConquestSave({ ...current, researchTree: { ...currentTree, version } })).toThrow();
    expect(() => decodeConquestSave(JSON.stringify({ ...currentEnvelope,
      conquest: { ...current, researchTree: { ...currentTree, version } } }))).toThrow();
  }
});

it('removes captured production and invalidated groups while preserving surviving IDs', () => {
  const state = createConquest(), design = createDesign('fighter', true);
  state.session.production.lastOrderId = 5;
  const eden = state.session.galaxy.systems.find(system => system.id === 'eden')!;
  eden.ownerId = 'player-02'; eden.exploredBy = ['player-02'];
  state.surveys['player-02'].eden = state.environment.eden;
  state.session.ships = [
    { id: 1, factionId: 'player-01', systemId: 'sol', fuel: 2000, design, transit: diagnosticTransit('sol', 'eden', design) },
    { id: 2, factionId: 'player-01', systemId: 'sol', fuel: 2000, design, transit: diagnosticTransit('sol', 'eden', design) },
    { id: 3, factionId: 'player-02', systemId: 'eden', fuel: 2000, design },
    { id: 4, factionId: 'player-02', systemId: 'eden', fuel: 2000, design }
  ];
  state.operations = { '1': createOperationalState(design), '2': createOperationalState(design),
    '3': { hull: 1, ammunition: [], logisticsStock: 0, logisticsUsedThisTurn: 0 },
    '4': { hull: 1, ammunition: [], logisticsStock: 0, logisticsUsedThisTurn: 0 } };
  state.session.fleets = { lastFleetId: 2, items: [
    { id: 1, factionId: 'player-01', systemId: 'sol', shipIds: [1, 2] },
    { id: 2, factionId: 'player-02', systemId: 'eden', shipIds: [3, 4] }
  ] };
  state.colonyOutput.production.completed = [{ id: 5, factionId: 'player-02', systemId: 'eden', design }];
  const result = end(state);
  expect(result.session.galaxy.systems.find(system => system.id === 'eden')?.ownerId).toBe('player-01');
  expect(result.colonyOutput.production.completed).toEqual([]);
  expect(result.session.fleets.items).toEqual([{ id: 1, factionId: 'player-01', systemId: 'eden', shipIds: [1, 2] }]);
  expect(result.session.ships.map(ship => ship.id)).toEqual([1, 2]);
  expect(Object.keys(result.operations)).toEqual(['1', '2']);
  expect(result.session.production.lastOrderId).toBe(5);
});

it('rolls back a mining overflow and does not expose unexpected exception details', () => {
  const state = diagnosticServiceState();
  state.session.treasuries['player-01'].minerals = 999999995;
  const before = structuredClone(state);
  const command = { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 };
  expect(executeConquestCommand(state, command).ok).toBe(false);
  expect(state).toEqual(before);
  const hostile = Object.defineProperty({}, 'scenario', { get: () => { throw new Error('private diagnostic'); } });
  expect(executeConquestCommand(hostile, command)).toEqual({ ok: false, code: 'INVALID_STATE', message: 'Недопустимые данные военной кампании' });
});

it('earns research, pays for a library service ship and mines after arrival without injected resources', () => {
  let state = createConquest();
  const command = (payload: Record<string, unknown>) => {
    const result = executeConquestCommand(state, { ...payload, factionId: 'player-01', expectedTurn: state.session.schedule.turn });
    if (!result.ok) throw new Error(result.message);
    state = result.state;
  };
  command({ kind: 'assignWorkers', systemId: 'sol', workers: { industry: 4000, research: 1000, culture: 0 } });
  command({ kind: 'research', technologyId: 'applied' });
  state = end(end(end(end(state))));
  const design = buildConquestDesigns(state.research['player-01'], state.researchTree).find(item => item.hullId === 'corvette')!;
  design.slots.find(slot => slot.id === 'service_1')!.component = createComponentWithId('mining', 'paid-miner');
  design.slots.find(slot => slot.id === 'service_2')!.component = createComponentWithId('scanner', 'paid-scanner');
  const storage = new Map<string, string>();
  const library = new ShipDesignManager({ getItem: key => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); } });
  const snapshot = library.saveDesign(design), quote = getColonyProductionQuote(snapshot, state.rules.colonyOutput);
  for (let attempt = 0; attempt < 100 && (state.session.treasuries['player-01'].credits < quote.cost.credits ||
    state.session.treasuries['player-01'].minerals < quote.cost.minerals); attempt++) state = end(end(state));
  const before = structuredClone(state.session.treasuries['player-01']);
  command({ kind: 'enqueueProduction', systemId: 'sol', design: library.load().designs[0] });
  expect(state.session.treasuries['player-01']).toEqual({ credits: before.credits - quote.cost.credits, minerals: before.minerals - quote.cost.minerals });
  storage.clear();
  for (let turn = 0; turn < 2; turn++) state = decodeConquestSave(encodeConquestSave(end(state)));
  const orderId = state.colonyOutput.production.completed[0].id;
  command({ kind: 'deployProduction', systemId: 'sol', orderId });
  expect(state.session.ships.find(ship => ship.id === orderId)!.design).toEqual(snapshot);
  command({ kind: 'survey', systemId: 'rift' });
  command({ kind: 'sendShip', shipId: orderId, systemId: 'sol', destinationId: 'rift' });
  const minerals = state.session.treasuries['player-01'].minerals;
  const mineralIncome = getConquestView(state, 'player-01').income.minerals;
  expect(mineralIncome).toBe(5314);
  command({ kind: 'endTurn' });
  expect(state.session.treasuries['player-01'].minerals).toBe(minerals + mineralIncome);
  expect(getConquestView(state, 'player-01').galaxy.systems.find(system => system.id === 'dust')?.visibility).toBe('explored');
  expect(state.session.ships.find(ship => ship.id === orderId)!.fuel).toBe(2992);
  expect(storage.size).toBe(0);
});