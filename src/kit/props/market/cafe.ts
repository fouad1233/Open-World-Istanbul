import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { SATIN, TAU, far, pick, posts, sheet, skin } from './shapes.ts';
import { sunUmbrella } from './sunshades.ts';
import { backgammon, coffeeSet, sugarBowl, tableVase, teaSetLight } from './tableware.ts';

export type ChairKind = 'bentwood' | 'rattan' | 'metal' | 'plastic' | 'folding' | 'cushioned';
export type TableKind = 'marble' | 'wood' | 'metal' | 'plastic' | 'high' | 'long';

/** Cafe chair, seat 0.45 m high, the guest looks to -Z. Six kinds: bent wood, rattan, sheet metal, plastic, folding wood, upholstered. */
export function cafeChair(b: ModelBuilderApi, o: { kind?: ChairKind; color?: string } = {}): void {
  const { kind = 'bentwood' } = o, color = o.color ?? { bentwood: '#5a3420', rattan: '#c79a5a', metal: '#2f6f7a', plastic: '#f2f2ee', folding: '#b98a55', cushioned: '#7a2a34' }[kind];
  if (b.lod === 2) return;
  const w = 0.42, S = 0.44;
  if (!b.detail) { b.mat(SATIN, color).box(w, 0.04, w, { y: S - 0.04 }).box(w, 0.4, 0.03, { y: S, z: w / 2 - 0.02 }); posts(b, w, w, S - 0.04, 0.03); return; }
  const leg = (mat: string, r: number, splay = 0.03): void => { b.mat(mat, mat === 'steel' || mat === 'wood-dark' ? undefined : color); for (const x of [-1, 1]) for (const z of [-1, 1]) b.tube([[x * (0.17 + splay), 0, z * (0.17 + splay)], [x * 0.17, S - 0.02, z * 0.17]], r, { segments: 5 }); };
  if (kind === 'bentwood') {
    b.mat('wood-dark', color); leg('wood-dark', 0.014); b.mat('wood-dark', color).torus(0.19, 0.016, { y: S - 0.025, segments: 14 }).torus(0.258, 0.007, { y: 0.17, segments: 12 });
    b.mat('wood-light', '#c9a468').cylinder(0.182, 0.014, { y: S - 0.012, segments: 14 });
    b.mat('wood-dark', color).tube([[-0.18, S - 0.02, 0.15], [-0.185, 0.74, 0.215], [-0.1, 0.88, 0.235], [0.1, 0.88, 0.235], [0.185, 0.74, 0.215], [0.18, S - 0.02, 0.15]], 0.0135, { segments: 6, elbow: 0.08 }).tube([[-0.095, S - 0.02, 0.17], [-0.1, 0.68, 0.205], [0, 0.79, 0.222], [0.1, 0.68, 0.205], [0.095, S - 0.02, 0.17]], 0.009, { segments: 5, elbow: 0.07 });
  } else if (kind === 'rattan') {
    leg('wood-light', 0.015);
    b.mat('fabric', '#e8dcc0').box(0.42, 0.03, 0.4, { y: S - 0.03, round: 0.012 }); b.mat('fabric', '#3a6a4a'); for (let i = 0; i < 5; i++) b.box(0.03, 0.0015, 0.39, { x: (i - 2) * 0.08, y: S, skip: 'b' });
    b.mat('wood-light', color).tube([[-0.2, S - 0.03, 0.17], [-0.21, 0.82, 0.23], [0.21, 0.82, 0.23], [0.2, S - 0.03, 0.17]], 0.014, { segments: 6, elbow: 0.1 });
    b.mat('fabric', '#e8dcc0').at({ y: S + 0.07, z: 0.185, rx: 0.13 }, () => b.box(0.37, 0.28, 0.012)); b.mat('fabric', '#3a6a4a'); b.at({ y: S + 0.07, z: 0.185, rx: 0.13 }, () => { for (let i = 0; i < 4; i++) b.box(0.03, 0.28, 0.015, { x: (i - 1.5) * 0.095, skip: 'tb' }); });
    for (const x of [-1, 1]) b.mat('wood-light', color).tube([[x * 0.21, 0.66, 0.205], [x * 0.235, 0.655, -0.1], [x * 0.2, S - 0.02, -0.17]], 0.012, { segments: 5, elbow: 0.07 });
  } else if (kind === 'metal') {
    b.mat('metal-painted', color).box(0.38, 0.022, 0.38, { y: S - 0.022, round: 0.01 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at({ x: x * 0.165, z: z * 0.165, rz: x * 0.09, rx: -z * 0.09 }, () => b.box(0.035, S - 0.02, 0.035, { y: -0.001, x: x * 0.02, z: z * 0.02 }));
    b.tube([[-0.18, S - 0.02, 0.17], [-0.17, 0.84, 0.23], [0.17, 0.84, 0.23], [0.18, S - 0.02, 0.17]], 0.013, { segments: 6, elbow: 0.07 }); b.at({ y: S, z: 0.18, rx: 0.13 }, () => b.box(0.1, 0.4, 0.008));
  } else if (kind === 'plastic') {
    b.mat(SATIN, color); leg(SATIN, 0.021, 0.045);
    skin(b, 4, 4, (u, v) => [(u - 0.5) * 0.43, S - 0.012 * Math.sin(u * Math.PI), (0.5 - v) * 0.42]); skin(b, 4, 4, (u, v) => [(0.5 - u) * 0.43, S - 0.025, (0.5 - v) * 0.42]);
    b.box(0.43, 0.035, 0.012, { y: S - 0.033, z: -0.207 });
    for (let i = 0; i < 6; i++) b.at({ x: (i - 2.5) * 0.068, y: S, z: 0.19, rx: 0.2 }, () => b.box(0.045, 0.34, 0.012));
    b.at({ y: 0.77, z: 0.255, rx: 0.2 }, () => b.box(0.43, 0.075, 0.02, { round: 0.009 }));
    for (const x of [-1, 1]) b.tube([[x * 0.215, 0.79, 0.25], [x * 0.235, 0.66, 0.1], [x * 0.235, 0.65, -0.17], [x * 0.21, S - 0.02, -0.2]], 0.016, { segments: 5, elbow: 0.06 });
  } else if (kind === 'folding') {
    b.mat('wood-light', color); for (const x of [-1, 1]) { b.at({ x: x * 0.19 }, () => b.tube([[0, 0, -0.2], [0, 0.85, 0.21]], 0.0135, { segments: 4 }).tube([[0, 0, 0.21], [0, S, -0.17]], 0.0135, { segments: 4 })); }
    for (let i = 0; i < 6; i++) b.box(0.4, 0.016, 0.052, { y: S - 0.016, z: (i - 2.5) * 0.062 }); for (let i = 0; i < 2; i++) b.at({ y: 0.68 + i * 0.09, z: 0.13 + i * 0.045, rx: 0.43 }, () => b.box(0.4, 0.06, 0.014));
  } else {
    leg('wood-dark', 0.017); b.mat('wood-dark').box(0.42, 0.035, 0.42, { y: S - 0.07 });
    b.mat('fabric', color).box(0.44, 0.075, 0.44, { y: S - 0.045, round: 0.03 }); b.at({ y: S + 0.03, z: 0.2, rx: 0.12 }, () => b.box(0.42, 0.42, 0.07, { round: 0.03 }));
  }
}

/** Size of a cafe table: `[width, depth, height]`, metres. */
export const TABLES: Record<TableKind, readonly [number, number, number]> = { marble: [0.7, 0.7, 0.74], wood: [0.75, 0.75, 0.75], metal: [0.6, 0.6, 0.72], plastic: [0.8, 0.8, 0.72], high: [0.6, 0.6, 1.08], long: [1.8, 0.75, 0.75] };

/** Cafe table in six kinds: marble on an iron foot, wood, folding metal, plastic, standing height, long. */
export function cafeTable(b: ModelBuilderApi, o: { kind?: TableKind; color?: string } = {}): void {
  const { kind = 'marble' } = o, [w, d, h] = TABLES[kind];
  b.collideBox(w * 0.85, h, d * 0.85);
  const color = o.color ?? { marble: '#efece6', wood: '#a87445', metal: '#3a7a84', plastic: '#f2f2ee', high: '#6a4428', long: '#8a5c38' }[kind];
  if (far(b, w, 0.05, d, color, { y: h - 0.05 })) return;
  if (kind === 'marble' || kind === 'high') {
    b.mat(kind === 'marble' ? 'marble' : 'wood-dark', color).cylinder(w / 2, 0.026, { y: h - 0.026, segments: 28 });
    b.mat('iron-black').cylinder(0.024, h - 0.03, { segments: 8 }).cylinder(w * 0.18, 0.016, { y: h - 0.042, segments: 12 });
    if (kind === 'marble') { b.mat('brass').cylinder(w / 2 + 0.003, 0.012, { y: h - 0.019, caps: false, segments: 28 }); b.mat('iron-black'); b.ring(4, 0, () => b.tube([[0, 0.13, 0], [0, 0.1, -0.12], [0, 0.015, -0.25]], 0.014, { segments: 5, elbow: 0.06 })); } else { b.cylinder(w * 0.36, 0.02, { segments: 18 }).torus(w * 0.3, 0.01, { y: 0.28, segments: 16 }); b.ring(3, 0, () => b.box(0.012, 0.012, w * 0.3, { y: 0.284, z: -w * 0.15 })); }
    return;
  }
  if (kind === 'metal') { b.mat('metal-painted', color).cylinder(w / 2, 0.02, { y: h - 0.02, segments: 24 }); b.ring(4, 0, (_, i) => b.tube([[0, 0, -w * 0.4], [0.02 * (i % 2 ? 1 : -1), h * 0.5, 0], [0, h - 0.02, -w * 0.32 * (i % 2 ? 1 : 1)]], 0.009, { segments: 5 })); return; }
  if (kind === 'plastic') { b.mat(SATIN, color).box(w, 0.035, d, { y: h - 0.035, round: 0.014 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.tube([[x * w * 0.46, 0, z * d * 0.46], [x * w * 0.42, h - 0.03, z * d * 0.42]], 0.024, { segments: 6 }); return; }
  b.mat('wood-dark', color).box(w, 0.032, d, { y: h - 0.032, bevel: 0.005 }).box(w - 0.12, 0.06, d - 0.12, { y: h - 0.092, skip: 't' }); posts(b, w - 0.08, d - 0.08, h - 0.032, 0.05);
}

/** Low stool of the tea house, seat of woven rush or cloth, 0.38 m. */
export function teaStool(b: ModelBuilderApi, o: { color?: string; seat?: 'rush' | 'kilim' | 'wood' } = {}): void {
  const { color = '#6a4226', seat = 'rush' } = o, h = 0.38, w = 0.32;
  if (far(b, w, h, w, color)) return;
  b.mat('wood-dark', color); posts(b, w, w, h - 0.02, 0.034);
  for (const y of b.detail ? [0.1, 0.2] : []) { for (const z of [-1, 1]) b.box(w - 0.06, 0.018, 0.018, { y, z: z * (w / 2 - 0.017) }); for (const x of [-1, 1]) b.box(0.018, 0.018, w - 0.06, { y: y + 0.03, x: x * (w / 2 - 0.017) }); }
  if (seat === 'rush') {
    b.mat('fabric', '#cfae6c').box(w - 0.005, 0.03, w - 0.005, { y: h - 0.035, round: 0.01 });
    // Four woven fields that meet in the middle.
    if (b.detail) for (let k = 0; k < 4; k++) b.at({ y: h - 0.0045, ry: (k * Math.PI) / 2 }, () => { for (let i = 0; i < 5; i++) { const z = -0.02 - i * 0.029; b.mat('fabric', i % 2 ? '#b08c4a' : '#dcc083').box(-z * 1.95, 0.002, 0.026, { z, skip: 'b' }); } });
  } else if (seat === 'kilim') b.mat('kilim').box(w + 0.01, 0.06, w + 0.01, { y: h - 0.04, round: 0.022 }); else b.mat('wood-light').box(w + 0.02, 0.022, w + 0.02, { y: h - 0.022, bevel: 0.004 });
}

/** Low square tea table, 0.45 m high, wood or with a copper tray on a folding stand. */
export function teaTable(b: ModelBuilderApi, o: { kind?: 'wood' | 'copper' } = {}): void {
  const { kind = 'wood' } = o, h = 0.46;
  b.collideBox(0.45, h, 0.45);
  if (far(b, 0.5, h, 0.5, '#7a4a2a')) return;
  if (kind === 'wood') { b.mat('wood-dark', '#7a4c2c').box(0.5, 0.025, 0.5, { y: h - 0.025, bevel: 0.004 }).box(0.42, 0.05, 0.42, { y: h - 0.075, skip: 't' }); posts(b, 0.44, 0.44, h - 0.025, 0.036); return; }
  b.mat('wood-dark'); b.ring(6, 0.17, (_, i) => b.at({ rz: i % 2 ? 0.28 : -0.28 }, () => b.box(0.022, h, 0.018)));
  b.mat('brass', '#c47a44').lathe([[0, h - 0.02], [0.3, h - 0.02], [0.32, h], [0.312, h], [0.29, h - 0.012], [0, h - 0.012]], { segments: 26, caps: false });
  if (b.detail) { b.mat('brass'); for (const r of [0.1, 0.2]) b.torus(r, 0.003, { y: h - 0.0135, segments: 22 }); b.ring(12, 0.15, () => b.extrude([[-0.012, 0], [0, 0.03], [0.012, 0], [0, -0.03]], 0.002, { y: h - 0.012 })); }
}

/** Bar stool, 0.76 m. */
export function barStool(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (far(b, 0.34, 0.76, 0.34, '#3a3d42')) return;
  b.mat('iron-black'); for (const x of [-1, 1]) for (const z of [-1, 1]) b.tube([[x * 0.19, 0, z * 0.19], [x * 0.12, 0.72, z * 0.12]], 0.012, { segments: 5 });
  b.torus(0.225, 0.008, { y: 0.26, segments: 16 }); b.mat('wood-light', o.color ?? '#a8703f').cylinder(0.17, 0.035, { y: 0.725, segments: 18 });
}

/** Cushions on the ground round a low table, carpet below: corner of a tea garden. */
export function floorCushion(b: ModelBuilderApi): void {
  if (far(b, 0.5, 0.14, 0.5, '#a8432f')) return;
  b.mat('kilim').box(0.5, 0.14, 0.5, { round: 0.05 });
}

const LOOKS: ReadonlyArray<readonly [ChairKind, TableKind]> = [['bentwood', 'marble'], ['rattan', 'marble'], ['metal', 'metal'], ['plastic', 'plastic'], ['folding', 'wood'], ['cushioned', 'wood']];

/** Table with chairs all round, as many as `seats`, something on it, and an umbrella if wanted. */
export function cafeSet(b: ModelBuilderApi, o: { chair?: ChairKind; table?: TableKind; seats?: number; umbrella?: string; served?: 'tea' | 'coffee' | 'none'; color?: string } = {}): void {
  const { chair = 'bentwood', table = 'marble', seats = 2, umbrella, served = 'tea', color } = o, [w, d, h] = TABLES[table];
  cafeTable(b, { kind: table });
  for (const [i, s] of seatsRound(seats, w, d).entries()) {
    b.at({ x: s.x, z: s.z, ry: s.yaw + (i % 2 ? 0.12 : -0.08) }, () => cafeChair(b, { kind: chair, color }));
    if (served !== 'none' && b.detail) b.at({ x: s.x * 0.36, y: h, z: s.z * 0.36, ry: s.yaw }, () => (served === 'tea' ? teaSetLight(b) : coffeeSet(b)));
  }
  if (served !== 'none' && b.detail) b.at({ x: 0.09, y: h, z: 0.02 }, () => (served === 'tea' ? sugarBowl(b) : tableVase(b)));
  if (umbrella) b.at({ x: -w / 2 - 0.12, z: d / 2 + 0.1 }, () => sunUmbrella(b, { kind: 'square', color: umbrella }));
}
/** Places of the chairs: opposite each other, long tables in two rows. */
function seatsRound(n: number, w: number, d: number): Array<{ x: number; z: number; yaw: number }> {
  if (w > 1.2) return Array.from({ length: n }, (_, i) => { const side = i % 2 ? 1 : -1, k = Math.ceil(n / 2); return { x: (Math.floor(i / 2) - (k - 1) / 2) * (w / k), z: side * (d / 2 + 0.2), yaw: side > 0 ? 0 : Math.PI }; });
  return Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + (i * TAU) / n; return { x: Math.sin(a) * (w / 2 + 0.24), z: Math.cos(a) * (d / 2 + 0.24), yaw: a }; });
}
const seatSpots = (n: number, w: number, d: number, y: number, pose: 'sit' | 'sit-tea' | 'sit-eat' = 'sit-tea'): PropDef['spots'] => seatsRound(n, w, d).map((s) => ({ position: [s.x, y, s.z] as Vec3, yaw: s.yaw, pose, kind: 'seat' }));

/** Low tea-house group: table, four stools, teas, a backgammon board. */
export function teaHouseSet(b: ModelBuilderApi, o: { kind?: 'wood' | 'copper'; stools?: number; game?: boolean } = {}): void {
  const { kind = 'wood', stools = 4, game = false } = o;
  teaTable(b, { kind });
  for (const [i, s] of seatsRound(stools, 0.6, 0.6).entries()) { b.at({ x: s.x, z: s.z, ry: s.yaw + i * 0.1 }, () => teaStool(b, { seat: kind === 'copper' ? 'kilim' : 'rush' })); if (b.detail && !(game && i % 2)) b.at({ x: s.x * 0.3, y: 0.46, z: s.z * 0.3 + (game ? 0.17 * Math.sign(s.x) : 0) }, () => teaSetLight(b)); }
  if (game && b.detail) b.at({ y: 0.46, ry: Math.PI / 2 }, () => b.at({ s: 0.75 }, () => backgammon(b)));
}

/** Checked cloth on a table of `w` x `d`, falling over the edge; foot of the cloth's top at y = 0. */
export function tableCloth(b: ModelBuilderApi, w = 0.8, d = 0.8, o: { color?: string; check?: boolean } = {}): void {
  const { color = '#c4242c', check = true } = o;
  b.mat('fabric', '#f7f3e8').box(w + 0.02, 0.004, d + 0.02);
  for (const [ry, len, z] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]] as const) b.at({ ry }, () => sheet(b, b.detail ? Math.round(len / 0.06) : 2, 1, (u, v) => [(u - 0.5) * (len + 0.02), 0.003 - v * 0.2, -z / 2 - 0.01 - v * (0.014 + 0.01 * Math.sin(u * len * 22))]));
  if (!check || !b.detail) return;
  // Stripes both ways in the pale tone, full colour where they cross, as woven gingham.
  const n = Math.round(w / 0.13), k = Math.round(d / 0.13), sx = w / n, sz = d / k;
  b.mat('fabric', '#e39a98'); for (let i = 0; i < n; i++) b.box(sx / 2, 0.0008, d + 0.02, { x: (i - (n - 1) / 2) * sx, y: 0.004, skip: 'bfklr' }); for (let i = 0; i < k; i++) b.box(w + 0.02, 0.0008, sz / 2, { z: (i - (k - 1) / 2) * sz, y: 0.0043, skip: 'bfklr' });
  b.mat('fabric', color); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) b.box(sx / 2, 0.0008, sz / 2, { x: (i - (n - 1) / 2) * sx, y: 0.0047, z: (c - (k - 1) / 2) * sz, skip: 'bfklr' });
}

