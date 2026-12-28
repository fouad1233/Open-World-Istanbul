import type { LocalText, Point3, Unsubscribe, Vec3 } from '@contracts';
import type { TransitStop } from '@contracts/ext/transit.ts';
import type { TrackScene } from '@contracts/ext/trains.ts';
import { SINGLE } from '../line/beside.ts';
import type { TrackPoint } from '../line/circuit.ts';
import type { Line } from '../line/line.ts';
import { EDGE } from './draw.ts';

/** One platform: the place where trains of one direction stand. */
export interface Platform {
  line: Line;
  stop: number;
  name: string;
  u: number;
  leg: number;
  under: boolean;
  /** Seen in the direction of travel; doors open here. */
  side: 1 | -1;
  /** Floor over the rail head. */
  height: number;
  width: number;
  open: boolean;
  /** Middle of the platform, floor. */
  position: Vec3;
  yaw: number;
  id: string;
}

/** Floors of cars over the rail head, so that nobody has to climb. */
function heightOf(line: Line): number {
  if (line.info.kind === 'tram') return line.def.vehicle === 'tram-t4' ? 0.95 : 0.3;
  return line.info.kind === 'nostalgic-tram' ? 0 : line.info.kind === 'cable-car' ? -4.25 : line.info.kind === 'funicular' ? 0.6 : 1.08;
}

export function platformsOf(line: Line): Platform[] {
  const { circuit } = line, { kind } = line.info, height = heightOf(line);
  return circuit.stops.map((s, i): Platform => {
    const leg = circuit.legs[s.leg]!, at = circuit.at(s.u, s.leg, P), other = leg.beside?.at(leg.s0 + s.u - leg.u0) ?? Number.NaN, apart = Math.abs(other), under = circuit.inTunnel(s.u);
    // Two tracks far apart have one platform between them; close together, or alone, every track has its own at the outside.
    const island = (kind === 'metro' || kind === 'rail') && apart > 7.5 && apart < 20, 
      // A cabin has one door, on its right.
      side: 1 | -1 = kind === 'cable-car' ? 1 : island ? (other > 0 ? 1 : -1) : other > SINGLE ? -1 : 1;
    const edge = height < 0.5 ? EDGE.tram : EDGE.hall, width = island ? apart / 2 - edge : height < 0.5 ? 2.5 : under ? 5 : 3.6, off = (edge + Math.min(width / 2, 2)) * side;
    return {
      line, stop: i, name: s.name, u: s.u, leg: s.leg, under, side, height, width, open: island, yaw: at.yaw, id: `${line.id}:${i}`,
      position: [at.x + Math.cos(at.yaw) * off, at.y + height, at.z - Math.sin(at.yaw) * off],
    };
  });
}

/** Points of the track around `u`, for the job that draws beside it. Relative to the first one, which is returned as `origin`. */
export function trackPoints(line: Line, leg: number, from: number, to: number, step = 5): { origin: Vec3; points: Float32Array } {
  const n = Math.max(2, Math.round((to - from) / step) + 1), points = new Float32Array(n * 3);
  let origin: Vec3 = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p = line.circuit.at(from + ((to - from) * i) / (n - 1), leg, P);
    if (!i) origin = [p.x, p.y, p.z];
    points.set([p.x - origin[0], p.y - origin[1], p.z - origin[2]], i * 3);
  }
  return { origin, points };
}

export function sceneOf(p: Platform): { scene: TrackScene; origin: Vec3 } | null {
  const { line } = p;
  if (!p.under && (p.height < 0.2)) return null;
  const reach = line.circuit.half + (p.under ? 6 : 1.5), { origin, points } = trackPoints(line, p.leg, p.u - reach, p.u + reach);
  const leg = line.circuit.legs[p.leg]!, other = leg.beside?.at(leg.s0 + p.u - leg.u0) ?? 0;
  const twin = Math.abs(other) < 5.4 && Math.abs(other) > SINGLE ? other : 0;
  return {
    origin,
    scene: { kind: p.under ? 'hall' : 'platform', points, side: p.side, height: p.height, width: p.width, open: p.open && p.under, twin: p.under ? twin : 0, name: p.name.toLocaleUpperCase('tr'), line: badge(line), towards: line.destination(p.leg).toLocaleUpperCase('tr'), color: line.info.color },
  };
}

/** `T1`, `M2`, `Marmaray`: short name on signs. */
export const badge = (line: Line): string => /^[mtf]\d/.test(line.id) ? line.id.toUpperCase().replace('A', 'A') : line.name.tr.split(/[ –]/)[0]!;

export function stopsOf(platforms: readonly Platform[]): TransitStop[] {
  const seen = new Set<string>(), out: TransitStop[] = [], kinds = { rail: 'rail', tram: 'tram', 'nostalgic-tram': 'tram', metro: 'metro', funicular: 'funicular', 'cable-car': 'cable-car' } as const;
  for (const p of platforms) {
    const key = `${p.line.id}/${p.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: p.id, name: { tr: p.name, en: p.name }, kind: kinds[p.line.info.kind], line: p.line.id, position: p.position });
  }
  return out;
}

export interface Placed { origin: Vec3; dispose: Unsubscribe }
export const text = (tr: string, en: string): LocalText => ({ tr, en });
export const near2 = (a: Readonly<Point3>, x: number, z: number): number => (a.x - x) ** 2 + (a.z - z) ** 2;
const P: TrackPoint = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
