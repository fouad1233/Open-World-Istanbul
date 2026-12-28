import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { NearSpot } from '@kit/near/index.ts';
import { Parts } from '@kit/ottoman/index.ts';
import { face } from './faces.ts';
import { COLUMN, innerShop, outerShop, type Trade, TRADES } from './bazaar-shops.ts';
import { INNER, SETS } from './stall-goods.ts';

/** Cross-section of the Spice Bazaar in metres: half width of the street, back of the shops, outside of the small shops, springing and crown of the vault. */
export const SECTION = { street: 3.6, core: 7.7, outside: 12.4, spring: 7.4, crown: 9.6, eave: 8.3, ridge: 11.4, flat: 6.2 } as const;
const S = SECTION;

/** Signs over the shops, all invented. */
const NAMES = ['ZENCEFİL BAHARAT', 'NAR ÇİÇEĞİ LOKUM', 'KANDİLLİ FENER', 'İPEK YOLU ŞAL', 'KIRK ÇEKMECE', 'SUMAK & SAFRAN', 'GÜLSUYU ŞEKERLEME', 'YILDIZ LAMBA', 'BEYAZ TÜLBENT', 'IHLAMUR DÜNYASI', 'TARÇIN KOKUSU', 'MİSKET LOKUM'];
const BOARDS = ['#1f4436', '#6e1f1f', '#23395d', '#4a2d5c', '#5a3a1c'];

export interface ArmOptions {
  length: number;
  bays: number;
  /** Bays with a side gate instead of shops: number of the bay and side (+1 = +X). */
  gates?: ReadonlyArray<readonly [bay: number, side: 1 | -1]>;
  /** Side (+1 = +X) of the inner corner of the L, where the small shops of both arms would overlap; it is the last bay, or the first one with `cornerFirst`. */
  corner?: 1 | -1;
  cornerFirst?: boolean;
  /** Turns the order of the trades, so that both arms differ. */
  shift?: number;
}

/** The sets of fine goods in front of the outer shops of an arm, in its own frame; same bays as `bazaarArm`. */
export function outerSets({ length, bays, gates = [], corner, cornerFirst, shift = 0 }: ArmOptions): NearSpot[] {
  const w = length / bays, open = w - 0.8, n = Math.floor(open / 1.2), out: NearSpot[] = [];
  for (let i = 0; i < bays; i++) for (const s of [1, -1] as const) {
    if (gates.some(([bay, side]) => bay === i && side === s) || (s === corner && i === (cornerFirst ? 0 : bays - 1))) continue;
    const kind = (i * 2 + (s > 0 ? 1 : 0) + shift) % 3;
    for (let k = 0; k < n; k++) out.push({ kind: SETS[kind]![(i + k) % 2]!, x: s * S.outside, y: 0, z: (i + 0.5) * w - s * (k - (n - 1) / 2) * (open / n), ry: (-s * Math.PI) / 2 });
  }
  return out;
}

/** The sets inside the shops along the vaulted street: on the counter, on the back wall and on both side walls. */
export function innerSets({ length, bays, gates = [], shift = 0 }: ArmOptions): NearSpot[] {
  const w = length / bays, open = w - 0.9, out: NearSpot[] = [];
  for (let i = 0; i < bays; i++) for (const s of [1, -1] as const) {
    if (gates.some(([bay, side]) => bay === i && side === s)) continue;
    const { counter, wall } = INNER[tradeOf(i, s, shift)];
    // `lx` along the front, `lz` into the shop.
    const put = (kind: string, lx: number, lz: number, turn = 0): void => void out.push({ kind, x: s * (S.street + lz), y: 0, z: (i + 0.5) * w - s * lx, ry: (s * Math.PI) / 2 + turn });
    for (let k = -1; k <= 1; k++) put(counter, 0.35 + k * COLUMN * 4, 0);
    for (let k = 0; k < 4; k++) put(wall, (k - 1.5) * (open / 4), 3.58);
    for (const side of [1, -1]) for (const z of [1.38, 2.72]) put(wall, side * (open / 2 - 0.1), z, (side * Math.PI) / 2);
  }
  return out;
}

const tradeOf = (i: number, s: number, shift: number): Trade => { const id = i * 2 + (s > 0 ? 1 : 0) + shift; return TRADES[(id * 3 + (i >> 1)) % TRADES.length]!; };

/** Points of the pointed vault from the left springing to the right one. */
export function vaultCurve(half: number, spring: number, crown: number, n: number): Array<readonly [x: number, y: number]> {
  return Array.from({ length: n * 2 + 1 }, (_, i) => {
    const t = i / n - 1, a = Math.abs(t);
    return [half * t, spring + (crown - spring) * (1 - a ** 2.1) ** 0.72] as const;
  });
}

/**
 * One arm of the bazaar: vaulted street along +Z from z = 0, floor at y = 0, shops on both sides, small shops outside, lead roofs with a row of domes.
 * Must be called in the frame in which `parts` was created.
 */