const SEAT = [{ position: [0, 0.45, 0] as Vec3, yaw: 0, pose: 'sit' as const, kind: 'seat' }];
const T = { breaksAt: 3, tags: ['cafe'] } as const;
const ABOUT: Record<ChairKind, string> = { bentwood: 'bent wood chair with round seat', rattan: 'rattan chair with arms and striped weave', metal: 'chair of painted sheet metal', plastic: 'white plastic chair with arms', folding: 'folding wooden chair of tea gardens', cushioned: 'upholstered restaurant chair' };

/** Chairs, tables and ready groups, by id. */
export const CAFE: PropSet = {
  ...Object.fromEntries((Object.keys(ABOUT) as ChairKind[]).map((k): [string, PropDef] => [`chair-${k}`, { about: ABOUT[k], build: (b, { seed }) => { if (!far(b, 0.42, 0.85, 0.42, '#8a6a4a')) cafeChair(b, { kind: k, color: k === 'metal' ? pick(['#2f6f7a', '#c4372c', '#e0a82c', '#3a3d42'], seed) : k === 'cushioned' ? pick(['#7a2a34', '#2f4a5a', '#5a6a3a'], seed) : undefined }); b.collideBox(0.4, 0.45, 0.4); }, spots: SEAT, mass: k === 'plastic' ? 3 : 5, breaksAt: 1, tags: ['cafe', 'seat'] }])),
  'table-marble': { about: 'round marble table on an iron foot, 0.7 m', build: (b) => cafeTable(b), mass: 30, ...T },
  'table-wood': { about: 'square wooden table, 0.75 m', build: (b) => cafeTable(b, { kind: 'wood' }), mass: 22, ...T },
  'table-metal': { about: 'round folding metal table, 0.6 m', build: (b, { seed }) => cafeTable(b, { kind: 'metal', color: pick(['#3a7a84', '#c4372c', '#e0a82c'], seed) }), mass: 9, ...T },
  'table-plastic': { about: 'white plastic table, 0.8 m', build: (b) => cafeTable(b, { kind: 'plastic' }), mass: 7, ...T },
  'table-high': { about: 'round table to stand at, 1.08 m high', build: (b) => cafeTable(b, { kind: 'high' }), mass: 20, ...T },
  'table-long': { about: 'long wooden table for six, 1.8 m', build: (b) => cafeTable(b, { kind: 'long' }), mass: 45, ...T },
  'table-cloth': { about: 'square table with a red checked cloth', build: (b) => { cafeTable(b, { kind: 'wood' }); if (b.lod < 2) b.at(0, 0.75, 0, () => tableCloth(b, 0.75, 0.75)); }, mass: 23, ...T },
  'tea-stool': { about: 'low stool with a rush seat, 0.38 m', build: (b) => { teaStool(b); b.collideBox(0.3, 0.38, 0.3); }, spots: [{ position: [0, 0.38, 0], yaw: 0, pose: 'sit-tea', kind: 'seat' }], mass: 3, breaksAt: 1, tags: ['cafe', 'seat', 'historic'] },
  'tea-stool-kilim': { about: 'low stool with a kilim cushion, 0.4 m', build: (b) => { teaStool(b, { seat: 'kilim' }); b.collideBox(0.3, 0.38, 0.3); }, spots: [{ position: [0, 0.4, 0], yaw: 0, pose: 'sit-tea', kind: 'seat' }], mass: 3, breaksAt: 1, tags: ['cafe', 'seat', 'historic'] },
  'tea-house-table': { about: 'low wooden tea table, 0.46 m high', build: (b) => teaTable(b), mass: 6, breaksAt: 2, tags: ['cafe', 'historic'] },
  'tea-house-tray-table': { about: 'engraved copper tray on a folding stand', build: (b) => teaTable(b, { kind: 'copper' }), mass: 7, breaksAt: 2, tags: ['cafe', 'historic'] },
  'cafe-bar-stool': { about: 'iron stool with a wooden seat, 0.76 m', build: (b) => { barStool(b); b.collideCylinder(0.18, 0.76); }, spots: [{ position: [0, 0.76, 0], yaw: 0, pose: 'sit', kind: 'seat' }], mass: 6, breaksAt: 1, tags: ['cafe', 'seat'] },
  'floor-cushion': { about: 'kilim cushion for sitting on the ground', build: (b) => floorCushion(b), spots: [{ position: [0, 0.14, 0], yaw: 0, pose: 'sit-ground', kind: 'seat' }], mass: 2, breaksAt: 1, tags: ['cafe', 'seat', 'historic'] },
  'cafe-set-2': { about: 'table for two with chairs and tea, six looks by seed', build: (b, { seed }) => { const [chair, table] = pick(LOOKS, seed); cafeSet(b, { chair, table, served: seed % 2 ? 'coffee' : 'tea' }); }, spots: seatSpots(2, 0.7, 0.7, 0.45), mass: 45, breaksAt: 3, tags: ['cafe', 'seat'] },
  'cafe-set-4': { about: 'table for four with chairs and tea, six looks by seed', build: (b, { seed }) => { const [chair, table] = pick(LOOKS, seed); cafeSet(b, { chair, table, seats: 4 }); }, spots: seatSpots(4, 0.75, 0.75, 0.45), mass: 55, breaksAt: 3, tags: ['cafe', 'seat'] },
  'cafe-set-umbrella': { about: 'table for four under a square umbrella', build: (b, { seed }) => { const [chair, table] = pick(LOOKS, seed); cafeSet(b, { chair, table, seats: 4, umbrella: pick(['#efe8d6', '#a8272c', '#2f5a4a', '#d8a23a'], seed) }); }, spots: seatSpots(4, 0.75, 0.75, 0.45), mass: 80, breaksAt: 4, tags: ['cafe', 'seat'] },
  'restaurant-set-6': { about: 'long table for six with chairs', build: (b) => cafeSet(b, { chair: 'cushioned', table: 'long', seats: 6, served: 'none' }), spots: seatSpots(6, 1.8, 0.75, 0.45, 'sit-eat'), mass: 90, breaksAt: 4, tags: ['cafe', 'seat'] },
  'tea-house-set': { about: 'low table with four rush stools and tea', build: (b) => teaHouseSet(b), spots: seatSpots(4, 0.6, 0.6, 0.38), mass: 20, breaksAt: 2, tags: ['cafe', 'seat', 'historic'] },
  'tea-house-game': { about: 'low table with backgammon, two stools and tea', build: (b) => teaHouseSet(b, { stools: 2, game: true }), spots: seatSpots(2, 0.6, 0.6, 0.38), mass: 15, breaksAt: 2, tags: ['cafe', 'seat', 'historic'] },
  'tea-house-copper': { about: 'copper tray table with four kilim stools and tea', build: (b) => teaHouseSet(b, { kind: 'copper' }), spots: seatSpots(4, 0.6, 0.6, 0.4), mass: 20, breaksAt: 2, tags: ['cafe', 'seat', 'historic'] },
};
