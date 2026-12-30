/** Draws a piece of the stream from its sections in `stream.json`: bed, banks, water, stones, reeds and bushes. */
import type { GameContext, LandmarkSite, ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import { shade, spray, unit } from '@kit/plants/growth.ts';
import { castWall, Ground, ribbon } from './laid.ts';
import { columns as columnsOf, DEPTH, PIECES, RAIL_AT, ROAD_AT, rough } from './stream-line.ts';
import DATA from './stream.json' with { type: 'json' };

export interface Banks {
  /** Things per metre of stream: twigs of the bare bushes on the left bank and on the right one, reeds, dry tufts, boulders of the right bank, stones in the water. */
  left: number; right: number; reeds: number; tufts: number; boulders: number; stones: number;
}
/** Bed and banks from left to right, one skin per strip of the section. */
const SKINS: ReadonlyArray<readonly [string, string]> = [['grass', '#707d48'], ['dirt', '#6f6b47'], ['dirt', '#625a44'], ['gravel', '#857b69'], ['gravel', '#55523f'], ['gravel', '#4d4b3a'], ['gravel', '#8a806d'], ['rock', '#8c8168'], ['dirt', '#77704a'], ['grass', '#707d48']];
const TWIGS = ['#64574a', '#574b40', '#716353', '#4b4138', '#7a6a55'], GREEN = ['#5d6f34', '#6f8140', '#4d5f30'], STRAW = ['#b8a26c', '#a8925c', '#c5b07c', '#9c8a58'], ROCKS = ['#a39782', '#8f8570', '#b3a893', '#7f7766'];

interface Section { s: number; level: number; at: Vec3[]; right: readonly [number, number] }
export function sections(id: string): Section[] {
  const piece = PIECES.findIndex((p) => p.id === id), rows = DATA.pieces[piece] as unknown as readonly number[][];
  return rows.map(([x, z, rx, rz, s, level, ...h]) => ({ s: s! / 10, level: level! / 100, right: [rx! / 1000, rz! / 1000] as const, at: h.map((y, k): Vec3 => { const u = columnsOf(s! / 10)[k]!; return [x! / 100 + (rx! / 1000) * u, y / 100, z! / 100 + (rz! / 1000) * u]; }) }));
}
export function stream(b: ModelBuilderApi, id: string, o: Banks): void {
  const all = sections(id), skip = b.lod === 0 ? 1 : b.lod === 1 ? 2 : Math.ceil(all.length / 26), rows = all.filter((_, i) => i % skip === 0 || i === all.length - 1), line = (k: number): Vec3[] => rows.map((r) => r.at[k]!);
  // On the horizon a trough of five strips is enough.
  const cuts = b.lod === 2 ? [0, 1, 4, 6, 9, 10] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (let k = 1; k < cuts.length; k++) { b.mat(...SKINS[cuts[k]! - 1]!); ribbon(b, line(cuts[k - 1]!), line(cuts[k]!)); }
  water(b, rows);
  const floor = new Ground();
  for (let k = 1; k < 11; k++) floor.add(all.map((r) => r.at[k - 1]!), all.map((r) => r.at[k]!));
  const n = PIECES.findIndex((p) => p.id === id);
  (DATA.covers as unknown as number[][][][][])[n]!.forEach((plate, i) => gate(b, floor, all[PIECES[n]!.gates[i] === 'start' ? 0 : all.length - 1]!, PIECES[n]!.gates[i] === 'start' ? -1 : 1, plate.map((row) => row.map(([x, y, z]): Vec3 => [x! / 100, y! / 100, z! / 100]))));
  floor.done(b);
  if (b.lod > 0) {
    // The bushes of the left bank from afar: one ragged strip.
    const tall = PIECES[n]!.bushes, top = rows.map((r, i): Vec3 => { const p = r.at[1]!; return [p[0], p[1] + tall * (0.62 + 0.24 * Math.sin(i * 2.4)), p[2]]; }), foot = rows.map((r) => r.at[1]!);
    b.mat('hedge', '#6d5f4a');
    ribbon(b, foot, top);
    ribbon(b, top, foot);
  }
  if (b.lod < 2) grow(b, all, o, PIECES[n]!.bushes);
}

/** Edge of the water, a little under the gravel. */
const edge = (r: Section, k: 4 | 6, out: number): Vec3 => [r.at[k]![0] + r.right[0] * out, r.level, r.at[k]![2] + r.right[1] * out];

function water(b: ModelBuilderApi, rows: readonly Section[]): void {
  const left = rows.map((r) => edge(r, 4, -0.3)), right = rows.map((r) => edge(r, 6, 0.3));
  if (b.lod > 0) { b.mat('metal-painted', '#4c5857'); ribbon(b, left, right); return; }
  b.node('water', [0, 0, 0], () => {
    let v = 0;
    for (let i = 1; i < rows.length; i++) {
      const [a, c, d, e] = [left[i - 1]!, right[i - 1]!, right[i]!, left[i]!], long = rows[i]!.s - rows[i - 1]!.s, wide = (p: Vec3, q: Vec3): number => Math.hypot(q[0] - p[0], q[2] - p[2]) / 2;
      b.mat('glass-dark', '#46524f').mesh([...a, ...c, ...d, ...e], [0, 1, 2, 0, 2, 3], { uvs: [-wide(a, c), v, wide(a, c), v, wide(e, d), v + long, -wide(e, d), v + long] });
      v += long;
    }
  });
}

/** Head wall of a culvert, its dark mouth to the stream, and the lawn over it. */
function gate(b: ModelBuilderApi, floor: Ground, r: Section, k: -1 | 1, plate: Vec3[][]): void {
  const top = Math.max(...plate[0]!.map((p) => p[1])) + 0.25, low = r.level - 0.5, yaw = Math.atan2(r.right[0] * k, r.right[1] * k) + Math.PI / 2, mid = r.at[5]!, h = top - low;
  b.at({ x: mid[0], y: low, z: mid[2], ry: yaw }, () => {
    for (const x of [-1, 1]) b.at({ x: x * 6.1 }, () => castWall(b, 7, h, { tint: '#9a958a', wet: 0.8 }));
    b.at({ y: 2.1 }, () => castWall(b, 5.2, h - 2.1, { tint: '#9a958a', wet: 0.6 }));
    b.mat('black', '#0d0e0e').quad([2.6, 0, 1.2], [-2.6, 0, 1.2], [-2.6, 2.1, 1.2], [2.6, 2.1, 1.2]).mat('concrete-dark', '#55524b').quad([2.6, 0, 0], [2.6, 0, 1.2], [2.6, 2.1, 1.2], [2.6, 2.1, 0]).quad([-2.6, 0, 1.2], [-2.6, 0, 0], [-2.6, 2.1, 0], [-2.6, 2.1, 1.2]).quad([2.6, 2.1, 0], [2.6, 2.1, 1.2], [-2.6, 2.1, 1.2], [-2.6, 2.1, 0]);
    b.mat('concrete', '#a5a095').box(19.2, 0.12, 0.5, { y: h - 0.06, z: 0.2 });
    b.collideBox(19.2, h, 0.5, { z: 0.25 });
  });
  b.mat('grass', '#707d48');
  for (let i = 1; i < plate.length; i++) for (let u = 1; u < 3; u++) {
    const [p, q] = k > 0 ? [plate[i - 1]!, plate[i]!] : [plate[i]!, plate[i - 1]!];
    ribbon(b, [p[u - 1]!, q[u - 1]!], [p[u]!, q[u]!]);
    floor.add([p[u - 1]!, q[u - 1]!], [p[u]!, q[u]!]);
  }
}

/** Angular block with a flat foot, `r` = half its size. */
function rock(b: ModelBuilderApi, rng: SeededRng, x: number, y: number, z: number, r: number): void {
  const p: number[] = [], turn = rng.range(0, 6.28);
  for (let i = 0; i < 5; i++) { const a = turn + i * 1.2566 + rng.range(-0.25, 0.25), k = r * rng.range(0.8, 1.2); p.push(x + Math.cos(a) * k, y - r * 0.35, z - Math.sin(a) * k); }
  for (let i = 0; i < 5; i++) { const a = turn + i * 1.2566 + rng.range(-0.3, 0.3), k = r * rng.range(0.45, 0.8); p.push(x + Math.cos(a) * k, y + r * rng.range(0.45, 0.85), z - Math.sin(a) * k); }
  const f: number[] = [];
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; f.push(i, j, 5 + j, i, 5 + j, 5 + i); }
  b.mesh(p, [...f, 5, 6, 7, 5, 7, 8, 5, 8, 9], { smooth: false });
}