export function bazaarArm(b: ModelBuilderApi, parts: Parts, { length, bays, gates = [], corner, cornerFirst, shift = 0 }: ArmOptions): void {
  const w = length / bays, gate = (i: number, s: number): boolean => gates.some(([bay, side]) => bay === i && side === s);
  if (b.lod < 2) for (let i = 0; i < bays; i++) for (const s of [1, -1] as const) {
    const z = (i + 0.5) * w, id = i * 2 + (s > 0 ? 1 : 0) + shift;
    if (gate(i, s)) { sideGate(b, s, z, w); continue; }
    if (s !== corner || i !== (cornerFirst ? 0 : bays - 1)) parts.add(`outer${id % 3}`, { x: s * S.outside, z, ry: -s * Math.PI / 2 }, (p) => outerShop(p, w, id % 3));
    if (!b.detail) continue;
    const trade = tradeOf(i, s, shift);
    parts.add(`inner-${trade}`, { x: s * S.street, z, ry: s * Math.PI / 2 }, (p) => innerShop(p, w, trade));
    b.at({ x: s * S.street, z, ry: s * Math.PI / 2 }, () => void b.sign(NAMES[(id * 5) % NAMES.length]!, 3.1, 0.5, { y: 3.5, z: -0.06, background: BOARDS[id % BOARDS.length]!, color: '#f2dfae', glow: 0.35 }));
  }
  walls(b, length, gates.map(([i, s]) => [(i + 0.5) * w, s] as const), w);
  roofs(b, parts, length, bays);
  if (b.detail) street(b, parts, length, bays);
}

/** Brick-and-stone walls behind the small shops, and what stops people. */
function walls(b: ModelBuilderApi, length: number, gates: ReadonlyArray<readonly [z: number, side: number]>, w: number): void {
  for (const s of [1, -1]) {
    b.mat('brick-byzantine').box(0.5, b.lod === 2 ? S.flat : 2.2, length, { x: s * (S.core - 0.25), y: b.lod === 2 ? 0 : S.flat - 2.2, z: length / 2, skip: 'b' });
    b.mat('limestone').box(0.8, 0.22, length, { x: s * (S.core - 0.25), y: S.flat - 0.1, z: length / 2 });
    if (b.lod === 2) b.mat('plaster-worn', '#cdbd9b').box(S.outside - S.core, 6.2, length, { x: s * (S.outside + S.core) / 2, y: -1.6, z: length / 2, skip: 'b' });
    const cuts = gates.filter((g) => g[1] === s).map((g) => g[0]).sort((p, q) => p - q);
    let from = 0;
    for (const to of [...cuts.map((z) => z - w / 2 + 0.6), length]) {
      b.collideBox(S.outside - S.street - 0.1, 6, to - from, { x: s * (S.outside + S.street - 0.1) / 2, z: (from + to) / 2 });
      from = to + w - 1.2;
    }
  }
}

function roofs(b: ModelBuilderApi, parts: Parts, length: number, bays: number): void {
  const w = length / bays, e = S.street + 0.7;
  b.mat('lead');
  for (const s of [1, -1] as const) {
    b.box(S.core - S.street, 0.15, length, { x: s * (S.core + S.street) / 2, y: S.flat + 0.1, z: length / 2, skip: 'b' });
    face(b, [[s * e, S.eave, 0], [s * e, S.eave, length], [0, S.ridge, length], [0, S.ridge, 0]], [s * 30, 60, length / 2]);
    b.mat('stucco-white', '#ddd3bf').box(0.3, S.eave - S.flat, length, { x: s * (S.street + 0.35), y: S.flat, z: length / 2, skip: 'b' }).mat('lead');
  }
  for (let i = 0; i < bays; i++) for (const s of [1, -1]) {
    const z = (i + 0.5) * w;
    parts.add('shop-dome', { x: s * 5.95, y: S.flat + 0.2, z }, (p) => void (b.lod === 2 ? p.mat('lead').lathe([[1.45, 0], [0, 1.25]], { segments: 5 }) : p.mat('lead').dome(1.45, { rise: 1.15, segments: b.lod ? 6 : 9 })));
    if (b.lod < 2) parts.add('clerestory', { x: s * (S.street + 0.52), y: S.flat + 0.45, z: z + w / 2, ry: -s * Math.PI / 2 }, (p) => p.mat('glass-dark').box(1.3, 0.95, 0.04, { skip: 'k' }).mat('limestone').box(1.6, 0.12, 0.14, { y: 0.95 }));
  }
}

