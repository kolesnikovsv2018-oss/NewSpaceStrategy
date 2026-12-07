import { EventEmitter } from 'node:events';
import { afterEach, expect, it, vi } from 'vitest';
import { conquestSchema, createConquest, executeConquestCommand, type Conquest } from '../src/domain/conquest';
import { createComponentWithId, createDesign, installComponent } from '../src/domain/shipDesign';
import { getColonyProductionQuote } from '../src/domain/campaignOutput';
import { createCombatDesign, isCombatPresetDesign } from '../src/domain/combatPresets';
import { createOperationalState, getRefitQuote } from '../src/domain/campaignOperations';
import { decodeConquestSave } from '../src/utils/ConquestSaveManager';
import { CampaignSaveManager } from '../src/utils/CampaignSaveManager';
import { closeShipyardModal } from '../src/ui/ShipyardModal';
import * as ai from '../src/domain/conquestAi';
import { LocalGalaxyMapRepository } from '../src/utils/GalaxyMapRepository';
import { decodeGalaxyMap } from '../src/domain/galaxyMap';
import * as browserGenerator from '../src/utils/BrowserGalaxyGenerator';
import { getDefaultResearchTree } from '../src/domain/campaignResearch';
import { paidToxicColony, workCommand } from './fixtures/colonyWork';
import { generateGalaxy } from '../src/domain/galaxyGenerator';
import { getDiplomacyPair, recordDiplomacyContact } from '../src/domain/campaignDiplomacy';

vi.stubGlobal('Phaser', { Scene: class {} });
const { ConquestScene } = await import('../src/scenes/ConquestScene');
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

class Node extends EventEmitter {
  name = ''; text = ''; destroyed = false; active = true; list: Node[] = []; input = { enabled: false };
  x = 0; y = 0; width = 0; height = 20; fontSize = 14;
  context = { measureText: (value: string) => ({ width: value.length * 8 }) };
  constructor(value = '') { super(); this.text = value; }
  add(node: Node) { this.list.push(node); return this; }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.active = false; this.emit('destroy'); this.list.forEach(node => node.destroy()); this.removeAllListeners(); }
  removeAll() { this.list.forEach(node => node.destroy()); this.list = []; return this; }
  setName(value: string) { this.name = value; return this; }
  setText(value: string) { this.text = value; return this; }
  setInteractive() { this.input.enabled = true; return this; }
  disableInteractive() { this.input.enabled = false; return this; }
  setAlpha() { return this; }
  setFontSize(value: number | string) { this.fontSize = Number.parseInt(String(value), 10); return this; }
  setPadding() { return this; }
  setBackgroundColor() { return this; }
  setFixedSize(width: number, height: number) { this.width = width; this.height = height; return this; }
  setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
  setSize(width: number, height: number) { this.width = width; this.height = height; return this; }
  setDepth() { return this; }
  setVisible() { return this; }
  setMask() { return this; }
  clearMask() { return this; }
  createGeometryMask() { return { destroy: vi.fn() }; }
  setWordWrapWidth() { return this; }
  setStrokeStyle() { return this; }
  clear() { return this; }
  fillStyle() { return this; }
  fillRect() { return this; }
  fillRoundedRect() { return this; }
  strokeRoundedRect() { return this; }
  fillCircle() { return this; }
  fillTriangle() { return this; }
  lineStyle() { return this; }
  lineBetween() { return this; }
  strokeCircle() { return this; }
}

class Keyboard extends EventEmitter {
  active = true;
  isActive() { return this.active; }
  private bound = new Map<(...args: unknown[]) => void, (...args: unknown[]) => void>();
  override on(event: string | symbol, listener: (...args: unknown[]) => void, context?: object) {
    const bound = context ? listener.bind(context) : listener;
    this.bound.set(listener, bound);
    return super.on(event, bound);
  }
  override off(event: string | symbol, listener: (...args: unknown[]) => void) {
    const result = super.off(event, this.bound.get(listener) ?? listener);
    this.bound.delete(listener);
    return result;
  }
}

function fixture(storage = new Map<string, string>(), initialize = true, width = 1280, height = 720) {
  const nodes: Node[] = [], events = new EventEmitter(), keyboard = new Keyboard();
  const make = (value = '') => { const node = new Node(value); nodes.push(node); return node; };
  const read = vi.fn((key: string) => storage.get(key) ?? null), write = vi.fn((key: string, value: string) => { storage.set(key, value); });
  vi.stubGlobal('localStorage', { getItem: read, setItem: write });
  const tasks: { callback: () => void; remove: ReturnType<typeof vi.fn> }[] = [];
  const scene = new ConquestScene();
  const owner = scene as unknown as { state: Conquest; phase: string; page: number; tab: string;
    observer: Conquest['participants'][number]['id']; selected: string; narrowSection: string;
    replace(state: Conquest): void; render(): void;
    forwardEscape(event: Pick<KeyboardEvent, 'key' | 'defaultPrevented'>): void };
  const input = Object.assign(new EventEmitter(), { keyboard });
  Object.assign(scene, { cameras: { main: { width, height } }, input, events,
    scene: { start: () => events.emit('shutdown') }, time: { delayedCall: (_delay: number, callback: () => void) => {
      const task = { callback, remove: vi.fn() }; tasks.push(task); return task;
    } }, add: { container: (x = 0, y = 0) => Object.assign(make(), { x, y }), graphics: () => make(),
      circle: (x: number, y: number) => Object.assign(make(), { x, y }), rectangle: () => make(),
      text: (x: number, y: number, value: string, style: { fontSize: string }) =>
        Object.assign(make(value), { x, y, fontSize: Number.parseInt(style.fontSize, 10) }) } });
  scene.create();
  if (initialize) { closeShipyardModal(scene); owner.replace(createConquest()); }
  const find = (name: string) => { const found = nodes.find(node => node.name === name && !node.destroyed); if (!found) throw Error(name); return found; };
  const click = (name: string) => {
    const node = find(name); if (!node.input.enabled) throw Error(`Disabled ${name}`);
    const pointer = { x: node.x, y: node.y, id: 1, isDown: true, leftButtonDown: () => true };
    node.emit('pointerdown', pointer); node.emit('pointerup', pointer);
  };
  return { scene, owner, nodes, events, keyboard, input, tasks, storage, read, write, find, click };
}

it('stores the selected anomaly reward policy when creating a campaign', () => {
  const test = fixture(new Map(), false);
  test.click('conquest-anomaly-reward-policy');
  expect(test.find('conquest-anomaly-reward-policy').text).toContain('только первому исследователю');
  test.click('conquest-new-local');
  expect(test.owner.state.missions.rewardPolicy).toBe('global-first-claim');
});

it.each([[1280, 720], [390, 844]] as const)('starts a visible anomaly mission from the %s×%s interface', (width, height) => {
  const state = createConquest();
  const anomaly = state.anomalies[0];
  state.session.ships[0].systemId = anomaly.systemId;
  const valid = conquestSchema.parse(state), treasuryBefore = valid.session.treasuries['player-01'];
  const test = fixture(new Map(), true, width, height);
  test.owner.replace(valid);
  test.owner.tab = 'missions';
  test.owner.narrowSection = 'missions';
  test.owner.render();

  test.click('conquest-anomaly-mission');
  test.click('choice-0');
  expect(test.owner.state.missions.active).toMatchObject([{ id: 1, shipId: 1, progress: 0 }]);
  expect(test.owner.state.session.treasuries['player-01']).toEqual({
    credits: treasuryBefore.credits - 100, minerals: treasuryBefore.minerals - 50
  });
  expect(test.nodes.some(node => node.text.includes('Экспедиция #1 · 0/2 собственных ходов'))).toBe(true);
});

it.each([[1280, 720], [390, 844]] as const)('loads and transfers finite fuel through the %s×%s fleet interface', (width, height) => {
  const state = createConquest();
  const source = state.session.ships.find(ship => ship.id === 1)!;
  const design = installComponent(createDesign('corvette', true), 'service_1',
    createComponentWithId('logistics', 'scene-logistics'));
  state.research['player-01'].completed = ['applied'];
  state.researchJournal['player-01'] = { applied: 1 };
  source.design = design;
  state.operations['1'] = createOperationalState(design);
  state.session.production.lastOrderId = 3;
  state.session.ships.push({ id: 3, factionId: 'player-01', systemId: 'rift',
    design: createDesign('fighter', true), fuel: 0 });
  state.operations['3'] = createOperationalState(state.session.ships.find(ship => ship.id === 3)!.design);

  const test = fixture(new Map(), true, width, height);
  test.owner.replace(conquestSchema.parse(state));
  test.owner.tab = 'fleet';
  test.owner.narrowSection = 'fleet';
  test.owner.render();
  test.click('conquest-ship-1');
  test.click('conquest-load-logistics');
  expect(test.owner.state.operations['1'].logisticsStock).toBe(4000);
  test.click('conquest-field-supply');
  test.click('choice-0');
  expect(test.owner.state.operations['1']).toMatchObject({ logisticsStock: 3000, logisticsUsedThisTurn: 1000 });
  expect(test.owner.state.session.ships.find(ship => ship.id === 3)?.fuel).toBe(1000);
});

function distinctWorlds(): Conquest {
  // Diagnostic strict-valid snapshot: intentionally different local data at each colony.
  const state = createConquest();
  const eden = state.session.galaxy.systems.find(world => world.id === 'eden')!;
  eden.ownerId = 'player-01'; eden.exploredBy = ['player-01'];
  state.surveys['player-01'].eden = 'habitable';
  state.population.eden.population = 2100;
  state.colonyOutput.assignments.sol = { industry: 10, research: 20, culture: 30 };
  state.colonyOutput.assignments.eden = { industry: 7, research: 11, culture: 13 };
  for (const [id, systemId] of [[3, 'sol'], [4, 'eden']] as const) {
    const design = createDesign('fighter', true); design.name = `${systemId} queue`;
    state.colonyOutput.production.orders.push({ id, systemId, factionId: 'player-01', design,
      ...getColonyProductionQuote(design, state.rules.colonyOutput), productionProgress: id - 3 });
  }
  for (const [id, systemId] of [[5, 'sol'], [6, 'eden']] as const) {
    const design = createDesign('fighter', true); design.name = `${systemId} ready`;
    state.colonyOutput.production.completed.push({ id, systemId, factionId: 'player-01', design });
  }
  for (const [id, systemId] of [[7, 'sol'], [8, 'eden'], [9, 'eden']] as const) {
    const design = createDesign('fighter', true); design.name = `${systemId} ship ${id}`;
    state.session.ships.push({ id, systemId, factionId: 'player-01', design, fuel: id * 100 });
    state.operations[String(id)] = { ...createOperationalState(design), hull: id + 30 };
  }
  state.session.production.lastOrderId = 9;
  state.session.fleets = { lastFleetId: 2, items: [
    { id: 1, factionId: 'player-01', systemId: 'sol', shipIds: [1, 7] },
    { id: 2, factionId: 'player-01', systemId: 'eden', shipIds: [8, 9] }
  ] };
  return conquestSchema.parse(state);
}

