import { z } from 'zod';
import { createConquest, conquestSchema, executeConquestAction, getConquestOutcome, getConquestView,
  type Conquest, type ConquestCommand, type ConquestErrorCode } from '../domain/conquest';
import { buildConquestDesigns, planConquestAction } from '../domain/conquestAi';
import { generateGalaxy } from '../domain/galaxyGenerator';
import { GALAXY_GENERATOR_VERSION, GALAXY_PROFILE_ID, MAX_PARTICIPANTS, validateGalaxyMap, type GalaxyMap } from '../domain/galaxyMap';
import { getGalaxyDefinition, type ParticipantId } from '../domain/campaign';
import { getActiveParticipant } from '../domain/campaignSchedule';
import { createOperationalState } from '../domain/campaignOperations';
import { getColonyProductionQuote } from '../domain/campaignOutput';
import { CONQUEST_RULES_VERSION, CONQUEST_SAVE_VERSION, decodeConquestSave, encodeConquestSave } from '../utils/ConquestSaveManager';
import { calculateShipStats } from '../domain/shipDesign';
import { getTravelCapabilities } from '../domain/campaignTravel';
import { MAX_CAMPAIGN_SHIPS } from '../domain/campaignShips';
import { CONQUEST_CONTROL_MAP_LAYOUTS, createConquestControlMap } from './conquestControlMaps';

export const BASELINE_VERSION = 15;
export const BASELINE_TRACE_VERSION = 2;
export const BASELINE_OWN_ENDS_PER_PARTICIPANT = 100;
export const BASELINE_SEEDS = [
  { mapSeed: 41, campaignSeed: 101 },
  { mapSeed: 12345, campaignSeed: 67890 },
  { mapSeed: 98765, campaignSeed: 43210 }
] as const;
export const baselineStrategySchema = z.enum(['current-ai', 'research-first', 'production-first', 'culture-first']);
const BASELINE_MATRIX_SCHEDULES = ['current-ai', 'research-first', 'production-first'] as const;
const inputSchema = z.object({
  id: z.string().min(1).max(100),
  worldCount: z.number().int().min(6).max(256),
  participantCount: z.number().int().min(2).max(MAX_PARTICIPANTS).default(2),
  mapSeed: z.number().int().min(1).max(0xffffffff),
  campaignSeed: z.number().int().min(1).max(0xffffffff),
  mirrored: z.boolean(),
  schedule: baselineStrategySchema,
  controlMap: z.enum(['generated', ...CONQUEST_CONTROL_MAP_LAYOUTS]).default('generated'),
  kind: z.enum(['paid', 'symmetric-boundary', 'supply-boundary']),
  maxTurns: z.number().int().min(1).max(800)
}).strict().superRefine((input, ctx) => {
  if (input.worldCount < input.participantCount * 3) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['worldCount'], message: 'Недостаточно миров для участников' });
  }
  if (input.maxTurns > input.participantCount * BASELINE_OWN_ENDS_PER_PARTICIPANT) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['maxTurns'], message: 'Горизонт превышает лимит собственных ходов' });
  }
  if (input.controlMap !== 'generated' && input.worldCount !== input.participantCount * 3) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['worldCount'],
      message: 'Ручная контрольная карта должна содержать только дома и гарантированные стартовые цели' });
  }
});
export const baselineInputSchema = inputSchema;
export type BaselineInput = z.infer<typeof inputSchema>;
export type TurnMetric = { status: 'measured'; turn: number } |
  { status: 'timeout'; throughTurn: number } |
  { status: 'unavailable'; reason: 'not-observed-before-stop' };
export interface ParticipantMetrics {
  firstResearch: TurnMetric;
  firstResearchCompleted: TurnMetric;
  firstColony: TurnMetric;
  firstOrder: TurnMetric;
  firstRelease: TurnMetric;
  firstShip: TurnMetric;
  firstEncounter: TurnMetric;
  gross: { credits: number; minerals: number };
  productionPoints: number;
  researchPoints: number;
  researchSpent: number;
  researchOverflow: number;
  researchReserve: number;
  researchProgress: number;
  culturePoints: number;
  spent: Record<string, { credits: number; minerals: number }>;
  released: number;
  losses: number;
  ownEnds: number;
}
export interface CommandRecord {
  command: ConquestCommand;
  result: 'accepted' | 'rejected' | 'rolled-back';
  message?: string;
  executorCode?: ConquestErrorCode;
  endTurnObservations?: string[];
}
export interface BaselineRun {
  input: BaselineInput;
  versions: { baseline: 15; save: typeof CONQUEST_SAVE_VERSION; rules: typeof CONQUEST_RULES_VERSION;
    battlePolicy: Conquest['battlePolicy']; tree: number; tacticalRules: 'design-combat-v1' };
  map: GalaxyMap;
  participantOrder: ParticipantId[];
  referenceParticipant: ParticipantId;
  controllers: 'diagnostic-all-ai-command-runner';
  status: 'completed' | 'timeout' | 'executor-error';
  outcome: ReturnType<typeof getConquestOutcome>;
  turnsExecuted: number;
  commands: CommandRecord[];
  metrics: Record<ParticipantId, ParticipantMetrics>;
  battleTimeouts: number;
  battles: Conquest['battles'];
  population: Record<ParticipantId, { total: number; capacity: number }>;
  finalState: Conquest;
  checkpoint: { turnsExecuted: number; json: string } | null;
}