/** The vaulted street itself: floor, upper walls, vault with painted ribs, lamps. */
function street(b: ModelBuilderApi, parts: Parts, length: number, bays: number): void {
  const w = length / bays, curve = vaultCurve(S.street, S.spring, S.crown, 6), up: Vec3 = [0, 0, length / 2];
  b.solid(() => void b.mat('paving-slab', '#b9b0a2').quad([S.street + 0.3, 0.02, 0], [-S.street - 0.3, 0.02, 0], [-S.street - 0.3, 0.02, length], [S.street + 0.3, 0.02, length]));
  b.mat('marble-grey').box(0.5, 0.012, length, { y: 0.02, z: length / 2, skip: 'b' });
  for (const s of [1, -1]) {
    b.mat('plaster', '#f1e7d2');
    face(b, [[s * S.street, 5.6, 0], [s * S.street, 5.6, length], [s * S.street, S.spring, length], [s * S.street, S.spring, 0]], [0, 6, length / 2]);
    b.mat('plaster', '#c06a42').box(0.05, 0.14, length, { x: s * (S.street - 0.02), y: S.spring - 0.1, z: length / 2 }).mat('plaster', '#d9b45c').box(0.05, 0.08, length, { x: s * (S.street - 0.02), y: 5.72, z: length / 2 });
  }
  b.mat('plaster', '#f3ead8');
  curve.slice(1).forEach(([x, y], i) => face(b, [[curve[i]![0], curve[i]![1], 0], [x, y, 0], [x, y, length], [curve[i]![0], curve[i]![1], length]], up));
  for (let i = 0; i <= bays; i++) parts.add('rib', { x: 0, z: i * w }, (p) => {
    // Transverse arch with its painted border, on pilasters.
    for (const [depth, drop, color] of [[0.7, 0.22, '#e8d8b4'], [0.36, 0.25, '#b9583a']] as const) {
      const low = curve.map(([x, y]) => [x * 0.94, y - drop] as const);
      p.mat('plaster', color);
      low.slice(1).forEach(([x, y], k) => {
        const [x0, y0] = low[k]!, [ox, oy] = curve[k + 1]!, [ox0, oy0] = curve[k]!;
        face(p, [[x0, y0, -depth / 2], [x, y, -depth / 2], [x, y, depth / 2], [x0, y0, depth / 2]], [0, 0, 0]);
        for (const e of [-1, 1]) face(p, [[x0, y0, e * depth / 2], [x, y, e * depth / 2], [ox, oy, e * depth / 2], [ox0, oy0, e * depth / 2]], [0, 6, e * 40]);
      });
    }
    for (const s of [1, -1]) p.mat('plaster', '#e8d8b4').box(0.24, S.spring - 5.5, 0.7, { x: s * (S.street - 0.1), y: 5.5 });
  });
  for (let i = 0; i < bays; i++) {
    const z = (i + 0.5) * w;
    for (const s of [1, -1]) parts.add('lunette', { x: s * (S.street - 0.01), y: 6.05, z, ry: s * Math.PI / 2 }, (p) => {
      p.mat('window').box(1.5, 1, 0.04).mat('plaster', '#4d7f8c').box(1.8, 0.1, 0.06, { y: -0.12 }).box(1.8, 0.1, 0.06, { y: 1.02 });
      for (const x of [-1.9, 1.9]) p.mat('plaster', '#cf8a4a').box(0.62, 0.62, 0.02, { x, y: 0.2, skip: 'k' }).mat('plaster', '#3f7480').box(0.36, 0.36, 0.035, { x, y: 0.33, skip: 'k' });
    });
    parts.add('lantern', { x: 0, z }, (p) => {
      p.mat('iron-black').cylinder(0.012, 4.4, { y: 5.6, segments: 3 }).mat('brass').cylinder(0.26, 0.05, { y: 5.55, segments: 10 }).cone(0.2, 0.22, { y: 5.62, segments: 8 });
      p.mat('glass-lit', '#ffe2ac').cylinder(0.2, 0.38, { y: 5.16, top: 0.24, segments: 8 });
    });
    if (i % 5 === 2) b.light([0, 4.9, z], { color: '#ffd9a0', intensity: 260, range: 17 });
  }
}

/** Passage through the shops on one side: arch, vault and pavement. */
function sideGate(b: ModelBuilderApi, s: 1 | -1, z: number, w: number): void {
  const long = S.outside - S.street;
  b.at({ x: s * S.outside, z, ry: -s * Math.PI / 2 }, () => {
    const open = w - 2.4;
    b.mat('brick-byzantine').arch(open, 5, long, { z: long / 2, shape: 'pointed', pier: 1.2, top: 1.4 });
    b.mat('limestone').arch(open - 0.4, 4.8, 0.7, { z: -0.1, shape: 'pointed', pier: 0.7, top: 0.7 });
    b.mat('ashlar-rough', '#a99f8b').box(w, 1.6, long, { y: -1.6, z: long / 2, skip: 'b' });
    b.mat('paving-slab', '#b9b0a2').box(open, 0.03, long, { z: long / 2 });
    b.solid(() => void b.box(open, 0.12, long + 1.4, { y: -0.1, z: long / 2 - 0.7 }));
    if (!b.detail) b.mat('glass-dark').box(open, 4.4, 0.1, { z: 2 });
    b.sign('MISIR ÇARŞISI', 2.6, 0.5, { y: 5.75, z: -0.46, background: '#1f4436', color: '#f2dfae' });
  });
}
