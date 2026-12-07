import { z } from 'zod';
import { MAX_GALAXY_WORLDS, type GalaxyMap } from './galaxyMap';
import { getGalaxyDefinition, participantIdSchema, systemIdSchema, type ParticipantId, type SystemId } from './campaign';
import { MAX_TURN } from './campaignSession';

export const SCIENCE_VICTORY_POLICY = 'science-final-project-v1' as const;
export const DIPLOMATIC_VICTORY_POLICY = 'diplomatic-council-v1' as const;
export const MILITARY_VICTORY_POLICY = 'military-targets-v1' as const;
export const SCIENCE_VICTORY_MILESTONES = ['engineering', 'applied', 'scientific-method', 'capital'] as const;
export const SCIENCE_VICTORY_PROJECT_COST = { credits: 900, minerals: 450 } as const;
export const SCIENCE_VICTORY_PROJECT_PRODUCTION = 12_000;
export const SCIENCE_VICTORY_PROJECT_DEADLINE = 20;
export const VICTORY_VOTE_HISTORY_LIMIT = 32;

export const victoryObjectiveSchema = z.enum(['science', 'diplomacy', 'military']);
export type VictoryObjective = z.infer<typeof victoryObjectiveSchema>;
export const victoryPolicySchema = z.object({
  science: z.literal(SCIENCE_VICTORY_POLICY),
  diplomacy: z.literal(DIPLOMATIC_VICTORY_POLICY),
  military: z.literal(MILITARY_VICTORY_POLICY)
}).strict();

export const victoryBallotSchema = z.enum(['yes', 'no', 'abstain']);
const victoryVoteSchema = z.object({
  id: z.number().int().min(1).max(10_000),
  convenor: participantIdSchema,
  candidate: participantIdSchema,
  electorate: z.array(participantIdSchema).min(2).max(8),
  createdTurn: z.number().int().min(1).max(MAX_TURN),
  deadlineTurn: z.number().int().min(2).max(MAX_TURN),
  ballots: z.record(participantIdSchema, victoryBallotSchema),
  status: z.enum(['pending', 'passed', 'rejected', 'cancelled']),
  resolvedTurn: z.number().int().min(1).max(MAX_TURN).optional()
}).strict().superRefine((vote, context) => {
  if (new Set(vote.electorate).size !== vote.electorate.length || !vote.electorate.includes(vote.convenor) ||
    !vote.electorate.includes(vote.candidate) || vote.deadlineTurn <= vote.createdTurn ||
    Object.keys(vote.ballots).some(participant => !vote.electorate.includes(participant)) ||
    (vote.status === 'pending') === (vote.resolvedTurn !== undefined)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Нарушена целостность голосования совета' });
  }
});

const archiveCompletionSchema = z.object({
  projectId: z.number().int().min(1).max(10_000_000),
  factionId: participantIdSchema,
  systemId: systemIdSchema,
  completedTurn: z.number().int().min(1).max(MAX_TURN)
}).strict();
const militaryAchievementSchema = z.object({
  factionId: participantIdSchema,
  completedTurn: z.number().int().min(1).max(MAX_TURN)
}).strict();

export const conquestVictorySchema = z.object({
  policies: victoryPolicySchema,
  enabled: z.array(victoryObjectiveSchema).min(1).max(3),
  militaryTargets: z.array(systemIdSchema).min(1).max(MAX_GALAXY_WORLDS),
  militaryAchievements: z.array(militaryAchievementSchema).max(8),
  completedArchives: z.array(archiveCompletionSchema).max(8),
  council: z.object({
    nextVoteId: z.number().int().min(0).max(10_000),
    votes: z.array(victoryVoteSchema).max(VICTORY_VOTE_HISTORY_LIMIT)
  }).strict()
}).strict().superRefine((state, context) => {
  const order: readonly VictoryObjective[] = ['science', 'diplomacy', 'military'];
  if (new Set(state.enabled).size !== state.enabled.length ||
    state.enabled.some((objective, index) => order.indexOf(objective) <=
      order.indexOf(state.enabled[index - 1]))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Цели победы должны быть уникальны и упорядочены' });
  }
  if (new Set(state.militaryTargets).size !== state.militaryTargets.length ||
    new Set(state.militaryAchievements.map(achievement => achievement.factionId)).size !== state.militaryAchievements.length ||
    new Set(state.completedArchives.map(archive => archive.projectId)).size !== state.completedArchives.length ||
    new Set(state.council.votes.map(vote => vote.id)).size !== state.council.votes.length ||
    state.council.votes.some((vote, index) => vote.id > state.council.nextVoteId ||
      (index > 0 && vote.id <= state.council.votes[index - 1].id)) ||
    state.council.votes.filter(vote => vote.status === 'pending').length > 1) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Нарушены лимиты или порядок данных победы' });
  }
});
export type ConquestVictoryState = z.infer<typeof conquestVictorySchema>;
export type VictoryCouncilVote = z.infer<typeof victoryVoteSchema>;
export type VictoryBallot = z.infer<typeof victoryBallotSchema>;

