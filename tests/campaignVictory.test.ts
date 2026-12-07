import { expect, it } from 'vitest';
import { createConquest, conquestSchema, executeConquestCommand, getConquestOutcome, getConquestView,
  type Conquest } from '../src/domain/conquest';
import { castVictoryBallot, createConquestVictory, resolveVictoryVotes, startVictoryVote } from '../src/domain/campaignVictory';
import { getDiplomacyPair, recordDiplomacyContact } from '../src/domain/campaignDiplomacy';
import { planConquestAction } from '../src/domain/conquestAi';
import { encodeConquestSave, decodeConquestSave } from '../src/utils/ConquestSaveManager';
import { createDesign } from '../src/domain/shipDesign';
import { createOperationalState } from '../src/domain/campaignOperations';

type Faction = 'player-01' | 'player-02' | 'player-03';

function command(state: Conquest, faction: Faction, payload: Record<string, unknown>, expectedTurn = state.session.schedule.turn) {
  return executeConquestCommand(state, { ...payload, factionId: faction, expectedTurn });
}

function end(state: Conquest, faction: Faction): Conquest {
  const result = command(state, faction, { kind: 'endTurn' });
  if (!result.ok) throw new Error(result.message);
  return result.state;
}

function scienceReady(): Conquest {
  const state = createConquest({ mode: 'local' }, undefined, 7, undefined, ['science']);
  const faction = 'player-01';
  state.research[faction].completed = state.researchTree.nodes.map(node => node.id);
  state.researchJournal[faction] = Object.fromEntries(state.research[faction].completed.map(id => [id, 1]));
  state.session.treasuries[faction] = { credits: 2_000, minerals: 1_000 };
  state.colonyOutput.buildings.sol = [{ buildingId: 'science-lab', level: 1 }];
  state.colonyOutput.assignments.sol = { industry: 1_000, research: 0, culture: 0 };
  return conquestSchema.parse(state);
}

it('keeps the scenario military denominator fixed when runtime environments change and saves the policy snapshot', () => {
  const state = createConquest();
  const targets = [...state.victory.militaryTargets];
  state.environment[targets[0]] = 'toxic';
  const parsed = conquestSchema.parse(state);
  expect(parsed.victory.militaryTargets).toEqual(targets);
  expect(getConquestView(parsed, 'player-01').victory.military.targets).toEqual(targets);
  expect(decodeConquestSave(encodeConquestSave(parsed)).victory).toEqual(parsed.victory);
  const barren = parsed.session.galaxy.systems.find(world => parsed.environment[world.id] === 'barren')!;
  const invalid = structuredClone(parsed);
  invalid.victory.militaryTargets[0] = barren.id;
  expect(() => conquestSchema.parse(invalid)).toThrow();
});

it('requires milestones, an active science lab, and payment before starting the final archive', () => {
  const state = createConquest({ mode: 'local' }, undefined, 7, undefined, ['science']);
  const before = structuredClone(state);
  expect(command(state, 'player-01', { kind: 'startScienceProject', systemId: 'sol' }))
    .toMatchObject({ ok: false, code: 'SCIENCE_MILESTONES_REQUIRED' });
  expect(state).toEqual(before);

  const ready = scienceReady();
  const noLab = structuredClone(ready);
  noLab.colonyOutput.buildings.sol = [];
  expect(command(noLab, 'player-01', { kind: 'startScienceProject', systemId: 'sol' }))
    .toMatchObject({ ok: false, code: 'SCIENCE_LAB_REQUIRED' });
  const treasuryBefore = { ...ready.session.treasuries['player-01'] };
  const started = command(ready, 'player-01', { kind: 'startScienceProject', systemId: 'sol' });
  expect(started.ok).toBe(true);
  if (!started.ok) return;
  expect(started.state.session.treasuries['player-01']).toEqual({
    credits: treasuryBefore.credits - 900, minerals: treasuryBefore.minerals - 450
  });
  expect(started.state.colonyOutput.projects[0]).toMatchObject({
    kind: 'science-victory', systemId: 'sol', productionCost: 12_000, productionProgress: 0, deadlineRemaining: 20
  });
});

