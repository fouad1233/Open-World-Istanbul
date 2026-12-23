import type { CharacterLook, GameContext, WeatherId } from '@contracts';
import { isRecord } from './save-file.ts';

/** Where a loaded game puts the player: the street, never a room that no longer exists and never the open air. */
export class LastPlace {
  /** `y` only where the player stood; otherwise the ground decides. */
  #place: { x: number; z: number; y?: number; yaw: number } | null = null;
  readonly #ctx: GameContext;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  note(): void {
    const { services } = this.#ctx;
    const player = services.tryGet('player');
    if (!player || services.tryGet('interiors')?.current) return;
    const { x, y, z } = player.position;
    if (![x, y, z].every(Number.isFinite)) return;
    const standing = player.mode === 'foot' && player.grounded !== false;
    this.#place = { x, z, yaw: player.yaw, ...(standing ? { y } : {}) };
  }

  read(): { x: number; z: number; y?: number; yaw: number } | null {
    this.note();
    return this.#place;
  }
}

const number = (v: unknown, min: number, max: number, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, min), max) : fallback);

export function playerSection(ctx: GameContext, place: LastPlace): { save(): unknown; load(data: unknown): Promise<void> } {
  const player = () => ctx.services.tryGet('player');
  return {
    save() {
      const p = player();
      if (!p) return undefined;
      return { place: place.read(), health: p.health, armor: p.armor, hunger: p.hunger, stamina: p.stamina, look: p.character.look };
    },
    async load(data) {
      const p = player();
      if (!p || !isRecord(data)) return;
      // Never dead on arrival.
      p.health = number(data.health, 10, p.maxHealth, p.maxHealth);
      p.armor = number(data.armor, 0, 100, 0);
      p.hunger = number(data.hunger, 0, 1, 0.2);
      p.stamina = number(data.stamina, 0, 1, 1);
      if (isRecord(data.look) && isRecord(data.look.hair) && isRecord(data.look.top)) p.character.setLook(data.look as unknown as CharacterLook);
      const at = data.place;
      if (!isRecord(at) || !Number.isFinite(at.x) || !Number.isFinite(at.z)) return;
      const x = at.x as number, z = at.z as number, yaw = number(at.yaw, -10, 10, 0);
      await p.teleport(Number.isFinite(at.y) ? [x, at.y as number, z] : { x, z }, yaw);
    },
  };
}

const WEATHER: ReadonlySet<string> = new Set<WeatherId>(['clear', 'few-clouds', 'overcast', 'rain', 'storm', 'fog', 'snow', 'lodos']);

export function worldSection(ctx: GameContext): { save(): unknown; load(data: unknown): void } {
  const environment = () => ctx.services.tryGet('environment');
  return {
    save() {
      const e = environment();
      return e && { hours: e.timeOfDay, weather: e.weather, date: e.date };
    },
    load(data) {
      const e = environment();
      if (!e || !isRecord(data)) return;
      const date = data.date;
      if (isRecord(date) && [date.year, date.month, date.day].every(Number.isInteger)) e.setDate?.(date.year as number, date.month as number, date.day as number);
      if (Number.isFinite(data.hours)) e.setTime((((data.hours as number) % 24) + 24) % 24);
      if (typeof data.weather === 'string' && WEATHER.has(data.weather)) e.setWeather(data.weather as WeatherId, 0);
    },
  };
}
