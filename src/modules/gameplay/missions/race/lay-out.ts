import type { RoadGraphService, Vec3 } from '@contracts';
import type { Medal, RaceCourse } from '@contracts/ext/missions.ts';
import { curve, Track } from './track.ts';

export interface Check {
  /** Metres along the track. */
  s: number;
  position: Vec3;
  yaw: number;
  radius: number;
}

export interface Laid {
  track: Track;
  checks: Check[];
}

/** Metres between two checkpoints on a road. */
const SPACING = 320;

export type RoadFinder = Pick<RoadGraphService, 'route'>;

/** A place beside the road makes the route drive there and back again. Whoever races does not turn round for that. */
export function withoutSpurs(line: readonly Vec3[]): Vec3[] {
  const out = new Track(line).points.slice();
  for (let i = 1; i < out.length - 1; i++) {
    const a = out[i - 1]!, b = out[i]!, c = out[i + 1]!, u = [b[0] - a[0], b[2] - a[2]] as const, v = [c[0] - b[0], c[2] - b[2]] as const;
    if (u[0] * v[0] + u[1] * v[1] > -0.5 * Math.hypot(...u) * Math.hypot(...v)) continue;
    let k = 1;
    while (i - k - 1 >= 0 && i + k + 1 < out.length && Math.hypot(out[i - k - 1]![0] - out[i + k + 1]![0], out[i - k - 1]![2] - out[i + k + 1]![2]) < 5) k++;
    out.splice(i - k + 1, 2 * k - 1);
    i = Math.max(0, i - k - 1);
  }
  return out;
}

/** Line and checkpoints of a course. Throws when two places are not connected; a test looks after that. */
export function layOut(course: RaceCourse, point: (at: readonly [number, number]) => Vec3, roads: RoadFinder | undefined): Laid {
  const via = course.via.map(([lat, lon, height]): Vec3 => {
    const [x, y, z] = point([lat, lon]);
    return [x, course.kind === 'water' ? 0 : (height ?? y), z];
  });
  const line: Vec3[] = [];
  if (course.kind === 'road') {
    if (!roads) throw new Error('no roads');
    for (let i = 1; i < via.length; i++) {
      const a = via[i - 1]!, b = via[i]!, from = [a[0], a[2]] as const, to = [b[0], b[2]] as const;
      const way = roads.route(from, to, { mode: 'car' }) ?? (course.paths ? roads.route(from, to, { mode: 'foot' }) : null);
      if (!way) throw new Error(`${course.id}: no way from place ${i} to ${i + 1}`);
      for (const p of way.points) {
        const last = line[line.length - 1];
        if (!last || Math.hypot(last[0] - p[0], last[2] - p[2]) > 0.5) line.push(p);
      }
    }
    line.splice(0, Infinity, ...withoutSpurs(line));
  } else line.push(...curve(via));
  const lap = line.length;
  for (let n = 1; n < (course.laps ?? 1); n++) line.push(...line.slice(1, lap));
  const track = new Track(line), checks: Check[] = [], sample = { x: 0, y: 0, z: 0, yaw: 0 };
  const add = (s: number, radius: number): void => {
    track.at(s, 0, sample);
    checks.push({ s, position: [sample.x, sample.y, sample.z], yaw: sample.yaw, radius });
  };
  if (course.kind === 'road') {
    const n = Math.max(3, Math.round(track.length / SPACING));
    for (let i = 1; i <= n; i++) add((track.length * i) / n, 11);
  } else {
    const radius = course.kind === 'water' ? 22 : 34;
    let s = 0;
    for (let n = 0; n < (course.laps ?? 1); n++) {
      for (let i = 1; i < via.length; i++) {
        const long = Math.hypot(via[i]![0] - via[i - 1]![0], via[i]![2] - via[i - 1]![2]);
        s = i === via.length - 1 && n === (course.laps ?? 1) - 1 ? track.length : track.progress(via[i]![0], via[i]![2], s + long, long * 0.6);
        add(s, radius);
      }
    }
  }
  return { track, checks };
}

/** Seconds for gold, silver and bronze from the time of the best opponent. */
export const medalTimes = (rival: number): Record<Medal, number> => ({ gold: rival * 1.02, silver: rival * 1.14, bronze: rival * 1.35 });

export function medalFor(seconds: number, times: Record<Medal, number>): Medal | null {
  return (['gold', 'silver', 'bronze'] as const).find((m) => seconds <= times[m]) ?? null;
}
