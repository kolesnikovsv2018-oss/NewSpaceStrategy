import { describe, expect, it } from 'vitest';
import {
  advanceDiplomacyRound, acceptDiplomacyProposal, canProposeDiplomacy, computeCultureTransfer,
  createInitialDiplomacyState, getDiplomacyPair, declareDiplomacyWar, declareWarByCapture, declineDiplomacyProposal,
  diplomacyStateSchema, evaluateAgreementScore, getDiplomacyOwnView, grantCoopBonus, hasActiveArmistice,
  proposeDiplomacy, recordDiplomacyContact, shouldAcceptDiplomacyProposal, vetoActive, withdrawDiplomacyProposal,
  DIPLOMACY_PROPOSAL_HISTORY_LIMIT, defaultDiplomacyRules,
  DIPLOMACY_PROPOSAL_ID_LIMIT, DIPLOMACY_TREATY_ID_LIMIT, DIPLOMACY_TREATY_HISTORY_LIMIT,
  type DiplomacyState,
} from '../src/domain/campaignDiplomacy';
import { createConquest, executeConquestCommand, getConquestView, conquestSchema, type Conquest, type ConquestCommand } from '../src/domain/conquest';
import { generateGalaxy } from '../src/domain/galaxyGenerator';
import { createDesign } from '../src/domain/shipDesign';
import { createOperationalState } from '../src/domain/campaignOperations';
import { decodeConquestSave, encodeConquestSave } from '../src/utils/ConquestSaveManager';
import { activeOf } from './fixtures/conquestSides';

const rules = defaultDiplomacyRules;
const richTreasury = { credits: 1000, minerals: 500 };
const poorTreasury = { credits: 10, minerals: 0 };

function ok<T extends { ok: boolean; reason?: string }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error(result.reason ?? 'unexpected failure');
  return result as Extract<T, { ok: true }>;
}

function contactedState(war = false): DiplomacyState {
  const state = createInitialDiplomacyState(['player-01', 'player-02']);
  recordDiplomacyContact(state, 'player-01');
  recordDiplomacyContact(state, 'player-02');
  if (war) ok(declareDiplomacyWar(state, 'player-01', rules));
  return state;
}

describe('campaignDiplomacy state invariants', () => {
  it('starts at peace with neutral counters and empty history', () => {
    const state = createInitialDiplomacyState(['player-01', 'player-02']);
    expect(state).toMatchObject({
      round: 0, war: false, trust: 0,
      reputation: { 'player-01': 100, 'player-02': 100 },
      contact: { 'player-01': null, 'player-02': null },
      veto: { capture: { 'player-01': null, 'player-02': null }, breach: { 'player-01': null, 'player-02': null } },
      nextProposalId: 1, nextTreatyId: 1, nextJournalId: 1,
      proposals: [], treaties: [], journal: [],
    });
    expect(diplomacyStateSchema.parse(state)).toEqual(state);
  });

  it('first contact is one-sided, idempotent and journalled', () => {
    const state = createInitialDiplomacyState(['player-01', 'player-02']);
    expect(state.journal).toHaveLength(0);
    recordDiplomacyContact(state, 'player-01');
    expect(state.contact['player-01']).toBe(0);
    expect(state.contact['player-02']).toBeNull();
    const journalAfterFirst = state.journal.length;
    recordDiplomacyContact(state, 'player-01');
    expect(state.journal).toHaveLength(journalAfterFirst);
    advanceDiplomacyRound(state);
    recordDiplomacyContact(state, 'player-02');
    expect(state.contact['player-02']).toBe(1);
    expect(state.journal.filter(entry => entry.kind === 'contact')).toHaveLength(2);
  });

  it('proposal contact propagates to the recipient who did not see the enemy', () => {
    const state = createInitialDiplomacyState(['player-01', 'player-02']);
    recordDiplomacyContact(state, 'player-01');
    ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    expect(state.contact['player-02']).toBe(0);
    expect(state.journal.some(entry => entry.kind === 'contact' && entry.side === 'player-02')).toBe(true);
  });

  it('state schema rejects double pending proposals per author and war with active treaties', () => {
    const state = contactedState();
    state.proposals.push({ id: 1, author: 'player-01', recipient: 'player-02', kind: 'coop', payload: null, status: 'pending', createdRound: 0, deadlineRound: 4 });
    state.proposals.push({ id: 2, author: 'player-01', recipient: 'player-02', kind: 'exchange', payload: { credits: 10, minerals: 10 }, status: 'pending', createdRound: 0, deadlineRound: 4 });
    expect(diplomacyStateSchema.safeParse(state).success).toBe(false);
    const warm = contactedState(true);
    warm.treaties.push({ id: 1, kind: 'armistice', acceptedRound: 0, expiryRound: 4, coopTurnsLeft: null, coopBonusUsed: null, active: true });
    expect(diplomacyStateSchema.safeParse(warm).success).toBe(false);
  });
});