function tracePosition(state: Conquest) {
  return {
    worlds: state.session.galaxy.systems.map(world => ({
      id: world.id, ownerId: world.ownerId, environment: state.environment[world.id],
      population: state.population[world.id] ? { ...state.population[world.id] } : null,
      workers: state.colonyOutput.assignments[world.id] ? { ...state.colonyOutput.assignments[world.id] } : null
    })),
    participants: state.session.schedule.order.map(participantId => {
      const participant = state.participants.find(entry => entry.id === participantId)!;
      const view = getConquestView(state, participantId);
      return { participantId, name: participant.name, color: participant.color,
        eliminated: !state.session.galaxy.systems.some(world => world.ownerId === participantId) &&
          !state.session.ships.some(ship => ship.factionId === participantId),
        treasury: { ...view.treasury }, budget: structuredClone(view.economyForecast),
        research: structuredClone(view.research), reserves: { ...view.colonyOutput.reserves },
        knowledge: { known: [...view.knownSystems], habitable: [...view.knownHabitableSystems],
          surveys: { ...view.environmentKnowledge },
          visible: view.galaxy.systems.filter(world => world.visibility === 'explored').map(world => world.id),
          enemies: structuredClone(view.enemies), colonization: structuredClone(view.colonization) },
        orders: view.production.orders.map(order => ({ id: order.id, systemId: order.systemId,
          designId: order.design.id, hullId: order.design.hullId, cost: { ...order.cost },
          progress: order.productionProgress, required: order.productionCost })),
        completed: view.production.completed.map(order => ({ id: order.id, systemId: order.systemId,
          designId: order.design.id, hullId: order.design.hullId })),
        projects: view.workProjects.map(project => ({ id: project.id, kind: project.kind,
          systemId: project.systemId, progress: project.productionProgress, required: project.productionCost }))
      };
    }),
    ships: state.session.ships.map(ship => {
      const stats = calculateShipStats(ship.design);
      return { id: ship.id, participantId: ship.factionId, systemId: ship.systemId,
        transit: ship.transit ? { ...ship.transit } : null, fuel: ship.fuel,
        capabilities: getTravelCapabilities(ship.design.strategicEquipment),
        designId: ship.design.id, hullId: ship.design.hullId,
        operational: structuredClone(state.operations[String(ship.id)]),
        tactical: { hull: stats.hitPoints, shield: stats.shield, regen: stats.shieldRegen,
          armor: stats.armor, power: stats.powerGeneration, energy: stats.energyCapacity,
          movementPower: stats.movementPower, speed: stats.speed, thrust: stats.thrust, mass: stats.mass,
          weapons: stats.weapons.map(weapon => ({ slotId: weapon.slotId, kind: weapon.definition.kind,
            range: weapon.definition.range, damage: weapon.definition.damage, rate: weapon.definition.fireRate,
            energyPerShot: weapon.energyPerShot,
            ammunition: weapon.definition.kind === 'projectile' ? weapon.definition.ammoCapacity : null })) }
      };
    }),
    counters: { order: state.session.production.lastOrderId, battle: state.lastBattleId }
  };
}

function traceWindow(before: Conquest, after: Conquest, commands: CommandRecord[], turnsExecuted: number) {
  return { turnsExecuted, turn: before.session.schedule.turn, commands: structuredClone(commands),
    ownershipChanges: after.session.galaxy.systems.flatMap(world => {
      const previous = before.session.galaxy.systems.find(item => item.id === world.id)!;
      return previous.ownerId === world.ownerId ? [] : [{ systemId: world.id, from: previous.ownerId, to: world.ownerId }];
    }),
    battles: structuredClone(after.battles.filter(battle => battle.id > before.lastBattleId)),
    position: tracePosition(after) };
}

