import type { ActionId, CombatService, GameContext, GameModule, InputService, Interactable, LocalText, ModuleManifest, PlayerService, ServiceMap, Vehicle, VehicleClass, VehicleKind, WeaponDef } from '@contracts';
import type { ModuleSource } from '@core';

const KEYS: Partial<Record<ActionId, readonly string[]>> = {
  interact: ['KeyE', 'Pad3'], 'enter-exit': ['KeyF', 'Pad3'], jump: ['Space', 'Pad0'], sprint: ['ShiftLeft', 'Pad10'], crouch: ['KeyC', 'Pad1'], attack: ['Mouse0', 'Pad7'], aim: ['Mouse2', 'Pad6'],
  reload: ['KeyR', 'Pad2'], handbrake: ['Space', 'Pad5'], horn: ['KeyH', 'Pad10'], camera: ['KeyV', 'Pad8'], map: ['KeyM', 'Pad8'], pause: ['Escape', 'Pad9'], phone: ['ArrowUp', 'Pad12'], 'radio-next': ['Period', 'Pad15'], debug: ['F3'],
};
const PAD_LABELS: Record<string, string> = { Pad0: 'A', Pad1: 'B', Pad2: 'X', Pad3: 'Y', Pad5: 'RB', Pad6: 'LT', Pad7: 'RT', Pad8: 'View', Pad9: 'Menu', Pad10: 'L3', Pad12: '↑', Pad15: '→' };

class FakeInput implements InputService {
  device: InputService['device'] = 'keyboard';
  context: InputService['context'] = 'foot';
  readonly keys: Record<string, readonly string[]> = { ...KEYS };
  readonly held = new Set<string>();
  readonly #fresh = new Set<string>();
  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!e.repeat) this.#fresh.add(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
  }
  endFrame(): void {
    this.#fresh.clear();
  }
  axis = (): number => 0;
  down = (id: ActionId): boolean => this.keys[id]?.some((k) => this.held.has(k)) ?? false;
  pressed = (id: ActionId): boolean => this.keys[id]?.some((k) => this.#fresh.has(k)) ?? false;
  released = (): boolean => false;
  push(context: InputService['context']) {
    const before = this.context;
    this.context = context;
    return () => void (this.context = before);
  }
  onLetter = () => () => {};
  label(id: ActionId): string {
    if (this.device === 'touch') return 'Dokun';
    const list = this.keys[id] ?? [];
    if (this.device === 'gamepad') return PAD_LABELS[list.find((k) => k.startsWith('Pad')) ?? ''] ?? '?';
    return (list.find((k) => !k.startsWith('Pad')) ?? '?').replace(/^Key/, '').replace('Escape', 'Esc');
  }
  bindings = () => this.keys;
  rebind(id: string, keys: readonly string[]): void {
    this.keys[id] = keys;
  }
  inject(_: string, state: { actions?: Partial<Record<ActionId, boolean>> } | null): void {
    this.held.delete('KeyE');
    if (state?.actions?.interact) this.held.add('KeyE');
  }
  requestPointerLock(): void {}
  releasePointerLock(): void {}
}

const weapon = (id: string, tr: string, en: string, kind: WeaponDef['kind'], magazine: number): WeaponDef => ({ id, name: { tr, en }, kind, damage: 20, range: 60, rate: 300, magazine, spread: 1, price: 900, prop: id });
export const WEAPONS = { bat: weapon('bat', 'Sopa', 'Bat', 'melee', 0), pistol: weapon('pistol', 'Tabanca', 'Pistol', 'pistol', 12) };

/** A vehicle as far as the display looks at it. */
export function fakeVehicle(kind: VehicleKind, cls: VehicleClass, make: string, model: string, state: { speed: number; rpm?: number; gear?: number; y?: number }): Vehicle {
  const physics = kind === 'car' ? { type: 'car', gears: [3.6, 2.1, 1.4, 1, 0.8], redlineRpm: 6500 } : { type: kind };
  return { kind: 'vehicle', id: 9, def: { kind, class: cls, make, model, physics }, rpm: 0, gear: 1, position: { x: 0, y: state.y ?? 0, z: 0 }, ...state } as unknown as Vehicle;
}

const CREDIT_ORDER: ReadonlyArray<readonly [string, string, string]> = [['PARASAAC', 'Para yağmuru', 'Money rain'], ['SIMITKRALI', 'Tok karnına', 'Full stomach'], ['VAPURKEYFI', 'Kendi vapurun', 'Your own ferry'], ['LODOS', 'Lodos fırtınası', 'Lodos gale'], ['KANATLAN', 'Uçak getir', 'Bring a plane'], ['KEDICENNETI', 'Her yer kedi', 'Cats everywhere']];