describe('campaignDiplomacy proposals', () => {
  it('rejects exhausted identifiers and a full set of active treaties before mutation', () => {
    const state = contactedState();
    state.nextProposalId = DIPLOMACY_PROPOSAL_ID_LIMIT + 1;
    const before = structuredClone(state);
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'proposal-id-limit' });
    expect(state).toEqual(before);
    state.nextProposalId = 1;
    const proposal = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    state.nextTreatyId = DIPLOMACY_TREATY_ID_LIMIT + 1;
    const beforeId = structuredClone(state);
    expect(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposal.proposal.id, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'treaty-id-limit' });
    expect(state).toEqual(beforeId);
    state.nextTreatyId = DIPLOMACY_TREATY_HISTORY_LIMIT + 1;
    state.treaties = Array.from({ length: DIPLOMACY_TREATY_HISTORY_LIMIT }, (_, index) => ({
      id: index + 1, kind: 'coop' as const, acceptedRound: 0, expiryRound: null,
      coopTurnsLeft: { 'player-01': 4, 'player-02': 4 }, coopBonusUsed: { 'player-01': 0, 'player-02': 0 }, active: true,
    }));
    const full = structuredClone(state);
    expect(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposal.proposal.id, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'treaty-limit' });
    expect(state).toEqual(full);
  });

  it('propose gates enforce contact, war state and pending limits', () => {
    const state = createInitialDiplomacyState(['player-01', 'player-02']);
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'no-contact' });
    expect(canProposeDiplomacy(state, 'player-01', 'coop', rules)).toMatchObject({ allowed: false, code: 'no-contact' });
    recordDiplomacyContact(state, 'player-01');
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'armistice', payload: null, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'not-at-war' });
    const pending = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    expect(pending.proposal).toMatchObject({ id: 1, author: 'player-01', recipient: 'player-02', kind: 'coop', payload: null, status: 'pending', createdRound: 0, deadlineRound: 4 });
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'exchange', payload: { credits: 10, minerals: 10 }, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'pending-limit' });
    recordDiplomacyContact(state, 'player-02');
    expect(proposeDiplomacy({ state, author: 'player-02', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }).ok).toBe(true);
  });

  it('exchange propose validates payload and treasury without deducting', () => {
    const state = contactedState();
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'exchange', payload: null, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'exchange-empty' });
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'exchange', payload: { credits: 10001, minerals: 0 }, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'exchange-limit' });
    expect(proposeDiplomacy({ state, author: 'player-01', kind: 'exchange', payload: { credits: 50, minerals: 0 }, authorTreasury: poorTreasury, rules }))
      .toMatchObject({ ok: false, code: 'insufficient-treasury' });
    expect(state.proposals).toHaveLength(0);
    expect(richTreasury).toEqual({ credits: 1000, minerals: 500 });
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'exchange', payload: { credits: 100, minerals: 50 }, authorTreasury: richTreasury, rules }));
    expect(proposed.proposal.payload).toEqual({ credits: 100, minerals: 50 });
    expect(richTreasury).toEqual({ credits: 1000, minerals: 500 });
  });

  it('accept/decline/withdraw enforce roles, pending state and expiry', () => {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    const id = proposed.proposal.id;
    expect(acceptDiplomacyProposal({ state, actor: 'player-01', proposalId: id, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'not-recipient' });
    expect(declineDiplomacyProposal(state, 'player-01', id)).toMatchObject({ ok: false, code: 'not-recipient' });
    expect(withdrawDiplomacyProposal(state, 'player-02', id)).toMatchObject({ ok: false, code: 'not-author' });
    expect(declineDiplomacyProposal(state, 'player-02', 99)).toMatchObject({ ok: false, code: 'not-found' });
    expect(ok(withdrawDiplomacyProposal(state, 'player-01', id)).ok).toBe(true);
    expect(state.proposals[0].status).toBe('withdrawn');
    expect(withdrawDiplomacyProposal(state, 'player-01', id)).toMatchObject({ ok: false, code: 'not-pending' });
    const late = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    for (let round = 0; round < rules.proposalDeadlineRounds; round += 1) advanceDiplomacyRound(state);
    // advance автоистекает предложение: статус уже expired, операции отвечают not-pending (гейт статуса раньше срока).
    expect(state.proposals.find(item => item.id === late.proposal.id)?.status).toBe('expired');
    expect(declineDiplomacyProposal(state, 'player-02', late.proposal.id)).toMatchObject({ ok: false, code: 'not-pending' });
    expect(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: late.proposal.id, authorTreasury: richTreasury, rules }))
      .toMatchObject({ ok: false, code: 'not-pending' });
    // Ленивый гейт срока: pending-предложение с наступившим дедлайном истекает при первой операции.
    const stale = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    state.round = stale.proposal.deadlineRound;
    expect(declineDiplomacyProposal(state, 'player-02', stale.proposal.id)).toMatchObject({ ok: false, code: 'expired' });
    expect(state.proposals.find(item => item.id === stale.proposal.id)?.status).toBe('expired');
  });

  it('exchange accept is atomic: fails whole without touching pending state', () => {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'exchange', payload: { credits: 100, minerals: 50 }, authorTreasury: richTreasury, rules }));
    const before = structuredClone(state);
    expect(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: poorTreasury, rules }))
      .toMatchObject({ ok: false, code: 'insufficient-treasury' });
    expect(state).toEqual(before);
    const accepted = ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    expect(accepted.transfer).toEqual({ credits: 100, minerals: 50 });
    expect(accepted.treaty).toBeNull();
    expect(state.proposals[0].status).toBe('accepted');
    expect(state.trust).toBe(rules.trustChanges.exchangeAccepted);
    expect(richTreasury).toEqual({ credits: 1000, minerals: 500 });
  });

  it('armistice acceptance ends the war and schedules expiry', () => {
    const state = contactedState(true);
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'armistice', payload: null, authorTreasury: richTreasury, rules }));
    const accepted = ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    expect(state.war).toBe(false);
    expect(accepted.treaty).toMatchObject({ kind: 'armistice', acceptedRound: 0, expiryRound: rules.armisticeRounds, active: true });
    expect(state.trust).toBe(-50);
    expect(hasActiveArmistice(state)).toBe(true);
  });

  it('coop acceptance creates a fresh treaty with per-side turns and trust gain', () => {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    const accepted = ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    expect(accepted.treaty).toMatchObject({ kind: 'coop', acceptedRound: 0, expiryRound: null, coopTurnsLeft: { 'player-01': 4, 'player-02': 4 }, coopBonusUsed: { 'player-01': 0, 'player-02': 0 }, active: true });
    expect(state.trust).toBe(rules.trustChanges.coopAccepted);
    expect(state.war).toBe(false);
  });
});