it.each([[1280, 720], [390, 844]] as const)('sends diplomacy to the chosen third participant on %s×%s', (width, height) => {
  const generated = generateGalaxy({ worldCount: 12, participantCount: 3, seed: 41,
    generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4' });
  if (!generated.ok) throw new Error(generated.message);
  const state = createConquest(undefined, undefined, 41, generated.map);
  recordDiplomacyContact(getDiplomacyPair(state.diplomacy, 'player-01', 'player-03'), 'player-01');
  const test = fixture(new Map(), true, width, height);
  test.owner.replace(state);
  if (width === 1280) {
    test.click('conquest-tab-diplomacy');
    test.click('conquest-dip-target');
    test.click('choice-1');
    test.click('conquest-dip-coop');
  } else {
    test.click('conquest-dip-dialog');
    test.click('choice-1');
    test.click('choice-0');
  }
  expect(getDiplomacyPair(test.owner.state.diplomacy, 'player-01', 'player-03').proposals[0])
    .toMatchObject({ author: 'player-01', recipient: 'player-03', kind: 'coop' });
  expect(getDiplomacyPair(test.owner.state.diplomacy, 'player-01', 'player-02').proposals).toEqual([]);
});

function chooseWorld(test: ReturnType<typeof fixture>, id: string, mode: 'list' | 'map', narrow: boolean): void {
  if (narrow) test.click('conquest-tab-map');
  if (mode === 'map') {
    if (narrow) test.click('conquest-open-map');
    test.click(`conquest-system-${id}`);
  } else {
    test.click('conquest-select-world');
    const index = test.owner.state.session.galaxy.systems.findIndex(world => world.id === id);
    for (let page = 0; page < Math.floor(index / 8); page++) test.click('choice-next');
    test.click(`choice-${index}`);
  }
  expect(test.owner.selected).toBe(id);
}

it.each([
  [1280, 720, 'map'], [1280, 720, 'list'], [390, 844, 'map'], [390, 844, 'list']
] as const)('keeps every local panel on the chosen world via %s×%s %s, without changing global data', (width, height, mode) => {
  const test = fixture(new Map(), true, width, height), narrow = width < 1280;
  test.owner.replace(distinctWorlds());
  const before = structuredClone(test.owner.state);
  test.read.mockClear(); test.write.mockClear();
  const liveText = () => test.nodes.filter(node => !node.destroyed).map(node => node.text).join('\n');
  for (const id of ['sol', 'eden', 'sol'] as const) {
    chooseWorld(test, id, mode, narrow);
    const other = id === 'sol' ? 'eden' : 'sol', industry = id === 'sol' ? 10 : 7;
    expect(test.find('conquest-population').text).toContain(id === 'sol' ? '5/10 млн' : '2,1/10 млн');
    test.click('conquest-tab-production');
    if (narrow && test.find('conquest-workers-toggle').text.startsWith('←')) test.click('conquest-workers-toggle');
    expect(liveText()).toContain(id === 'sol' ? 'sol queue' : 'eden queue');
    expect(liveText()).not.toContain(`${other} queue`);
    expect(liveText()).not.toContain(`${other} ready`);
    if (narrow) {
      test.click('conquest-page-next');
      expect(liveText()).toContain(`${id} ready`);
      test.click('conquest-workers-toggle');
      expect(liveText()).toContain(`Промышленность: ${industry} · ${industry} очк.`);
      expect(liveText()).toContain(id === 'sol' ? 'Рабочие: 5000 · свободны 4940' : 'Рабочие: 2100 · свободны 2069');
      expect(liveText()).toContain('Резерв: наука 0/71000 · культура 0/71000');
      test.click('conquest-tab-map');
    } else {
      expect(liveText()).toContain(`Пром. ${industry}`);
      expect(liveText()).toContain(id === 'sol' ? 'Население 5000 · свободны 4940' : 'Население 2100 · свободны 2069');
      expect(liveText()).toContain(`${id} ready`);
    }
    test.click('conquest-effects'); test.click('choice-2');
    expect(test.find('choice-1').text).toBe(`Работников: ${industry}`);
    expect(test.find('choice-5').text).toBe(`Итог: ${industry}`);
    test.click('close-choice');
    test.click('conquest-tab-fleet');
    expect(liveText()).not.toContain(`${other} ship`);
    expect(test.find('conquest-refuel').input.enabled).toBe(false);
    if (narrow && id === 'sol') test.click('conquest-page-next');
    const shipId = id === 'sol' ? 7 : 8;
    test.click(`conquest-ship-${shipId}`);
    expect(liveText()).toContain(`HP ${shipId + 30} · бак 0.${shipId}00/3.000`);
    expect(test.find('conquest-refuel').input.enabled).toBe(true);
    test.click('conquest-select-fleet'); test.click('choice-0');
    expect(liveText()).toContain(`Группа #${id === 'sol' ? 1 : 2} · кораблей 2`);
  }
  expect(test.owner.state).toEqual(before);
  expect(test.read).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  test.events.emit('shutdown');
});

it.each([
  [1280, 720, 'map'], [1280, 720, 'list'], [1280, 720, 'expanded'],
  [390, 844, 'map'], [390, 844, 'list'], [390, 844, 'arrow']
] as const)('removes feedback for the old world after selection via %s×%s %s', (width, height, mode) => {
  const test = fixture(new Map(), true, width, height);
  test.click('conquest-tab-production'); test.click('conquest-enqueue');
  expect(test.find('conquest-message').text).not.toBe('');
  const before = structuredClone(test.owner.state);
  if (mode === 'expanded') {
    test.click('conquest-open-map');
    const marker = test.nodes.filter(node => !node.destroyed && node.name === 'conquest-system-eden').at(-1)!;
    const pointer = { x: marker.x, y: marker.y, id: 1, isDown: true, leftButtonDown: () => true };
    marker.emit('pointerdown', pointer); marker.emit('pointerup', pointer);
  } else if (mode === 'arrow') {
    test.click('conquest-tab-map'); test.click('conquest-world-next');
  } else chooseWorld(test, 'eden', mode, width < 1280);
  expect(test.owner.selected).toBe('eden');
  expect(test.find('conquest-message').text).toBe('');
  expect(test.owner.state).toEqual(before);
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('shows only the selected colony work and updates its environment at %s×%s', (width, height) => {
  const test = fixture(new Map(), true, width, height), setup = paidToxicColony();
  let state = workCommand(setup.state, { kind: 'startTerraform', systemId: setup.target });
  const project = state.colonyOutput.projects[0];
  test.owner.replace(state);
  for (const id of [setup.home, setup.target, setup.home]) {
    chooseWorld(test, id, 'list', width < 1280);
    test.click('conquest-tab-production');
    test.click('conquest-world-projects');
    const shown = test.nodes.filter(node => !node.destroyed && node.name.startsWith('choice-')).map(node => node.text).join('\n');
    expect(shown.includes(`#${project.id} toxic→habitable: 0/12000`)).toBe(id === setup.target);
    test.click('close-choice');
  }
  state.colonyOutput.projects[0].productionProgress = 11999;
  state = workCommand(state, { kind: 'endTurn' });
  test.owner.replace(state); test.owner.observer = 'player-01'; test.owner.render();
  chooseWorld(test, setup.target, 'list', width < 1280);
  expect(test.nodes.some(node => !node.destroyed && node.text.includes('пригодная среда'))).toBe(true);
  expect(test.owner.state.environment[setup.target]).toBe('habitable');
  test.events.emit('shutdown');
});

it.each([
  [1280, 720, 6], [1280, 720, 40], [1280, 720, 256],
  [390, 844, 6], [390, 844, 40], [390, 844, 256]
])('renders the home world before any selection in a new %s×%s campaign of %s worlds', (width, height, count) => {
  const test = fixture(new Map(), false, width, height);
  for (let i = 0; i < Math.ceil(Math.abs(count - 40) / 10); i++) {
    test.click(count < 40 ? 'conquest-worlds-minus-ten' : 'conquest-worlds-plus-ten');
  }
  test.click('conquest-new-local');
  const home = test.owner.state.session.galaxy.map!.participants[0].homeWorldId;
  expect(test.owner.selected).toBe(home);
  expect(test.find('conquest-population').text).toContain('Население 5/10 млн');
  test.click('conquest-tab-production');
  expect(test.nodes.some(node => !node.destroyed && node.text.includes('5000 · свободны 0'))).toBe(width === 1280);
  if (width < 1280) {
    test.click('conquest-workers-toggle');
    expect(test.nodes.some(node => !node.destroyed && node.text === 'Рабочие: 5000 · свободны 0')).toBe(true);
  }
  test.click('conquest-tab-fleet');
  expect(test.find('conquest-ship-1').text).toContain('Колонизатор');
  expect(test.nodes.some(node => !node.destroyed && node.name === 'conquest-ship-2')).toBe(false);
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('updates deploy/worker data at the selected colony and rejects its obsolete action at %s×%s', (width, height) => {
  const test = fixture(new Map(), true, width, height), narrow = width < 1280;
  test.owner.replace(distinctWorlds());
  chooseWorld(test, 'eden', 'list', narrow); test.click('conquest-tab-production');
  if (narrow) test.click('conquest-page-next');
  const oldDeploy = test.find('conquest-order-6').listeners('pointerdown')[0];
  test.click('conquest-order-6');
  expect(test.owner.state.session.ships.find(ship => ship.id === 6)?.systemId).toBe('eden');
  expect(test.owner.state.colonyOutput.production.completed.map(record => record.id)).toEqual([5]);
  if (narrow) test.click('conquest-workers-toggle');
  test.click('conquest-workers-industry-plus');
  expect(test.owner.state.colonyOutput.assignments.eden.industry).toBe(8);
  expect(test.owner.state.colonyOutput.assignments.sol.industry).toBe(10);
  expect(test.nodes.some(node => !node.destroyed && node.text.includes(narrow ? 'Промышленность: 8' : 'Пром. 8'))).toBe(true);
  chooseWorld(test, 'sol', 'list', narrow); test.click('conquest-tab-production');
  const before = structuredClone(test.owner.state);
  oldDeploy();
  expect(test.owner.state).toEqual(before);
  expect(test.owner.selected).toBe('sol');
  expect(test.nodes.some(node => !node.destroyed && node.text.includes('eden ready'))).toBe(false);
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('does not replace unknown or enemy data with the previous own world at %s×%s', (width, height) => {
  const test = fixture(new Map(), true, width, height), state = distinctWorlds();
  state.session.fleets = { lastFleetId: 2, items: [] };
  state.session.ships.find(ship => ship.id === 9)!.systemId = 'vega';
  state.surveys['player-01'].nexus = 'toxic';
  state.session.galaxy.systems.find(world => world.id === 'nexus')!.exploredBy.push('player-01');
  test.owner.replace(state);
  for (const [id, caption] of [['vega', 'чужая колония'], ['nexus', 'нет наблюдения'], ['rift', 'нет наблюдения']]) {
    chooseWorld(test, id, 'list', width < 1280);
    const shown = test.nodes.filter(node => !node.destroyed).map(node => node.text).join('\n');
    expect(shown).toContain(caption);
    expect(shown).toContain(id === 'nexus' ? 'токсичная среда' : 'среда не изучена');
    expect(test.find('conquest-population').text).not.toContain('Население');
    test.click('conquest-tab-production');
    expect(test.find('conquest-enqueue').input.enabled).toBe(false);
    expect(test.nodes.some(node => !node.destroyed && node.name.startsWith('conquest-workers-'))).toBe(false);
    expect(test.nodes.some(node => !node.destroyed && /^conquest-order-/.test(node.name))).toBe(false);
  }
  test.events.emit('shutdown');
});

it.each([
  [1280, 720, 'local'], [390, 844, 'local'], [1280, 720, 'campaign'], [390, 844, 'campaign']
] as const)('loads fresh panels and the existing observer selection in %s×%s %s', (width, height, mode) => {
  const test = fixture(new Map(), true, width, height), state = distinctWorlds();
  state.control = mode === 'local' ? { mode } : { mode, human: 'player-01', aiPolicy: 'conquest-v1' };
  state.session.schedule = { order: state.session.schedule.order, activeIndex: 1, turn: 2, revision: 1, round: 1 };
  test.owner.replace(state);
  const observer = mode === 'local' ? 'player-02' : 'player-01', home = observer === 'player-02' ? 'vega' : 'sol';
  if (width < 1280) test.click('conquest-tab-actions');
  test.click('conquest-save'); test.click('conquest-confirm');
  test.owner.replace(createConquest());
  chooseWorld(test, 'rift', 'list', width < 1280);
  if (width < 1280) test.click('conquest-tab-actions');
  test.click('conquest-load'); test.click('conquest-confirm');
  expect(test.owner.observer).toBe(observer); expect(test.owner.selected).toBe(home);
  expect(test.owner.state).toEqual(state); expect(test.tasks).toHaveLength(0);
  expect(test.owner.phase).toBe(mode === 'local' ? 'idle' : 'paused');
  expect(test.find('conquest-population').text).toContain('5/10 млн');
  test.click('conquest-tab-fleet');
  expect(test.find(`conquest-ship-${observer === 'player-02' ? 2 : 1}`).text).toContain('Колонизатор');
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('shows domain breakdown and persisted own research journal at %sx%s without another turn', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  let state = test.owner.state;
  for (const payload of [
    { kind: 'assignWorkers', systemId: 'sol', workers: { industry: 2500, research: 2500, culture: 0 } },
    { kind: 'research', technologyId: 'biology' }, { kind: 'endTurn' }
  ]) {
    const result = executeConquestCommand(state, { factionId: 'player-01', expectedTurn: 1, ...payload });
    if (!result.ok) throw new Error(result.message);
    state = result.state;
  }
  test.owner.replace(state);
  test.owner.observer = 'player-01'; test.owner.selected = 'sol'; test.owner.render();
  const before = structuredClone(state);
  if (width === 1280) test.click('conquest-tab-production');
  test.click('conquest-effects');
  test.click('choice-0');
  expect(test.find('choice-0').text).toBe('База: 200');
  expect(test.find('choice-5').text).toBe('Итог: 240');
  test.click('close-choice');
  test.click('conquest-tab-research');
  test.click('conquest-research-journal');
  expect(test.find('choice-0').text).toContain('открытие: ход 1');
  expect(test.find('choice-1').text).toContain('конца хода 3');
  expect(test.owner.state).toEqual(before);
  test.events.emit('shutdown');
});

it('navigates generated256 without commands/IO, selects projected worlds and resets only on replacement', () => {
  const test = fixture(), generated = browserGenerator.generateBrowserGalaxy(256, 12345);
  if (!generated.ok) throw Error(generated.message);
  test.owner.replace(createConquest({ mode: 'local' }, getDefaultResearchTree(), 12345, generated.map));
  const before = structuredClone(test.owner.state);
  test.read.mockClear(); test.write.mockClear();
  while (test.find('conquest-map-plus').input.enabled) test.click('conquest-map-plus');
  expect(test.find('conquest-map-scale').text).toBe('1600%');
  const obsolete = test.find('conquest-map-fit').listeners('pointerdown')[0];
  test.owner.render(); obsolete();
  expect(test.find('conquest-map-scale').text).toBe('1600%');
  test.click('conquest-map-fit');
  const marker = test.nodes.find(node => !node.destroyed && node.name.startsWith('conquest-system-') &&
    node.name !== `conquest-system-${test.owner.selected}`);
  if (!marker) throw Error('Expected a world marker');
  test.click(marker.name); expect(test.owner.selected).toBe(marker.name.slice('conquest-system-'.length));
  test.click('conquest-map-plus'); test.click('conquest-tab-fleet');
  expect(test.find('conquest-map-scale').text).toBe('125%');
  expect(test.owner.state).toEqual(before);
  expect(test.read).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  test.owner.replace(before); expect(test.find('conquest-map-scale').text).toBe('100%');
  test.events.emit('shutdown');
  for (const event of ['pointermove', 'pointerup', 'pointerupoutside', 'gameout']) expect(test.input.listenerCount(event)).toBe(0);
});

it('mobile map closes on selection/ESC without a turn and retains zoom until the next party', () => {
  const test = fixture(new Map(), true, 390, 844), before = structuredClone(test.owner.state);
  test.read.mockClear(); test.write.mockClear();
  test.click('conquest-open-map'); test.click('conquest-map-plus');
  expect(test.find('conquest-map-scale').text).toBe('125%');
  test.click('conquest-system-eden');
  expect(test.owner.selected).toBe('eden');
  expect(test.nodes.some(node => !node.destroyed && node.name === 'conquest-map-close')).toBe(false);
  test.click('conquest-open-map'); expect(test.find('conquest-map-scale').text).toBe('125%');
  test.keyboard.emit('keydown-ESC');
  expect(test.nodes.some(node => !node.destroyed && node.name === 'conquest-map-close')).toBe(false);
  expect(test.owner.state).toEqual(before);
  expect(test.read).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  expect(test.input.listenerCount('pointermove')).toBe(0);
  test.events.emit('shutdown');
});

function pendingText() {
  let resolve!: (text: string) => void, reject!: (error: Error) => void;
  const promise = new Promise<string>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function fileInputs() {
  const inputs: Array<{ files: Array<{ size: number; text: () => Promise<string> }>;
    onchange: (() => Promise<void>) | null; remove: ReturnType<typeof vi.fn>; click: ReturnType<typeof vi.fn> }> = [];
  vi.stubGlobal('document', { createElement: () => {
    const input = { files: [], onchange: null, remove: vi.fn(), click: vi.fn() };
    inputs.push(input); return input;
  } });
  return inputs;
}

it.each(['resolve', 'reject'])('accepts only the latest tree import when an older read later %ss', async outcome => {
  const test = fixture(), inputs = fileInputs(), older = pendingText();
  test.click('conquest-new'); test.click('conquest-import-tree');
  inputs[0].files = [{ size: 100, text: () => older.promise }];
  const stale = inputs[0].onchange!();
  test.click('conquest-import-tree');
  const selected = getDefaultResearchTree(); selected.id = 'latest-tree';
  inputs[1].files = [{ size: 100, text: async () => JSON.stringify(selected) }];
  await inputs[1].onchange!();
  expect(test.find('conquest-tree-choice').text).toContain('latest-tree');
  if (outcome === 'resolve') {
    const old = getDefaultResearchTree(); old.id = 'obsolete-tree'; older.resolve(JSON.stringify(old));
  } else older.reject(new Error('obsolete read failure'));
  await stale;
  expect(test.find('conquest-tree-choice').text).toContain('latest-tree');
  expect(test.find('conquest-generation-error').text).toBe('');
  test.events.emit('shutdown');
});

it.each(['cancel', 'shutdown', 'supersede'])('ignores late imported trees after %s', async action => {
  const test = fixture(), inputs = fileInputs(), read = pendingText();
  test.click('conquest-new'); test.click('conquest-import-tree');
  inputs[0].files = [{ size: 100, text: () => read.promise }];
  const stale = inputs[0].onchange!();
  if (action === 'shutdown') { test.events.emit('shutdown'); test.scene.create(); }
  else if (action === 'cancel') { test.click('conquest-new-cancel'); test.click('conquest-new'); }
  else test.click('conquest-import-tree');
  const old = getDefaultResearchTree(); old.id = 'obsolete-tree'; read.resolve(JSON.stringify(old));
  await stale;
  expect(test.find('conquest-tree-choice').text).toContain('orion-technologies-v12');
  expect(test.find('conquest-generation-error').text).toBe('');
  test.events.emit('shutdown');
});

it('waits for the latest import, shows its error, and permits a successful retry', async () => {
  const test = fixture(), inputs = fileInputs(), read = pendingText();
  test.click('conquest-new'); test.click('conquest-import-tree');
  inputs[0].files = [{ size: 100, text: () => read.promise }];
  const importing = inputs[0].onchange!();
  test.click('conquest-new-local');
  expect(test.find('conquest-generation-error').text).toContain('Дождитесь');
  read.reject(new Error('current failure')); await importing;
  expect(test.find('conquest-generation-error').text).toContain('Дерево не принято');
  test.click('conquest-import-tree');
  const next = getDefaultResearchTree(); next.id = 'retry-tree';
  inputs[1].files = [{ size: 100, text: async () => JSON.stringify(next) }];
  await inputs[1].onchange!();
  expect(test.find('conquest-tree-choice').text).toContain('retry-tree');
  expect(test.find('conquest-generation-error').text).toBe('');
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('switches and pauses research without credit charges or IO at %ix%i', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  test.click('conquest-tab-research');
  test.click('conquest-research-engineering');
  expect(test.owner.state.research['player-01'].activeId).toBe('engineering');
  expect(test.owner.state.session.treasuries['player-01'].credits).toBe(100);
  if (width < 1280) test.click('conquest-page-next');
  test.click('conquest-research-applied');
  expect(test.owner.state.research['player-01']).toEqual({ completed: [], activeId: 'applied',
    progress: { engineering: 0, applied: 0 } });
  test.click('conquest-research-pause');
  expect(test.owner.state.research['player-01'].activeId).toBeNull();
  expect(test.find('conquest-research-forecast').text).toContain('проект не выбран');
  expect(test.write).not.toHaveBeenCalled();
  test.events.emit('shutdown');
});

it('creates without storage IO and cleans scene state and handlers on shutdown', () => {
  const test = fixture();
  expect(test.read).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  expect(test.keyboard.listenerCount('keydown-ESC')).toBe(1);
  test.events.emit('shutdown');
  expect(test.nodes.every(node => node.destroyed)).toBe(true);
  expect(test.keyboard.listenerCount('keydown-ESC')).toBe(0);
});

it.each([[1280, 720], [390, 844]])('shows own population and growth, refreshes on end, and hides enemy demographics at %ix%i', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  expect(test.find('conquest-population').text).toContain('5/10 млн');
  expect(test.find('conquest-population').text).toContain('+0,1 млн/свой ход');
  test.click('conquest-end');
  expect(test.find('conquest-population').text).toContain('5,1/10 млн');
  test.owner.selected = 'vega'; test.owner.render();
  expect(test.find('conquest-population').text).not.toContain('Население');
  test.owner.observer = 'player-02'; test.owner.render();
  expect(test.find('conquest-population').text).toContain('5/10 млн');
  test.events.emit('shutdown');
});

it('assigns mobile colony workers through captured controls without changing total population', () => {
  const test = fixture(new Map(), true, 390, 844);
  test.click('conquest-tab-production');
  test.click('conquest-workers-toggle');
  test.click('conquest-workers-industry-minus');
  test.click('conquest-workers-research-plus');
  expect(test.owner.state.colonyOutput.assignments.sol).toEqual({ industry: 4999, research: 1, culture: 0 });
  expect(test.owner.state.population.sol.population).toBe(5000);
  expect(test.find('conquest-workers-culture-plus').input.enabled).toBe(false);
  test.events.emit('shutdown');
});

it('keeps the mobile worker rows disjoint and renders the snapshot point rate', () => {
  const test = fixture(new Map(), true, 390, 844);
  test.owner.state.rules.colonyOutput.pointsPerWorker = 2;
  test.owner.replace(conquestSchema.parse(test.owner.state));
  test.click('conquest-tab-production');
  test.click('conquest-workers-toggle');
  test.click('conquest-workers-industry-minus');
  test.click('conquest-workers-research-plus');
  const controls = test.nodes.filter(node => !node.destroyed &&
    node.name.startsWith('conquest-workers-') && node.name !== 'conquest-workers-toggle');
  expect(controls).toHaveLength(6);
  for (const control of controls) {
    expect(control.width).toBeGreaterThanOrEqual(44);
    expect(control.height).toBeGreaterThanOrEqual(44);
    for (const other of controls) {
      if (other === control) continue;
      expect(control.x >= other.x + other.width || other.x >= control.x + control.width ||
        control.y >= other.y + other.height || other.y >= control.y + control.height).toBe(true);
    }
  }
  expect(test.nodes.some(node => !node.destroyed && node.text.includes('Наука: 1 · 2 очк./ход'))).toBe(true);
  test.events.emit('shutdown');
});

it('shows paused industry without inventing a one-turn estimate and refreshes the own-turn estimate', () => {
  const test = fixture();
  const state = test.owner.state, design = createDesign('fighter', true);
  state.session.ships = []; state.operations = {};
  const quote = getColonyProductionQuote(design, state.rules.colonyOutput);
  state.session.production.lastOrderId = 1;
  state.colonyOutput.assignments.sol = { industry: 0, research: 0, culture: 0 };
  state.colonyOutput.production.orders = [{ id: 1, factionId: 'player-01', systemId: 'sol', design,
    ...quote, productionProgress: 0 }];
  test.owner.replace(conquestSchema.parse(state));
  test.click('conquest-tab-production');
  expect(test.find('conquest-production-forecast').text).toContain('приостановлено');
  test.click('conquest-workers-industry-plus');
  expect(test.find('conquest-production-forecast').text).toContain(`${quote.productionCost} своих ходов`);
  test.events.emit('shutdown');
});

it('does not report or perform implicit founding for an armed ship', () => {
  const test = fixture();
  const state = createConquest(), design = createDesign('fighter', true);
  state.session.production.lastOrderId = 3;
  state.session.ships.push({ id: 3, factionId: 'player-01', systemId: 'eden', fuel: 3000, design });
  state.operations['3'] = createOperationalState(design);
  state.population.sol.population = 1000;
  state.colonyOutput.assignments.sol = { industry: 1000, research: 0, culture: 0 };
  test.owner.replace(state);
  test.click('conquest-end');
  expect(test.find('conquest-message').text).not.toContain('основание отложено');
  expect(test.owner.state.population.eden.population).toBe(0);
  test.events.emit('shutdown');
});

it('saves an owned campaign blueprint without paying production or creating a ship', () => {
  const test = fixture();
  const before = structuredClone(test.owner.state.session);
  const beforeProjects = structuredClone(test.owner.state.projects);
  test.click('conquest-projects');
  expect(test.find('campaign-project-panel')).toBeDefined();
  expect(test.find('campaign-project-save').input.enabled).toBe(true);
  test.click('campaign-project-save');
  const projects = test.owner.state.projects['player-01'].items;
  expect(projects).toHaveLength(1);
  expect(projects[0].factionId).toBe('player-01');
  expect(projects[0].design).not.toBe(beforeProjects['player-01'].items[0]?.design);
  expect(test.owner.state.session).not.toHaveProperty('projects');
  expect(test.owner.state.session.ships).toEqual(before.ships);
  expect(test.owner.state.session.production).toEqual(before.production);
  expect(test.owner.state.session.treasuries).toEqual(before.treasuries);
  expect(test.write).not.toHaveBeenCalled();
  test.click('campaign-project-copy');
  expect(test.owner.state.projects['player-01'].items).toHaveLength(2);
  expect(test.owner.state.projects['player-01'].items[0].design.slots).toEqual(test.owner.state.projects['player-01'].items[1].design.slots);
  expect(test.owner.state.projects['player-01'].items[0].design).not.toBe(test.owner.state.projects['player-01'].items[1].design);
  vi.stubGlobal('prompt', () => 'Renamed');
  test.click('campaign-project-rename');
  expect(test.owner.state.projects['player-01'].items[1].name).toBe('Renamed');
  test.click('campaign-project-delete');
  test.click('campaign-delete-confirm');
  expect(test.owner.state.projects['player-01'].items).toHaveLength(1);
  test.click('campaign-projects-close');
  test.click('campaign-dirty-confirm');
  expect(test.owner.state.session.schedule.turn).toBe(before.schedule.turn);
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('reenables save after editing a loaded project at %ix%i', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  if (width === 390) test.click('conquest-tab-actions');
  test.click('conquest-projects');
  test.click('campaign-project-save');
  test.click('campaign-projects-close');
  test.click('conquest-save');
  test.click('conquest-confirm');
  const loaded = decodeConquestSave(test.storage.get(CampaignSaveManager.STORAGE_KEY)!);
  test.owner.replace(loaded);
  if (width === 390) test.click('conquest-tab-actions');
  test.click('conquest-projects');
  if (width === 390) {
    test.click('campaign-project-list');
    test.click('campaign-project-choice-1');
  } else test.click('campaign-project-1');
  test.click('campaign-dirty-confirm');
  expect(test.find('campaign-project-save').input.enabled).toBe(false);
  const before = structuredClone(test.owner.state);
  test.click('slot-beam_1');
  test.click('campaign-choice-3');
  expect(test.find('design-save-status').text).toContain('Не сохранён');
  expect(test.find('campaign-project-save').input.enabled).toBe(true);
  test.click('campaign-projects-close');
  test.click('campaign-dirty-cancel');
  test.click('campaign-project-save');
  const beam = test.owner.state.projects['player-01'].items[0].design.slots.find(slot => slot.id === 'beam_1')?.component;
  const oldBeam = before.projects['player-01'].items[0].design.slots.find(slot => slot.id === 'beam_1')?.component;
  if (beam?.kind !== 'beam' || oldBeam?.kind !== 'beam') throw new Error('Missing beam');
  expect(beam.damage).toBeCloseTo(oldBeam.damage * 1.01);
  expect(test.owner.state.session).toEqual(before.session);
  expect(test.find('design-save-status').text).toContain('Сохранён');
  expect(test.find('campaign-project-save').input.enabled).toBe(false);
  test.events.emit('shutdown');
});

it('relayouts an open dirty project immediately on resize without losing its baseline or source', () => {
  const host = { innerWidth: 1280, innerHeight: 720, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal('window', host);
  const test = fixture();
  const camera = test.scene.cameras.main;
  Object.assign(test.scene, { scale: {
    getParentBounds: vi.fn(),
    setGameSize: (width: number, height: number) => { camera.width = width; camera.height = height; }
  } });
  const resize = host.addEventListener.mock.calls.find(call => call[0] === 'resize')![1] as () => void;
  test.click('conquest-projects');
  test.click('campaign-project-save');
  test.click('slot-beam_1');
  test.click('campaign-choice-3');
  const owner = test.owner as unknown as { projectPanel: {
    editor: { getConfiguration(): ReturnType<typeof createDesign> };
    hasUnsavedChanges(): boolean;
  } };
  const panel = owner.projectPanel;
  const draft = panel.editor.getConfiguration();
  const before = structuredClone(test.owner.state);
  const oldRoot = test.find('conquest-root');
  host.innerWidth = 390; host.innerHeight = 844;
  resize();
  expect(oldRoot.destroyed).toBe(true);
  expect(test.find('conquest-tab-map')).toBeDefined();
  expect(test.find('campaign-projects-close').x).toBe(278);
  expect(test.find('slot-beam_1').width).toBe(354);
  expect(owner.projectPanel).toBe(panel);
  expect(panel.editor.getConfiguration()).toEqual(draft);
  expect(panel.hasUnsavedChanges()).toBe(true);
  expect(test.find('campaign-project-save').input.enabled).toBe(true);
  expect(test.owner.state).toEqual(before);

  test.click('campaign-projects-close');
  host.innerWidth = 1280; host.innerHeight = 720;
  resize();
  expect(() => test.find('campaign-dirty-confirm')).toThrow();
  expect(test.find('campaign-projects-close').x).toBe(1168);
  expect(test.find('slot-beam_1').width).toBe(459);
  expect(panel.editor.getConfiguration()).toEqual(draft);
  expect(panel.hasUnsavedChanges()).toBe(true);
  test.click('campaign-project-save');
  expect(test.owner.state.projects['player-01'].items[0].design).toEqual(draft);
  expect(panel.hasUnsavedChanges()).toBe(false);
  test.click('campaign-projects-close');
  expect(() => test.find('campaign-dirty-confirm')).toThrow();
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('shows the full refit quote despite a long project name at %ix%i', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  const state = structuredClone(test.owner.state);
  state.research['player-01'].completed = state.researchTree.nodes.map(node => node.id);
  state.researchJournal['player-01'] = Object.fromEntries(state.research['player-01'].completed.map(id => [id, 1]));
  const ship = state.session.ships.find(ship => ship.id === 1)!;
  const design = { ...structuredClone(ship.design), name: 'Н'.repeat(80),
    slots: ship.design.slots.map(slot => ({ ...slot,
      component: slot.component ? { ...slot.component, technologyVariant: 'compact' as const } : null })) };
  const created = executeConquestCommand(state, { kind: 'createProject', name: design.name, design,
    factionId: 'player-01', expectedTurn: state.session.schedule.turn });
  if (!created.ok) throw new Error(created.message);
  test.owner.replace(created.state);
  test.click('conquest-tab-fleet'); test.click('conquest-ship-1'); test.click('conquest-refit'); test.click('choice-0');
  const quote = getRefitQuote(ship.design, design, state.rules.colonyOutput.productionCreditsPerPoint);
  expect(test.nodes.some(node => !node.destroyed && node.text.includes(`${quote.cost.credits} кр./${quote.cost.minerals} мин., ${quote.productionCost} очков`))).toBe(true);
  test.click('conquest-cancel');
  expect(test.owner.state.colonyOutput.projects).toEqual([]);
  test.events.emit('shutdown');
});

it('limits component variants and excludes presets outside the same research bands', () => {
  const test = fixture();
  test.click('conquest-projects');
  test.click('slot-beam_1');
  const beamChoices = test.nodes.filter(node => /^campaign-choice-\d+$/.test(node.name)).map(node => node.text);
  test.click('campaign-choice-next');
  beamChoices.push(...test.nodes.filter(node => /^campaign-choice-\d+$/.test(node.name)).map(node => node.text));
  expect(beamChoices.some(label => label.includes('accuracy +1%'))).toBe(true);
  expect(beamChoices.some(label => label.includes('accuracy +10%'))).toBe(false);
  expect(beamChoices.some(label => label.includes('accuracy −10%'))).toBe(false);
  test.click('campaign-choice-cancel');

  test.click('campaign-project-preset');
  expect(test.nodes.filter(node => !node.destroyed && /^campaign-preset-\d+$/.test(node.name))
    .some(node => node.text.includes('Истребитель'))).toBe(false);
  test.click('campaign-preset-cancel');
  test.click('campaign-project-save');
  const savedPreset = test.owner.state.projects['player-01'].items[0].design;
  expect(savedPreset.hullId).toBe('fighter');
  expect(isCombatPresetDesign(savedPreset)).toBe(false);

  const owner = test.owner as unknown as { projectPanel: {
    editor: {
      getConfiguration(): ReturnType<typeof createCombatDesign>;
      installEquipment(slotId: string, component: NonNullable<ReturnType<typeof createCombatDesign>['slots'][number]['component']>): boolean;
      setCampaignDesign(design: ReturnType<typeof createCombatDesign>): void;
    };
    save(): void;
  } };
  const panel = owner.projectPanel;
  const savedDesign = panel.editor.getConfiguration();
  const illegal = structuredClone(savedDesign);
  const beam = illegal.slots.find(slot => slot.id === 'beam_1')?.component;
  if (!beam || beam.kind !== 'beam') throw new Error('Fighter preset is missing its beam');
  const outOfBand = { ...beam, accuracy: 0.1 };
  expect(panel.editor.installEquipment('beam_1', outOfBand)).toBe(false);
  expect(panel.editor.getConfiguration()).toEqual(savedDesign);

  panel.editor.setCampaignDesign(illegal);
  panel.save();
  expect(test.owner.state.projects['player-01'].items[0].design).toEqual(savedPreset);
  test.events.emit('shutdown');
});

it('accepts only in-band presets after unlock and does not expose closed preset modules', () => {
  const test = fixture();
  const advanced = structuredClone(test.owner.state);
  advanced.research['player-01'].completed = advanced.researchTree.nodes.map(node => node.id);
  advanced.researchJournal['player-01'] = Object.fromEntries(advanced.research['player-01'].completed.map(id => [id, 1]));
  test.owner.replace(conquestSchema.parse(advanced));
  test.click('conquest-projects');
  test.click('campaign-project-preset');
  expect(test.nodes.filter(node => !node.destroyed && /^campaign-preset-\d+$/.test(node.name))
    .some(node => node.text.includes('Дредноут'))).toBe(false);
  test.click('campaign-preset-0');
  test.click('campaign-dirty-confirm');
  test.click('campaign-project-save');

  const saved = test.owner.state.projects['player-01'].items[0];
  expect(isCombatPresetDesign(saved.design)).toBe(true);
  const editorOwner = test.owner as unknown as { projectPanel: {
    editor: {
      getConfiguration(): ReturnType<typeof createCombatDesign>;
      installEquipment(slotId: string, component: NonNullable<ReturnType<typeof createCombatDesign>['slots'][number]['component']>): boolean;
    };
  } };
  const editor = editorOwner.projectPanel.editor;
  const engine = saved.design.slots.find(slot => slot.id === 'engine_1')?.component;
  if (!engine || engine.kind !== 'engine') throw new Error('Dreadnought preset is missing its engine');
  const exactPreset = editor.getConfiguration();
  expect(editor.installEquipment('engine_1', { ...engine, thrust: 9999 })).toBe(false);
  expect(editor.getConfiguration()).toEqual(exactPreset);

  test.click('campaign-project-1');
  test.click('slot-engine_1');
  const engineChoices: string[] = [];
  for (let page = 0; page < 4; page++) {
    engineChoices.push(...test.nodes.filter(node => !node.destroyed && /^campaign-choice-\d+$/.test(node.name))
      .map(node => node.text));
    const indicator = test.nodes.find(node => !node.destroyed && /^\d+ \/ \d+$/.test(node.text));
    if (!indicator || Number(indicator.text.split(' / ')[0]) >= Number(indicator.text.split(' / ')[1])) break;
    test.click('campaign-choice-next');
  }
  expect(engineChoices.some(label => label.includes('Линейный двигатель'))).toBe(false);
  test.events.emit('shutdown');
});

it('protects a dirty campaign draft on close and keeps mobile editor controls touch-sized', () => {
  const test = fixture(new Map(), true, 390, 844);
  const before = structuredClone(test.owner.state);
  test.click('conquest-tab-actions');
  test.click('conquest-projects');
  for (const name of ['campaign-project-save', 'campaign-project-new', 'campaign-project-preset',
    'change-hull', 'slot-engine_1', 'slot-beam_1']) {
    const control = test.find(name);
    expect(control.width).toBeGreaterThanOrEqual(44);
    expect(control.height).toBeGreaterThanOrEqual(44);
    expect(control.fontSize).toBeGreaterThanOrEqual(14);
  }
  const navBottom = Math.max(test.find('campaign-project-prev').y + test.find('campaign-project-prev').height,
    test.find('campaign-project-list').y + test.find('campaign-project-list').height,
    test.find('campaign-project-next').y + test.find('campaign-project-next').height);
  const toolbarTop = Math.min(test.find('campaign-project-save').y, test.find('campaign-project-new').y,
    test.find('campaign-project-copy').y);
  expect(toolbarTop).toBeGreaterThanOrEqual(navBottom);
  test.click('campaign-projects-close');
  expect(test.find('campaign-dirty-confirm')).toBeDefined();
  test.click('campaign-dirty-cancel');
  expect(test.find('campaign-project-panel')).toBeDefined();
  expect(test.owner.state).toEqual(before);
  test.events.emit('shutdown');
});

it('pauses a pending AI ticket when the campaign editor opens and does not resume it implicitly', () => {
  const test = fixture();
  test.click('conquest-new');
  test.click('conquest-new-ai');
  test.click('conquest-end');
  expect(test.tasks).toHaveLength(1);
  test.click('conquest-projects');
  expect(test.tasks[0].remove).toHaveBeenCalledOnce();
  test.click('campaign-projects-close');
  test.click('campaign-dirty-confirm');
  expect(test.owner.state.session.schedule.turn).toBe(2);
  expect(test.tasks).toHaveLength(1);
  test.events.emit('shutdown');
});

it('starts only after saving the selected generated map and exposes the 2..8 participant selector', () => {
  const test = fixture(new Map(), false);
  expect(test.owner.state).toBeUndefined();
  expect(test.write).not.toHaveBeenCalled();
  expect(test.find('conquest-participants').text).toBe('Участники: 2');
  expect(test.find('conquest-participants-minus').input.enabled).toBe(true);
  expect(test.find('conquest-participants-plus').input.enabled).toBe(true);
  expect(test.find('conquest-world-count').text).toBe('Миров: 40');
  test.click('conquest-worlds-plus'); test.click('conquest-worlds-minus-ten');
  vi.spyOn(browserGenerator, 'createGalaxySeed').mockReturnValue(12345);
  test.click('conquest-new-local');
  expect(test.owner.state.session.galaxy.systems).toHaveLength(31);
  expect(test.write).toHaveBeenCalledTimes(1);
  const decoded = decodeGalaxyMap(test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY)!);
  expect(decoded).toMatchObject({ ok: true, map: test.owner.state.session.galaxy.map });
  expect(test.owner.state.seed).toBe(12345);
  expect(test.nodes.filter(node => !node.destroyed && node.name.startsWith('conquest-system-'))).toHaveLength(31);
  test.click('conquest-select-world');
  test.click('choice-2');
  expect(test.owner.selected).toBe('world-003');
  test.events.emit('shutdown');
});

it('lets a new campaign choose one or more victory goals and requires at least one', () => {
  const test = fixture(new Map(), false);
  expect(test.find('conquest-goal-science').text).toBe('✓ Научная');
  expect(test.find('conquest-goal-diplomacy').text).toBe('✓ Дипломатическая');
  expect(test.find('conquest-goal-military').text).toBe('✓ Военная');
  test.click('conquest-goal-science');
  test.click('conquest-goal-diplomacy');
  test.click('conquest-goal-military');
  expect(test.find('conquest-generation-error').text).toContain('хотя бы одну цель');
  vi.spyOn(browserGenerator, 'createGalaxySeed').mockReturnValue(12345);
  test.click('conquest-new-local');
  expect(test.owner.state.victory.enabled).toEqual(['military']);
  test.events.emit('shutdown');
});

it('bounds world count and cancel never generates or writes', () => {
  const test = fixture();
  const before = structuredClone(test.owner.state);
  const generate = vi.spyOn(browserGenerator, 'generateBrowserGalaxy');
  test.click('conquest-new');
  for (let index = 0; index < 30; index++) test.click('conquest-worlds-plus-ten');
  expect(test.find('conquest-world-count').text).toBe('Миров: 256');
  for (let index = 0; index < 30; index++) test.click('conquest-worlds-minus-ten');
  expect(test.find('conquest-world-count').text).toBe('Миров: 6');
  test.click('conquest-new-cancel');
  expect(generate).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  expect(test.owner.state).toEqual(before);
  test.events.emit('shutdown');
});

it.each([3, 8])('starts P=%i from the browser with per-participant homes and targets', participantCount => {
  const test = fixture(new Map(), false);
  for (let index = 0; index < participantCount - 2; index++) test.click('conquest-participants-plus');
  vi.spyOn(browserGenerator, 'createGalaxySeed').mockReturnValue(12345);
  test.click('conquest-new-local');
  expect(test.owner.state.session.schedule.order).toHaveLength(participantCount);
  expect(test.owner.state.participants).toHaveLength(participantCount);
  expect(test.owner.state.participants.map(participant => participant.id)).toEqual(
    test.owner.state.session.schedule.order);
  expect(test.owner.state.session.galaxy.systems).toHaveLength(40);
  expect(test.owner.state.seed).toBe(12345);
  test.events.emit('shutdown');
});

it('saves and loads P=3 without generation or latest-map access', () => {
  const test = fixture(new Map(), false);
  test.click('conquest-participants-plus');
  vi.spyOn(browserGenerator, 'createGalaxySeed').mockReturnValue(12345);
  test.click('conquest-new-local');
  const saved = structuredClone(test.owner.state);
  test.click('conquest-save');
  test.click('conquest-confirm');
  test.click('conquest-new');
  test.click('conquest-new-local');
  const latest = test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY);
  const generate = vi.spyOn(browserGenerator, 'generateBrowserGalaxy');
  test.read.mockClear();
  test.write.mockClear();
  test.click('conquest-load');
  test.click('conquest-confirm');
  expect(test.owner.state).toEqual(saved);
  expect(test.owner.state.session.schedule.order).toEqual(['player-01', 'player-02', 'player-03']);
  expect(generate).not.toHaveBeenCalled();
  expect(test.write).not.toHaveBeenCalled();
  expect(test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY)).toBe(latest);
  test.events.emit('shutdown');
});

it('refuses startup on local write failure without changing the current campaign or previous map', () => {
  const test = fixture();
  test.click('conquest-new'); test.click('conquest-new-local');
  const before = structuredClone(test.owner.state), bytes = test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY);
  test.write.mockImplementation(() => { throw new Error('quota'); });
  test.click('conquest-new'); test.click('conquest-worlds-plus'); test.click('conquest-new-ai');
  expect(test.owner.state).toEqual(before);
  expect(test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY)).toBe(bytes);
  expect(test.find('conquest-generation-error').text).toContain('не запущена');
  test.click('conquest-new-cancel');
  test.events.emit('shutdown');
});

it('load restores the saved map rather than generating or reading the latest-map slot', () => {
  const test = fixture();
  test.click('conquest-new'); test.click('conquest-new-ai');
  test.click('conquest-end');
  const saved = structuredClone(test.owner.state);
  test.click('conquest-save'); test.click('conquest-confirm');
  test.click('conquest-new'); test.click('conquest-worlds-plus'); test.click('conquest-new-local');
  const latest = test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY);
  const generate = vi.spyOn(browserGenerator, 'generateBrowserGalaxy');
  test.read.mockClear(); test.write.mockClear();
  test.click('conquest-load'); test.click('conquest-confirm');
  expect(test.owner.state).toEqual(saved);
  expect(test.owner.phase).toBe('paused');
  expect(generate).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  expect(test.read).toHaveBeenCalledExactlyOnceWith(CampaignSaveManager.STORAGE_KEY);
  expect(test.storage.get(LocalGalaxyMapRepository.STORAGE_KEY)).toBe(latest);
  test.events.emit('shutdown');
});

it('rejects late asynchronous map-repository completion after shutdown and reentry', async () => {
  const test = fixture();
  let resolve!: (value: { ok: true }) => void;
  const save = vi.fn(() => new Promise<{ ok: true }>(done => { resolve = done; }));
  Object.assign(test.scene, { mapRepository: { save } });
  test.click('conquest-new'); test.click('conquest-new-local');
  test.click('conquest-new-ai');
  expect(save).toHaveBeenCalledOnce();
  test.events.emit('shutdown');
  test.scene.create();
  const before = test.owner.state;
  resolve({ ok: true }); await Promise.resolve();
  expect(test.owner.state).toBe(before);
  test.click('conquest-new-cancel');
  test.events.emit('shutdown');
});

it('draws the replay backdrop once and only clears the dynamic layer per frame', () => {
  const test = fixture();
  const graphics: { clear: ReturnType<typeof vi.fn>; fillStyle: ReturnType<typeof vi.fn>;
    fillRect: ReturnType<typeof vi.fn>; lineStyle: ReturnType<typeof vi.fn>; lineBetween: ReturnType<typeof vi.fn>;
    fillTriangle: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }[] = [];
  const add = test.scene.add as unknown as { graphics(): unknown };
  add.graphics = () => {
    const object = {} as (typeof graphics)[number];
    object.clear = vi.fn(); object.destroy = vi.fn();
    object.fillStyle = vi.fn(() => object); object.fillRect = vi.fn(() => object);
    object.lineStyle = vi.fn(() => object); object.lineBetween = vi.fn(() => object);
    object.fillTriangle = vi.fn(() => object);
    graphics.push(object);
    return object;
  };
  const owner = test.scene as unknown as {
    frames: { seconds: number; ships: { id: number; factionId: 'player-01' | 'player-02'; x: number; y: number; hull: number }[]; events: [] }[];
    openReplay(): void; update(time: number, delta: number): void; pauseAi(): void; render(): void;
  };
  owner.frames = [{ seconds: 0, ships: [{ id: 1, factionId: 'player-01', x: 200, y: 200, hull: 100 }], events: [] }];
  owner.pauseAi = vi.fn(); owner.render = vi.fn();

  owner.openReplay();
  owner.update(0, 16); owner.update(16, 16);

  expect(graphics).toHaveLength(2);
  expect(graphics[0].fillRect).toHaveBeenCalledOnce();
  expect(graphics[0].fillRect).toHaveBeenCalledWith(0, 0, 1280, 720);
  expect(graphics[0].clear).not.toHaveBeenCalled();
  expect(graphics[1].clear).toHaveBeenCalledTimes(2);
  closeShipyardModal(test.scene);
  test.events.emit('shutdown');
});

it('bounds replay time, ignores invalid deltas and tolerates disappearing frames without changing the campaign', () => {
  const test = fixture(), before = structuredClone(test.owner.state);
  const owner = test.scene as unknown as {
    frames: { seconds: number; ships: { id: number; factionId: 'player-01'; x: number; y: number; hull: number }[]; events: [] }[];
    replay?: { seconds: number; paused: boolean };
    openReplay(): void;
  };
  owner.frames = [0, 1].map(seconds => ({ seconds,
    ships: [{ id: 1, factionId: 'player-01', x: 200, y: 200, hull: 100 }], events: [] }));
  owner.openReplay();
  for (const delta of [NaN, Infinity, -Infinity, -1]) {
    test.scene.update(0, delta);
    expect(owner.replay?.seconds).toBe(0);
  }
  test.scene.update(0, 62.5);
  expect(owner.replay?.seconds).toBe(0.5);
  test.scene.update(0, Number.MAX_VALUE);
  expect(owner.replay?.seconds).toBe(1);
  test.scene.update(0, 16);
  expect(owner.replay?.seconds).toBe(1);
  expect(test.owner.state).toEqual(before);
  owner.frames = [];
  expect(() => test.scene.update(0, 16)).not.toThrow();
  expect(owner.replay).toBeUndefined();
  closeShipyardModal(test.scene);
  test.events.emit('shutdown');
});

it('guards obsolete callbacks and consumes each scheduled AI ticket only once', () => {
  const test = fixture();
  test.click('conquest-new'); test.click('conquest-new-ai');
  const oldEnd = test.find('conquest-end').listeners('pointerdown')[0];
  test.click('conquest-end');
  expect(test.owner.state.session.schedule.turn).toBe(2);
  expect(test.tasks).toHaveLength(1);
  oldEnd(); expect(test.owner.state.session.schedule.turn).toBe(2);
  const executor = vi.spyOn(ai, 'executeConquestAiTurn');
  test.tasks[0].callback(); test.tasks[0].callback();
  expect(executor).toHaveBeenCalledTimes(1);
  expect(test.owner.state.session.schedule.turn, `${test.owner.phase}: ${test.find('conquest-message').text}`).toBe(3);
});

it.each([[1280, 720], [390, 844]] as const)('sequences captured AI tickets and keeps observation separate from control at %sx%s', (width, height) => {
  const generated = generateGalaxy({ worldCount: 12, participantCount: 3, seed: 41,
    generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4' });
  if (!generated.ok) throw new Error(generated.message);
  const state = createConquest({ mode: 'campaign', human: 'player-01', aiPolicy: 'conquest-v1' }, undefined, 41, generated.map);
  const test = fixture(new Map(), true, width, height);
  test.owner.replace(state);
  const execute = vi.spyOn(ai, 'executeConquestAiTurn');
  const showsAiPhase = () => test.nodes.some(node => !node.destroyed && node.text.includes('scheduled') &&
    (node.text.includes('AI:') || node.text.includes('Компьютер:')));
  const selectObserver = () => {
    if (width < 1280) test.click('conquest-tab-actions');
    test.click('conquest-side');
  };

  test.click('conquest-end');
  expect(test.tasks).toHaveLength(1);
  expect(test.owner.state.session.schedule.turn).toBe(2);
  expect(showsAiPhase()).toBe(false);

  selectObserver();
  expect(test.owner.observer).toBe('player-02');
  expect(test.owner.state.control).toEqual(state.control);
  expect(test.owner.state.session.schedule.turn).toBe(2);
  expect(showsAiPhase()).toBe(true);
  test.click('conquest-resume');
  expect(test.tasks[0].remove).toHaveBeenCalledOnce();
  test.click('conquest-resume'); test.click('conquest-confirm');
  test.tasks[0].callback();
  expect(execute).not.toHaveBeenCalled();
  test.tasks[1].callback();
  expect(execute).toHaveBeenCalledTimes(1);
  expect(execute.mock.calls[0]?.slice(1)).toEqual(['player-02', 2]);
  expect(test.tasks).toHaveLength(3);
  expect(test.owner.state.session.schedule).toMatchObject({ activeIndex: 2, turn: 3, round: 1 });
  expect(showsAiPhase()).toBe(false);
  selectObserver();
  expect(test.owner.observer).toBe('player-03');
  expect(showsAiPhase()).toBe(true);
  test.tasks[2].callback();
  expect(execute).toHaveBeenCalledTimes(2);
  expect(test.owner.state.session.schedule).toMatchObject({ activeIndex: 0, turn: 4, round: 2 });
  expect(test.tasks).toHaveLength(3);
  expect(test.owner.state.control).toEqual(state.control);

  const beforeTakeover = structuredClone(test.owner.state);
  if (width < 1280) test.click('conquest-tab-actions');
  test.click('conquest-takeover'); test.click('conquest-confirm');
  expect(test.owner.state).toEqual({ ...beforeTakeover, control: { mode: 'local' } });
  expect(test.find('conquest-end').input.enabled).toBe(true);
  test.events.emit('shutdown');
});

it('save cancels AI before confirmation and cancel does not reschedule', () => {
  const test = fixture();
  test.click('conquest-new'); test.click('conquest-new-ai'); test.click('conquest-end');
  const before = structuredClone(test.owner.state);
  test.write.mockClear();
  test.click('conquest-save');
  expect(test.tasks[0].remove).toHaveBeenCalledTimes(1);
  expect(test.write).not.toHaveBeenCalled();
  test.click('conquest-cancel'); test.tasks[0].callback();
  expect(test.owner.state).toEqual(before);
  expect(test.owner.phase).toBe('paused');
  expect(test.tasks).toHaveLength(1);
});

it('saves a full version8 snapshot and loads AI-red paused in a fresh scene', () => {
  const test = fixture();
  test.click('conquest-new'); test.click('conquest-new-ai'); test.click('conquest-end');
  const before = structuredClone(test.owner.state);
  test.click('conquest-save'); test.click('conquest-confirm');
  const bytes = test.storage.get(CampaignSaveManager.STORAGE_KEY)!;
  expect(decodeConquestSave(bytes)).toEqual(before);
  test.events.emit('shutdown');
  const restored = fixture(test.storage);
  expect(restored.owner.state.session.schedule.turn).toBe(1);
  restored.click('conquest-load'); restored.click('conquest-confirm');
  expect(restored.owner.state).toEqual(before);
  expect(restored.owner.phase).toBe('paused'); expect(restored.tasks).toHaveLength(0);
  restored.click('conquest-resume'); restored.click('conquest-confirm');
  restored.tasks[0].callback();
  expect(restored.owner.state.session.schedule.turn).toBe(3);
});

it('completed campaigns remain readonly while save and inspection stay available', () => {
  const test = fixture(), completed = createConquest();
  for (const system of completed.session.galaxy.systems.filter(system => ['sol', 'eden', 'nexus', 'vega'].includes(system.id))) {
    system.ownerId = 'player-01'; if (!system.exploredBy.includes('player-01')) system.exploredBy.push('player-01');
    completed.surveys['player-01'][system.id] = completed.environment[system.id];
  }
  const resolved = executeConquestCommand(completed, {
    kind: 'endTurn', factionId: 'player-01', expectedTurn: completed.session.schedule.turn
  });
  if (!resolved.ok) throw new Error(resolved.message);
  test.owner.replace(resolved.state);
  expect(test.find('conquest-end').input.enabled).toBe(false);
  expect(test.find('conquest-ai').input.enabled).toBe(false);
  test.click('conquest-tab-fleet'); test.click('conquest-save'); test.click('conquest-confirm');
  expect(test.owner.state).toEqual(resolved.state);
  expect(test.write).toHaveBeenCalledTimes(1);
});

it('clamps production and fleet pages immediately after deploy, arrival and battle losses', () => {
  const test = fixture();
  const design = createDesign('fighter', true);
  const state = test.owner.state;
  state.session.ships = []; state.operations = {};
  state.session.production.lastOrderId = 5;
  state.colonyOutput.production.completed = Array.from({ length: 5 }, (_, index) => ({
    id: index + 1, factionId: 'player-01' as const, systemId: 'sol' as const, design: structuredClone(design)
  }));
  test.owner.state = conquestSchema.parse(state);
  test.click('conquest-tab-production');
  test.click('conquest-page-next');
  expect(test.nodes.some(node => !node.destroyed && node.text === '2 / 2')).toBe(true);
  test.click('conquest-order-5');
  expect(test.nodes.some(node => !node.destroyed && node.text === '1 / 1')).toBe(true);
  expect(test.find('conquest-order-4')).toBeDefined();
  expect(() => test.find('conquest-order-5')).toThrow();
  for (const id of [4, 3, 2, 1]) test.click(`conquest-order-${id}`);
  expect(test.owner.state.session.ships.map(ship => ship.id)).toEqual([5, 4, 3, 2, 1]);
  test.owner.page = 1;
  test.owner.render();
  expect(test.nodes.some(node => !node.destroyed && node.text === '1 / 1')).toBe(true);

  test.click('conquest-tab-fleet');
  test.owner.page = 1;
  test.owner.render();
  expect(test.nodes.some(node => !node.destroyed && node.text === '2 / 2')).toBe(true);
  const movement = executeConquestCommand(test.owner.state, {
    kind: 'sendShip', factionId: 'player-01', expectedTurn: 1, systemId: 'sol', shipId: 5, destinationId: 'eden'
  });
  if (!movement.ok) throw new Error(movement.message);
  test.owner.state = movement.state;
  test.owner.render();
  test.click('conquest-end');
  expect(test.owner.state.session.ships.find(ship => ship.id === 5)?.systemId).toBe('eden');
  expect(test.nodes.some(node => !node.destroyed && node.text === '1 / 1')).toBe(true);

  const casualtyDesign = structuredClone(design);
  casualtyDesign.slots.find(slot => slot.id === 'beam_1')!.component = null;
  for (let id = 6; id <= 10; id++) {
    test.owner.state.session.ships.push({ id, factionId: 'player-02', systemId: 'sol', fuel: 3000, design: structuredClone(casualtyDesign) });
    const operation = createOperationalState(casualtyDesign);
    operation.hull = 1;
    test.owner.state.operations[String(id)] = operation;
  }
  test.owner.state.session.production.lastOrderId = 10;
  test.owner.state = conquestSchema.parse(test.owner.state);
  test.owner.observer = 'player-02';
  test.owner.selected = 'sol';
  test.owner.page = 1;
  test.owner.render();
  expect(test.nodes.some(node => !node.destroyed && node.text === '2 / 2')).toBe(true);
  const battle = executeConquestCommand(test.owner.state, { kind: 'endTurn', factionId: 'player-02', expectedTurn: 2 });
  if (!battle.ok) throw new Error(battle.message);
  test.owner.state = battle.state;
  test.owner.page = 1;
  test.owner.render();
  expect(battle.state.session.ships.filter(ship => ship.factionId === 'player-02' && ship.systemId === 'sol')).toHaveLength(0);
  expect(test.nodes.some(node => !node.destroyed && node.text === '1 / 1')).toBe(true);
  test.owner.tab = 'battles';
  test.owner.page = 1;
  test.owner.render();
  expect(test.nodes.some(node => !node.destroyed && node.text === '1 / 1')).toBe(true);
  test.owner.tab = 'research';
  test.owner.page = 99;
  test.owner.render();
  expect(test.nodes.some(node => !node.destroyed && node.text === `${Math.ceil(test.owner.state.researchTree.nodes.length / 2)} / ${Math.ceil(test.owner.state.researchTree.nodes.length / 2)}`)).toBe(true);
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('keeps primary controls >=44 and text >=14 at %sx%s', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  const sections = width === 390 ? ['map', 'research', 'production', 'fleet', 'battles', 'actions'] :
    ['research', 'production', 'fleet', 'battles'];
  for (const section of sections) {
    test.click(`conquest-tab-${section}`);
    const controls = test.nodes.filter(node => !node.destroyed && node.name.startsWith('conquest-') && node.width > 0);
    for (const node of controls) {
      expect(node.width).toBeGreaterThanOrEqual(44); expect(node.height).toBeGreaterThanOrEqual(44);
      expect(node.x).toBeGreaterThanOrEqual(0); expect(node.x + node.width).toBeLessThanOrEqual(width);
      expect(node.y + node.height).toBeLessThanOrEqual(height);
    }
    for (let i = 0; i < controls.length; i++) for (const other of controls.slice(i + 1)) {
      const node = controls[i];
      expect(node.x >= other.x + other.width || other.x >= node.x + node.width ||
        node.y >= other.y + other.height || other.y >= node.y + node.height,
      `${node.name} (${node.x},${node.y},${node.width},${node.height}) overlaps ${other.name} (${other.x},${other.y},${other.width},${other.height})`).toBe(true);
    }
    expect(test.nodes.filter(node => !node.destroyed && node.text).every(node => node.fontSize >= 14)).toBe(true);
  }
  test.events.emit('shutdown');
});

it.each([[1280, 720], [390, 844]])('help and ESC never command, write or exit twice at %sx%s', (width, height) => {
  const test = fixture(new Map(), true, width, height);
  const before = structuredClone(test.owner.state), end = test.find('conquest-end').listeners('pointerdown')[0];
  test.click('conquest-help'); end();
  test.click('conquest-help-next');
  const obsolete = test.find('conquest-help-next').listeners('pointerdown')[0];
  test.keyboard.emit('keydown-ESC'); obsolete();
  expect(test.owner.state).toEqual(before);
  expect(test.write).not.toHaveBeenCalled(); expect(test.read).not.toHaveBeenCalled();
  expect(test.keyboard.listenerCount('keydown-ESC')).toBe(1);
  expect(test.find('conquest-root').destroyed).toBe(false);
  test.click('conquest-help'); test.click('conquest-help-close');
  if (width === 390) test.click('conquest-tab-actions');
  test.click('conquest-save');
  expect(() => test.click('conquest-help')).not.toThrow();
  expect(() => test.find('conquest-help-body')).toThrow();
  test.click('conquest-cancel');
  expect(test.write).not.toHaveBeenCalled();
  test.events.emit('shutdown'); test.scene.create(); closeShipyardModal(test.scene);
  expect(test.keyboard.listenerCount('keydown-ESC')).toBe(1);
  expect(test.nodes.filter(node => !node.destroyed && node.name === 'conquest-root')).toHaveLength(1);
  test.events.emit('shutdown');
});

it.each(['Очень длинное название проекта '.repeat(2).trim(), 'W'.repeat(80), '🚀'.repeat(40)])('mobile displays the full refusal and preserves long name %s', name => {
  const test = fixture(new Map(), true, 390, 844);
  const design = createDesign('fighter', true); design.name = name;
  const state = test.owner.state;
  state.session.ships = []; state.operations = {};
  state.session.treasuries['player-01'].credits = 0;
  state.session.production.lastOrderId = 1;
  state.colonyOutput.production.completed.push({ id: 1, factionId: 'player-01', systemId: 'sol', design });
  test.owner.replace(conquestSchema.parse(state));
  test.click('conquest-tab-research');
  const before = structuredClone(test.owner.state);
  const result = executeConquestCommand(before, { kind: 'research', factionId: 'player-01', expectedTurn: 1, technologyId: 'ordnance' });
  expect(result.ok).toBe(false);
  for (let page = 0; page < 3; page++) test.click('conquest-page-next');
  test.click('conquest-research-ordnance');
  expect(test.find('conquest-message').text).toBe(!result.ok ? result.message : '');
  expect(test.owner.state).toEqual(before);
  test.click('conquest-tab-production'); test.click('conquest-order-1');
  test.click('conquest-tab-fleet');
  expect(test.find('conquest-ship-1').text).toContain('…');
  expect(Array.from(test.find('conquest-ship-1').text).every(character =>
    character.length === 2 || !/[\uD800-\uDFFF]/.test(character))).toBe(true);
  expect(test.owner.state.session.ships[0].design.name).toBe(design.name);
  test.click('conquest-ship-1');
  expect(test.nodes.some(node => !node.destroyed && node.text.includes('бак 3.000/3.000'))).toBe(true);
  test.events.emit('shutdown');
});

it('keeps a long participant name on one mobile status line', () => {
  const generated = generateGalaxy({ worldCount: 12, participantCount: 3, seed: 41,
    generatorVersion: 'galaxy-generator-v4', profileId: 'balanced-start-v4' });
  if (!generated.ok) throw new Error(generated.message);
  generated.map.participants[0].name = 'Участник '.repeat(8).trim();
  const state = createConquest(undefined, undefined, 41, generated.map);
  const test = fixture(new Map(), false, 390, 844);
  test.owner.replace(state);
  const status = test.find('conquest-status');
  const treasury = test.nodes.find(node => node.text.startsWith('Кредиты'));
  expect(status.text).toContain('Ход 1 · ');
  expect(status.text).toContain('…');
  expect(status.text).not.toContain(generated.map.participants[0].name);
  expect(status.text).not.toContain('\n');
  expect(status.context.measureText(status.text).width).toBeLessThanOrEqual(366);
  expect(treasury?.y).toBe(44);
  test.events.emit('shutdown');
});

it.each([6, 40, 256])('mobile can choose the last of %s worlds without generation or storage IO', count => {
  const test = fixture(new Map(), false, 390, 844);
  const desired = count - 40;
  for (let i = 0; i < Math.ceil(Math.abs(desired) / 10); i++) test.click(desired < 0 ? 'conquest-worlds-minus-ten' : 'conquest-worlds-plus-ten');
  for (let i = 0; i < 4 && test.find('conquest-world-count').text !== `Миров: ${count}`; i++) test.click('conquest-worlds-minus');
  test.click('conquest-new-local');
  expect(test.owner.state.session.galaxy.systems).toHaveLength(count);
  const generate = vi.spyOn(browserGenerator, 'generateBrowserGalaxy');
  test.read.mockClear(); test.write.mockClear();
  test.click('conquest-select-world');
  for (let i = 0; i < Math.floor((count - 1) / 8); i++) test.click('choice-next');
  test.click(`choice-${count - 1}`);
  expect(test.owner.selected).toBe(test.owner.state.session.galaxy.systems[count - 1].id);
  expect(generate).not.toHaveBeenCalled(); expect(test.read).not.toHaveBeenCalled(); expect(test.write).not.toHaveBeenCalled();
  test.events.emit('shutdown');
});

it('mobile help pauses AI and completed controls stay readonly with inspection and save available', () => {
  const test = fixture(new Map(), false, 390, 844);
  test.click('conquest-new-ai'); test.click('conquest-end');
  const before = structuredClone(test.owner.state);
  test.click('conquest-help'); test.keyboard.emit('keydown-ESC'); test.tasks[0].callback();
  expect(test.owner.state).toEqual(before); expect(test.owner.phase).toBe('paused');
  expect(test.owner.phase).toBe('paused');
  expect(test.find('conquest-status').text).not.toContain('paused');
  const completed = createConquest();
  for (const system of completed.session.galaxy.systems.filter(system => ['sol', 'eden', 'nexus', 'vega'].includes(system.id))) {
    system.ownerId = 'player-01'; if (!system.exploredBy.includes('player-01')) system.exploredBy.push('player-01');
    completed.surveys['player-01'][system.id] = completed.environment[system.id];
  }
  const resolved = executeConquestCommand(completed, {
    kind: 'endTurn', factionId: 'player-01', expectedTurn: completed.session.schedule.turn
  });
  if (!resolved.ok) throw new Error(resolved.message);
  test.owner.replace(resolved.state);
  expect(test.find('conquest-status').text).toContain('только просмотр');
  expect(test.find('conquest-end').input.enabled).toBe(false);
  expect(test.find('conquest-colonize').input.enabled).toBe(false);
  test.click('conquest-tab-actions'); test.click('conquest-save'); test.click('conquest-confirm');
  expect(test.owner.state).toEqual(resolved.state);
  test.events.emit('shutdown');
});

it('forwards host-consumed Escape once and removes viewport/native listeners on shutdown and reentry', () => {
  const host = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal('window', host);
  const test = fixture(new Map(), true, 390, 844);
  expect(host.addEventListener.mock.calls.map(call => call[0])).toEqual(['resize', 'keydown']);
  const before = structuredClone(test.owner.state);
  test.click('conquest-help');
  const event = { key: 'Escape', defaultPrevented: true };
  test.keyboard.active = false;
  test.owner.forwardEscape(event);
  expect(test.find('conquest-help-body')).toBeDefined();
  test.keyboard.active = true;
  test.owner.forwardEscape(event);
  test.keyboard.emit('keydown-ESC', event);
  test.owner.forwardEscape(event);
  expect(() => test.find('conquest-help-body')).toThrow();
  expect(() => test.find('conquest-confirm')).toThrow();
  expect(test.owner.state).toEqual(before);
  test.click('conquest-help');
  const normal = { key: 'Escape', defaultPrevented: false };
  test.owner.forwardEscape(normal);
  expect(test.find('conquest-help-body')).toBeDefined();
  test.keyboard.emit('keydown-ESC', normal);
  expect(() => test.find('conquest-help-body')).toThrow();
  expect(test.write).not.toHaveBeenCalled();
  test.events.emit('shutdown');
  expect(host.removeEventListener.mock.calls).toEqual(host.addEventListener.mock.calls);
  test.owner.forwardEscape({ key: 'Escape', defaultPrevented: true });
  test.scene.create(); closeShipyardModal(test.scene); test.events.emit('shutdown');
  expect(host.removeEventListener.mock.calls).toEqual(host.addEventListener.mock.calls);
  expect(test.keyboard.listenerCount('keydown-ESC')).toBe(0);
});