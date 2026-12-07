import { describe, expect, it, vi } from 'vitest';
import { BASELINE_SEEDS, baselineMatrix, integratedAcceptanceMatrix, multiFactionBaselineMatrix, createBaselineStart,
  runBaseline, summarizeBaseline, verifyBaseline, BASELINE_OWN_ENDS_PER_PARTICIPANT,
  type BaselineInput } from '../src/diagnostics/conquestBaseline';
import { CONQUEST_CONTROL_MAP_LAYOUTS, createConquestControlMap } from '../src/diagnostics/conquestControlMaps';
import { executeConquestAiTurn } from '../src/domain/conquestAi';
import * as conquest from '../src/domain/conquest';
import { decodeConquestSave, encodeConquestSave } from '../src/utils/ConquestSaveManager';
import { validateGalaxyMap } from '../src/domain/galaxyMap';
import { conquestSchema } from '../src/domain/conquest';
import { MAX_CAMPAIGN_SHIPS, MAX_CONQUEST_SHIPS } from '../src/domain/campaignShips';
import { createOperationalState } from '../src/domain/campaignOperations';
import { main } from '../src/cli/conquestBaseline';

const input = (overrides: Partial<BaselineInput> = {}): BaselineInput => ({
  ...baselineMatrix()[0], maxTurns: 16, ...overrides
});