it('completes the paid science project through real FIFO turns and preserves the terminal save', () => {
  let state = scienceReady();
  const started = command(state, 'player-01', { kind: 'startScienceProject', systemId: 'sol' });
  if (!started.ok) throw new Error(started.message);
  state = started.state;
  const projectId = state.colonyOutput.projects[0].id;
  expect(getConquestView(state, 'player-02').victory.science.project).toBeUndefined();
  expect(getConquestView(state, 'player-02').victory.publicProjects).toEqual([
    { factionId: 'player-01', systemId: 'sol' }
  ]);
  expect(getConquestView(state, 'player-02').victory.completedArchives).toEqual([]);
  for (let ownTurn = 0; ownTurn < 20 && getConquestOutcome(state).status === 'ongoing'; ownTurn++) {
    state = end(state, 'player-01');
    if (getConquestOutcome(state).status === 'ongoing') state = end(state, 'player-02');
  }
  expect(state.victory.completedArchives).toEqual([{
    projectId, factionId: 'player-01', systemId: 'sol', completedTurn: state.session.schedule.turn - 1
  }]);
  expect(getConquestView(state, 'player-01').victory.completedArchives).toHaveLength(1);
  expect(getConquestView(state, 'player-02').victory.completedArchives).toEqual([]);
  expect(getConquestOutcome(state)).toEqual({
    status: 'completed', winner: 'player-01', reason: 'science-final-project'
  });
  const loaded = decodeConquestSave(encodeConquestSave(state));
  expect(getConquestOutcome(loaded)).toEqual(getConquestOutcome(state));
  expect(command(loaded, 'player-02', { kind: 'pauseResearch' }))
    .toMatchObject({ ok: false, code: 'CAMPAIGN_COMPLETED' });
});

it('pauses project progress without a working laboratory but continues and enforces its own-turn deadline', () => {
  let state = scienceReady();
  const started = command(state, 'player-01', { kind: 'startScienceProject', systemId: 'sol' });
  if (!started.ok) throw new Error(started.message);
  state = started.state;
  const projectId = state.colonyOutput.projects[0].id;
  state.colonyOutput.buildings.sol = [];
  expect(getConquestView(conquestSchema.parse(state), 'player-01').colonyOutput.forecast.production
    .find(row => row.systemId === 'sol')?.productionStatus).toBe('paused');
  for (let ownTurn = 0; ownTurn < 20; ownTurn++) {
    if (state.session.schedule.turn % 2 === 0) state = end(state, 'player-02');
    const result = command(state, 'player-01', { kind: 'endTurn' });
    if (!result.ok) throw new Error(result.message);
    state = result.state;
    if (ownTurn < 19) {
      expect(state.colonyOutput.projects.find(project => project.id === projectId)?.productionProgress).toBe(0);
      state = end(state, 'player-02');
    } else {
      expect(result.turnReceipt?.cancelledWorldProjectIds).toContain(projectId);
    }
  }
  expect(state.colonyOutput.projects.some(project => project.id === projectId)).toBe(false);
  expect(state.victory.completedArchives).toEqual([]);
  expect(getConquestOutcome(state)).toEqual({ status: 'ongoing' });
});

it('transfers a captured archive without its owner research and pauses it when prerequisites are missing', () => {
  let state = createConquest();
  const tree = state.researchTree.nodes;
  state.research['player-02'].completed = tree.map(node => node.id);
  state.researchJournal['player-02'] = Object.fromEntries(tree.map(node => [node.id, 1]));
  state.research['player-01'].completed = ['engineering', 'applied'];
  state.researchJournal['player-01'] = { engineering: 1, applied: 1 };
  state.session.treasuries['player-02'] = { credits: 2_000, minerals: 1_000 };
  state.colonyOutput.buildings.vega = [{ buildingId: 'science-lab', level: 1 }];
  state.colonyOutput.assignments.vega = { industry: 0, research: 0, culture: 0 };
  state.session.schedule = { ...state.session.schedule, activeIndex: 1, turn: 2, revision: 1 };
  state = conquestSchema.parse(state);
  const started = command(state, 'player-02', { kind: 'startScienceProject', systemId: 'vega' });
  if (!started.ok) throw new Error(started.message);
  state = end(started.state, 'player-02');
  const projectId = state.colonyOutput.projects[0].id;

  const fighter = createDesign('fighter', true);
  state.session.production.lastOrderId = 5;
  state.session.ships = [
    { id: 1, factionId: 'player-01', systemId: 'vega', fuel: 2_000, design: fighter },
    { id: 4, factionId: 'player-01', systemId: 'vega', fuel: 2_000, design: fighter },
    { id: 2, factionId: 'player-02', systemId: 'vega', fuel: 2_000, design: fighter },
    { id: 5, factionId: 'player-02', systemId: 'vega', fuel: 2_000, design: fighter }
  ];
  state.operations = {
    '1': createOperationalState(fighter), '4': createOperationalState(fighter),
    '2': { hull: 1, ammunition: [], logisticsStock: 0, logisticsUsedThisTurn: 0 },
    '5': { hull: 1, ammunition: [], logisticsStock: 0, logisticsUsedThisTurn: 0 }
  };
  state = conquestSchema.parse(state);
  const captured = end(state, 'player-01');
  expect(captured.session.galaxy.systems.find(world => world.id === 'vega')?.ownerId).toBe('player-01');
  expect(captured.colonyOutput.projects[0]).toMatchObject({
    id: projectId, kind: 'science-victory', factionId: 'player-01', systemId: 'vega',
    productionProgress: 0, deadlineRemaining: 19
  });
  expect(captured.research['player-01'].completed).not.toEqual(captured.research['player-02'].completed);
  expect(getConquestView(captured, 'player-01').colonyOutput.forecast.production
    .find(row => row.systemId === 'vega')?.productionStatus).toBe('paused');
  state = end(captured, 'player-02');
  state = end(state, 'player-01');
  expect(state.colonyOutput.projects[0]).toMatchObject({
    id: projectId, factionId: 'player-01', productionProgress: 0, deadlineRemaining: 18
  });
});

