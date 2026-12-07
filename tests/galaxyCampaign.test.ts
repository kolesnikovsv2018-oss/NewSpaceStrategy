import { describe, expect, it, vi } from 'vitest';
import { generateGalaxy } from '../src/domain/galaxyGenerator';
import { encodeGalaxyMap, getNearestNeutralWorlds, type GalaxyMap } from '../src/domain/galaxyMap';
import { generateBrowserGalaxy } from '../src/utils/BrowserGalaxyGenerator';
import { LocalGalaxyMapRepository } from '../src/utils/GalaxyMapRepository';
import { createConquest, conquestSchema, executeConquestCommand, getConquestOutcome, getConquestView,
  type Conquest } from '../src/domain/conquest';
import { executeConquestAiTurn } from '../src/domain/conquestAi';
import { getGalaxyDefinition, type ParticipantId } from '../src/domain/campaign';
import { isWorldInRange } from '../src/domain/campaignTravel';
import { createDesign } from '../src/domain/shipDesign';
import { getColonyProductionQuote } from '../src/domain/campaignOutput';
import { encodeConquestSave, decodeConquestSave } from '../src/utils/ConquestSaveManager';
import { campaignSessionSchema } from '../src/domain/campaignSession';
import { createOperationalState } from '../src/domain/campaignOperations';
import { createComponentWithId } from '../src/domain/shipDesign';
import { buildConquestDesigns } from '../src/domain/conquestAi';
import { activeOf } from './fixtures/conquestSides';

function map(count = 12, seed = 12345): GalaxyMap {
  const generated = generateBrowserGalaxy(count, seed);
  if (!generated.ok) throw new Error(generated.message);
  return generated.map;
}

function command(state: Conquest, payload: Record<string, unknown>): Conquest {
  const before = structuredClone(state);
  const result = executeConquestCommand(state, {
    factionId: activeOf(state), expectedTurn: state.session.schedule.turn, ...payload
  });
  expect(state).toEqual(before);
  if (!result.ok) throw new Error(result.message);
  expect(conquestSchema.safeParse(result.state).success).toBe(true);
  return result.state;
}

function round(state: Conquest): Conquest {
  return command(command(state, { kind: 'endTurn' }), { kind: 'endTurn' });
}

function payAndBuild(count: number, faction: ParticipantId = 'player-01'): Conquest {
  let state = createConquest({ mode: 'local' }, undefined, 12345, map());
  if (faction === 'player-02') state = command(state, { kind: 'endTurn' });
  const design = createDesign('fighter', true);
  const quote = getColonyProductionQuote(design, state.rules.colonyOutput);
  const home = getGalaxyDefinition(state.session.galaxy).factions.find(side => side.id === faction)!.homeSystemId;
  for (let rounds = 0; rounds < 10 && state.session.treasuries[faction].credits < quote.cost.credits * count; rounds++) {
    state = round(state);
  }
  expect(state.session.treasuries[faction].credits).toBeGreaterThanOrEqual(quote.cost.credits * count);
  for (let index = 0; index < count; index++) state = command(state, { kind: 'enqueueProduction', systemId: home, design });
  for (let rounds = 0; rounds < count && state.colonyOutput.production.completed.length !== count; rounds++) {
    state = round(state);
  }
  expect(state.colonyOutput.production.completed).toHaveLength(count);
  for (const record of [...state.colonyOutput.production.completed]) {
    state = command(state, { kind: 'deployProduction', systemId: home, orderId: record.id });
  }
  return state;
}