describe('campaignDiplomacy war and rounds', () => {
  it('declareDiplomacyWar applies breach costs, veto and deactivates treaties', () => {
    const state = contactedState();
    const coop = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: coop.proposal.id, authorTreasury: richTreasury, rules }));
    expect(state.treaties[0].active).toBe(true);
    ok(declareDiplomacyWar(state, 'player-02', rules));
    expect(state.war).toBe(true);
    expect(state.reputation['player-02']).toBe(75);
    expect(state.trust).toBe(-40);
    expect(state.veto.breach['player-02']).toBe(0);
    expect(state.treaties[0].active).toBe(false);
    expect(state.journal.some(entry => entry.kind === 'breach')).toBe(true);
    expect(state.journal.some(entry => entry.kind === 'coop-ended')).toBe(true);
    expect(declareDiplomacyWar(state, 'player-01', rules)).toMatchObject({ ok: false, code: 'already-at-war' });
  });

  it('declareWarByCapture is a casus belli with its own veto mark and costs', () => {
    const state = contactedState();
    const result = declareWarByCapture(state, 'player-02', rules);
    expect(result).toEqual({ declared: true });
    expect(state.war).toBe(true);
    expect(state.veto.capture['player-02']).toBe(0);
    expect(state.veto.breach['player-02']).toBeNull();
    expect(state.reputation['player-02']).toBe(75);
    expect(state.trust).toBe(-50);
    expect(state.journal.some(entry => entry.kind === 'capture')).toBe(true);
    expect(declareWarByCapture(state, 'player-02', rules)).toEqual({ declared: false });
  });

  it('breach veto window blocks the violator for vetoWindowRounds', () => {
    const state = contactedState(true);
    expect(vetoActive(state, 'player-01', rules)).toBe(true);
    advanceDiplomacyRound(state);
    advanceDiplomacyRound(state);
    advanceDiplomacyRound(state);
    expect(vetoActive(state, 'player-01', rules)).toBe(true);
    advanceDiplomacyRound(state);
    expect(vetoActive(state, 'player-01', rules)).toBe(false);
    expect(vetoActive(state, 'player-02', rules)).toBe(false);
  });

  it('armistice expiry resumes the war exactly once at the deadline round', () => {
    const state = contactedState(true);
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'armistice', payload: null, authorTreasury: richTreasury, rules }));
    ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    expect(state.war).toBe(false);
    expect(state.treaties[0]).toMatchObject({ kind: 'armistice', acceptedRound: 0, expiryRound: rules.armisticeRounds, active: true });
    for (let round = 1; round < rules.armisticeRounds; round += 1) advanceDiplomacyRound(state);
    expect(hasActiveArmistice(state)).toBe(true);
    expect(state.war).toBe(false);
    advanceDiplomacyRound(state);
    expect(state.war).toBe(true);
    expect(hasActiveArmistice(state)).toBe(false);
    expect(state.journal.filter(entry => entry.kind === 'armistice-expired')).toHaveLength(1);
    advanceDiplomacyRound(state);
    expect(state.journal.filter(entry => entry.kind === 'armistice-expired')).toHaveLength(1);
    expect(state.war).toBe(true);
  });

  it('proposal expiry happens at the deadline round and only once', () => {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    for (let round = 1; round < rules.proposalDeadlineRounds; round += 1) advanceDiplomacyRound(state);
    expect(state.proposals.find(item => item.id === proposed.proposal.id)?.status).toBe('pending');
    advanceDiplomacyRound(state);
    expect(state.proposals.find(item => item.id === proposed.proposal.id)?.status).toBe('expired');
    expect(state.journal.filter(entry => entry.kind === 'expired')).toHaveLength(1);
    advanceDiplomacyRound(state);
    expect(state.journal.filter(entry => entry.kind === 'expired')).toHaveLength(1);
  });

  it('history trimming keeps pending proposals and active treaties', () => {
    const state = contactedState();
    for (let cycle = 0; cycle < DIPLOMACY_PROPOSAL_HISTORY_LIMIT + 4; cycle += 1) {
      const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
      ok(withdrawDiplomacyProposal(state, 'player-01', proposed.proposal.id));
    }
    expect(state.proposals.length).toBe(DIPLOMACY_PROPOSAL_HISTORY_LIMIT);
    expect(state.proposals.every(item => item.status !== 'pending')).toBe(true);
  });
});