it('resolves a diplomatic ballot only after a full participant round with exact two-thirds threshold', () => {
  const victory = createConquestVictory(['sol'], ['diplomacy']);
  startVictoryVote(victory, 'player-01', 'player-01', ['player-01', 'player-02', 'player-03'], 1, 3);
  castVictoryBallot(victory, 'player-01', 'yes', 1);
  castVictoryBallot(victory, 'player-02', 'yes', 1);
  castVictoryBallot(victory, 'player-03', 'abstain', 1);
  resolveVictoryVotes(victory, 3, () => false);
  expect(victory.council.votes[0].status).toBe('pending');
  resolveVictoryVotes(victory, 4, () => false);
  expect(victory.council.votes[0]).toMatchObject({ status: 'passed', resolvedTurn: 3 });

  const belowThreshold = createConquestVictory(['sol'], ['diplomacy']);
  startVictoryVote(belowThreshold, 'player-01', 'player-01', ['player-01', 'player-02', 'player-03'], 1, 3);
  castVictoryBallot(belowThreshold, 'player-01', 'yes', 1);
  castVictoryBallot(belowThreshold, 'player-02', 'abstain', 1);
  castVictoryBallot(belowThreshold, 'player-03', 'abstain', 1);
  resolveVictoryVotes(belowThreshold, 4, () => false);
  expect(belowThreshold.council.votes[0].status).toBe('rejected');
});

it('rejects duplicate/ineligible ballots and cancels a vote when any electorate member is eliminated', () => {
  const victory = createConquestVictory(['sol'], ['diplomacy']);
  startVictoryVote(victory, 'player-01', 'player-01', ['player-01', 'player-02'], 1, 2);
  castVictoryBallot(victory, 'player-01', 'yes', 1);
  expect(() => castVictoryBallot(victory, 'player-01', 'no', 1)).toThrow('DIPLOMACY_VOTE_DUPLICATE');
  expect(() => castVictoryBallot(victory, 'player-03', 'yes', 1)).toThrow('DIPLOMACY_VOTE_INELIGIBLE');
  resolveVictoryVotes(victory, 2, participant => participant === 'player-02');
  expect(victory.council.votes[0]).toMatchObject({ status: 'cancelled', resolvedTurn: 1 });
});

it('runs the diplomatic win through contact, explicit ballots, a complete round, and save/load', () => {
  let state = createConquest({ mode: 'local' }, undefined, 7, undefined, ['diplomacy']);
  const pair = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');
  expect(command(state, 'player-01', { kind: 'startVictoryVote', candidate: 'player-01' }))
    .toMatchObject({ ok: false, code: 'DIPLOMACY_VOTE_NO_CONTACT' });
  recordDiplomacyContact(pair, 'player-01');
  recordDiplomacyContact(pair, 'player-02');
  const called = command(state, 'player-01', { kind: 'startVictoryVote', candidate: 'player-01' });
  if (!called.ok) throw new Error(called.message);
  expect(called.state.victory.council.votes[0]).toMatchObject({
    electorate: ['player-01', 'player-02'], status: 'pending', deadlineTurn: 3
  });
  state = called.state;
  const firstVote = command(state, 'player-01', { kind: 'castVictoryVote', voteId: 1, ballot: 'yes' });
  if (!firstVote.ok) throw new Error(firstVote.message);
  state = end(firstVote.state, 'player-01');
  expect(state.victory.council.votes[0].status).toBe('pending');
  expect(command(state, 'player-01', { kind: 'castVictoryVote', voteId: 1, ballot: 'yes' }, 1))
    .toMatchObject({ ok: false, code: 'STALE_TURN' });
  const secondVote = command(state, 'player-02', { kind: 'castVictoryVote', voteId: 1, ballot: 'yes' });
  if (!secondVote.ok) throw new Error(secondVote.message);
  state = end(secondVote.state, 'player-02');
  expect(state.victory.council.votes[0]).toMatchObject({ status: 'passed', resolvedTurn: 2 });
  expect(getConquestOutcome(state)).toEqual({
    status: 'completed', winner: 'player-01', reason: 'diplomatic-council'
  });
  const loaded = decodeConquestSave(encodeConquestSave(state));
  expect(getConquestOutcome(loaded)).toEqual(getConquestOutcome(state));
});