export function getInitialMilitaryTargets(galaxy: { map?: GalaxyMap; systems: readonly { id: SystemId }[] }): SystemId[] {
  if (galaxy.map) return galaxy.map.worlds.filter(world => world.type !== 'barren').map(world => world.id);
  return getGalaxyDefinition(galaxy).systems.filter(system => system.habitable).map(system => system.id);
}

export function createConquestVictory(militaryTargets: readonly SystemId[],
  enabled: readonly VictoryObjective[] = ['science', 'diplomacy', 'military']): ConquestVictoryState {
  return conquestVictorySchema.parse({
    policies: { science: SCIENCE_VICTORY_POLICY, diplomacy: DIPLOMATIC_VICTORY_POLICY,
      military: MILITARY_VICTORY_POLICY },
    enabled: [...enabled], militaryTargets: [...militaryTargets], militaryAchievements: [], completedArchives: [],
    council: { nextVoteId: 0, votes: [] }
  });
}

export function isParticipantEliminated(state: {
  session: { galaxy: { systems: readonly { ownerId: ParticipantId | null }[] };
    ships: readonly { factionId: ParticipantId }[] };
}, participant: ParticipantId): boolean {
  return !state.session.galaxy.systems.some(system => system.ownerId === participant) &&
    !state.session.ships.some(ship => ship.factionId === participant);
}

export function startVictoryVote(state: ConquestVictoryState, convenor: ParticipantId, candidate: ParticipantId,
  electorate: readonly ParticipantId[], turn: number, campaignParticipants: number): VictoryCouncilVote {
  if (state.council.votes.some(vote => vote.status === 'pending')) throw new Error('DIPLOMACY_VOTE_PENDING');
  if (state.council.nextVoteId === 10_000) throw new Error('DIPLOMACY_VOTE_ID_LIMIT');
  if (!electorate.includes(convenor) || !electorate.includes(candidate)) throw new Error('DIPLOMACY_VOTE_INELIGIBLE');
  if (turn > MAX_TURN - campaignParticipants - 1) throw new Error('DIPLOMACY_VOTE_NO_TIME');
  const vote = victoryVoteSchema.parse({
    id: state.council.nextVoteId + 1, convenor, candidate, electorate: [...electorate],
    createdTurn: turn, deadlineTurn: turn + campaignParticipants, ballots: {}, status: 'pending'
  });
  state.council.nextVoteId = vote.id;
  state.council.votes.push(vote);
  return vote;
}

export function castVictoryBallot(state: ConquestVictoryState, participant: ParticipantId, ballot: VictoryBallot,
  voteId: number): VictoryCouncilVote {
  const vote = state.council.votes.find(item => item.id === voteId);
  if (!vote) throw new Error('DIPLOMACY_VOTE_NOT_FOUND');
  if (vote.status !== 'pending') throw new Error('DIPLOMACY_VOTE_NOT_PENDING');
  if (!vote.electorate.includes(participant)) throw new Error('DIPLOMACY_VOTE_INELIGIBLE');
  if (Object.prototype.hasOwnProperty.call(vote.ballots, participant)) throw new Error('DIPLOMACY_VOTE_DUPLICATE');
  vote.ballots[participant] = ballot;
  return vote;
}

export function resolveVictoryVotes(state: ConquestVictoryState, nextTurn: number,
  isEliminated: (participant: ParticipantId) => boolean): void {
  for (const vote of state.council.votes) {
    if (vote.status !== 'pending') continue;
    const eliminated = vote.electorate.some(isEliminated);
    if (!eliminated && nextTurn < vote.deadlineTurn) continue;
    const submitted = Object.keys(vote.ballots).length;
    const threshold = Math.ceil(vote.electorate.length * 2 / 3);
    const yes = Object.values(vote.ballots).filter(ballot => ballot === 'yes').length;
    vote.status = eliminated ? 'cancelled' : submitted >= threshold && yes >= threshold ? 'passed' : 'rejected';
    vote.resolvedTurn = nextTurn - 1;
  }
}