export type BaselineWindowTrace = ReturnType<typeof traceWindow>;
export interface BaselineDiagnostics {
  onWindow: (window: BaselineWindowTrace, checkpointJson?: string) => void;
  checkpointAt?: number;
}

export function baselineMatrix(): BaselineInput[] {
  const matrix: BaselineInput[] = [];
  for (const seeds of BASELINE_SEEDS) for (const worldCount of [6, 40, 256] as const) {
    for (const schedule of BASELINE_MATRIX_SCHEDULES) for (const mirrored of [false, true]) {
      matrix.push({ id: `${worldCount}-${seeds.mapSeed}-${schedule}-${mirrored ? 'mirror' : 'direct'}`,
        ...seeds, worldCount, participantCount: 2, mirrored, schedule, controlMap: 'generated',
        kind: 'paid', maxTurns: 200 });
    }
  }
  for (const kind of ['symmetric-boundary', 'supply-boundary'] as const) for (const mirrored of [false, true]) {
    matrix.push({ id: `${kind}-${mirrored ? 'mirror' : 'direct'}`, ...BASELINE_SEEDS[0],
      worldCount: 6, participantCount: 2, mirrored, schedule: 'current-ai', controlMap: 'generated',
      kind, maxTurns: 8 });
  }
  return matrix;
}

export function multiFactionBaselineMatrix(): BaselineInput[] {
  return ([3, MAX_PARTICIPANTS] as const).flatMap(participantCount => [false, true].map(mirrored => ({
    id: `p${participantCount}-40-${BASELINE_SEEDS[0].mapSeed}-${mirrored ? 'mirror' : 'direct'}`,
    ...BASELINE_SEEDS[0], worldCount: 40 as const, participantCount, mirrored,
    schedule: 'current-ai' as const, controlMap: 'generated' as const, kind: 'paid' as const,
    maxTurns: participantCount * BASELINE_OWN_ENDS_PER_PARTICIPANT
  })));
}

export function integratedAcceptanceMatrix(): BaselineInput[] {
  const strategies = baselineStrategySchema.options;
  const manualMaps = CONQUEST_CONTROL_MAP_LAYOUTS;
  const runs: BaselineInput[] = [];
  manualMaps.forEach((controlMap, mapIndex) => {
    const seeds = BASELINE_SEEDS[mapIndex];
    for (const schedule of strategies) for (const mirrored of [false, true]) {
      runs.push({
        id: `n20-${controlMap}-${schedule}-${mirrored ? 'mirror' : 'direct'}`,
        ...seeds, worldCount: 6, participantCount: 2, mirrored, schedule, controlMap,
        kind: 'paid', maxTurns: 20
      });
    }
  });
  for (const input of multiFactionBaselineMatrix()) {
    runs.push({ ...input, id: `n20-${input.id}`, maxTurns: input.participantCount * 4 });
  }
  return runs;
}

