/** Road paint and tram rails from the map. */
import type { TileMarks } from '@contracts';
import { hash2 } from '@core/math/index.ts';
import { groundIndex, MARK_KINDS } from '@kit/world/index.ts';
import { MARK } from './mark-kinds.ts';
import type { DeckTop, MarkWriter, Style } from './marks.ts';
import { isAsphalt, type Plan } from './plan.ts';
import type { Region } from './region.ts';

/** Arrow pieces as u, v pairs: metres along the way and to its right, mirrored for arrows to the left. */
const SHAFT = [0, -0.08, 0, 0.08, 3.3, 0.08, 3.3, -0.08];
const HEAD = [3.25, -0.36, 3.25, 0.36, 5, 0];
const BENT = [[0, -0.08, 0, 0.08, 1.75, 0.08, 1.92, -0.08], [1.92, -0.08, 1.75, 0.08, 2.5, 0.64, 2.74, 0.56], [2.1, 0.56, 3.14, 0.56, 2.62, 1.3]];

const SIDEWALK = groundIndex('sidewalk');

export function buildPaint(plan: Plan, marks: TileMarks, out: MarkWriter, deckAt: (x: number, z: number) => DeckTop | undefined): void {
  for (let i = 0; i < marks.count; i++) {
    const a = marks.start[i], b = marks.start[i + 1], points = marks.xz.subarray(a * 2, b * 2), kind = MARK_KINDS[marks.kind[i]];
    if (points.length < 4) continue;
    const mid = (points.length >> 2) * 2, half = marks.width[i] / 2, seed = hash2(points[0] | 0, points[1] | 0, 80);
    const deck = deckAt((points[mid - 2] + points[mid]) / 2, (points[mid - 1] + points[mid + 1]) / 2);
    const style: Style = { kind: MARK.solid, half: half || 0.06, seed };
    switch (kind) {
      case 'lane': case 'centre-dashed': case 'centre':
        out.strip(points, { ...style, kind: kind === 'centre' ? MARK.lane : MARK.dashedLane, amount: kind === 'lane' ? 9 / 25 : 7 / 25, right: used(plan, points, deck) ? OIL_REACH : undefined }, deck);
        break;
      case 'zebra':
        zebra(plan, points, half, seed, out, deck);
        break;
      case 'tram-rail':
        out.strip(points, { ...style, kind: MARK.rail, half: 0.16 }, deck);
        break;
      case 'arrow-ahead': arrow(points, [SHAFT, HEAD], 1, style, out, deck); break;
      case 'arrow-left': arrow(points, BENT, -1, style, out, deck); break;
      case 'arrow-right': arrow(points, BENT, 1, style, out, deck); break;
      default:
        out.strip(points, style, deck);
    }
  }
}

/** Right end of the band of oil beside a lane line. */
export const OIL_REACH = 2.25;

/** True when there is asphalt with traffic to the right of a line. */
function used(plan: Plan, points: Float32Array, deck?: DeckTop): boolean {
  const n = points.length, dx = points[n - 2] - points[0], dz = points[n - 1] - points[1], l = Math.hypot(dx, dz);
  if (l < 8) return false;
  const k = (n >> 2) * 2, x = (points[k - 2] + points[k]) / 2 - (dz / l) * 1.65, z = (points[k - 1] + points[k + 1]) / 2 + (dx / l) * 1.65;
  return deck !== undefined || isAsphalt(plan.at(x, z));
}

/** The painted walk, and yellow slabs with studs for the blind on both sidewalks. */
function zebra(plan: Plan, p: Float32Array, half: number, seed: number, out: MarkWriter, deck?: DeckTop): void {
  const n = p.length, dx = p[n - 2] - p[0], dz = p[n - 1] - p[1], l = Math.hypot(dx, dz);
  if (l < 1.5) return;
  const ux = dx / l, uz = dz / l;
  out.rect(p[0] + dx / 2, p[1] + dz / 2, ux, uz, l / 2 - 0.3, { kind: plan.paving(p[0], p[1])?.kerbs ? MARK.painted : MARK.zebra, half, seed, amount: (l % 1) }, deck);
  for (const [x, z, g] of [[p[0], p[1], -1], [p[n - 2], p[n - 1], 1]]) {
    const at = (d: number): number => plan.at(x + ux * g * d, z + uz * g * d);
    if (deck || at(0.4) !== SIDEWALK || at(1.1) !== SIDEWALK) continue;
    out.rect(x + ux * g * 0.62, z + uz * g * 0.62, -uz, ux, half * 0.92, { kind: MARK.tactile, half: 0.3, seed, amount: (half * 0.92) / 25, raised: 0.13 });
  }
}

function arrow(p: Float32Array, pieces: number[][], turn: number, style: Style, out: MarkWriter, deck?: DeckTop): void {
  const n = p.length, dx = p[n - 2] - p[0], dz = p[n - 1] - p[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  for (const piece of pieces) {
    const ring: number[] = [];
    for (let i = 0; i < piece.length; i += 2) {
      const u = piece[i], v = piece[i + 1] * turn;
      ring.push(p[0] + ux * u - uz * v, p[1] + uz * u + ux * v);
    }
    out.area(outline(ring), p[0], p[1], ux, uz, { ...style, half: 2 }, deck);
  }
}

/** Turns a ring so that it faces up. */
export function outline(ring: number[]): Region {
  let a = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  if (a < 0) return [ring];
  const turned: number[] = [];
  for (let i = ring.length - 2; i >= 0; i -= 2) turned.push(ring[i], ring[i + 1]);
  return [turned];
}