it('does not offer or accept a council vote after every other participant is eliminated', () => {
  let state = createConquest({ mode: 'local' }, undefined, 7, undefined, ['diplomacy']);
  for (const world of state.session.galaxy.systems) {
    if (world.ownerId === 'player-02') {
      world.ownerId = null;
      state.colonyOutput.assignments[world.id] = { industry: 0, research: 0, culture: 0 };
    }
  }
  state.session.ships = state.session.ships.filter(ship => ship.factionId !== 'player-02');
  state.operations = Object.fromEntries(state.session.ships.map(ship =>
    [String(ship.id), state.operations[String(ship.id)]]));
  state = conquestSchema.parse(state);

  const view = getConquestView(state, 'player-01');
  expect(view.victory.eligibleCandidates).toEqual(['player-01']);
  expect(view.victory.canConveneCouncil).toBe(false);
  expect(planConquestAction(view).kind).not.toBe('startVictoryVote');
  expect(command(state, 'player-01', { kind: 'startVictoryVote', candidate: 'player-01' }))
    .toMatchObject({ ok: false, code: 'DIPLOMACY_VOTE_INELIGIBLE' });
});

it('makes the AI oppose a public final project when a rival seeks the council victory', () => {
  let state = scienceReady();
  state.victory.enabled = ['science', 'diplomacy'];
  const pair = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');
  recordDiplomacyContact(pair, 'player-01');
  const project = command(state, 'player-01', { kind: 'startScienceProject', systemId: 'sol' });
  if (!project.ok) throw new Error(project.message);
  const called = command(project.state, 'player-01', { kind: 'startVictoryVote', candidate: 'player-01' });
  if (!called.ok) throw new Error(called.message);
  expect(planConquestAction(getConquestView(called.state, 'player-02'))).toMatchObject({
    factionId: 'player-02', kind: 'castVictoryVote', voteId: 1, ballot: 'no'
  });
});

it('accepts a military victory resolved when the schedule skips an eliminated participant', () => {
  let state = createConquest({ mode: 'local' }, undefined, 7, undefined, ['military']);
  for (const world of state.session.galaxy.systems.filter(system => state.victory.militaryTargets.includes(system.id))) {
    world.ownerId = 'player-01';
    if (!world.exploredBy.includes('player-01')) world.exploredBy.push('player-01');
    state.surveys['player-01'][world.id] = state.environment[world.id];
  }
  state.session.ships = state.session.ships.filter(ship => ship.factionId !== 'player-02');
  state.operations = Object.fromEntries(state.session.ships.map(ship => [String(ship.id), state.operations[String(ship.id)]]));
  state = conquestSchema.parse(state);
  const resolved = end(state, 'player-01');
  expect(resolved.session.schedule.turn).toBe(3);
  expect(resolved.victory.militaryAchievements).toEqual([{ factionId: 'player-01', completedTurn: 1 }]);
  expect(getConquestOutcome(resolved)).toEqual({
    status: 'completed', winner: 'player-01', reason: 'military-targets'
  });
});

it('produces a draw when military and council candidates finish in the same endTurn resolution', () => {
  let state = createConquest();
  const targetIds = state.victory.militaryTargets;
  for (const world of state.session.galaxy.systems.filter(system => targetIds.includes(system.id))) {
    world.ownerId = 'player-01';
    if (!world.exploredBy.includes('player-01')) world.exploredBy.push('player-01');
    state.surveys['player-01'][world.id] = state.environment[world.id];
  }
  startVictoryVote(state.victory, 'player-01', 'player-02', ['player-01', 'player-02'], 1, 2);
  castVictoryBallot(state.victory, 'player-01', 'yes', 1);
  castVictoryBallot(state.victory, 'player-02', 'yes', 1);
  state.session.schedule = { ...state.session.schedule, activeIndex: 1, turn: 2, revision: 1, round: 1 };
  state = conquestSchema.parse(state);
  expect(getConquestOutcome(state)).toEqual({ status: 'ongoing' });
  state = end(state, 'player-02');
  expect(getConquestOutcome(state)).toEqual({
    status: 'draw', winners: ['player-01', 'player-02'], reason: 'simultaneous-victories'
  });
});