export function createBaselineStart(input: BaselineInput): {
  state: Conquest; map: GalaxyMap; referenceParticipant: ParticipantId
} {
  const options = inputSchema.parse(input);
  let map: GalaxyMap;
  if (options.controlMap === 'generated') {
    const generated = generateGalaxy({ worldCount: options.worldCount, participantCount: options.participantCount,
      seed: options.mapSeed, generatorVersion: GALAXY_GENERATOR_VERSION, profileId: GALAXY_PROFILE_ID });
    if (!generated.ok) throw new Error(generated.message);
    map = generated.map;
  } else {
    map = createConquestControlMap({ participantCount: options.participantCount,
      seed: options.mapSeed, layout: options.controlMap });
  }
  const referenceHomeWorldId = map.participants[0].homeWorldId;
  if (options.mirrored) {
    const participants = map.participants;
    const ids = participants.map(participant => participant.id);
    const reverse = new Map(ids.map((id, index) => [id, ids[ids.length - index - 1]]));
    const homes = new Map(participants.map(participant => [participant.id, participant.homeWorldId]));
    const checked = validateGalaxyMap({ ...map,
      participants: participants.map(participant => ({ ...participant,
        homeWorldId: homes.get(reverse.get(participant.id)!)! })),
      worlds: map.worlds.map(world => ({ ...world,
        ownerId: world.ownerId === null ? null : reverse.get(world.ownerId)! })) });
    if (!checked.ok) throw new Error(checked.message);
    map = checked.map;
  }
  const state = createConquest({ mode: 'local' }, undefined, options.campaignSeed, map);
  if (options.kind !== 'paid') {
    state.session.ships = [];
    state.operations = {};
    state.session.production.lastOrderId = 0;
    const systemId = getGalaxyDefinition(state.session.galaxy).systems.find(system =>
      system.habitable && !state.session.galaxy.systems.find(item => item.id === system.id)?.ownerId)!.id;
    const count = options.kind === 'supply-boundary' ? MAX_CAMPAIGN_SHIPS : 1;
    for (const participantId of state.session.schedule.order) {
      state.research[participantId].completed = state.researchTree.nodes.map(node => node.id);
      state.researchJournal[participantId] = Object.fromEntries(state.research[participantId].completed.map(id => [id, 1]));
      const candidates = buildConquestDesigns(state.research[participantId], state.researchTree);
      const design = structuredClone(options.kind === 'supply-boundary'
        ? candidates.find(candidate => candidate.hullId === 'corvette' &&
          candidate.slots.some(slot => slot.component?.kind === 'projectile'))!
        : candidates.find(candidate => candidate.hullId === 'fighter')!);
      if (!design) throw new Error('Нет проекта для boundary-матрицы');
      if (options.kind === 'supply-boundary') {
        for (const slot of design.slots) if (slot.component?.kind === 'beam') slot.component = null;
        state.session.treasuries[participantId] = { credits: 0, minerals: 0 };
      }
      for (let index = 0; index < count; index++) {
        const id = state.session.ships.length + 1;
        state.session.ships.push({ id, factionId: participantId, systemId, design: structuredClone(design),
          fuel: options.kind === 'supply-boundary' ? 0 : 3000 });
        const operation = createOperationalState(design);
        if (options.kind === 'supply-boundary') operation.ammunition.forEach(weapon => { weapon.amount = 0; });
        state.operations[String(id)] = operation;
      }
    }
    state.session.production.lastOrderId = state.session.ships.length;
  }
  const checkedState = conquestSchema.parse(state);
  const referenceParticipant = map.worlds.find(world => world.id === referenceHomeWorldId)?.ownerId;
  if (!referenceParticipant) throw new Error('Не найден участник исходной опорной позиции');
  return { state: checkedState, map, referenceParticipant };
}

function participantMetrics(): ParticipantMetrics {
  const missing = (): TurnMetric => ({ status: 'unavailable', reason: 'not-observed-before-stop' });
  return { firstResearch: missing(), firstResearchCompleted: missing(), firstColony: missing(),
    firstOrder: missing(), firstRelease: missing(), firstShip: missing(), firstEncounter: missing(),
    gross: { credits: 0, minerals: 0 }, productionPoints: 0, researchPoints: 0, culturePoints: 0,
    researchSpent: 0, researchOverflow: 0, researchReserve: 0, researchProgress: 0,
    spent: {}, released: 0, losses: 0, ownEnds: 0 };
}

function isParticipantEliminated(state: Conquest, participantId: ParticipantId): boolean {
  return !state.session.galaxy.systems.some(world => world.ownerId === participantId) &&
    !state.session.ships.some(ship => ship.factionId === participantId);
}

function priorOwnEnds(state: Conquest): Record<ParticipantId, number> {
  const { order, activeIndex, round } = state.session.schedule;
  return Object.fromEntries(order.map((participantId, index) => [
    participantId, isParticipantEliminated(state, participantId) ? 0 :
      Math.max(0, round - 1 + (index < activeIndex ? 1 : 0))
  ]));
}

