import { expect, it } from 'vitest';
import { conquestSchema, createConquest, executeConquestCommand, getConquestView, type Conquest } from '../src/domain/conquest';
import { getGalaxyDefinition } from '../src/domain/campaign';
import { getActiveParticipant } from '../src/domain/campaignSchedule';
import { getTravelCapabilities, getTravelQuote, getWorldDistance } from '../src/domain/campaignTravel';
import { decodeConquestSave, encodeConquestSave } from '../src/utils/ConquestSaveManager';

function command(state: Conquest, payload: Record<string, unknown>): Conquest {
  const result = executeConquestCommand(state, { ...payload, factionId: getActiveParticipant(state.session.schedule),
    expectedTurn: state.session.schedule.turn });
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.state;
}

function endTurn(state: Conquest): Conquest {
  return command(state, { kind: 'endTurn' });
}

it.each(['per-participant', 'global-first-claim'] as const)(
  'travels to a seeded anomaly, completes once, saves progress and applies %s rewards', policy => {
    let state = createConquest({ mode: 'local' }, undefined, 7, undefined, undefined, policy);
    const snapshot = structuredClone(state.session.galaxy.map);
    const anomaly = state.anomalies[0];
    expect(anomaly.researchReward).toBeGreaterThanOrEqual(300);
    expect(anomaly.researchReward).toBeLessThanOrEqual(800);
    expect(createConquest({ mode: 'local' }, undefined, 7).anomalies).toEqual(state.anomalies);
    expect(state.session.galaxy.map).toEqual(snapshot);

    const ship = state.session.ships.find(item => item.id === 1)!;
    const worlds = getGalaxyDefinition(state.session.galaxy).systems;
    const distance = getWorldDistance(worlds, ship.systemId, anomaly.systemId);
    expect(getTravelQuote(distance, getTravelCapabilities(ship.design.strategicEquipment), ship.fuel).ok).toBe(true);
    state = command(state, { kind: 'sendShip', systemId: ship.systemId, shipId: ship.id,
      destinationId: anomaly.systemId });
    expect(state.session.ships.find(item => item.id === ship.id)?.transit).toBeDefined();
    expect(getConquestView(state, 'player-01').anomalies).toHaveLength(0);
    state = endTurn(state);
    expect(state.session.ships.find(item => item.id === ship.id)?.systemId).toBe(anomaly.systemId);
    state = endTurn(state);

    const turn = state.session.schedule.turn;
    const reserveBefore = state.colonyOutput.reserves['player-01'].research;
    const treasuryBefore = state.session.treasuries['player-01'];
    state = command(state, { kind: 'startAnomalyMission', systemId: anomaly.systemId, shipId: ship.id });
    expect(state.missions.active).toMatchObject([{ id: 1, factionId: 'player-01', progress: 0 }]);
    const paidTreasury = structuredClone(state.session.treasuries['player-01']);
    state = command(state, { kind: 'cancelAnomalyMission', missionId: 1 });
    expect(state.session.treasuries['player-01']).toEqual(paidTreasury);
    expect(state.missions).toMatchObject({ lastMissionId: 1, active: [], claimedRewards: [] });
    state = command(state, { kind: 'startAnomalyMission', systemId: anomaly.systemId, shipId: ship.id });
    expect(state.missions.active).toMatchObject([{ id: 2, factionId: 'player-01', progress: 0 }]);
    expect(state.session.treasuries['player-01']).toEqual({
      credits: treasuryBefore.credits - 200, minerals: treasuryBefore.minerals - 100
    });
    state = endTurn(state);
    expect(state.missions.active[0].progress).toBe(1);
    const savedProgress = decodeConquestSave(encodeConquestSave(state));
    expect(savedProgress).toEqual(state);

    const uninterrupted = endTurn(endTurn(state));
    const resumed = endTurn(endTurn(savedProgress));
    expect(resumed).toEqual(uninterrupted);
    expect(resumed.missions.active).toEqual([]);
    expect(resumed.missions.claimedRewards).toHaveLength(1);
    expect(resumed.missions.claimedRewards[0]).toMatchObject({
      rewardId: anomaly.id, factionId: 'player-01', missionId: 2, completedTurn: turn + 2
    });
    expect(resumed.missions.claimedRewards[0].researchGranted).toBe(anomaly.researchReward);
    expect(resumed.colonyOutput.reserves['player-01'].research)
      .toBe(reserveBefore + anomaly.researchReward);

    const oneRemaining = endTurn(savedProgress);
    const reserveCap = getConquestView(oneRemaining, 'player-01').colonyOutput.reserveCaps.research;
    const workers = oneRemaining.colonyOutput.assignments.sol;
    oneRemaining.colonyOutput.assignments.sol = {
      ...workers, industry: workers.industry + workers.research, research: 0
    };
    oneRemaining.colonyOutput.reserves['player-01'].research = reserveCap - 1;
    const exactlyOne = endTurn(oneRemaining);
    expect(exactlyOne.missions.claimedRewards[0].researchGranted).toBe(1);
    expect(exactlyOne.colonyOutput.reserves['player-01'].research).toBe(reserveCap);

    const alreadyFull = conquestSchema.parse(oneRemaining);
    alreadyFull.colonyOutput.reserves['player-01'].research = reserveCap;
    const zeroRoom = endTurn(alreadyFull);
    expect(zeroRoom.missions.claimedRewards[0].researchGranted).toBe(0);
    expect(zeroRoom.colonyOutput.reserves['player-01'].research).toBe(reserveCap);

    const claimantShip = resumed.session.ships.find(item => item.id === 2)!;
    claimantShip.systemId = anomaly.systemId;
    const opponentTurn = conquestSchema.parse(resumed);
    const secondClaim = executeConquestCommand(opponentTurn, { kind: 'startAnomalyMission',
      factionId: 'player-02', expectedTurn: opponentTurn.session.schedule.turn,
      systemId: anomaly.systemId, shipId: claimantShip.id });
    if (policy === 'global-first-claim') {
      expect(secondClaim).toMatchObject({ ok: false, code: 'ANOMALY_REWARD_CLAIMED' });
    } else {
      expect(secondClaim.ok).toBe(true);
    }
    expect(executeConquestCommand(resumed, { kind: 'endTurn', factionId: 'player-01',
      expectedTurn: turn })).toMatchObject({ ok: false, code: 'STALE_TURN' });
  });

it('keeps anomaly rewards fixed to the seeded scenario and rejects a tampered reward', () => {
  const state = createConquest({ mode: 'local' }, undefined, 51);
  const tampered = structuredClone(state);
  tampered.anomalies[0].researchReward += 1;
  expect(() => conquestSchema.parse(tampered)).toThrow();
  expect(createConquest({ mode: 'local' }, undefined, 52).anomalies).not.toEqual(state.anomalies);
});
