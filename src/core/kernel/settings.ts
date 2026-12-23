import type { GameEventMap, GameSettings, SettingsStore } from '@contracts';

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'tr',
  quality: 'auto',
  renderScale: 1,
  viewDistance: 1,
  shadows: true,
  masterVolume: 0.8,
  musicVolume: 0.7,
  sfxVolume: 0.9,
  mouseSensitivity: 1,
  invertY: false,
  fov: 62,
  units: 'kmh',
  showFps: false,
  trafficDensity: 1,
  pedestrianDensity: 1,
  subtitles: true,
};

const KEY = 'owi.settings';

/** Player settings in localStorage. Works without storage (tests, private windows). */
export class Settings implements SettingsStore {
  #values: GameSettings;
  readonly #storage: Storage | null;
  readonly #changed: (payload: GameEventMap['settings:changed']) => void;

  constructor(changed: (payload: GameEventMap['settings:changed']) => void, storage: Storage | null = safeStorage()) {
    this.#changed = changed;
    this.#storage = storage;
    this.#values = { ...DEFAULT_SETTINGS, ...read(storage) };
  }

  get<K extends keyof GameSettings>(key: K): GameSettings[K] {
    return this.#values[key];
  }

  set<K extends keyof GameSettings>(key: K, value: GameSettings[K]): void {
    if (this.#values[key] === value) return;
    this.#values = { ...this.#values, [key]: value };
    this.#write();
    this.#changed({ key, value });
  }

  all(): Readonly<GameSettings> {
    return this.#values;
  }

  reset(): void {
    for (const key of Object.keys(DEFAULT_SETTINGS) as Array<keyof GameSettings>) this.set(key, DEFAULT_SETTINGS[key]);
  }

  #write(): void {
    try {
      this.#storage?.setItem(KEY, JSON.stringify(this.#values));
    } catch {
      // Storage full or blocked: settings last for this session only.
    }
  }
}

function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(storage: Storage | null): Partial<GameSettings> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as Partial<GameSettings>) : {};
  } catch {
    return {};
  }
}