function commandFor(state: Conquest, input: BaselineInput, referenceParticipant: ParticipantId): ConquestCommand {
  const participantId = getActiveParticipant(state.session.schedule);
  const view = getConquestView(state, participantId);
  const fields = { factionId: participantId, expectedTurn: view.turn };
  if (input.kind !== 'paid') return { ...fields, kind: 'endTurn' };
  if (participantId !== referenceParticipant || input.schedule === 'current-ai') return planConquestAction(view);
  if (input.schedule === 'culture-first') {
    const targetWorkers = (workers: { industry: number; research: number; culture: number }) => {
      const population = workers.industry + workers.research + workers.culture;
      const culture = population ? Math.max(1, Math.floor(population / 2)) : 0;
      const research = view.research.completed.length < view.researchTree.nodes.length
        ? Math.min(population - culture, 1) : 0;
      return { industry: population - culture - research, research, culture };
    };
    const colony = view.population.slice().sort((left, right) =>
      left.systemId < right.systemId ? -1 : left.systemId > right.systemId ? 1 : 0).find(item => {
      const workforce = view.colonyOutput.assignments[item.systemId];
      const target = targetWorkers(workforce);
      return workforce.culture !== target.culture || workforce.research !== target.research ||
        workforce.industry !== target.industry;
    });
    if (colony) {
      return { kind: 'assignWorkers', factionId: participantId, expectedTurn: view.turn,
        systemId: colony.systemId, workers: targetWorkers(view.colonyOutput.assignments[colony.systemId]) };
    }
    return planConquestAction(view);
  }
  const normal = planConquestAction(view);
  if (input.schedule === 'research-first' && view.research.completed.length < view.researchTree.nodes.length) {
    return normal.kind === 'enqueueProduction'
      ? { kind: 'endTurn', factionId: participantId, expectedTurn: view.turn } : normal;
  }
  if (input.schedule === 'production-first' && !view.research.activeId && !view.research.completed.length &&
    !view.ships.some(ship => ship.design.hullId !== 'colonizer') && !view.production.orders.length && !view.production.completed.length) {
    const colony = view.galaxy.systems.find(system => system.visibility === 'explored' && system.ownerId === participantId);
    const design = buildConquestDesigns(view.research, view.researchTree)
      .sort((a, b) => getColonyProductionQuote(a, view.colonyOutput.rules).cost.credits -
        getColonyProductionQuote(b, view.colonyOutput.rules).cost.credits ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .find(candidate => {
        const quote = getColonyProductionQuote(candidate, view.colonyOutput.rules);
        return quote.cost.credits <= view.treasury.credits && quote.cost.minerals <= view.treasury.minerals;
      });
    if (colony && design) return { kind: 'enqueueProduction', factionId: participantId, expectedTurn: view.turn,
      systemId: colony.id, design };
    return { kind: 'endTurn', factionId: participantId, expectedTurn: view.turn };
  }
  return normal;
}

function observations(state: Conquest, participantId: ParticipantId, input: BaselineInput): string[] {
  const view = getConquestView(state, participantId), reasons = ['no-further-command-in-diagnostic-schedule'];
  if (input.kind !== 'paid') reasons.push('boundary-end-only');
  if (view.research.activeId) reasons.push('research-in-progress');
  if (view.production.orders.length) reasons.push('production-in-progress');
  if (view.ships.some(ship => ship.transit)) reasons.push('ships-in-transit');
  if (view.ships.some(ship => !ship.fuel)) reasons.push('ships-with-empty-fuel');
  if (Object.values(view.operations).some(operation => operation.ammunition.some(weapon => !weapon.amount))) reasons.push('empty-ammunition');
  if (!view.galaxy.systems.some(system => system.visibility === 'explored' && system.ownerId === participantId)) reasons.push('no-colonies');
  if (view.economyForecast.ok && view.economyForecast.upkeep.shortfallCredits) reasons.push('upkeep-shortfall');
  if (input.schedule === 'research-first' && view.research.completed.length < view.researchTree.nodes.length) reasons.push('production-deliberately-delayed');
  const designs = buildConquestDesigns(view.research, view.researchTree);
  if (designs.length && designs.every(design => {
    const quote = getColonyProductionQuote(design, view.colonyOutput.rules);
    return quote.cost.credits + 5 > view.treasury.credits || quote.cost.minerals > view.treasury.minerals;
  })) reasons.push('no-affordable-ai-design-with-reserve');
  return reasons;
}

function measure(before: Conquest, after: Conquest, command: ConquestCommand,
  turnReceipt: Extract<ReturnType<typeof executeConquestAction>, { ok: true }>['turnReceipt'],
  metrics: Record<string, ParticipantMetrics>, battles: Conquest['battles']): void {
  const participantId = command.factionId, metric = metrics[participantId], turn = command.expectedTurn;
  const mark = (key: keyof Pick<ParticipantMetrics, 'firstResearch' | 'firstResearchCompleted' | 'firstColony' |
    'firstOrder' | 'firstRelease' | 'firstShip' | 'firstEncounter'>) => {
    if (metric[key].status !== 'measured') metric[key] = { status: 'measured', turn };
  };
  if (command.kind === 'research') mark('firstResearch');
  if (command.kind === 'enqueueProduction') mark('firstOrder');
  if (command.kind === 'deployProduction') mark('firstShip');
  if (after.research[participantId].completed.length > before.research[participantId].completed.length) mark('firstResearchCompleted');
  for (const factionId of after.session.schedule.order) {
    if (metrics[factionId].firstColony.status !== 'measured' && after.session.galaxy.systems.some(system =>
      system.ownerId === factionId && before.session.galaxy.systems.find(item => item.id === system.id)?.ownerId !== factionId)) {
      metrics[factionId].firstColony = { status: 'measured', turn };
    }
  }
  const releases = after.colonyOutput.production.completed.filter(record => record.factionId === participantId &&
    !before.colonyOutput.production.completed.some(old => old.id === record.id));
  if (releases.length) { mark('firstRelease'); metric.released += releases.length; }
  const treasuryBefore = before.session.treasuries[participantId], treasuryAfter = after.session.treasuries[participantId];
  if (command.kind === 'endTurn') {
    if (!turnReceipt || turnReceipt.factionId !== participantId || turnReceipt.turn !== turn) {
      throw new Error('Нет квитанции выпуска для успешного конца хода');
    }
    for (const factionId of after.session.schedule.order) {
      const count = after.session.galaxy.systems.filter(system => system.ownerId === factionId &&
        !before.session.galaxy.systems.find(item => item.id === system.id)!.ownerId).length;
      const cost = { credits: count * after.rules.population.foundingCost.credits,
        minerals: count * after.rules.population.foundingCost.minerals };
      if (count) {
        const spending = metrics[factionId].spent.founding ??= { credits: 0, minerals: 0 };
        spending.credits += cost.credits; spending.minerals += cost.minerals;
      }
    }
    metric.ownEnds++;
    metric.gross.credits += turnReceipt.populationIncome.credits;
    metric.gross.minerals += turnReceipt.populationIncome.minerals + turnReceipt.miningMinerals;
    metric.productionPoints += turnReceipt.productionPoints;
    const anomalyResearch = after.missions.claimedRewards.filter(claim =>
      claim.factionId === participantId && claim.completedTurn === turn)
      .reduce((sum, claim) => sum + claim.researchGranted, 0);
    metric.researchPoints += turnReceipt.reserves.research.produced + anomalyResearch;
    metric.researchSpent += turnReceipt.research.spent;
    metric.researchOverflow += turnReceipt.research.overflow;
    metric.researchReserve = after.colonyOutput.reserves[participantId].research;
    metric.researchProgress = Object.values(after.research[participantId].progress).reduce((sum, value) => sum + value, 0);
    metric.culturePoints += turnReceipt.reserves.culture.produced;
    const upkeep = metric.spent.upkeep ??= { credits: 0, minerals: 0 };
    upkeep.credits += turnReceipt.creditsPaid;
  } else {
    const credits = treasuryBefore.credits - treasuryAfter.credits;
    const minerals = treasuryBefore.minerals - treasuryAfter.minerals;
    if (credits || minerals) {
      const cost = metric.spent[command.kind] ??= { credits: 0, minerals: 0 };
      cost.credits += credits; cost.minerals += minerals;
    }
  }
  for (const battle of after.battles.filter(report => report.id > before.lastBattleId)) {
    battles.push(battle);
    for (const factionId of after.session.schedule.order) {
      const participant = battle.participants.some(ship => ship.factionId === factionId);
      if (participant && metrics[factionId].firstEncounter.status !== 'measured') {
        metrics[factionId].firstEncounter = { status: 'measured', turn };
      }
      metrics[factionId].losses += battle.destroyed.filter(id =>
        battle.participants.some(ship => ship.id === id && ship.factionId === factionId)).length;
    }
  }
}

export function getBaselineWindowAdvance(before: Conquest, after: Conquest, id: string): number {
  const advanced = after.session.schedule.turn - before.session.schedule.turn;
  if (Number.isInteger(advanced) && advanced >= 1 && advanced <= before.session.schedule.order.length ||
    advanced === 0 && getConquestOutcome(after).status === 'completed') return advanced;
  throw new Error(`Принятое окно baseline не продвинуло ход: ${id}`);
}

export function runBaseline(input: BaselineInput, resume?: { state: unknown; turnsExecuted: number },
  diagnostics?: BaselineDiagnostics): BaselineRun {
  const options = inputSchema.parse(input), start = createBaselineStart(options);
  if (diagnostics && (typeof diagnostics.onWindow !== 'function' || diagnostics.checkpointAt !== undefined &&
    (!Number.isInteger(diagnostics.checkpointAt) || diagnostics.checkpointAt < 1 || diagnostics.checkpointAt > options.maxTurns))) {
    throw new Error('Недопустимые параметры трассы baseline');
  }
  let state = resume ? decodeConquestSave(encodeConquestSave(resume.state)) : start.state;
  const referenceParticipant = start.referenceParticipant;
  const participantIds = state.session.schedule.order;
  const horizonOwnEnds = Math.ceil(options.maxTurns / options.participantCount);
  const completedOwnEnds = priorOwnEnds(state);
  const result: BaselineRun = {
    input: options, versions: { baseline: BASELINE_VERSION, save: CONQUEST_SAVE_VERSION,
      rules: CONQUEST_RULES_VERSION, battlePolicy: state.battlePolicy, tree: state.researchTree.version,
      tacticalRules: 'design-combat-v1' },
    map: start.map, participantOrder: [...participantIds], referenceParticipant,
    controllers: 'diagnostic-all-ai-command-runner', status: 'timeout', outcome: getConquestOutcome(state),
    turnsExecuted: resume?.turnsExecuted ?? 0, commands: [],
    metrics: Object.fromEntries(participantIds.map(id => [id, participantMetrics()])),
    battles: [], battleTimeouts: 0,
    population: Object.fromEntries(participantIds.map(id => [id, { total: 0, capacity: 0 }])), finalState: state, checkpoint: null
  };
  if (resume) {
    const invalid: string[] = [];
    if (!Number.isInteger(resume.turnsExecuted) || resume.turnsExecuted < 0 ||
      resume.turnsExecuted > options.maxTurns) invalid.push('turnsExecuted');
    if (state.session.schedule.turn !== start.state.session.schedule.turn + resume.turnsExecuted) {
      invalid.push(`schedule=${state.session.schedule.turn}/${start.state.session.schedule.turn}+${resume.turnsExecuted}`);
    }
    if (JSON.stringify(state.session.galaxy.map) !== JSON.stringify(start.map)) invalid.push('map');
    if (state.seed !== options.campaignSeed) invalid.push('seed');
    if (invalid.length) throw new Error(`Checkpoint не соответствует входу baseline: ${invalid.join(',')}`);
  }
  const horizonReached = () => participantIds.every(participantId =>
    isParticipantEliminated(state, participantId) ||
      completedOwnEnds[participantId] + result.metrics[participantId].ownEnds >= horizonOwnEnds);
  let traceCheckpointEmitted = false;
  while (result.turnsExecuted < options.maxTurns && !horizonReached() &&
    getConquestOutcome(state).status === 'ongoing') {
    let candidate = state;
    const records: CommandRecord[] = [], steps: { before: Conquest; after: Conquest; command: ConquestCommand;
      turnReceipt?: Extract<ReturnType<typeof executeConquestAction>, { ok: true }>['turnReceipt'] }[] = [];
    for (let action = 0; action < 24; action++) {
      const command: ConquestCommand = action === 23
        ? { kind: 'endTurn', factionId: getActiveParticipant(candidate.session.schedule), expectedTurn: candidate.session.schedule.turn }
        : commandFor(candidate, options, referenceParticipant);
      const record: CommandRecord = { command, result: 'accepted',
        ...(command.kind === 'endTurn' ? { endTurnObservations: observations(candidate, command.factionId, options) } : {}) };
      records.push(record);
      const executed = executeConquestAction(candidate, command, true);
      if (!executed.ok) {
        record.result = 'rejected'; record.message = executed.message;
        record.executorCode = executed.code;
        for (const previous of records.slice(0, -1)) previous.result = 'rolled-back';
        result.status = 'executor-error';
        break;
      }
      steps.push({ before: candidate, after: executed.state, command, turnReceipt: executed.turnReceipt });
      candidate = executed.state;
      if (command.kind === 'endTurn' || getConquestOutcome(candidate).status === 'completed') break;
    }
    result.commands.push(...records);
    if (result.status === 'executor-error') break;
    const advanced = getBaselineWindowAdvance(state, candidate, options.id);
    for (const step of steps) measure(step.before, step.after, step.command, step.turnReceipt, result.metrics, result.battles);
    result.turnsExecuted += advanced;
    if (diagnostics) {
      const checkpointJson = !traceCheckpointEmitted && diagnostics.checkpointAt !== undefined &&
        result.turnsExecuted >= diagnostics.checkpointAt && candidate.session.schedule.turn > state.session.schedule.turn
        ? encodeConquestSave(candidate) : undefined;
      if (checkpointJson) traceCheckpointEmitted = true;
      diagnostics.onWindow(traceWindow(state, candidate, records, result.turnsExecuted), checkpointJson);
    }
    state = candidate;
    if (!resume && !result.checkpoint && result.turnsExecuted >= Math.min(4, options.maxTurns)) {
      result.checkpoint = { turnsExecuted: result.turnsExecuted, json: encodeConquestSave(state) };
    }
  }
  result.outcome = getConquestOutcome(state);
  if (result.outcome.status === 'completed') result.status = 'completed';
  result.finalState = state;
  for (const participantId of state.session.schedule.order) {
    const colonies = state.session.galaxy.systems.filter(system => system.ownerId === participantId);
    result.population[participantId] = {
      total: colonies.reduce((sum, colony) => sum + state.population[colony.id].population, 0),
      capacity: getConquestView(state, participantId).population.reduce((sum, colony) => sum + colony.capacity, 0)
    };
  }
  result.battleTimeouts = result.battles.filter(battle => battle.timedOut).length;
  if (result.status === 'timeout') for (const metric of Object.values(result.metrics)) {
    for (const key of ['firstResearch', 'firstResearchCompleted', 'firstColony', 'firstOrder', 'firstRelease',
      'firstShip', 'firstEncounter'] as const) {
      if (metric[key].status !== 'measured') metric[key] = { status: 'timeout', throughTurn: state.session.schedule.turn - 1 };
    }
  }
  return result;
}

export function verifyBaseline(run: BaselineRun): { repeat: 'passed'; roundTrip: 'passed' | 'no-checkpoint-before-stop' } {
  if (JSON.stringify(runBaseline(run.input)) !== JSON.stringify(run)) {
    throw new Error(`Невоспроизводимый state/commands/metrics: ${run.input.id}`);
  }
  if (!run.checkpoint) return { repeat: 'passed', roundTrip: 'no-checkpoint-before-stop' };
  const continuation = runBaseline(run.input, {
    state: decodeConquestSave(run.checkpoint.json), turnsExecuted: run.checkpoint.turnsExecuted
  });
  const checkpointTurn = continuation.finalState.session.schedule.turn - (continuation.turnsExecuted - run.checkpoint.turnsExecuted);
  const suffix = run.commands.filter(record => record.command.expectedTurn >= checkpointTurn);
  if (JSON.stringify(continuation.finalState) !== JSON.stringify(run.finalState) ||
    JSON.stringify(continuation.commands) !== JSON.stringify(suffix) || continuation.status !== run.status) {
    throw new Error(`Round-trip изменил следующий ход/итог: ${run.input.id}`);
  }
  return { repeat: 'passed', roundTrip: 'passed' };
}

export function summarizeBaseline(runs: BaselineRun[]) {
  const groups = new Map<string, BaselineRun[]>();
  for (const run of runs) {
    const map = run.input.controlMap === 'generated' ? '' : `/${run.input.controlMap}`;
    const key = `P=${run.input.participantCount}/${run.input.kind}/${run.input.worldCount}${map}/${run.input.schedule}`;
    const group = groups.get(key) ?? [];
    group.push(run); groups.set(key, group);
  }
  return [...groups].map(([group, values]) => {
    const distribution = (numbers: number[]) => {
      const sorted = numbers.slice().sort((a, b) => a - b);
      return sorted.length ? { status: 'measured' as const, n: sorted.length, min: sorted[0],
        median: sorted.length % 2 ? sorted[(sorted.length - 1) / 2] :
          (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2, max: sorted[sorted.length - 1] }
        : { status: 'unavailable' as const, reason: 'no-observations' };
    };
    const participants = Object.fromEntries(values[0].participantOrder.map(participantId => {
      const milestones = Object.fromEntries(
        (['firstResearch', 'firstResearchCompleted', 'firstColony', 'firstOrder', 'firstRelease', 'firstShip',
          'firstEncounter'] as const).map(key => {
          const measurements = values.map(run => run.metrics[participantId][key]);
          return [key, { distribution: distribution(measurements.flatMap(metric =>
            metric.status === 'measured' ? [metric.turn] : [])), censored: measurements.filter(metric =>
            metric.status === 'timeout').length, unavailable: measurements.filter(metric => metric.status === 'unavailable').length }];
        }));
      return [participantId, {
        wins: values.filter(run => run.outcome.status === 'completed' && run.outcome.winner === participantId).length,
        ownEnds: distribution(values.map(run => run.metrics[participantId].ownEnds)),
        eliminated: values.filter(run => isParticipantEliminated(run.finalState, participantId)).length,
        milestones
      }];
    }));
    return { group, n: values.length, completed: values.filter(run => run.status === 'completed').length,
      timeout: values.filter(run => run.status === 'timeout').length,
      executorErrors: values.filter(run => run.status === 'executor-error').length,
      completionTurns: distribution(values.filter(run => run.status === 'completed').map(run => run.turnsExecuted)),
      participants,
      losses: distribution(values.map(run =>
        Object.values(run.metrics).reduce((sum, metric) => sum + metric.losses, 0))),
      battleTimeouts: values.reduce((sum, run) => sum + run.battleTimeouts, 0),
      endTurnObservations: values.flatMap(run => run.commands.flatMap(record =>
        record.result === 'accepted' ? record.endTurnObservations ?? [] : []))
        .reduce<Record<string, number>>((counts, reason) => { counts[reason] = (counts[reason] ?? 0) + 1; return counts; }, {}) };
  });
}
