import { angleDelta } from '@core';
import type { SeaPoint } from './course.ts';

/** What the rules of the road at sea need to know of a ship. */
export interface Mover {
  readonly at: Readonly<SeaPoint>;
  readonly velocity: { readonly x: number; readonly z: number };
  readonly length: number;
  readonly beam: number;
  /** Bigger numbers go first. */
  readonly rank: number;
  /** `lies` at a pier, `leaves` it as soon as nobody comes, is under way at `sea`. */
  readonly state: 'lies' | 'leaves' | 'sea';
  /** Share of its speed that it keeps now. */
  readonly ease: number;
  /** Metres to the right of its course that it wants to be. */
  readonly swerve: number;
  /** Where it will be after every `EVERY` seconds when it keeps `ease` and `swerve`. Fills `STEPS` points. */
  predict(ease: number, swerve: number, out: SeaPoint[]): void;
  steer(ease: number, swerve: number): void;
}

/** Seconds between two looks into the future, and how many of them. */
export const EVERY = 7, STEPS = 15;
/** Metres that stay free between two hulls. */
const ROOM = 11;
/** What a ship can decide, best first: way, and metres to the right. Ships alter course to starboard; slowing down is the second choice. */
const CHOICES: ReadonlyArray<readonly [number, number]> = [[1, 0], [1, 28], [0.7, 0], [0.7, 28], [1, 50], [0.4, 0], [0.4, 28], [1, -28], [0.12, 0], [0, 0]];
const GO: ReadonlyArray<readonly [number, number]> = [[1, 0]];

const tracks: SeaPoint[][] = [], mine: SeaPoint[] = track(), known = new Set<number>();
function track(): SeaPoint[] {
  return Array.from({ length: STEPS }, () => ({ x: 0, z: 0, yaw: 0 }));
}

/**
 * Everybody knows the courses of the others and looks 105 seconds ahead. Whoever has to give way takes off as little way as needed
 * so that the hulls stay apart. Who gives way: the one behind, otherwise the one of lower rank. Every ship decides once per second;
 * `turn` of `turns` = the share of them that does it now.
 */
export function giveWay(ships: readonly Mover[], turn = 0, turns = 1): void {
  while (tracks.length < ships.length) tracks.push(track());
  known.clear();
  const trackOf = (j: number): SeaPoint[] => {
    const t = tracks[j]!;
    if (!known.has(j)) (known.add(j), ships[j]!.predict(ships[j]!.ease, ships[j]!.swerve, t));
    return t;
  };
  for (const [i, me] of ships.entries()) {
    if (i % turns !== turn || me.state === 'lies') continue;
    const reach = 900, others: number[] = [];
    for (const [j, o] of ships.entries()) if (j !== i && o.state === 'sea' && Math.abs(o.at.x - me.at.x) < reach && Math.abs(o.at.z - me.at.z) < reach && (me.state === 'leaves' || yields(me, o))) others.push(j);
    // Ships at their piers do not move: nobody waits for them, but a small swerve is always possible.
    const moored = me.state === 'sea' ? ships.filter((o) => o !== me && o.state !== 'sea' && Math.abs(o.at.x - me.at.x) < 420 && Math.abs(o.at.z - me.at.z) < 420) : [];
    if (!others.length && !moored.length) {
      me.steer(1, 0);
      continue;
    }
    let best = CHOICES.at(-1)!, most = -Infinity, clear = 0, bump = Infinity;
    for (const choice of me.state === 'leaves' ? GO : CHOICES) {
      me.predict(choice[0], choice[1], mine);
      let end = Infinity;
      clear = 0;
      for (let k = 0; k < STEPS; k++) {
        let least = Infinity;
        for (const j of others) least = Math.min(least, gap(mine[k]!, me, trackOf(j)[k]!, ships[j]!));
        if (least >= ROOM && clear === k) clear++;
        if (k >= STEPS - 6) end = Math.min(end, least);
      }
      // Without a way out: as late as possible, and out of it again as soon as possible.
      const worth = clear === STEPS ? Infinity : clear * 3 + Math.min(end, 40);
      if (worth === Infinity && moored.length) {
        // Of all ways that are free the one that keeps off the moored ships, without loss of speed.
        if (most === Infinity && choice[0] < best[0]) break;
        let hits = 0;
        for (let k = 0; k < STEPS; k++) for (const o of moored) if (gap(mine[k]!, me, o.at, o) < 5) hits++;
        if (hits < bump) [best, most, bump] = [choice, worth, hits];
        if (!hits) break;
        continue;
      }
      if (worth > most) [best, most] = [choice, worth];
      if (clear === STEPS) break;
    }
    if (me.state === 'leaves') me.steer(clear === STEPS ? 1 : 0, 0);
    else me.steer(...best);
  }
}

function yields(me: Mover, other: Mover): boolean {
  const same = Math.cos(angleDelta(course(me), course(other))) > 0.64;
  if (same) {
    const c = course(me), ahead = -(other.at.x - me.at.x) * Math.sin(c) - (other.at.z - me.at.z) * Math.cos(c);
    if (Math.abs(ahead) > (me.length + other.length) * 0.25) return ahead > 0;
  }
  return me.rank < other.rank;
}
/** Direction of travel, also of a ship that goes stern first. */
function course(m: Mover): number {
  const { x, z } = m.velocity;
  return x * x + z * z < 0.05 ? m.at.yaw : Math.atan2(-x, -z);
}

type Size = Pick<Mover, 'length' | 'beam'>;

/** Metres between two hulls seen as boxes; negative = they touch. */
function gap(p: SeaPoint, a: Size, q: SeaPoint, b: Size): number {
  const dx = q.x - p.x, dz = q.z - p.z, far = Math.hypot(dx, dz) - (a.length + b.length) / 2;
  if (far > ROOM) return far;
  let most = -Infinity;
  for (const yaw of [p.yaw, p.yaw + Math.PI / 2, q.yaw, q.yaw + Math.PI / 2]) {
    const nx = Math.cos(yaw), nz = -Math.sin(yaw), half = (o: SeaPoint, s: Size): number => (Math.abs(Math.cos(o.yaw - yaw)) * s.beam + Math.abs(Math.sin(o.yaw - yaw)) * s.length) / 2;
    most = Math.max(most, Math.abs(dx * nx + dz * nz) - half(p, a) - half(q, b));
  }
  return most;
}
export const clearance = (a: Mover, b: Mover): number => gap(a.at, a, b.at, b);
