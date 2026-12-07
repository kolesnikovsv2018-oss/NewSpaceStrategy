import { DesignedShip } from '../entities/DesignedShip';
import { BattleManager } from '../entities/BattleManager';
import { conquestShipsSchema, type CampaignShip } from './campaignShips';
import { readOperationalState, type OperationalState } from './campaignOperations';
import { createSeededRandom, createSeededRandomStream } from './seededRandom';
import { COMBAT_SIMULATION_MAX_STEPS, COMBAT_SIMULATION_STEP } from './combatSimulation';
import type { ParticipantId } from './campaign';
import type { BattleEvent } from '../entities/interfaces/CombatSystem';

export const CONQUEST_BATTLE_STEP = COMBAT_SIMULATION_STEP;
export const CONQUEST_BATTLE_STEPS = COMBAT_SIMULATION_MAX_STEPS;
export interface BattleFrame {
  seconds: number;
  ships: { id: number; factionId: ParticipantId; x: number; y: number; hull: number }[];
  events: BattleEvent[];
}
export interface ConquestBattleResult {
  tacticalRules: 'design-combat-v1';
  winner: ParticipantId | null;
  timedOut: boolean;
  destroyed: number[];
  survivors: { id: number; operational: OperationalState }[];
  frames: BattleFrame[];
  pairs: {
    winner: ParticipantId | null;
    timedOut: boolean;
    destroyed: number[];
    participants: { id: number; factionId: ParticipantId }[];
  }[];
}

function resolvePair(ships: CampaignShip[], operations: Record<string, OperationalState>, seed: number,
  policy: 'campaign-v1' | 'campaign-v2'): Omit<ConquestBattleResult, 'pairs'> {
  const legacyRandom = createSeededRandom(seed);
  const sides = [...new Set(ships.map(ship => ship.factionId))].sort() as ParticipantId[];
  if (sides.length !== 2) throw new Error('Для тактического боя нужны ровно два участника');
  const sideLabel = (index: number): 'blue' | 'red' => index === 0 ? 'blue' : 'red';
  const sideIndexOf = new Map(sides.map((id, index) => [id, index]));
  const factionRanks = new Map<ParticipantId, number>();
  const sideRank = new Map<number, number>();
  for (const ship of ships) {
    sideRank.set(ship.id, factionRanks.get(ship.factionId) ?? 0);
    factionRanks.set(ship.factionId, (factionRanks.get(ship.factionId) ?? 0) + 1);
  }
  const models = ships.map((ship, index) => {
    const operational = readOperationalState(operations[String(ship.id)], ship.design);
    const armed = ship.design.slots.some(slot => slot.component?.kind === 'beam' || slot.component?.kind === 'projectile');
    const random = policy === 'campaign-v2'
      ? createSeededRandomStream(seed, `campaign-ship:${ship.factionId}:${ship.id}`)
      : legacyRandom;
    const model = new DesignedShip(ship.design, ship.factionId, armed ? 'battle' : 'flight',
      { id: `campaign-${ship.id}`, random, operational });
    const row = policy === 'campaign-v2' ? sideRank.get(ship.id)! : index;
    model.position = { x: sideIndexOf.get(ship.factionId) === 0 ? 200 : 800, y: 100 + row * 5 };
    return model;
  });
  const firstSideIndex = policy === 'campaign-v2'
    ? createSeededRandomStream(seed, `initiative:${sides[0]}:${sides[1]}`)() < 0.5 ? 0 : 1
    : undefined;
  const manager = new BattleManager({
    factions: sides.map((id, index) => ({ id, name: sideLabel(index), color: index === 0 ? 0x44bbff : 0xff6655,
      ships: models.filter(model => model.factionId === id) })),
    battlefieldWidth: 1000, battlefieldHeight: 1200, autoTarget: true, friendlyFire: false
  }, { now: () => 0, silent: true, ...(firstSideIndex === undefined ? {} : { alternateFactionOrder: true, firstFactionId: sides[firstSideIndex] }) });
  const frames: BattleFrame[] = [];
  let events: BattleEvent[] = [];
  const frame = (step: number) => {
    frames.push({ seconds: step * CONQUEST_BATTLE_STEP, ships: models.map((model, index) => ({
      id: ships[index].id, factionId: ships[index].factionId, x: model.position.x, y: model.position.y,
      hull: model.combatStats.currentHull
    })), events });
    events = [];
  };
  const aliveSides = () => new Set(models.filter(model => !model.isDestroyed).map(model => model.factionId));
  let step = 0;
  frame(step);
  manager.start();
  while (step < CONQUEST_BATTLE_STEPS && aliveSides().size > 1) {
    manager.update(CONQUEST_BATTLE_STEP);
    events.push(...manager.drainEvents().slice(0, Math.max(0, 256 - events.length)));
    step++;
    if (step % 20 === 0) frame(step);
  }
  if (step % 20 !== 0) frame(step);
  manager.stop();
  const remaining = aliveSides();
  return {
    tacticalRules: 'design-combat-v1',
    winner: remaining.size === 1 ? [...remaining][0] as ParticipantId : null,
    timedOut: remaining.size > 1,
    destroyed: ships.filter((_ship, index) => models[index].isDestroyed).map(ship => ship.id),
    survivors: models.flatMap((model, index) => model.isDestroyed ? [] : [{ id: ships[index].id,
      operational: { ...readOperationalState(operations[String(ships[index].id)], ships[index].design),
        hull: model.combatStats.currentHull, ammunition: model.getWeaponState().flatMap(weapon =>
          weapon.ammo === null ? [] : [{ slotId: weapon.slotId, amount: weapon.ammo }]) } }]),
    frames
  };
}

