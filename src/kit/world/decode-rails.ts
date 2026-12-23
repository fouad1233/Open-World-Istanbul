import type { LocalText, RailKind } from '@contracts';
import { openColumns } from '../../core/columns/columns.ts';

/** Bits of `RailTrack.flags`. */
export const RAIL_FLAGS = { bridge: 1, tunnel: 2 } as const;

/** One track in the direction of travel. World metres. */
export interface RailTrack {
  /** x, y, z triples of the rail bed; for cable cars the rope. */
  points: Float32Array;
  /** `RAIL_FLAGS` of every point. */
  flags: Uint8Array;
  /** Distance from the start for every point, measured along the plan and the slope. */
  s: Float32Array;
  length: number;
  /** In the order of travel. */
  stations: ReadonlyArray<{ name: string; s: number }>;
  /** The real track goes on beyond the border of the map: trains come from and go to nowhere here. */
  leavesAtStart: boolean;
  leavesAtEnd: boolean;
}

export interface RailLineData {
  id: string;
  name: LocalText;
  kind: RailKind;
  color: string;
  /** The way out is a circle and has no way back. */
  loop: boolean;
  out: RailTrack;
  /** Track of the opposite direction, starting where `out` ends; null = both directions share `out`. */
  back: RailTrack | null;
}

interface Stops { stations: Array<{ name: string; s: number }>; leaves: [boolean, boolean] }
interface LineMeta extends Stops { id: string; name: LocalText; kind: RailKind; color: string; loop: boolean; back?: Stops & { track: number } }

/** `rails.owc` -> all lines with their tracks. */
export async function openRails(bytes: ArrayBuffer): Promise<RailLineData[]> {
  const c = await openColumns<{ v: number; lines: LineMeta[] }>(bytes);
  const size = c.get('l.size'), xz = c.floats('pt.xz'), y = c.floats('pt.y'), flags = c.get('pt.flags') as Uint8Array;
  const start = [0];
  for (const n of size) start.push(start[start.length - 1] + n);

  const track = (t: number, stops: Stops): RailTrack => {
    const a = start[t], n = size[t], points = new Float32Array(n * 3), s = new Float32Array(n), plan = new Float64Array(n);
    let length = 0;
    for (let i = 0; i < n; i++) {
      const k = a + i;
      points.set([xz[k * 2], y[k], xz[k * 2 + 1]], i * 3);
      if (i) {
        const d = Math.hypot(xz[k * 2] - xz[k * 2 - 2], xz[k * 2 + 1] - xz[k * 2 - 1]);
        plan[i] = plan[i - 1] + d;
        length += Math.hypot(d, y[k] - y[k - 1]);
      }
      s[i] = length;
    }
    // The file measures stations on the plan.
    let i = 0;
    const stations = stops.stations.map((stop) => {
      while (i + 2 < n && plan[i + 1] < stop.s) i++;
      const span = plan[i + 1] - plan[i], f = span > 0 ? Math.min(Math.max((stop.s - plan[i]) / span, 0), 1) : 0;
      return { name: stop.name, s: s[i] + (s[i + 1] - s[i]) * f };
    });
    return { points, s, length, stations, flags: flags.slice(a, a + n), leavesAtStart: stops.leaves[0], leavesAtEnd: stops.leaves[1] };
  };

  return c.meta.lines.map((l, i) => ({ id: l.id, name: l.name, kind: l.kind, color: l.color, loop: l.loop, out: track(i, l), back: l.back ? track(l.back.track, l.back) : null }));
}