describe('shared browser generator and latest-map repository', () => {
  it.each([6, 40, 256])('uses exactly the shared algorithm and canonical JSON for %i worlds', count => {
    const browser = map(count);
    const shared = generateGalaxy({ worldCount: count, participantCount: 2, seed: browser.seed,
      generatorVersion: browser.generatorVersion, profileId: browser.profile.id });
    expect(shared).toEqual({ ok: true, map: browser });
    const bytes = new Map<string, string>(), setItem = vi.fn((key: string, value: string) => { bytes.set(key, value); });
    const repository = new LocalGalaxyMapRepository({ getItem: key => bytes.get(key) ?? null, setItem });
    expect(setItem).not.toHaveBeenCalled();
    expect(repository.save(browser)).toEqual({ ok: true });
    const encoded = encodeGalaxyMap(browser);
    if (!encoded.ok) throw new Error(encoded.message);
    expect(setItem).toHaveBeenCalledExactlyOnceWith(LocalGalaxyMapRepository.STORAGE_KEY, encoded.json);
    expect(repository.load()).toEqual({ ok: true, map: browser });
  });

  it('replaces only the latest-map slot and loads independent snapshots', () => {
    const bytes = new Map<string, string>([['other', 'keep']]);
    const port = { getItem: (key: string) => bytes.get(key) ?? null,
      setItem: (key: string, value: string) => { bytes.set(key, value); } };
    const repository = new LocalGalaxyMapRepository(port);
    repository.save(map(6)); repository.save(map(40));
    expect(bytes.size).toBe(2);
    const loaded = new LocalGalaxyMapRepository(port).load();
    if (!loaded.ok) throw new Error(loaded.message);
    loaded.map.worlds[0].name = 'Changed';
    expect(repository.load()).toEqual({ ok: true, map: map(40) });
    expect(bytes.get('other')).toBe('keep');
  });

  it('reports invalid maps, missing data, read failures, quota and denied host storage without erasing bytes', () => {
    const valid = map(), encoded = encodeGalaxyMap(valid);
    if (!encoded.ok) throw new Error(encoded.message);
    let bytes = encoded.json;
    const write = vi.fn(() => { throw new Error('quota'); });
    const repository = new LocalGalaxyMapRepository({ getItem: () => bytes, setItem: write });
    expect(repository.save({ ...valid, worlds: [] }).ok).toBe(false);
    expect(write).not.toHaveBeenCalled();
    expect(repository.save(valid).ok).toBe(false);
    expect(bytes).toBe(encoded.json);
    bytes = JSON.stringify({ ...valid, schemaVersion: 999 });
    expect(repository.load().ok).toBe(false);
    expect(new LocalGalaxyMapRepository({ getItem: () => null, setItem: write }).load().ok).toBe(false);
    expect(new LocalGalaxyMapRepository({ getItem: () => { throw new Error('denied'); }, setItem: write }).load().ok).toBe(false);
    vi.stubGlobal('localStorage', undefined);
    try {
      expect(new LocalGalaxyMapRepository().save(valid).ok).toBe(false);
      expect(new LocalGalaxyMapRepository().load().ok).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('generated campaign snapshots', () => {
  it('initializes only two owned/explored homes, validates all references and rejects more participants', () => {
    const snapshot = map(), state = createConquest(undefined, undefined, snapshot.seed, snapshot);
    expect(state.session.galaxy.map).toEqual(snapshot);
    expect(campaignSessionSchema.safeParse(state.session).success).toBe(false);
    const reordered = structuredClone(snapshot);
    reordered.participants.reverse(); reordered.worlds.reverse();
    expect(createConquest(undefined, undefined, snapshot.seed, reordered)).toEqual(state);
    expect(state.session.galaxy.systems.filter(system => system.ownerId)).toHaveLength(2);
    for (const system of state.session.galaxy.systems) {
      expect(system.exploredBy).toEqual(system.ownerId ? [system.ownerId] : []);
    }
    expect(executeConquestCommand(state, { kind: 'explore', factionId: 'player-01', expectedTurn: 1, systemId: 'world-999' }).ok).toBe(false);
    expect(conquestSchema.safeParse({ ...state, session: { ...state.session,
      galaxy: { ...state.session.galaxy, systems: state.session.galaxy.systems.slice(1) } } }).success).toBe(false);
    const three = generateGalaxy({ worldCount: 12, participantCount: 3, seed: snapshot.seed,
      generatorVersion: snapshot.generatorVersion, profileId: snapshot.profile.id });
    if (!three.ok) throw new Error(three.message);
    // Н17.2: платформа принимает карты 2..8 участников; опубликованная игровая граница P=2
    // остаётся на старте (браузерный диалог), домен трёх участников не отклоняет.
    const threeSide = createConquest(undefined, undefined, snapshot.seed, three.map);
    expect(threeSide.session.schedule.order).toEqual(['player-01', 'player-02', 'player-03']);
    expect(threeSide.participants.map(participant => participant.id)).toEqual(['player-01', 'player-02', 'player-03']);
    expect(Object.keys(threeSide.session.treasuries)).toEqual(['player-01', 'player-02', 'player-03']);
    snapshot.worlds[0].name = 'External change';
    expect(state.session.galaxy.map!.worlds[0].name).not.toBe('External change');
  });

  it('keeps two simultaneous maps independent and does not expose their snapshots in own-view', () => {
    const first = createConquest(undefined, undefined, 1, map(12, 1));
    const second = createConquest(undefined, undefined, 2, map(12, 2));
    const firstDefinition = getGalaxyDefinition(first.session.galaxy);
    const uniqueTarget = firstDefinition.systems.find(world =>
      isWorldInRange(firstDefinition.systems, 'world-001', world.id, 200) !==
        isWorldInRange(getGalaxyDefinition(second.session.galaxy).systems, 'world-001', world.id, 200));
    expect(uniqueTarget).toBeDefined();
    expect(firstDefinition.lanes).toEqual([]);
    expect(getGalaxyDefinition(first.session.galaxy)).toEqual(firstDefinition);
    const view = getConquestView(first, 'player-01');
    expect(view).not.toHaveProperty('map'); expect(view.galaxy).not.toHaveProperty('map');
    expect(view.galaxy.systems.filter(system => system.visibility === 'unknown').every(system =>
      !('ownerId' in system) && !('habitable' in system))).toBe(true);
  });

  it.each(['player-01', 'player-02'] as const)('pays for %s ships, creates a fleet and reaches both guaranteed nearest worlds', faction => {
    let state = payAndBuild(2, faction);
    const snapshot = structuredClone(state.session.galaxy.map!);
    const participant = snapshot.participants[faction === 'player-01' ? 0 : 1];
    const nearest = getNearestNeutralWorlds(snapshot, participant.homeWorldId, 2);
    const memberIds = state.session.ships.filter(ship => ship.factionId === faction && ship.design.hullId === 'fighter').map(ship => ship.id);
    state = command(state, { kind: 'createFleet', systemId: participant.homeWorldId, shipIds: memberIds });
    for (const target of nearest) {
      const start = state.session.ships.find(ship => ship.id === memberIds[0])!.systemId;
      state = command(state, { kind: 'sendFleet', fleetId: 1, systemId: start, destinationId: target.id });
      const from = snapshot.worlds.find(world => world.id === start)!;
      const used = Math.ceil(Math.hypot(from.x - target.x, from.y - target.y) * 5);
      expect(state.session.ships.filter(ship => memberIds.includes(ship.id)).every(ship => ship.fuel === 3000 - used)).toBe(true);
      const restored = decodeConquestSave(encodeConquestSave(state));
      expect(round(restored)).toEqual(round(state));
      state = round(state);
      expect(state.session.fleets.items[0].systemId).toBe(target.id);
      expect(state.session.galaxy.systems.find(system => system.id === target.id)?.ownerId).toBeNull();
      state = command(state, { kind: 'sendFleet', fleetId: 1, systemId: target.id, destinationId: participant.homeWorldId });
      state = round(state);
      for (const id of memberIds) state = command(state, { kind: 'refuelShip', systemId: participant.homeWorldId, shipId: id });
    }
    expect(state.session.galaxy.map).toEqual(snapshot);
    const invalid = structuredClone(state);
    // Неполная форма транзита отвергается схемой военной кампании наравне с чужим миром.
    invalid.session.ships[0].transit = { destinationId: 'world-999', remainingTurns: 1 } as never;
    expect(conquestSchema.safeParse(invalid).success).toBe(false);
  });

  it.each(['player-01', 'player-02'] as const)('reaches a legitimate %s victory on a generated galaxy through the real AI', faction => {
    const snapshot = map(6, faction === 'player-01' ? 51 : 52);
    let state = createConquest(undefined, undefined, snapshot.seed, snapshot, ['military']);
    for (let step = 0; step < 600 && getConquestOutcome(state).status === 'ongoing'; step++) {
      const active = activeOf(state);
      if (active === faction) {
        const result = executeConquestAiTurn(state, faction, state.session.schedule.turn);
        if (!result.ok) throw new Error(`turn ${state.session.schedule.turn}: ${result.code} ${result.message}`);
        state = result.state;
      } else state = command(state, { kind: 'endTurn' });
      if (step % 20 === 0) state = decodeConquestSave(encodeConquestSave(state));
    }
    expect(getConquestOutcome(state)).toEqual({ status: 'completed', winner: faction, reason: 'military-targets' });
    expect(state.session.galaxy.systems.every(system => system.ownerId === faction)).toBe(true);
    expect(state.session.galaxy.map).toEqual(snapshot);
    expect(executeConquestCommand(state, { kind: 'endTurn', factionId: activeOf(state),
      expectedTurn: state.session.schedule.turn }).ok).toBe(false);
  });

  it('uses every habitable world, not six IDs or the enemy capital alone, for the victory denominator', () => {
    const state = createConquest(undefined, undefined, 12345, map(), ['military']);
    for (const system of state.session.galaxy.systems) {
      const habitable = state.session.galaxy.map!.worlds.find(world => world.id === system.id)!.type === 'habitable';
      if (habitable || state.environment[system.id] === 'toxic') {
        system.ownerId = 'player-01'; system.exploredBy = ['player-01'];
        state.surveys['player-01'][system.id] = state.environment[system.id];
      }
    }
    const checked = conquestSchema.parse(state);
    expect(getConquestView(checked, 'player-01').totalHabitableWorlds).toBe(10);
    expect(getConquestView(checked, 'player-01').victory.military.targets).toHaveLength(
      checked.victory.militaryTargets.length);
    expect(getConquestOutcome(checked).status).toBe('ongoing');
    const resolution = executeConquestCommand(checked, { kind: 'endTurn', factionId: activeOf(checked),
      expectedTurn: checked.session.schedule.turn });
    if (!resolution.ok) throw new Error(`${resolution.code}: ${resolution.message}`);
    expect(getConquestOutcome(resolution.state).status).toBe('completed');
  });

  it('diagnostic battles use the same open-field geometry and result irrespective of galaxy coordinates', () => {
    const design = createDesign('fighter', true), weak = structuredClone(design);
    weak.slots.find(slot => slot.id === 'beam_1')!.component = null;
    const run = (snapshot: GalaxyMap) => {
      const state = createConquest(undefined, undefined, 99, snapshot);
      state.session.production.lastOrderId = 2;
      state.session.ships = [
        { id: 1, factionId: 'player-01', systemId: 'world-003', fuel: 3000, design },
        { id: 2, factionId: 'player-02', systemId: 'world-003', fuel: 3000, design: weak }
      ];
      state.operations = { '1': createOperationalState(design), '2': { ...createOperationalState(weak), hull: 1 } };
      const result = executeConquestCommand(state, { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 });
      if (!result.ok) throw new Error(result.message);
      return result;
    };
    const first = run(map(6, 1)), second = run(map(6, 2));
    expect(first.state.battles).toHaveLength(1);
    expect(first.state.battles).toEqual(second.state.battles);
    expect(first.frames).toEqual(second.frames);
    expect(first.state.operations).toEqual(second.state.operations);
    expect(first.state.session.ships).toEqual(second.state.session.ships);
    expect(first.state.session.galaxy.systems.find(system => system.id === 'world-003')?.ownerId).toBeNull();
  });

  it('diagnostic mining and scanner queries use the generated map and conceal unseen enemy details', () => {
    const snapshot = map(), state = createConquest(undefined, undefined, snapshot.seed, snapshot);
    const barren = snapshot.worlds.find(world => world.type === 'barren')!;
    state.surveys['player-01'][barren.id] = 'barren';
    state.research['player-01'].completed = ['engineering', 'applied', 'support', 'ordnance'];
    state.researchJournal['player-01'] = Object.fromEntries(state.research['player-01'].completed.map(id => [id, 1]));
    const design = buildConquestDesigns(state.research['player-01'], state.researchTree).find(item => item.hullId === 'corvette')!;
    design.slots.find(slot => slot.id === 'service_1')!.component = createComponentWithId('mining', 'miner');
    design.slots.find(slot => slot.id === 'service_2')!.component = createComponentWithId('scanner', 'scanner');
    state.session.production.lastOrderId = 1;
    state.session.ships = [{ id: 1, factionId: 'player-01', systemId: barren.id, fuel: 3000, design }];
    state.operations = { '1': createOperationalState(design) };
    let checked = conquestSchema.parse(state);
    const view = getConquestView(checked, 'player-01');
    expect(view.income.minerals).toBe(5008);
    expect(view.economyForecast.ok && view.economyForecast.treasuryAfter.minerals).toBe(5058);
    const neighbour = snapshot.worlds.find(world => isWorldInRange(snapshot.worlds, barren.id, world.id, 800))!.id;
    checked = command(checked, { kind: 'explore', systemId: neighbour });
    expect(getConquestView(checked, 'player-01').galaxy.systems.find(system => system.id === neighbour)?.visibility).toBe('explored');
    const next = command(checked, { kind: 'endTurn' });
    expect(next.session.treasuries['player-01'].minerals).toBe(5058);
    expect(next.session.galaxy.systems.find(system => system.id === barren.id)?.ownerId).toBeNull();
    expect(decodeConquestSave(encodeConquestSave(next))).toEqual(next);
    expect(getConquestView(next, 'player-01')).not.toHaveProperty('treasuries');
  });
});
