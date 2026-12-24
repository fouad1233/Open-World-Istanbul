import type { Medal } from '@contracts/ext/missions.ts';

const RANK: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3 };

export interface RecordEntry {
  best: number;
  medal: Medal | null;
}

/** The best ghost runs: x, y, z in decimetres and yaw in hundredths, at `STEP` seconds. */
export const GHOST_STEP = 0.5;
export type GhostRun = readonly number[];

/** Best results and ghosts; survives in the saved game. */
export class Records {
  readonly #best = new Map<string, RecordEntry>();
  readonly #ghosts = new Map<string, GhostRun>();

  get(id: string): RecordEntry | null {
    return this.#best.get(id) ?? null;
  }

  offer(id: string, value: number, lower: boolean, medal: Medal | null): boolean {
    const old = this.#best.get(id), better = !old || (lower ? value < old.best : value > old.best);
    const kept = !old?.medal || (medal && RANK[medal] > RANK[old.medal]) ? medal : old.medal;
    this.#best.set(id, { best: better ? value : old.best, medal: kept });
    return better;
  }

  ghost(id: string): GhostRun | null {
    return this.#ghosts.get(id) ?? null;
  }
  setGhost(id: string, run: GhostRun): void {
    this.#ghosts.set(id, run);
  }

  save(): unknown {
    return { best: Object.fromEntries(this.#best), ghosts: Object.fromEntries(this.#ghosts) };
  }

  load(data: unknown): void {
    this.#best.clear();
    this.#ghosts.clear();
    const { best = {}, ghosts = {} } = (data ?? {}) as { best?: Record<string, RecordEntry>; ghosts?: Record<string, GhostRun> };
    for (const [id, e] of Object.entries(best)) if (Number.isFinite(e?.best)) this.#best.set(id, { best: e.best, medal: e.medal && e.medal in RANK ? e.medal : null });
    for (const [id, g] of Object.entries(ghosts)) if (Array.isArray(g) && g.length % 4 === 0 && g.every(Number.isFinite)) this.#ghosts.set(id, g);
  }
}