export function resolveConquestBattle(input: CampaignShip[], operations: Record<string, OperationalState>, seed: number,
  policy: 'campaign-v1' | 'campaign-v2' = 'campaign-v1',
  canEngage: (first: ParticipantId, second: ParticipantId) => boolean = () => true): ConquestBattleResult {
  if (policy !== 'campaign-v1' && policy !== 'campaign-v2') throw new Error('Неподдерживаемая боевая policy');
  const ships = conquestShipsSchema.parse(input).sort((left, right) => left.id - right.id);
  if (!ships.length || ships.some(ship => ship.transit || ship.systemId !== ships[0].systemId)) {
    throw new Error('Недопустимые участники боя');
  }
  const currentShips = new Map(ships.map(ship => [ship.id, ship]));
  const currentOperations = new Map(ships.map(ship =>
    [ship.id, readOperationalState(operations[String(ship.id)], ship.design)]));
  const factions = [...new Set(ships.map(ship => ship.factionId))].sort() as ParticipantId[];
  const pairs: ConquestBattleResult['pairs'] = [];
  const destroyed: number[] = [];
  let frames: BattleFrame[] = [];

  for (let first = 0; first < factions.length; first += 1) {
    for (let second = first + 1; second < factions.length; second += 1) {
      const pairShips = [...currentShips.values()].filter(ship =>
        ship.factionId === factions[first] || ship.factionId === factions[second]);
      if (!pairShips.some(ship => ship.factionId === factions[first]) ||
        !pairShips.some(ship => ship.factionId === factions[second])) continue;
      if (!canEngage(factions[first], factions[second])) continue;

      const pairSeed = Math.floor(createSeededRandomStream(seed,
        `encounter-pair:${factions[first]}:${factions[second]}`)() * 0xffffffff) + 1;
      const pairOperations = Object.fromEntries(pairShips.map(ship => [String(ship.id), currentOperations.get(ship.id)!]));
      const result = resolvePair(pairShips, pairOperations, pairSeed, policy);
      const participants = pairShips.map(ship => ({ id: ship.id, factionId: ship.factionId }));
      pairs.push({ winner: result.winner, timedOut: result.timedOut, destroyed: result.destroyed, participants });
      destroyed.push(...result.destroyed);
      for (const id of result.destroyed) {
        currentShips.delete(id);
        currentOperations.delete(id);
      }
      for (const survivor of result.survivors) currentOperations.set(survivor.id, survivor.operational);
      frames = result.frames;
    }
  }

  const survivors = [...currentShips.values()].sort((left, right) => left.id - right.id).map(ship => ({
    id: ship.id,
    operational: currentOperations.get(ship.id)!
  }));
  const remainingFactions = [...new Set([...currentShips.values()].map(ship => ship.factionId))];
  return {
    tacticalRules: 'design-combat-v1',
    winner: remainingFactions.length === 1 ? remainingFactions[0] : null,
    timedOut: pairs.some(pair => pair.timedOut),
    destroyed: destroyed.sort((left, right) => left - right),
    survivors,
    frames,
    pairs
  };
}