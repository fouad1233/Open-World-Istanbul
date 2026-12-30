/** Retaining wall of stacked concrete logs, as along the ramps of the underpass: rows of half-round blocks, each row a hand's breadth behind the one below. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { shade } from '@kit/plants/growth.ts';
import { dense, rightOf } from './along.ts';

export interface LogWall {
  /** Rows of logs at a point of the line; the wall runs out where it falls below one. `i` counts the points of `foot`. */
  rows: (i: number) => number;
  /** 0 dry and warm grey in the sun, 1 dark and green: walls that never see the sun. */
  moss?: (i: number) => number;
}

/** Height of a row, how far each stands behind the one below, length of a block, joint between two. */
export const ROW = 0.205, STEP_BACK = 0.085;
const BLOCK = 0.55, JOINT = 0.022, KERB_WIDE = 0.13, KERB_HIGH = 0.13;
/** Face of a log from its foot to its back: metres behind the front of the row, metres up. */
const LOG: readonly Vec2[] = [[0.045, 0], [0, 0.055], [0.012, 0.135], [0.1, ROW]];
const DRY = ['#9b907a', '#8f846f', '#a69b86', '#877d69', '#958c73'], WET = ['#5a5c4a', '#4d5142', '#62624f', '#54573f', '#686450'];

/** Right of `foot` seen along it, face to the left. Returns the crown: the line on which the soil behind begins. */
export function logWall(b: ModelBuilderApi, foot: readonly Vec3[], { rows, moss = () => 0 }: LogWall): Vec3[] {
  const right = rightOf(foot), at = (i: number, back: number, up: number): Vec3 => [foot[i]![0] + right[i]![0] * back, foot[i]![1] + up, foot[i]![2] + right[i]![1] * back];
  // Behind the back edge of the caps and a little below it, whatever row they lie on.
  const crown = foot.map((_, i) => { const n = Math.max(0, rows(i)); return n > 0.6 ? at(i, KERB_WIDE + 0.25 + n * STEP_BACK, Math.max(0.03, n * ROW - 0.12)) : at(i, KERB_WIDE + 0.05, 0.03); });
  if (b.lod > 0) {
    // One slope of the average colour; the shadows between the rows are in it.
    for (let i = 1; i < foot.length; i++) if (rows(i) > 0.3 || rows(i - 1) > 0.3) b.mat('concrete', mix('#85796a', '#4b4d40', (moss(i) + moss(i - 1)) / 2)).quad(at(i, KERB_WIDE, 0), at(i - 1, KERB_WIDE, 0), crown[i - 1]!, crown[i]!);
    return crown;
  }
  // What one sees through the joints and between the rows.
  b.mat('black', '#26241e');
  for (let i = 1; i < foot.length; i++) if (Math.max(rows(i), rows(i - 1)) >= 0.5) b.quad(at(i, KERB_WIDE + 0.1, 0), at(i - 1, KERB_WIDE + 0.1, 0), at(i - 1, KERB_WIDE + 0.1 + rows(i - 1) * STEP_BACK, rows(i - 1) * ROW), at(i, KERB_WIDE + 0.1 + rows(i) * STEP_BACK, rows(i) * ROW));
  edging(b, foot);
  const p = dense(foot, BLOCK), r = rightOf(p), last = p.length - 1, share = (foot.length - 1) / last, value = (f: (i: number) => number, i: number): number => { const s = Math.min(foot.length - 1, Math.max(0, i * share)), k = Math.min(foot.length - 2, Math.floor(s)); return f(k) + (f(k + 1) - f(k)) * (s - k); };
  const put = (i: number, along: number, back: number, up: number): Vec3 => { const k = Math.min(last - 1, Math.max(0, i)), t = along, q = p[k]!, n = p[k + 1]!, rk = r[k]!; return [q[0] + (n[0] - q[0]) * t + rk[0] * back, q[1] + (n[1] - q[1]) * t + up, q[2] + (n[2] - q[2]) * t + rk[1] * back]; };
  const gap = JOINT / BLOCK / 2;
  const most = Math.ceil(Math.max(...foot.map((_, i) => rows(i))));
  for (let k = 0; k < most; k++) for (let i = 0; i < last; i++) {
    const here = value(rows, i + 0.5);
    if (here < k + 0.6) continue;
    const top = here < k + 1.6, wet = Math.min(1, Math.max(0, value(moss, i + 0.5) + b.random(-0.22, 0.22) - (k / Math.max(3, here)) * 0.15)), out = b.random(-0.014, 0.014), tip = b.random(-0.007, 0.007), base = KERB_WIDE + 0.045 + k * STEP_BACK + out;
    b.mat('concrete', shade(mix(DRY[Math.floor(b.random(0, 4.99))]!, WET[Math.floor(b.random(0, 4.99))]!, wet), b.random(0.86, 1.1)));
    // Every second row is laid half a block further: no joint runs through.
    const off = k % 2 ? 0.5 : 0, a = off + gap, c = off + 1 - gap;
    const face = top ? CROWN : LOG;
    for (let q = 1; q < face.length; q++) {
      const [d0, h0] = face[q - 1]!, [d1, h1] = face[q]!, y = k * ROW;
      b.ao(q === 1 ? 0.55 : 1).quad(put(i, c, base + d0 + tip, y + h0), put(i, a, base + d0, y + h0), put(i, a, base + d1, y + h1), put(i, c, base + d1 + tip, y + h1));
    }
  }
  b.ao(1);
  return crown;
}

/** The uppermost row is laid flat on its back: a broad sloping cap. */
const CROWN: readonly Vec2[] = [[0.045, 0], [0, 0.055], [0.02, 0.15], [0.1, 0.2], [0.34, 0.27]];

/** Low kerb of plain concrete between paving and logs, one stone a metre. */
function edging(b: ModelBuilderApi, foot: readonly Vec3[]): void {
  const p = dense(foot, 1), r = rightOf(p), at = (i: number, back: number, up: number): Vec3 => [p[i]![0] + r[i]![0] * back, p[i]![1] + up, p[i]![2] + r[i]![1] * back];
  for (let i = 1; i < p.length; i++) {
    b.mat('concrete', shade('#8f8a7e', b.random(0.8, 1.08)));
    b.quad(at(i, 0, -0.08), at(i - 1, 0, -0.08), at(i - 1, 0, KERB_HIGH - 0.02), at(i, 0, KERB_HIGH - 0.02)).quad(at(i, 0, KERB_HIGH - 0.02), at(i - 1, 0, KERB_HIGH - 0.02), at(i - 1, KERB_WIDE + 0.09, KERB_HIGH), at(i, KERB_WIDE + 0.09, KERB_HIGH));
  }
}

function mix(a: string, c: string, t: number): string {
  const [p, q] = [parseInt(a.slice(1), 16), parseInt(c.slice(1), 16)], one = (s: number): string => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t).toString(16).padStart(2, '0');
  return `#${one(16)}${one(8)}${one(0)}`;
}