describe('campaignDiplomacy cooperation and culture', () => {
  function coopTreatyState(): { state: DiplomacyState; treatyId: number } {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    const accepted = ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    return { state, treatyId: accepted.treaty!.id };
  }

  it('coop bonus starts the round after acceptance and spends per-side turns', () => {
    const { state, treatyId } = coopTreatyState();
    expect(state.war).toBe(false);
    expect(grantCoopBonus(state, 'player-01', rules)).toEqual({ bonus: 0 });
    advanceDiplomacyRound(state);
    expect(grantCoopBonus(state, 'player-01', rules)).toEqual({ bonus: 25 });
    expect(grantCoopBonus(state, 'player-02', rules)).toEqual({ bonus: 25 });
    const treaty = state.treaties.find(item => item.id === treatyId)!;
    expect(treaty.coopTurnsLeft).toEqual({ 'player-01': 3, 'player-02': 3 });
    expect(treaty.coopBonusUsed).toEqual({ 'player-01': 25, 'player-02': 25 });
    expect(treaty.active).toBe(true);
  });

  it('coop bonus respects the total cap and disables the treaty when exhausted', () => {
    const { state, treatyId } = coopTreatyState();
    const treaty = state.treaties.find(item => item.id === treatyId)!;
    advanceDiplomacyRound(state);
    treaty.coopBonusUsed = { 'player-01': 90, 'player-02': 0 };
    treaty.coopTurnsLeft = { 'player-01': 2, 'player-02': 4 };
    expect(grantCoopBonus(state, 'player-01', rules)).toEqual({ bonus: 10 });
    expect(treaty.coopBonusUsed['player-01']).toBe(100);
    expect(grantCoopBonus(state, 'player-01', rules)).toEqual({ bonus: 0 });
    expect(treaty.coopTurnsLeft['player-01']).toBe(0);
    treaty.coopTurnsLeft = { 'player-01': 0, 'player-02': 1 };
    expect(grantCoopBonus(state, 'player-02', rules)).toEqual({ bonus: 25 });
    expect(treaty.coopTurnsLeft).toEqual({ 'player-01': 0, 'player-02': 0 });
    expect(treaty.active).toBe(false);
    expect(state.journal.some(entry => entry.kind === 'coop-ended')).toBe(true);
    expect(grantCoopBonus(state, 'player-02', rules)).toEqual({ bonus: 0 });
  });

  it('culture transfer is limited by headroom and culture points', () => {
    expect(computeCultureTransfer(0, 3, rules)).toEqual({ influenceDelta: 3, cultureSpend: 3 });
    expect(computeCultureTransfer(0, 10, rules)).toEqual({ influenceDelta: rules.culture.transferPerOwnTurn, cultureSpend: rules.culture.transferPerOwnTurn });
    expect(computeCultureTransfer(rules.culture.influenceCap - 2, 10, rules)).toEqual({ influenceDelta: 2, cultureSpend: 2 });
    expect(computeCultureTransfer(rules.culture.influenceCap, 10, rules)).toEqual({ influenceDelta: 0, cultureSpend: 0 });
    expect(computeCultureTransfer(0, 0, rules)).toEqual({ influenceDelta: 0, cultureSpend: 0 });
  });

  it('coop bonus is denied in war even with an active treaty', () => {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    advanceDiplomacyRound(state);
    ok(declareDiplomacyWar(state, 'player-02', rules));
    expect(state.war).toBe(true);
    expect(grantCoopBonus(state, 'player-01', rules)).toEqual({ bonus: 0 });
    expect(grantCoopBonus(state, 'player-02', rules)).toEqual({ bonus: 0 });
  });
});

