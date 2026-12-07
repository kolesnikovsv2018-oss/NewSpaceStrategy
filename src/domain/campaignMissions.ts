import { z } from 'zod';
import { createSeededRandomStream } from './seededRandom';
import { participantIdSchema, systemIdSchema, type ParticipantId, type SystemId } from './campaign';

export const MAX_CAMPAIGN_MISSION_ID = 1_000_000_000;
export const ANOMALY_MISSION_DURATION = 2;
export const ANOMALY_MISSION_COST = Object.freeze({ credits: 100, minerals: 50 });
export const ANOMALY_REWARD_VERSION = 'anomaly-reward-v1';

export const anomalyRewardPolicySchema = z.enum(['per-participant', 'global-first-claim']);
export type AnomalyRewardPolicy = z.infer<typeof anomalyRewardPolicySchema>;

export const scienceAnomalySchema = z.object({
  id: z.string().min(1).max(128),
  systemId: systemIdSchema,
  rewardVersion: z.literal(ANOMALY_REWARD_VERSION),
  researchReward: z.number().int().min(300).max(800)
}).strict();
export type ScienceAnomaly = z.infer<typeof scienceAnomalySchema>;

export const anomalyMissionSchema = z.object({
  id: z.number().int().min(1).max(MAX_CAMPAIGN_MISSION_ID),
  factionId: participantIdSchema,
  kind: z.literal('anomaly-survey'),
  anomalyId: z.string().min(1).max(128),
  shipId: z.number().int().positive(),
  progress: z.number().int().min(0).max(ANOMALY_MISSION_DURATION - 1)
}).strict();

export const anomalyClaimSchema = z.object({
  rewardId: z.string().min(1).max(128),
  factionId: participantIdSchema,
  missionId: z.number().int().min(1).max(MAX_CAMPAIGN_MISSION_ID),
  completedTurn: z.number().int().positive(),
  researchGranted: z.number().int().min(0).max(800)
}).strict();

export const campaignMissionStateSchema = z.object({
  rewardPolicy: anomalyRewardPolicySchema,
  lastMissionId: z.number().int().min(0).max(MAX_CAMPAIGN_MISSION_ID),
  active: z.array(anomalyMissionSchema).max(8),
  claimedRewards: z.array(anomalyClaimSchema).max(192)
}).strict();
export type CampaignMissionState = z.infer<typeof campaignMissionStateSchema>;

export interface AnomalyWorld {
  id: SystemId;
  ownerId: ParticipantId | null;
}

function compareId(left: { id: string }, right: { id: string }): number {
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

export function createScienceAnomalies(worlds: readonly AnomalyWorld[], seed: number): ScienceAnomaly[] {
  const eligible = worlds.filter(world => world.ownerId === null).slice().sort(compareId);
  if (!eligible.length) return [];
  const random = createSeededRandomStream(seed, 'orion-n19-anomaly-placement-v1');
  for (let index = eligible.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [eligible[index], eligible[swap]] = [eligible[swap], eligible[index]];
  }
  const count = Math.min(24, Math.max(1, Math.floor(eligible.length / 10)));
  return eligible.slice(0, count).map(world => {
    const id = `anomaly-${world.id}`;
    const rewardRandom = createSeededRandomStream(seed, `orion-n19-anomaly-reward-v1:${id}`);
    return scienceAnomalySchema.parse({
      id, systemId: world.id, rewardVersion: ANOMALY_REWARD_VERSION,
      researchReward: 300 + Math.floor(rewardRandom() * 501)
    });
  }).sort(compareId);
}

export function createCampaignMissionState(rewardPolicy: AnomalyRewardPolicy = 'per-participant'): CampaignMissionState {
  return { rewardPolicy: anomalyRewardPolicySchema.parse(rewardPolicy), lastMissionId: 0, active: [], claimedRewards: [] };
}

export function hasClaimedAnomaly(state: CampaignMissionState, anomalyId: string, factionId: ParticipantId,
  policy: AnomalyRewardPolicy): boolean {
  return state.claimedRewards.some(claim => claim.rewardId === anomalyId &&
    (policy === 'global-first-claim' || claim.factionId === factionId));
}

export function anomalyHasActiveMission(state: CampaignMissionState, anomalyId: string, factionId: ParticipantId): boolean {
  return state.active.some(mission => mission.anomalyId === anomalyId && mission.factionId === factionId);
}

export function createAnomalyClaim(rewardId: string, factionId: ParticipantId, missionId: number,
  completedTurn: number, researchGranted: number): z.infer<typeof anomalyClaimSchema> {
  return anomalyClaimSchema.parse({ rewardId, factionId, missionId, completedTurn, researchGranted });
}
