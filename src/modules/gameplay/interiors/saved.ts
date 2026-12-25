import type { CharacterLook, EnvironmentService, Vec3 } from '@contracts';
import '@contracts/ext/environment.ts';
import { readLook } from './panels/outfits.ts';

export interface Exit {
  position: Vec3;
  yaw: number;
}

/** Everything of this module that goes into the save. */
export interface Saved {
  /** Room id -> state of the room. */
  rooms: Record<string, Record<string, unknown>>;
  /** Bought for good. */
  owned: string[];
  /** Room id -> last `calendarDay` that is paid. */
  paid: Record<string, number>;
  look: CharacterLook | null;
  /** Seconds played in all sessions; ovens run on it. */
  clock: number;
  /** Saved while in a room. */
  inside: { id: string; seed: number; exit: Exit } | null;
}

export const newSave = (): Saved => ({ rooms: {}, owned: [], paid: {}, look: null, clock: 0, inside: null });

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isExit = (v: unknown): v is Exit => isRecord(v) && Array.isArray(v.position) && v.position.length === 3 && v.position.every(Number.isFinite) && Number.isFinite(v.yaw);

/** Takes what is usable and starts the rest anew. */
export function readSaved(data: unknown): Saved {
  const fresh = newSave();
  if (!isRecord(data)) return fresh;
  const { inside } = data;
  return {
    rooms: isRecord(data.rooms) ? Object.fromEntries(Object.entries(data.rooms).filter((e): e is [string, Record<string, unknown>] => isRecord(e[1]))) : fresh.rooms,
    owned: Array.isArray(data.owned) ? data.owned.filter((id): id is string => typeof id === 'string') : fresh.owned,
    paid: isRecord(data.paid) ? Object.fromEntries(Object.entries(data.paid).filter((e): e is [string, number] => typeof e[1] === 'number')) : fresh.paid,
    look: readLook(data.look),
    clock: typeof data.clock === 'number' && data.clock > 0 ? data.clock : 0,
    inside: isRecord(inside) && typeof inside.id === 'string' && isExit(inside.exit) ? { id: inside.id, seed: Number(inside.seed) || 1, exit: inside.exit } : null,
  };
}

/** Days since 1970 on the calendar of the game. `environment.day` starts again at 0 with every loaded game. */
export function calendarDay(environment: Pick<EnvironmentService, 'day' | 'date'> | undefined): number {
  const d = environment?.date;
  return d ? Math.floor(Date.UTC(d.year, d.month - 1, d.day) / 86400000) : (environment?.day ?? 0);
}