describe('Conquest baseline', () => {
  it('fixes the approved 54 paid + 4 boundary matrix before measuring', () => {
    const matrix = baselineMatrix();
    expect(matrix).toHaveLength(58);
    expect(new Set(matrix.map(item => item.id)).size).toBe(58);
    expect(matrix.filter(item => item.kind === 'paid')).toHaveLength(54);
    expect(matrix.filter(item => item.kind === 'paid').every(item => item.maxTurns === 200)).toBe(true);
    expect(matrix.filter(item => item.kind !== 'paid').every(item => item.maxTurns === 8)).toBe(true);
    for (const count of [6, 40, 256]) expect(matrix.filter(item => item.worldCount === count &&
      item.kind === 'paid')).toHaveLength(18);
  });

  it('keeps the approved own-end horizon separate from the unchanged P=2 cutoff', () => {
    expect(BASELINE_OWN_ENDS_PER_PARTICIPANT).toBe(100);
    expect(baselineMatrix().every(item => item.participantCount === 2 &&
      item.maxTurns === (item.kind === 'paid' ? 200 : 8))).toBe(true);
    expect(multiFactionBaselineMatrix().map(item => [item.participantCount, item.maxTurns])).toEqual([
      [3, 300], [3, 300], [8, 800], [8, 800]
    ]);
  });

  it.each([3, 8] as const)('uses metadata, independent projects and pair relations for P=%i', participantCount => {
    const options = multiFactionBaselineMatrix().find(item => item.participantCount === participantCount)!;
    const direct = createBaselineStart(options), mirrored = createBaselineStart({ ...options, mirrored: true });
    const ids = direct.state.session.schedule.order;
    expect(direct.map.participants).toHaveLength(participantCount);
    expect(direct.state.participants.map(participant => participant.id)).toEqual(ids);
    expect(Object.keys(direct.state.projects).sort()).toEqual([...ids].sort());
    expect(Object.keys(direct.state.research).sort()).toEqual([...ids].sort());
    expect(Object.keys(direct.state.diplomacy.pairs)).toHaveLength(participantCount * (participantCount - 1) / 2);
    expect(mirrored.map.participants.map(participant => participant.homeWorldId)).toEqual(
      [...direct.map.participants].reverse().map(participant => participant.homeWorldId));
    expect(mirrored.referenceParticipant).toBe(ids.at(-1));

    const independent = structuredClone(direct.state);
    independent.projects[ids[0]].lastProjectId = 1;
    expect(independent.projects[ids[1]].lastProjectId).toBe(0);
    independent.session.treasuries[ids[0]].credits += 1;
    expect(independent.session.treasuries[ids[1]].credits).toBe(100);
    const pairs = Object.values(independent.diplomacy.pairs);
    const unrelatedWarState = pairs[1].war;
    pairs[0].war = !pairs[0].war;
    expect(pairs[1].war).toBe(unrelatedWarState);
  });

  it.each([3, 8] as const)('runs all scheduled participants without starvation at P=%i', participantCount => {
    const source = multiFactionBaselineMatrix().find(item => item.participantCount === participantCount)!;
    const options = { ...source, maxTurns: 24 };
    const run = runBaseline(options);
    const ends = run.participantOrder.map(participantId => run.metrics[participantId].ownEnds);
    expect(Object.keys(run.metrics).sort()).toEqual([...run.participantOrder].sort());
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThanOrEqual(1);
    expect(run.commands.filter(record => record.command.kind === 'endTurn')
      .map(record => record.command.factionId)).toEqual(
      Array.from({ length: run.participantOrder.length * Math.floor(run.turnsExecuted / participantCount) },
        (_, index) => run.participantOrder[index % participantCount]));
    expect(verifyBaseline(run).roundTrip).toBe('passed');
  }, 60000);

  it('keeps a participant with surviving ships active after losing every colony', () => {
    const options = { ...multiFactionBaselineMatrix().find(item => item.participantCount === 3)!,
      maxTurns: 3 };
    const state = createBaselineStart(options).state;
    const survivingShip = state.session.ships.find(ship => ship.factionId === 'player-02');
    if (!survivingShip) throw new Error('В стартовом состоянии нет корабля участника');
    state.session.ships = state.session.ships.filter(ship =>
      ship.factionId !== 'player-02' || ship.id === survivingShip.id);
    state.operations = Object.fromEntries(Object.entries(state.operations)
      .filter(([id]) => state.session.ships.some(ship => String(ship.id) === id)));
    for (const world of state.session.galaxy.systems) if (world.ownerId === 'player-02') {
      world.ownerId = null;
      world.exploredBy = world.exploredBy.filter(participantId => participantId !== 'player-02');
      state.colonyOutput.assignments[world.id] = { industry: 0, research: 0, culture: 0 };
    }
    conquest.conquestSchema.parse(state);

    const firstEnd = conquest.executeConquestAction(state, {
      kind: 'endTurn', factionId: 'player-01', expectedTurn: state.session.schedule.turn
    }, true);
    if (!firstEnd.ok) throw new Error(firstEnd.message);
    const run = runBaseline(options, { state: firstEnd.state, turnsExecuted: 1 });
    expect(run.commands.find(record => record.command.kind === 'endTurn')?.command.factionId).toBe('player-02');
    expect(run.metrics['player-02'].ownEnds).toBe(1);
    expect(run.status).not.toBe('executor-error');
  });

  it('accepts exactly 100 ships per participant and rejects per-faction or global overflow at P=8', () => {
    const options = { ...multiFactionBaselineMatrix().find(item => item.participantCount === 8)!,
      kind: 'supply-boundary' as const, maxTurns: 8 };
    const state = createBaselineStart(options).state;
    expect(MAX_CONQUEST_SHIPS).toBe(MAX_CAMPAIGN_SHIPS * 8);
    expect(state.session.ships).toHaveLength(MAX_CONQUEST_SHIPS);
    for (const participantId of state.session.schedule.order) {
      expect(state.session.ships.filter(ship => ship.factionId === participantId)).toHaveLength(MAX_CAMPAIGN_SHIPS);
    }

    const perFactionOverflow = structuredClone(state);
    perFactionOverflow.session.ships[0].factionId = 'player-02';
    expect(() => conquestSchema.parse(perFactionOverflow)).toThrow();

    const globalOverflow = structuredClone(state);
    const extra = { ...globalOverflow.session.ships[0], id: MAX_CONQUEST_SHIPS + 1 };
    globalOverflow.session.ships.push(extra);
    globalOverflow.operations[String(extra.id)] = createOperationalState(extra.design);
    globalOverflow.session.production.lastOrderId = extra.id;
    expect(() => conquestSchema.parse(globalOverflow)).toThrow();
  }, 60000);

  it.each([6, 40, 256] as const)('repeats full state/commands/metrics and round-trips %i worlds', worldCount => {
    const options = input({ worldCount });
    const run = runBaseline(options);
    const verification = verifyBaseline(run);
    expect(verification).toEqual({ repeat: 'passed', roundTrip: run.checkpoint ? 'passed' : 'no-checkpoint-before-stop' });
    expect(run.versions).toEqual({ baseline: 15, save: 22, rules: 19, tree: 12, tacticalRules: 'design-combat-v1', battlePolicy: 'campaign-v2' });
    expect(run.map.seed).toBe(options.mapSeed);
    expect(run.finalState.seed).toBe(options.campaignSeed);
    expect(run.status).not.toBe('executor-error');
    expect(run.turnsExecuted).toBeLessThanOrEqual(16);
    expect(run.finalState.session.schedule.turn).toBe(run.turnsExecuted + 1);
    expect(run.outcome.status === 'completed').toBe(run.status === 'completed');
    for (const side of ['player-01', 'player-02'] as const) expect(run.population[side].capacity).toBe(
      conquest.getConquestView(run.finalState, side).population.reduce((sum, colony) => sum + colony.capacity, 0));
  }, 60000);

  it.each([false, true])('keeps canonical maps and lineup attribution on mirrored=%s', mirrored => {
    const normal = createBaselineStart(input());
    const start = createBaselineStart(input({ mirrored }));
    expect(validateGalaxyMap(start.map)).toEqual({ ok: true, map: start.map });
    expect(start.map).not.toHaveProperty('lanes');
    expect(start.map.participants[0].homeWorldId).toBe(normal.map.participants[mirrored ? 1 : 0].homeWorldId);
    expect(start.state.session.ships).toHaveLength(2);
    expect(start.state.session.production.lastOrderId).toBe(2);
    expect(start.state.session.treasuries['player-01']).toEqual({ credits: 100, minerals: 50 });
    const run = runBaseline(input({ mirrored }));
    expect(run.referenceParticipant).toBe(mirrored ? 'player-02' : 'player-01');
    expect(run.metrics[run.referenceParticipant].firstResearch.status).toBe('measured');
    expect(run.commands.every(record => record.result === 'accepted')).toBe(true);
  });

  it.each([false, true])('matches the real existing AI executor packet for each starting side (%s)', redStart => {
    const options = input({ maxTurns: redStart ? 2 : 1 });
    let state = createBaselineStart(options).state;
    const blue = executeConquestAiTurn(state, 'player-01', 1);
    if (!blue.ok) throw new Error(blue.message);
    state = blue.state;
    if (redStart) {
      const red = executeConquestAiTurn(state, 'player-02', 2);
      if (!red.ok) throw new Error(red.message);
      state = red.state;
    }
    expect(runBaseline(options).finalState).toEqual(state);
  });

  it.each([false, true])('uses legal paid opening schedules, including red lineup (%s)', mirrored => {
    const builder = runBaseline(input({ schedule: 'production-first', mirrored, maxTurns: 60 }));
    const researcher = runBaseline(input({ schedule: 'research-first', mirrored, maxTurns: 60 }));
    const first = builder.referenceParticipant;
    const builderCommands = builder.commands.filter(record => record.command.factionId === first);
    expect(builderCommands.find(record => record.command.kind !== 'endTurn')?.command.kind).toBe('enqueueProduction');
    const researchStarts = researcher.commands.filter(record => record.command.factionId === first &&
      record.command.kind === 'research');
    expect(researchStarts.length).toBeGreaterThan(0);
    expect(researcher.commands.every(record => record.result === 'accepted')).toBe(true);
    expect(verifyBaseline(builder).roundTrip).toBe(builder.checkpoint ? 'passed' : 'no-checkpoint-before-stop');
    expect(builder.commands.every(record => record.result === 'accepted')).toBe(true);
    expect(builder.metrics[first].released).toBeGreaterThan(0);
    expect(builder.metrics[first].spent.enqueueProduction.credits).toBeGreaterThan(0);
  }, 60000);

  it('accounts for actual gross releases and spending with an independent paid resource oracle', () => {
    const run = runBaseline(input({ schedule: 'production-first', maxTurns: 8 }));
    for (const side of ['player-01', 'player-02'] as const) {
      const metric = run.metrics[side];
      expect(metric.ownEnds).toBeGreaterThan(0);
      const spent = Object.values(metric.spent).reduce((sum, cost) =>
        ({ credits: sum.credits + cost.credits, minerals: sum.minerals + cost.minerals }), { credits: 0, minerals: 0 });
      expect(run.finalState.session.treasuries[side]).toEqual({
        credits: 100 + metric.gross.credits - spent.credits,
        minerals: 50 + metric.gross.minerals - spent.minerals
      });
      expect(metric.researchPoints).toBeGreaterThanOrEqual(0);
      expect(metric.culturePoints).toBeGreaterThanOrEqual(0);
    }
    expect(run.metrics['player-01'].firstOrder.status).toBe('measured');
    expect(run.metrics['player-01'].firstRelease.status).toBe('measured');
  });

  it('records real executor rejection separately, rolls back the packet and does not invent a code', () => {
    const original = conquest.executeConquestAction;
    const spy = vi.spyOn(conquest, 'executeConquestAction').mockImplementation((state, command, automated) => {
      if (typeof command === 'object' && command && 'kind' in command && command.kind === 'endTurn') {
        return original(state, { ...command, expectedTurn: 999 }, automated);
      }
      return original(state, command, automated);
    });
    try {
      const options = input({ maxTurns: 1 }), start = createBaselineStart(options);
      const run = runBaseline(options);
      expect(run.status).toBe('executor-error');
      expect(run.turnsExecuted).toBe(0);
      expect(run.finalState).toEqual(start.state);
      expect(run.commands[0].result).toBe('rolled-back');
      expect(run.commands.at(-1)).toMatchObject({ result: 'rejected', message: 'Номер хода изменился',
        executorCode: 'STALE_TURN' });
      expect(run.metrics['player-01'].gross.credits).toBe(0);
    } finally { spy.mockRestore(); }
  });

  it('runs symmetric real battles and attributes losses to participants, not ending side', () => {
    const run = runBaseline(input({ kind: 'symmetric-boundary', maxTurns: 2 }));
    expect(run.battles.length).toBeGreaterThan(0);
    expect(run.metrics['player-01'].firstEncounter).toEqual({ status: 'measured', turn: 1 });
    expect(run.metrics['player-02'].firstEncounter).toEqual({ status: 'measured', turn: 1 });
    expect(run.metrics['player-01'].losses + run.metrics['player-02'].losses).toBe(
      run.battles.reduce((total, battle) => total + battle.destroyed.length, 0));
    expect(verifyBaseline(run).roundTrip).toBe('passed');
  });

  it('distinguishes supply/economy shortage and tactical timeouts from strategic victory', () => {
    const run = runBaseline(input({ kind: 'supply-boundary', maxTurns: 2 }));
    expect(run.status).toBe('timeout');
    expect(run.battleTimeouts).toBe(2);
    expect(run.finalState.session.ships).toHaveLength(200);
    expect(run.metrics['player-01'].losses + run.metrics['player-02'].losses).toBe(0);
    expect(run.commands[0].endTurnObservations).toEqual(expect.arrayContaining([
      'ships-with-empty-fuel', 'empty-ammunition', 'boundary-end-only'
    ]));
    expect(run.metrics['player-01'].spent.upkeep.credits).toBe(5100);
    expect(run.metrics['player-01'].firstShip).toEqual({ status: 'timeout', throughTurn: 2 });
  }, 20000);

  it.each(['symmetric-boundary', 'supply-boundary'] as const)(
    'preserves the next real boundary battle after an intermediate save (%s)', kind => {
      const first = runBaseline(input({ kind, maxTurns: 1 }));
      const resumed = runBaseline(input({ kind, maxTurns: 2 }), {
        state: decodeConquestSave(encodeConquestSave(first.finalState)), turnsExecuted: 1
      });
      const uninterrupted = runBaseline(input({ kind, maxTurns: 2 }));
      expect(resumed.finalState).toEqual(uninterrupted.finalState);
      expect(resumed.commands).toEqual(uninterrupted.commands.filter(record => record.command.expectedTurn === 2));
      expect(resumed.battles).toEqual(uninterrupted.battles.filter(battle => battle.turn === 2));
    }, 20000
  );

  it('uses no clocks/global random and rejects invalid or foreign current checkpoints', () => {
    const options = input(), start = createBaselineStart(options);
    const snapshot = structuredClone(start.state);
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('clock'); });
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('random'); });
    try {
      const first = runBaseline(options);
      expect(runBaseline(options)).toEqual(first);
      expect(start.state).toEqual(snapshot);
      expect(() => runBaseline({ ...options, maxTurns: 201 })).toThrow();
      expect(() => runBaseline(options, { state: start.state, turnsExecuted: 1 })).toThrow();
      expect(() => runBaseline(options, { state: createBaselineStart(input({ mapSeed: 42 })).state,
        turnsExecuted: 0 })).toThrow();
      expect(() => decodeConquestSave(encodeConquestSave({ ...start.state, researchTree:
        { ...start.state.researchTree, version: 1 } }))).toThrow();
    } finally { clock.mockRestore(); random.mockRestore(); }
  }, 30000);

  it('reports distributions and milestones by participant and validates CLI arguments', async () => {
    const summaries = summarizeBaseline([runBaseline(input({ maxTurns: 1 })), runBaseline(input({ maxTurns: 1, mirrored: true }))]);
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({ group: 'P=2/paid/6/current-ai', n: 2, timeout: 2, completed: 0,
      participants: { 'player-01': { milestones: {
        firstResearch: { distribution: { status: 'measured', n: 2, min: 1, median: 1, max: 1 }, censored: 0 }
      } } } });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await main(['--help'])).toBe(0);
      expect(await main([])).toBe(1);
      expect(await main(['--output', 'wrong.txt'])).toBe(1);
      expect(error).toHaveBeenCalled();
    } finally { log.mockRestore(); error.mockRestore(); }
  });

  it('records legal bounded openings across all six-world seed pairs and opening schedules', () => {
    for (const options of baselineMatrix().filter(item => item.kind === 'paid' && item.worldCount === 6)) {
      const run = runBaseline({ ...options, maxTurns: 16 }), metrics = run.metrics[run.referenceParticipant];
      const production = options.schedule === 'production-first';
      expect(['completed', 'timeout']).toContain(run.status);
      expect(run.turnsExecuted).toBeLessThanOrEqual(16);
      expect(run.commands.every(record => record.result === 'accepted')).toBe(true);
      expect(metrics.firstResearch.status).toBe('measured');
      if (production) expect(metrics.firstOrder.status).toBe('measured');
      expect(verifyBaseline(run).roundTrip).toBe(run.checkpoint ? 'passed' : 'no-checkpoint-before-stop');
    }
  }, 120000);

  it.each(CONQUEST_CONTROL_MAP_LAYOUTS)('builds checker-approved manual maps for P=2,3,8 (%s)', layout => {
    for (const participantCount of [2, 3, 8]) {
      const map = createConquestControlMap({ participantCount, seed: 41, layout });
      expect(map.worlds).toHaveLength(participantCount * 3);
      expect(validateGalaxyMap(map)).toEqual({ ok: true, map });
      const direct = createBaselineStart({
        id: `manual-${layout}-p${participantCount}`, participantCount, worldCount: participantCount * 3,
        mapSeed: 41, campaignSeed: 101, mirrored: false, schedule: 'current-ai', controlMap: layout,
        kind: 'paid', maxTurns: participantCount * 2
      });
      const mirrored = createBaselineStart({
        id: `manual-${layout}-p${participantCount}-mirror`, participantCount, worldCount: participantCount * 3,
        mapSeed: 41, campaignSeed: 101, mirrored: true, schedule: 'current-ai', controlMap: layout,
        kind: 'paid', maxTurns: participantCount * 2
      });
      expect(validateGalaxyMap(mirrored.map).ok).toBe(true);
      expect(mirrored.map.participants.map(participant => participant.homeWorldId)).toEqual(
        [...direct.map.participants].reverse().map(participant => participant.homeWorldId));
    }
  });

  it('defines a bounded N20 comparison across four strategies, three manual maps and P=2,3,8', () => {
    const matrix = integratedAcceptanceMatrix();
    expect(matrix).toHaveLength(28);
    for (const strategy of ['current-ai', 'research-first', 'production-first', 'culture-first']) {
      const runs = matrix.filter(item => item.schedule === strategy && item.controlMap !== 'generated');
      expect(runs).toHaveLength(6);
      expect(new Set(runs.map(item => item.controlMap))).toEqual(new Set(CONQUEST_CONTROL_MAP_LAYOUTS));
      for (const controlMap of CONQUEST_CONTROL_MAP_LAYOUTS) {
        expect(runs.filter(item => item.controlMap === controlMap).map(item => item.mirrored).sort())
          .toEqual([false, true]);
      }
    }
    expect(matrix.filter(item => item.controlMap === 'generated').map(item =>
      [item.participantCount, item.maxTurns, item.mirrored])).toEqual([
      [3, 12, false], [3, 12, true], [8, 32, false], [8, 32, true]
    ]);
  });

  it('executes the culture-first opening only through legal worker assignments and real turns', () => {
    const options = {
      id: 'n20-culture-first-control', ...BASELINE_SEEDS[0], worldCount: 6, participantCount: 2,
      mirrored: false, schedule: 'culture-first' as const, controlMap: 'close-ring' as const,
      kind: 'paid' as const, maxTurns: 20
    };
    const run = runBaseline(options);
    expect(run.status).not.toBe('executor-error');
    expect(run.turnsExecuted).toBe(21);
    expect(run.commands.filter(record => record.command.kind === 'endTurn')).toHaveLength(20);
    expect(run.metrics['player-01'].ownEnds).toBe(10);
    expect(run.metrics['player-02'].ownEnds).toBe(10);
    expect(run.finalState.session.galaxy.systems.some(world => world.ownerId === 'player-01') ||
      run.finalState.session.ships.some(ship => ship.factionId === 'player-01')).toBe(false);
    expect(run.commands.every(record => record.result === 'accepted')).toBe(true);
    expect(run.commands.some(record => record.command.kind === 'assignWorkers' &&
      record.command.workers.culture > 0)).toBe(true);
    expect(run.metrics[run.referenceParticipant].culturePoints).toBeGreaterThan(0);
    expect(verifyBaseline(run)).toEqual({ repeat: 'passed', roundTrip: 'passed' });
  }, 30000);
});
