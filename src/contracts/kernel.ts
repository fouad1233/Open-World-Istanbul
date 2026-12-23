/**
 * The kernel contract. A module is a folder with a `manifest.json` and an `index.ts` whose default
 * export is a `GameModule`. Dropping the folder in adds the feature, deleting it removes the feature.
 */
import type { GameEventMap } from './events.ts';
import type { ServiceMap, ServiceName } from './services.ts';
import type { LocalText, Unsubscribe } from './common.ts';

export type ModuleLayer = 'engine' | 'gameplay' | 'ui';

/** `manifest.json`: read by the kernel before any code is loaded, and by the Atlas database. */
export interface ModuleManifest {
  /** Folder name, kebab-case, unique across layers. */
  id: string;
  layer: ModuleLayer;
  title: LocalText;
  summary: string;
  /** Services this module registers in `init`. */
  provides?: string[];
  /** Services that must exist before `init`. If one is missing the module is skipped, not crashed. */
  requires?: string[];
  /** Services used only when present, through `services.tryGet`. */
  optional?: string[];
  emits?: string[];
  listens?: string[];
  /** Tie-breaker inside the dependency order; lower runs first. Default 100. */
  order?: number;
  /** `false` keeps the folder but turns the module off. */
  enabled?: boolean;
}

export interface GameModule {
  /** Keep `update`, `lateUpdate` and `render` running while the game is paused (menus, renderer, input). */
  readonly runsWhilePaused?: boolean;
  /** Register services here. Await heavy loading here only if other modules need the result. */
  init?(ctx: GameContext): void | Promise<void>;
  /** Every module has been initialised and the world around the player is loaded. */
  start?(ctx: GameContext): void | Promise<void>;
  /** 60 Hz, before the physics step: apply forces. */
  fixedUpdate?(dt: number): void;
  /** Implemented by the physics module only. */
  physicsStep?(dt: number): void;
  /** 60 Hz, after the physics step: read results. */
  postFixedUpdate?(dt: number): void;
  update?(dt: number): void;
  /** After every `update`: cameras, attachments, UI that follows objects. */
  lateUpdate?(dt: number): void;
  /** Implemented by the render module only. */
  render?(dt: number): void;
  dispose?(): void;
}

export interface GameContext {
  readonly events: EventBus;
  readonly services: ServiceRegistry;
  readonly time: GameClock;
  readonly settings: SettingsStore;
  readonly debug: DebugRegistry;
  readonly params: URLSearchParams;
  /** Scoped logger: `ctx.log('traffic').warn(...)`. */
  log(scope: string): Logger;
  /** Deterministic random stream. Never use `Math.random()` for world content. */
  rng(seed: string | number): Rng;
}

export interface EventBus {
  on<K extends keyof GameEventMap>(event: K, handler: (payload: GameEventMap[K]) => void): Unsubscribe;
  once<K extends keyof GameEventMap>(event: K, handler: (payload: GameEventMap[K]) => void): Unsubscribe;
  /** Synchronous. A throwing handler is logged and does not stop the others. */
  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void;
}

export interface ServiceRegistry {
  provide<K extends ServiceName>(name: K, service: ServiceMap[K]): void;
  /** Throws a readable error when missing. List the name under `requires` in the manifest. */
  get<K extends ServiceName>(name: K): ServiceMap[K];
  /** `undefined` when missing. List the name under `optional` in the manifest. */
  tryGet<K extends ServiceName>(name: K): ServiceMap[K] | undefined;
  has(name: ServiceName): boolean;
}

export interface GameClock {
  /** Seconds of simulated time since start; stops while paused. */
  readonly elapsed: number;
  readonly frame: number;
  readonly dt: number;
  /** 0..1 position between the last two fixed steps, for interpolation. */
  readonly alpha: number;
  readonly fixedDt: number;
  /** 1 = normal, 0.3 = slow motion. */
  scale: number;
  /** Assigning it emits `game:paused`. */
  paused: boolean;
}

export interface Logger {
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

export interface Rng {
  /** [0, 1) */
  next(): number;
  range(min: number, max: number): number;
  /** Inclusive integer range. */
  int(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(list: readonly T[]): T;
  weighted<K extends string>(weights: Partial<Record<K, number>>): K;
  /** Independent child stream. */
  fork(salt: string | number): Rng;
}

export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

/** Persistent player settings. Extend by declaration merging. */
export interface GameSettings {
  language: 'tr' | 'en';
  quality: QualityLevel | 'auto';
  renderScale: number;
  viewDistance: number;
  shadows: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  mouseSensitivity: number;
  invertY: boolean;
  fov: number;
  units: 'kmh' | 'mph';
  showFps: boolean;
  trafficDensity: number;
  pedestrianDensity: number;
  subtitles: boolean;
}

export interface SettingsStore {
  get<K extends keyof GameSettings>(key: K): GameSettings[K];
  /** Saves and emits `settings:changed`. */
  set<K extends keyof GameSettings>(key: K, value: GameSettings[K]): void;
  all(): Readonly<GameSettings>;
  reset(): void;
}

/** Developer panel (F3). Modules expose live values and buttons without owning any UI. */
export interface DebugRegistry {
  value(group: string, label: string, read: () => string | number | boolean): Unsubscribe;
  action(group: string, label: string, run: () => void): Unsubscribe;
  slider(group: string, label: string, opts: { min: number; max: number; step?: number; get(): number; set(v: number): void }): Unsubscribe;
  toggle(group: string, label: string, opts: { get(): boolean; set(v: boolean): void }): Unsubscribe;
  readonly items: ReadonlyArray<DebugItem>;
}

export type DebugItem =
  | { kind: 'value'; group: string; label: string; read(): string | number | boolean }
  | { kind: 'action'; group: string; label: string; run(): void }
  | { kind: 'slider'; group: string; label: string; min: number; max: number; step: number; get(): number; set(v: number): void }
  | { kind: 'toggle'; group: string; label: string; get(): boolean; set(v: boolean): void };