describe('campaignDiplomacy scoring and own view', () => {
  it('agreement score combines reputation, trust, culture and payload benefit', () => {
    const s = rules.score;
    const base = { trust: 0, influence: 0, vetoActive: false, threat: 0, rules };
    const repTerm = Math.min(s.reputationCap, Math.floor((100 - s.reputationOffset) / s.reputationDivisor));
    const coopScore = evaluateAgreementScore({ ...base, reputation: 100, kind: 'coop', payload: null });
    expect(coopScore).toBe(s.coopBase + repTerm + s.coopBase);
    const armisticeScore = evaluateAgreementScore({ ...base, reputation: 100, kind: 'armistice', payload: null, threat: 3 });
    expect(armisticeScore).toBe(s.armisticeBase + repTerm - Math.min(s.threatCap, 3));
    const exchangeScore = evaluateAgreementScore({ ...base, reputation: 100, trust: 8, kind: 'exchange', payload: { credits: 200, minerals: 50 } });
    const benefit = Math.min(s.exchangeBenefitCap, Math.floor(200 / s.exchangeCreditsDivisor) + Math.floor(50 / s.exchangeMineralsDivisor));
    expect(exchangeScore).toBe(repTerm + Math.min(s.trustCap, Math.floor(8 / s.trustDivisor)) + benefit);
  });

  it('shouldAccept enforces veto and kind thresholds', () => {
    const base = { reputation: 100, trust: 0, influence: 0, vetoActive: false, payload: null, threat: 0, rules };
    expect(shouldAcceptDiplomacyProposal({ ...base, kind: 'coop' })).toMatchObject({ acceptable: true });
    expect(shouldAcceptDiplomacyProposal({ ...base, kind: 'armistice' })).toMatchObject({ acceptable: true });
    expect(shouldAcceptDiplomacyProposal({ ...base, kind: 'coop', vetoActive: true })).toMatchObject({ acceptable: false });
    const lowReputation = shouldAcceptDiplomacyProposal({ ...base, reputation: 0, kind: 'coop' });
    const repTerm = Math.max(-rules.score.reputationCap, Math.floor((0 - rules.score.reputationOffset) / rules.score.reputationDivisor));
    expect(lowReputation.acceptable).toBe(repTerm + rules.score.coopBase >= rules.score.acceptThreshold);
  });

  it('own view exposes counters, treaties and pending proposals per side', () => {
    const state = contactedState();
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'coop', payload: null, authorTreasury: richTreasury, rules }));
    const blueView = getDiplomacyOwnView(state, 'player-01', rules, { 'player-01': 0, 'player-02': 0 });
    expect(blueView).toMatchObject({ round: 0, war: false, trust: 0, ownReputation: 100, otherReputation: 100, contacted: true });
    expect(blueView.ownPending?.id).toBe(proposed.proposal.id);
    expect(blueView.incomingPending).toBeNull();
    expect(blueView.rules).toBe(rules);
    const redView = getDiplomacyOwnView(state, 'player-02', rules, { 'player-01': 0, 'player-02': 0 });
    expect(redView.incomingPending?.id).toBe(proposed.proposal.id);
    expect(redView.recentIncoming).toHaveLength(1);
    ok(declineDiplomacyProposal(state, 'player-02', proposed.proposal.id));
    const declinedView = getDiplomacyOwnView(state, 'player-02', rules, { 'player-01': 0, 'player-02': 0 });
    expect(declinedView.incomingPending).toBeNull();
  });

  it('own view reports active treaties and veto state', () => {
    const state = contactedState(true);
    const proposed = ok(proposeDiplomacy({ state, author: 'player-01', kind: 'armistice', payload: null, authorTreasury: richTreasury, rules }));
    ok(acceptDiplomacyProposal({ state, actor: 'player-02', proposalId: proposed.proposal.id, authorTreasury: richTreasury, rules }));
    const view = getDiplomacyOwnView(state, 'player-02', rules, { 'player-01': 0, 'player-02': 0 });
    expect(view.armisticeExpiryRound).toBe(rules.armisticeRounds);
    expect(view.treaties).toHaveLength(1);
    expect(view.otherVetoActive).toBe(true);
    expect(view.journal.some(entry => entry.kind === 'accepted')).toBe(true);
  });
});