function grow(b: ModelBuilderApi, rows: readonly Section[], o: Banks, most: number): void {
  const rng = new SeededRng(Math.round(rows[0]!.s) + 31), few = b.detail ? 1 : 0.12;
  let solid = 0;
  /** `per` metre of stream, `t` 0..1 between two columns of the section. */
  const sow = (per: number, from: number, to: number, fn: (p: Vec3, out: Vec3, s: number) => void): void => {
    for (let i = 1; i < rows.length; i++) {
      const [a, c] = [rows[i - 1]!, rows[i]!];
      for (let k = Math.floor((c.s - a.s) * per * few + rng.next()); k > 0; k--) {
        const f = rng.next(), t = from + (to - from) * rng.next(), q = Math.min(9, Math.floor(t)), g = t - q, mix = (r: Section, d: number): number => r.at[q]![d]! + (r.at[q + 1]![d]! - r.at[q]![d]!) * g;
        fn([mix(a, 0) * (1 - f) + mix(c, 0) * f, mix(a, 1) * (1 - f) + mix(c, 1) * f, mix(a, 2) * (1 - f) + mix(c, 2) * f], [a.right[0], 0, a.right[1]], a.s + (c.s - a.s) * f);
      }
    }
  };
  // Nothing grows under the bridges.
  const open = (s: number): boolean => Math.abs(s - ROAD_AT) > 10.5 && Math.abs(s - RAIL_AT) > 10;
  const bush = (side: -1 | 1) => (p: Vec3, out: Vec3, s: number): void => {
    const clump = Math.sin(s * 0.31 + side) + Math.sin(s * 0.083 + 2) + rng.range(-0.5, 0.5);
    if (!open(s) || clump < -0.7) return;
    const tall = (0.95 + 0.6 * Math.max(0, clump)) * (few < 1 ? 1.4 : 1), to = unit([-out[0] * side * rng.range(-0.3, 0.8) + rng.range(-0.55, 0.55), rng.range(0.55, 1.6), -out[2] * side * rng.range(-0.3, 0.8) + rng.range(-0.55, 0.55)]), long = rng.range(0.7, 1.55), tints = rng.chance(0.16) ? GREEN : TWIGS;
    spray(b, rng, { mat: 'leaves-cypress', at: [p[0], p[1] - 0.08, p[2]], to, face: unit([rng.range(-1, 1), 0.4, rng.range(-1, 1)]), length: Math.min(most, tall * long * (most / 2)), width: tall * (most / 2) * rng.range(0.34, 0.6), normal: unit([to[0], 0.8, to[2]]), tint: shade(tints[Math.floor(rng.next() * tints.length)]!, rng.range(0.8, 1.15)), ao: rng.range(0.7, 1), twigs: 9 });
  };
  sow(o.left, 1.1, 3.1, bush(-1));
  sow(o.right, 7.9, 9.3, bush(1));
  const blades = (tints: readonly string[], w: number, h: number, uv: readonly [number, number, number, number]) => (p: Vec3, _: Vec3, s: number): void => { if (open(s)) b.at({ x: p[0], y: p[1] - 0.06, z: p[2], ry: rng.range(0, 3.14) }, () => b.mat('grass-blades', shade(tints[Math.floor(rng.next() * tints.length)]!, rng.range(0.8, 1.12))).card(w * rng.range(0.8, 1.3), h * rng.range(0.7, 1.25), { cross: 2, soft: 0.6, uv })); };
  sow(o.reeds, 6.15, 7.3, (p, out, s) => { if (Math.sin(s * 0.19) + rng.range(-0.6, 0.6) > -0.35) blades(STRAW, 0.75, 1.35, [0, 0, 0.3, 0.3])(p, out, s); });
  sow(o.tufts, 0.2, 2.6, blades([...STRAW, ...GREEN], 0.6, 0.5, [0.3, 0, 0.6, 0.3]));
  sow(o.tufts, 7.4, 9.9, blades([...STRAW, ...GREEN, '#7f9a45'], 0.6, 0.5, [0.3, 0, 0.6, 0.3]));
  if (!b.detail) return;
  const stone = (size: number) => (p: Vec3, _: Vec3, s: number): void => {
    const r = size * rng.range(0.45, 1.25);
    b.mat('rock', shade(ROCKS[Math.floor(rng.next() * ROCKS.length)]!, rng.range(0.78, 1.08)));
    rock(b, rng, p[0], p[1] + r * 0.1, p[2], r);
    if (r > size && size > 0.3 && solid++ < 34 && s > 0) b.collide({ shape: 'sphere', center: [p[0], p[1] + r * 0.1, p[2]], radius: r * 0.8 });
  };
  sow(o.boulders, 7.1, 9, stone(0.36));
  // Below the road bridge the bank is made of blocks.
  sow(o.boulders, 7.3, 9.1, (p, out, s) => { if (s > ROAD_AT + 6 && s < ROAD_AT + 75) stone(0.44)(p, out, s); });
  sow(o.boulders * 0.3, 1.6, 3.6, stone(0.3));
  sow(o.stones, 3.7, 6.6, (p, out, s) => stone(0.17)([p[0], p[1] + DEPTH * 0.5, p[2]], out, s));
}

/** Running water over the still one while somebody is near. */
export function running(id: string, ctx: GameContext, site: LandmarkSite): { dispose(): void } {
  const node = site.node('water');
  let end: (() => void) | null = null, gone = false;
  if (node) import('./flow.ts').then(({ flow }) => {
    if (!gone) end = flow(node, sections(id).map((r) => ({ left: edge(r, 4, -0.3), right: edge(r, 6, 0.3), s: r.s, wild: rough(r.s) })));
  }).catch((error: unknown) => ctx.log('landmarks').warn(`${id}: the water stands still:`, error));
  return { dispose: () => { gone = true; end?.(); } };
}
