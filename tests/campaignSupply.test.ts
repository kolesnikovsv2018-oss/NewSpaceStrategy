import { expect, it } from 'vitest';
import { createOperationalState, getLogisticsCapabilities, getRefitOperationalState } from '../src/domain/campaignOperations';
import { getFieldSupplyQuote, getLogisticsLoadQuote } from '../src/domain/campaignSupply';
import { createConquest, executeConquestCommand, type Conquest } from '../src/domain/conquest';
import { getActiveParticipant } from '../src/domain/campaignSchedule';
import { createComponentWithId, createDesign, installComponent, validateDesign } from '../src/domain/shipDesign';
import { decodeConquestSave, encodeConquestSave } from '../src/utils/ConquestSaveManager';

function command(state: Conquest, payload: Record<string, unknown>): Conquest {
  const result = executeConquestCommand(state, { ...payload, factionId: getActiveParticipant(state.session.schedule),
    expectedTurn: state.session.schedule.turn });
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.state;
}

function withLogistics() {
  return installComponent(createDesign('corvette', true), 'service_1',
    createComponentWithId('logistics', 'campaign-supply-test'));
}

it('uses paid colony stock, bounded field quotes, saved stock and per-turn transfer limits', () => {
  let state = createConquest();
  const source = state.session.ships.find(ship => ship.id === 1)!;
  const targetDesign = createDesign('fighter', true);
  const logisticsDesign = withLogistics();
  expect(validateDesign(logisticsDesign, 'flight')).toEqual([]);
  expect(getLogisticsCapabilities(logisticsDesign)).toEqual({ stockCapacity: 4000, transferRate: 1000, range: 400 });

  state.research['player-01'].completed = ['applied'];
  state.researchJournal['player-01'] = { applied: 1 };
  source.design = logisticsDesign;
  state.operations[String(source.id)] = createOperationalState(logisticsDesign);
  state.session.production.lastOrderId = 3;
  state.session.ships.push({ id: 3, factionId: 'player-01', systemId: 'rift', design: targetDesign, fuel: 0 });
  state.operations['3'] = createOperationalState(targetDesign);

  const load = getLogisticsLoadQuote(source, state.operations['1'], true);
  expect(load).toMatchObject({ ok: true, amount: 4000, stockBefore: 0, stockAfter: 4000 });
  expect(getLogisticsLoadQuote(source, state.operations['1'], false)).toMatchObject({
    ok: false, reason: 'NOT_AT_OWN_COLONY'
  });
  state = command(state, { kind: 'loadLogistics', shipId: source.id, systemId: 'sol' });
  expect(state.operations['1'].logisticsStock).toBe(4000);

  const loadedSource = state.session.ships.find(ship => ship.id === source.id)!;
  const loadedTarget = state.session.ships.find(ship => ship.id === 3)!;
  const worlds = state.session.galaxy.systems.map(world => ({ id: world.id,
    ...getCoordinates(world.id) }));
  const quote = getFieldSupplyQuote(loadedSource, state.operations['1'], loadedTarget, worlds);
  expect(quote).toMatchObject({ ok: true, amount: 1000, stockAfter: 3000,
    rateRemaining: 0, targetFuelAfter: 1000 });
  state = command(state, { kind: 'fieldSupply', systemId: 'sol', sourceShipId: source.id, targetShipId: 3 });
  expect(state.operations['1']).toMatchObject({ logisticsStock: 3000, logisticsUsedThisTurn: 1000 });
  expect(state.session.ships.find(ship => ship.id === 3)?.fuel).toBe(1000);
  expect(getFieldSupplyQuote(state.session.ships.find(ship => ship.id === 1)!, state.operations['1'],
    state.session.ships.find(ship => ship.id === 3)!, worlds)).toMatchObject({
    ok: false, reason: 'RATE_EXHAUSTED'
  });
  expect(executeConquestCommand(state, { kind: 'fieldSupply', factionId: 'player-01',
    expectedTurn: state.session.schedule.turn, systemId: 'sol', sourceShipId: 1, targetShipId: 3 }))
    .toMatchObject({ ok: false, code: 'FIELD_SUPPLY_FAILED' });

  const saved = decodeConquestSave(encodeConquestSave(state));
  expect(saved.operations['1']).toEqual(state.operations['1']);
  expect(saved.session.ships.find(ship => ship.id === 3)?.fuel).toBe(1000);
  expect(() => getRefitOperationalState(logisticsDesign, targetDesign, state.operations['1'])).toThrow();
  expect(getRefitOperationalState(logisticsDesign, logisticsDesign, state.operations['1']).logisticsStock).toBe(3000);

  state = command(state, { kind: 'endTurn' });
  expect(state.operations['1'].logisticsUsedThisTurn).toBe(0);
});

it('rejects recipients outside module range, without stock, and with no free fuel capacity', () => {
  const sourceDesign = withLogistics();
  const source = { id: 1, factionId: 'player-01', systemId: 'sol', design: sourceDesign, fuel: 0 };
  const targetDesign = createDesign('fighter', true);
  const target = { id: 2, factionId: 'player-01', systemId: 'rift', design: targetDesign, fuel: 0 };
  const operation = { ...createOperationalState(sourceDesign), logisticsStock: 1000 };
  const worlds = [
    { id: 'sol' as const, x: 0, y: 0 }, { id: 'rift' as const, x: 1, y: 1 },
    { id: 'world-999' as const, x: 1000, y: 0 }
  ];
  expect(getFieldSupplyQuote(source, operation, { ...target, systemId: 'world-999' }, worlds))
    .toMatchObject({ ok: false, reason: 'OUT_OF_RANGE' });
  expect(getFieldSupplyQuote(source, { ...operation, logisticsStock: 0 }, target, worlds))
    .toMatchObject({ ok: false, reason: 'NO_STOCK' });
  const full = { ...target, fuel: 3000 };
  expect(getFieldSupplyQuote(source, operation, full, worlds)).toMatchObject({ ok: false, reason: 'TARGET_FULL' });
});

function getCoordinates(systemId: string): { x: number; y: number } {
  const coordinates: Record<string, { x: number; y: number }> = {
    sol: { x: 0, y: 0 }, eden: { x: 1, y: 1 }, rift: { x: 1, y: -1 },
    nexus: { x: 2, y: 0 }, dust: { x: 2, y: -2 }, vega: { x: 3, y: 0 }
  };
  return coordinates[systemId] ?? { x: 0, y: 0 };
}