/** Everything the screens look at, as plain writable objects. */
export function createFakes(ctx: GameContext) {
  // Not called `emit`: the preview must not look like a part of the ui module to the checker.
  const send: GameContext['events']['emit'] = (event, payload) => ctx.events.emit(event, payload);
  const input = new FakeInput();
  const player = {
    kind: 'player', id: 1, health: 100, maxHealth: 100, armor: 45, stamina: 1, hunger: 0.2, mode: 'foot', vehicle: null as Vehicle | null, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0,
    teleport: () => new Promise((r) => setTimeout(r, 4000)), lock: () => () => {},
  };
  const economy = {
    money: 12500,
    earn(amount: number, reason: string) {
      this.money += amount;
      send('economy:changed', { money: this.money, delta: amount, reason });
    },
    spend: () => true,
  };
  const wanted = { level: 0, immune: false, crime() {}, set() {} };
  const combat = { current: null as CombatService['current'], weapons: new Map(), give() {}, explode() {} };
  const interaction = { current: null as Interactable | null, add: () => () => {} };
  const stations = [{ id: 'bogaz', name: 'Boğaz FM', frequency: '94.7', color: '#5cc3d6' }, { id: 'gece', name: 'Gece Hattı', frequency: '101.2', color: '#f0a03c' }];
  const radio = { stations, current: null as string | null, tune() {}, next() {}, nowPlaying: () => ({ artist: 'Martı Kolektifi', title: 'Son Vapur' }), onChange: () => () => {} };
  const street = { name: 'Kuloğlu Sokağı' };
  const roads = { nearest: () => ({ edge: street, distance: 1 }) };
  const cheats = { all: CREDIT_ORDER.map(([code, tr, en]) => ({ code, name: { tr, en }, category: 'fun', toggle: code === 'LODOS', run() {} })), usedCount: 0, register: () => () => {}, run: (code: string) => (send('cheat:used', { code, active: true }), true) };
  const missionList = new Map([['taxi-1', { id: 'taxi-1', name: { tr: 'İlk Yolcu', en: 'First Fare' }, kind: 'job', skippable: true, reward: { money: 850 } }]]);
  const missions = { all: missionList, active: missionList.get('taxi-1'), skip: () => send('mission:ended', { id: 'taxi-1', result: 'skipped' }), isDone: () => false, start: () => Promise.resolve('done'), register: () => () => {}, universe: 'main' };
  const save = { slots: () => Promise.resolve([{ slot: 'auto', date: Date.UTC(2026, 11, 22, 18, 40), label: 'Kuzguncuk' }]), save: () => new Promise<void>((r) => setTimeout(r, 300)), load: () => new Promise<boolean>((r) => setTimeout(() => r(true), 1500)), section: () => () => {} };
  const camera = { mode: 'follow', yaw: 0, pitch: 0, release() {}, shake() {} };
  const environment = { timeOfDay: 18.7, day: 3, weather: 'few-clouds', timeScale: 1, setTime() {}, setWeather() {} };
  const district = (id: string, name: LocalText, municipality: string, side: string, lat: number, lon: number) => [id, { id, name, municipality, side, center: [lat, lon], landmarks: [] }] as const;
  const districts = new Map([
    district('galata', { tr: 'Galata', en: 'Galata' }, 'Beyoğlu', 'europe', 41.0256, 28.9741), district('kuzguncuk', { tr: 'Kuzguncuk', en: 'Kuzguncuk' }, 'Üsküdar', 'asia', 41.036, 29.0307),
    district('ortakoy', { tr: 'Ortaköy', en: 'Ortaköy' }, 'Beşiktaş', 'europe', 41.0478, 29.0268), district('sultanahmet', { tr: 'Sultanahmet Meydanı', en: 'Sultanahmet Square' }, 'Fatih', 'europe', 41.0063, 28.9764),
  ]);
  const world = {
    pack: { origin: [41.02, 28.975], metresPerDegree: { lat: 111054.3, lon: 84109.8 }, name: { tr: 'İstanbul', en: 'Istanbul' } }, districts, districtAt: () => districts.get('kuzguncuk'), isReady: () => true, prepare: () => Promise.resolve(),
    toLatLon: () => [41.036, 29.0307], toLocal: ([lat, lon]: readonly [number, number]) => ({ x: (lon - 28.975) * 84109.8, z: -(lat - 41.02) * 111054.3 }),
  };
  return { input, player, economy, wanted, combat, interaction, radio, roads, street, cheats, missions, save, camera, environment, world };
}

export type Fakes = ReturnType<typeof createFakes>;

/** The fakes as one module, so the real kernel and the real screen modules run unchanged. */
export function fakeModule(ready: (fakes: Fakes, ctx: GameContext) => void): ModuleSource {
  let fakes: Fakes;
  const module: GameModule = {
    runsWhilePaused: true,
    init(ctx) {
      fakes = createFakes(ctx);
      for (const [name, service] of Object.entries(fakes)) if (name !== 'street') ctx.services.provide(name as keyof ServiceMap, service as never);
      ready(fakes, ctx);
    },
    lateUpdate: () => fakes.input.endFrame(),
  };
  const manifest: ModuleManifest = { id: 'fakes', layer: 'engine', title: { tr: 'Sahte dünya', en: 'Fake world' }, summary: '', order: 0 };
  return { manifest, load: () => Promise.resolve({ default: module }) };
}