describe('conquest integration', () => {
  const relation = (state: Conquest) => getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');

  function threeParticipants(): Conquest {
    const generated = generateGalaxy({ worldCount: 12, participantCount: 3, seed: 41,
      generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4' });
    if (!generated.ok) throw new Error(generated.message);
    return createConquest(undefined, undefined, 41, generated.map);
  }

  function endTurn(state: Conquest): Conquest {
    const faction = activeOf(state);
    const result = executeConquestCommand(state, { kind: 'endTurn', factionId: faction, expectedTurn: state.session.schedule.turn });
    if (!result.ok) throw new Error(result.message);
    return result.state;
  }

  type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
  type CommandFields = DistributiveOmit<ConquestCommand, 'factionId' | 'expectedTurn'>;

  function runCommand(state: Conquest, command: CommandFields): Conquest {
    const full = { ...command, factionId: activeOf(state), expectedTurn: state.session.schedule.turn } as ConquestCommand;
    const result = executeConquestCommand(state, full);
    if (!result.ok) throw new Error(result.message);
    return result.state;
  }

  it('first contact is recorded via visual reveal on endTurn', () => {
    const state = createConquest();
    state.session.ships[1].systemId = state.session.ships[0].systemId;
    expect(relation(state).contact['player-01']).toBeNull();
    const after = endTurn(state);
    expect(relation(after).contact['player-01']).not.toBeNull();
    expect(relation(after).contact['player-02']).not.toBeNull();
    expect(relation(after).journal.filter(entry => entry.kind === 'contact')).toHaveLength(2);
  });

  it('coop treaty grants the research bonus after the accepted round via endTurn', () => {
    const state0 = createConquest();
    recordDiplomacyContact(relation(state0), 'player-01');
    recordDiplomacyContact(relation(state0), 'player-02');
    let state = endTurn(state0);
    state = endTurn(state);
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: activeOf(state) === 'player-01' ? 'player-02' : 'player-01', offerKind: 'coop', payload: null });
    const proposalId = relation(state).proposals[relation(state).proposals.length - 1].id;
    state = endTurn(state);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: activeOf(state) === 'player-01' ? 'player-02' : 'player-01', proposalId });
    expect(relation(state).war).toBe(false);
    expect(relation(state).treaties).toHaveLength(1);
    expect(relation(state).treaties[0].coopBonusUsed).toEqual({ 'player-01': 0, 'player-02': 0 });
    state = endTurn(state);
    expect(relation(state).treaties[0].coopBonusUsed).toEqual({ 'player-01': 0, 'player-02': 0 });
    state = endTurn(state);
    expect(relation(state).treaties[0].coopBonusUsed).toEqual({ 'player-01': rules.coop.bonusPerOwnTurn, 'player-02': 0 });
    expect(relation(state).treaties[0].coopTurnsLeft).toEqual({ 'player-01': rules.coop.ownTurnsLimit - 1, 'player-02': rules.coop.ownTurnsLimit });
    state = endTurn(state);
    expect(relation(state).treaties[0].coopBonusUsed).toEqual({ 'player-01': rules.coop.bonusPerOwnTurn, 'player-02': rules.coop.bonusPerOwnTurn });
    expect(relation(state).treaties[0].coopTurnsLeft).toEqual({ 'player-01': rules.coop.ownTurnsLimit - 1, 'player-02': rules.coop.ownTurnsLimit - 1 });
  });

  it('consumes the own-turn treaty allowance without producing science when a participant has no colonies', () => {
    let state = threeParticipants();
    const pair = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');
    recordDiplomacyContact(pair, 'player-01');
    recordDiplomacyContact(pair, 'player-02');
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: 'player-02', offerKind: 'coop', payload: null });
    const proposalId = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02').proposals[0].id;
    state = endTurn(state);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: 'player-01', proposalId });
    state = endTurn(endTurn(state));

    for (const world of state.session.galaxy.systems) if (world.ownerId === 'player-01') {
      world.ownerId = null;
      world.exploredBy = world.exploredBy.filter(participantId => participantId !== 'player-01');
      state.colonyOutput.assignments[world.id] = { industry: 0, research: 0, culture: 0 };
    }
    expect(state.session.ships.some(ship => ship.factionId === 'player-01')).toBe(true);
    conquestSchema.parse(state);
    const researchBefore = structuredClone(state.research['player-01']);
    const reserveBefore = state.colonyOutput.reserves['player-01'].research;

    const result = executeConquestCommand(state, {
      kind: 'endTurn', factionId: 'player-01', expectedTurn: state.session.schedule.turn
    });
    if (!result.ok) throw new Error(result.message);

    const treaty = getDiplomacyPair(result.state.diplomacy, 'player-01', 'player-02').treaties[0];
    expect(treaty.coopBonusUsed?.['player-01']).toBe(rules.coop.bonusPerOwnTurn);
    expect(treaty.coopTurnsLeft?.['player-01']).toBe(rules.coop.ownTurnsLimit - 1);
    expect(result.state.research['player-01']).toEqual(researchBefore);
    expect(result.state.colonyOutput.reserves['player-01'].research).toBe(reserveBefore);
  });

  it('active armistice blocks battles and its expiry resumes the war', () => {
    const state0 = createConquest();
    state0.session.ships[1].systemId = state0.session.ships[0].systemId;
    recordDiplomacyContact(relation(state0), 'player-01');
    recordDiplomacyContact(relation(state0), 'player-02');
    let state = endTurn(state0);
    state = endTurn(state);
    state = runCommand(state, { kind: 'declareWar', counterpart: activeOf(state) === 'player-01' ? 'player-02' : 'player-01' });
    expect(relation(state).war).toBe(true);
    state = endTurn(state);
    const battlesInWar = state.battles.length;
    expect(battlesInWar).toBeGreaterThan(0);
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: activeOf(state) === 'player-01' ? 'player-02' : 'player-01', offerKind: 'armistice', payload: null });
    const proposalId = relation(state).proposals[relation(state).proposals.length - 1].id;
    state = endTurn(state);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: activeOf(state) === 'player-01' ? 'player-02' : 'player-01', proposalId });
    expect(relation(state).war).toBe(false);
    expect(hasActiveArmistice(relation(state))).toBe(true);
    const battlesBefore = state.battles.length;
    for (let turn = 0; turn < 8; turn += 1) state = endTurn(state);
    expect(state.battles.length).toBe(battlesBefore);
    expect(relation(state).war).toBe(true);
    state = endTurn(state);
    expect(state.battles.length).toBeGreaterThan(battlesBefore);
  });

  it('diplomacy state survives the save round-trip deterministically', () => {
    const state0 = createConquest();
    recordDiplomacyContact(relation(state0), 'player-01');
    recordDiplomacyContact(relation(state0), 'player-02');
    let state = endTurn(state0);
    state = runCommand(state, { kind: 'declareWar', counterpart: activeOf(state) === 'player-01' ? 'player-02' : 'player-01' });
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: activeOf(state) === 'player-01' ? 'player-02' : 'player-01', offerKind: 'armistice', payload: null });
    const proposalId = relation(state).proposals[relation(state).proposals.length - 1].id;
    state = endTurn(state);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: activeOf(state) === 'player-01' ? 'player-02' : 'player-01', proposalId });
    const before = encodeConquestSave(state);
    const restored = decodeConquestSave(before);
    expect(relation(restored)).toEqual(relation(state));
    expect(encodeConquestSave(decodeConquestSave(before))).toBe(before);
  });

  it('shows an uncontacted war without disclosing the other side’s diplomacy counters', () => {
    let state = threeParticipants();
    state = runCommand(state, { kind: 'declareWar', counterpart: 'player-03' });
    const view = getConquestView(state, 'player-01');
    expect(view.uncontactedWars).toEqual(['player-03']);
    expect(view.diplomacy).toEqual([]);
    expect(getConquestView(state, 'player-03').uncontactedWars).toEqual(['player-01']);
    expect(getConquestView(state, 'player-02').uncontactedWars).toEqual([]);
  });

  it('rejects duplicate participants in a pair without throwing from safeParse', () => {
    const state = threeParticipants();
    getDiplomacyPair(state.diplomacy, 'player-01', 'player-02').participants = ['player-01', 'player-01'];
    expect(conquestSchema.safeParse(state).success).toBe(false);
    expect(executeConquestCommand(state, { kind: 'endTurn', factionId: 'player-01', expectedTurn: 1 }))
      .toMatchObject({ ok: false, code: 'INVALID_STATE' });
  });

  it('keeps simultaneous pair-local proposals, exchange and war independent across a three-player round', () => {
    let state = threeParticipants();
    const firstSecond = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');
    const firstThird = getDiplomacyPair(state.diplomacy, 'player-01', 'player-03');
    recordDiplomacyContact(firstSecond, 'player-01');
    recordDiplomacyContact(firstThird, 'player-01');
    expect(getConquestView(state, 'player-02').diplomacy).toEqual([]);
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: 'player-02', offerKind: 'exchange',
      payload: { credits: 10, minerals: 5 } });
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: 'player-03', offerKind: 'coop', payload: null });
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-02').proposals[0].id).toBe(1);
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03').proposals[0].id).toBe(1);
    expect(getConquestView(state, 'player-02').diplomacy.map(pair => pair.counterpart)).toEqual(['player-01']);
    state = endTurn(state);
    const before = structuredClone(state);
    const command = { kind: 'acceptDiplomacy', factionId: 'player-02', expectedTurn: 2,
      counterpart: 'player-01', proposalId: 1 } as const;
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: 'player-01', proposalId: 1 });
    expect(state.session.treasuries['player-01'].credits).toBe(before.session.treasuries['player-01'].credits - 10);
    expect(state.session.treasuries['player-02'].minerals).toBe(before.session.treasuries['player-02'].minerals + 5);
    expect(executeConquestCommand(state, command).ok).toBe(false);
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03').proposals[0].status).toBe('pending');
    state = endTurn(state);
    expect(state.diplomacy.round).toBe(0);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: 'player-01', proposalId: 1 });
    state = endTurn(state);
    expect(state.diplomacy.round).toBe(1);
    state = runCommand(state, { kind: 'declareWar', counterpart: 'player-02' });
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-02').war).toBe(true);
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03').treaties[0].active).toBe(true);
    expect(decodeConquestSave(encodeConquestSave(state))).toEqual(state);
  });

  it('adds bonuses per treaty and expires pending proposals only at the end of the full round', () => {
    let state = threeParticipants();
    for (const other of ['player-02', 'player-03'] as const) {
      recordDiplomacyContact(getDiplomacyPair(state.diplomacy, 'player-01', other), 'player-01');
      state = runCommand(state, { kind: 'proposeDiplomacy', recipient: other, offerKind: 'coop', payload: null });
    }
    state = endTurn(state);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: 'player-01', proposalId: 1 });
    state = endTurn(state);
    state = runCommand(state, { kind: 'acceptDiplomacy', counterpart: 'player-01', proposalId: 1 });
    state = endTurn(state);
    const withoutBonuses = structuredClone(state);
    for (const pair of Object.values(withoutBonuses.diplomacy.pairs)) {
      for (const treaty of pair.treaties) treaty.active = false;
    }
    const control = endTurn(withoutBonuses);
    state = endTurn(state);
    expect(state.colonyOutput.reserves['player-01'].research - control.colonyOutput.reserves['player-01'].research).toBe(50);
    for (const other of ['player-02', 'player-03'] as const) {
      expect(getDiplomacyPair(state.diplomacy, 'player-01', other).treaties[0].coopBonusUsed?.['player-01']).toBe(25);
    }
    state = endTurn(state);
    recordDiplomacyContact(getDiplomacyPair(state.diplomacy, 'player-02', 'player-03'), 'player-03');
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: 'player-02', offerKind: 'coop', payload: null });
    const deadline = getDiplomacyPair(state.diplomacy, 'player-02', 'player-03').proposals[0].deadlineRound;
    while (state.diplomacy.round < deadline - 1) state = endTurn(state);
    while (activeOf(state) !== 'player-03') state = endTurn(state);
    expect(getDiplomacyPair(state.diplomacy, 'player-02', 'player-03').proposals[0].status).toBe('pending');
    state = endTurn(state);
    expect(state.diplomacy.round).toBe(deadline);
    expect(getDiplomacyPair(state.diplomacy, 'player-02', 'player-03').proposals[0].status).toBe('expired');
  });

  it('rejects recipient treasury overflow without changing either pair or treasury', () => {
    let state = threeParticipants();
    recordDiplomacyContact(getDiplomacyPair(state.diplomacy, 'player-01', 'player-02'), 'player-01');
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: 'player-02', offerKind: 'exchange',
      payload: { credits: 10, minerals: 5 } });
    state = endTurn(state);
    state.session.treasuries['player-02'].credits = 1_000_000_000;
    const before = structuredClone(state);
    const result = executeConquestCommand(state, { kind: 'acceptDiplomacy', factionId: 'player-02',
      expectedTurn: state.session.schedule.turn, counterpart: 'player-01', proposalId: 1 });
    expect(result).toMatchObject({ ok: false, code: 'DIPLOMACY_TREASURY_LIMIT' });
    expect(state).toEqual(before);
  });

  it('expires a proposal when the eliminated final participant is skipped', () => {
    let state = threeParticipants();
    recordDiplomacyContact(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03'), 'player-01');
    state = runCommand(state, { kind: 'proposeDiplomacy', recipient: 'player-03', offerKind: 'coop', payload: null });
    state.session.ships = state.session.ships.filter(ship => ship.factionId !== 'player-03');
    state.operations = Object.fromEntries(state.session.ships.map(ship => [String(ship.id), state.operations[String(ship.id)]]));
    for (const system of state.session.galaxy.systems.filter(item => item.ownerId === 'player-03')) {
      system.ownerId = null;
      state.colonyOutput.assignments[system.id] = { industry: 0, research: 0, culture: 0 };
    }
    state = conquestSchema.parse(state);
    for (let round = 0; round < 4; round++) {
      state = endTurn(state);
      expect(state.diplomacy.round).toBe(round);
      state = endTurn(state);
      expect(state.diplomacy.round).toBe(round + 1);
    }
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03').proposals[0].status).toBe('expired');
  });

  it('lets the first scheduled armed claimant capture alongside an armistice partner', () => {
    let state = threeParticipants();
    const world = state.session.galaxy.map!.participants[2].homeWorldId;
    const design = createDesign('fighter', true);
    state.session.ships = [
      { id: 1, factionId: 'player-01', systemId: world, fuel: 3000, design },
      { id: 2, factionId: 'player-02', systemId: world, fuel: 3000, design },
    ];
    state.operations = { '1': createOperationalState(design), '2': createOperationalState(design) };
    const pair = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');
    recordDiplomacyContact(pair, 'player-01');
    ok(declareDiplomacyWar(pair, 'player-01', rules));
    const proposal = ok(proposeDiplomacy({ state: pair, author: 'player-01', kind: 'armistice',
      payload: null, authorTreasury: richTreasury, rules }));
    ok(acceptDiplomacyProposal({ state: pair, actor: 'player-02', proposalId: proposal.proposal.id,
      authorTreasury: richTreasury, rules }));
    state = endTurn(state);
    expect(state.session.galaxy.systems.find(system => system.id === world)?.ownerId).toBe('player-01');
    expect(state.battles).toHaveLength(0);
    expect(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03').war).toBe(true);
    expect(hasActiveArmistice(getDiplomacyPair(state.diplomacy, 'player-01', 'player-02'))).toBe(true);
  });

  it('runs only unprotected pairs through real timeout battles and leaves the colony unchanged', () => {
    let state = threeParticipants();
    const world = state.session.galaxy.map!.participants[2].homeWorldId;
    const design = createDesign('fighter', true);
    design.slots.find(slot => slot.id === 'beam_1')!.component = null;
    state.session.ships = (['player-01', 'player-02', 'player-03'] as const).map((factionId, index) =>
      ({ id: index + 1, factionId, systemId: world, fuel: 3000, design }));
    state.operations = Object.fromEntries(state.session.ships.map(ship => [String(ship.id), createOperationalState(design)]));
    const pair = getDiplomacyPair(state.diplomacy, 'player-01', 'player-02');
    recordDiplomacyContact(pair, 'player-01');
    ok(declareDiplomacyWar(pair, 'player-01', rules));
    const proposal = ok(proposeDiplomacy({ state: pair, author: 'player-01', kind: 'armistice',
      payload: null, authorTreasury: richTreasury, rules }));
    ok(acceptDiplomacyProposal({ state: pair, actor: 'player-02', proposalId: proposal.proposal.id,
      authorTreasury: richTreasury, rules }));
    state = endTurn(state);
    expect(state.battles.map(battle => battle.participants.map(ship => ship.factionId))).toEqual([
      ['player-01', 'player-03'], ['player-02', 'player-03']
    ]);
    expect(state.battles.every(battle => battle.timedOut && battle.winner === null)).toBe(true);
    expect(state.session.galaxy.systems.find(system => system.id === world)?.ownerId).toBe('player-03');
  });
});
