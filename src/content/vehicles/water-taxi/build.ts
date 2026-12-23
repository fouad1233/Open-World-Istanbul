import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  boatSeat, cushion, deck, dip, helmDesk, hull, hullColliders, hullForm, navigationLights, outboard, PALETTE, railing, searchlight, sportWheel, strake, tyreFender,
} from '@kit/boat/index.ts';

const L = 9.4, YELLOW = '#f2b315', BLACK = '#17191c';
export const form = hullForm({ length: L, beam: 2.9, draft: 0.6, freeboard: 0.85, bowRise: 0.35, entry: 0.55, bowShape: 0.75, rake: 2.2, transom: 0.92, transomFoot: -0.4, flare: 0.35, chine: { height: 0.42, width: 0.88 } });
const rim = (z: number): number => form.sheer(z) - 0.02;
/** Floor of the cabin, top of the side walls under the windows and under the roof. */
const FLOOR = 0.84, SILL = 1.33, HEAD = 2.08, ROOF = 2.24;

/** Cabin frames: z and half width at the floor. The windscreen rakes from `FRONT` to the roof at `BROW`. */
const FRONT = -2.3, BROW = -1.35, AFT = 2.55, HALF = 1.16;
const half = (z: number): number => (z > -0.9 ? HALF : HALF - (-0.9 - z) * 0.24);
/** Walls lean inwards. */
const lean = (z: number, y: number): number => half(z) - Math.max(0, y - FLOOR) * 0.1;

/** Yellow-black covered water taxi for ten: see-through cabin with seats and helm, roof sign, two outboards. */
export function draw(b: ModelBuilderApi): void {
  hull(b, form, { side: YELLOW, bottom: BLACK, stripe: { paint: BLACK, height: 0.12, below: 0.12 } });
  strake(b, form, { below: 0.03, radius: 0.05, paint: 'rubber#2a2b2e' });
  deck(b, form, { y: rim, inset: 0.02, camber: 0.02, paint: PALETTE.white });
  hullColliders(b, form, rim, 3);
  cabin(b);
  roof(b);
  if (b.lod === 2) return;
  inside(b);
  aft(b);
  trim(b);
}

/** A side or end panel seen from both sides: corners counter-clockwise from outside. */
function panel(b: ModelBuilderApi, p: Vec3, q: Vec3, r: Vec3, s: Vec3, out: string, inner: string | null = '#d9d5c9'): void {
  dip(b, out).quad(p, q, r, s);
  if (inner && b.lod === 0) dip(b, inner).quad(s, r, q, p);
}

function cabin(b: ModelBuilderApi): void {
  const zs = [FRONT, -1.6, BROW, -0.9, 0.0, 0.9, 1.75, AFT];
  for (const s of [1, -1]) {
    const at = (z: number, y: number): Vec3 => [s * lean(z, y), y, z];
    const face = (a: number, c: number, y0: (z: number) => number, y1: (z: number) => number, paint: string, inner?: string | null): void => {
      const [p, q, r, t] = [at(c, y0(c)), at(a, y0(a)), at(a, y1(a)), at(c, y1(c))];
      s > 0 ? panel(b, p, q, r, t, paint, inner) : panel(b, q, p, t, r, paint, inner);
    };
    /** Height of the roof edge: the windscreen slopes up to the brow. */
    const top = (z: number): number => (z >= BROW ? HEAD : SILL + (HEAD - SILL) * ((z - FRONT) / (BROW - FRONT)));
    for (let i = 0; i < zs.length - 1; i++) {
      const [a, c] = [zs[i]!, zs[i + 1]!];
      face(a, c, () => FLOOR - 0.06, () => SILL, PALETTE.white);
      face(a, c, () => SILL, top, b.lod === 2 ? 'window' : 'glass', null);
      if (a >= BROW) face(a, c, () => HEAD, () => ROOF, PALETTE.white);
    }
    if (b.lod < 2) {
      dip(b, BLACK);
      for (const z of [-0.9, 0.3, 1.5, AFT - 0.04]) b.tube([at(z, SILL), at(z + 0.06, HEAD)], 0.038, { segments: 6 });
      b.tube([at(FRONT, SILL), at(BROW, HEAD), at(AFT, HEAD)], 0.028, { segments: 6 });
      b.tube([at(FRONT, SILL), at(-0.9, SILL), at(AFT, SILL)], 0.022, { segments: 5 });
    }
  }
  // Raked windscreen in two panes and the nose below it.
  const [f, t] = [half(FRONT) - (SILL - FLOOR) * 0.1, lean(BROW, HEAD)];
  panel(b, [f, FLOOR - 0.06, FRONT], [-f, FLOOR - 0.06, FRONT], [-f, SILL, FRONT], [f, SILL, FRONT], PALETTE.white);
  b.mat(b.lod === 2 ? 'window' : 'glass').quad([f, SILL, FRONT], [-f, SILL, FRONT], [-t, HEAD, BROW], [t, HEAD, BROW]);
  if (b.lod < 2) dip(b, BLACK).tube([[0, SILL, FRONT - 0.01], [0, HEAD, BROW - 0.01]], 0.028, { segments: 5 }).tube([[f, SILL, FRONT], [-f, SILL, FRONT]], 0.028, { segments: 5 }).tube([[t, HEAD, BROW], [-t, HEAD, BROW]], 0.028, { segments: 5 });
  // After wall: the door stands open in the middle.
  const [a0, a1] = [lean(AFT, FLOOR), lean(AFT, HEAD)];
  for (const s of [1, -1]) {
    const q = (x0: number, x1: number, y0: number, y1: number, paint: string): void => {
      const [p, r] = [Math.min(s * x0, s * x1), Math.max(s * x0, s * x1)];
      panel(b, [p, y0, AFT], [r, y0, AFT], [r, y1, AFT], [p, y1, AFT], paint, paint === 'glass' ? null : undefined);
    };
    q(0.4, a0, FLOOR - 0.06, SILL, PALETTE.white);
    q(0.4, a1, SILL, HEAD, b.lod === 2 ? 'window' : 'glass');
    q(0, a1, HEAD, ROOF, PALETTE.white);
  }
  b.collide({ shape: 'hull', points: Float32Array.from([FRONT, AFT].flatMap((z) => [-half(z), FLOOR, z, half(z), FLOOR, z]).concat([BROW, AFT].flatMap((z) => [-lean(z, ROOF), ROOF, z, lean(z, ROOF), ROOF, z]))) });
}

function roof(b: ModelBuilderApi): void {
  const x = lean(AFT, ROOF);
  dip(b, PALETTE.white).extrude([[-x + 0.06, BROW - 0.08], [x - 0.06, BROW - 0.08], [x, BROW + 0.5], [x, AFT + 0.22], [-x, AFT + 0.22], [-x, BROW + 0.5]], 0.09, { y: ROOF - 0.02, bevel: 0.035 });
  dip(b, YELLOW).extrude([[-0.8, -0.2], [0.8, -0.2], [0.8, 2.1], [-0.8, 2.1]], 0.04, { y: ROOF + 0.07, bevel: 0.012 });
  // Lit roof sign, both ways.
  if (b.lod < 2) dip(b, BLACK).box(1.56, 0.34, 0.1, { y: ROOF + 0.08, z: -0.55, bevel: 0.02 });
  for (const [z, ry] of [[-0.62, 0], [-0.48, Math.PI]] as const) b.sign('DENİZ TAKSİ', 1.46, 0.27, { y: ROOF + 0.25, z, ry, background: YELLOW, color: BLACK, glow: 1 });
}

function inside(b: ModelBuilderApi): void {
  dip(b, '#4a4f55').box(2.1, 0.02, 4, { y: FLOOR, z: 0.5 });
  b.at({ x: 0.42, y: FLOOR, z: -1.45 }, (m) => helmDesk(m, { w: 0.9, h: 0.55, paint: PALETTE.white }));
  sportWheel(b, [0.42, FLOOR + 0.6, -1.08], { r: 0.18 });
  b.at({ x: 0.42, y: FLOOR, z: -0.55 }, (m) => boatSeat(m, { w: 0.5, paint: 'leather#2c2f35', accent: `leather${YELLOW}` }));
  for (const z of [0.35, 1.25]) b.mirrorX((m) => m.at({ x: 0.58, y: FLOOR, z }, (s) => boatSeat(s, { w: 0.6, paint: 'leather#2c2f35', accent: `leather${YELLOW}` })));
  cushion(b, 1.7, 0.4, 0.45, { y: FLOOR, z: 3.95, paint: 'leather#2c2f35' });
  b.anchor('seat.driver', [0.42, FLOOR + 0.42, -0.55]).anchor('seat.2', [0, FLOOR + 0.42, 3.95]);
  b.light([0, HEAD, 0.5], { color: '#ffe2b0', intensity: 14, range: 5 });
}

function aft(b: ModelBuilderApi): void {
  for (const [i, x] of [-0.42, 0.42].entries()) outboard(b, `motor.${i + 1}`, [x, 0.55, L / 2 + 0.03], { size: 1, paint: '#f1efe8', accent: BLACK });
  b.mirrorX((m) => m.mat('steel').tube([[1.2, rim(3), 2.9], [1.2, rim(3) + 0.75, 2.9], [1.22, rim(4.4) + 0.75, 4.45], [0.75, rim(4.4) + 0.75, 4.55], [0.75, rim(4.4), 4.55]], 0.022, { segments: 6 }));
  for (const s of [1, -1]) {
    b.sign('34 DT 016', 0.9, 0.17, { x: s * 1.475, y: 0.56, z: 2.9, ry: s * (-Math.PI / 2), background: '#f2f1ec', color: BLACK, font: 'sans', glow: 0 });
    b.sign('444 ADA 1', 1.1, 0.17, { x: s * (lean(0.9, 1.1) + 0.015), y: 1.1, z: 0.9, ry: s * (-Math.PI / 2), background: BLACK, color: YELLOW, font: 'sans', glow: 0.3 });
  }
}

function trim(b: ModelBuilderApi): void {
  const path = form.edge({ y: rim, inset: 0.12, from: form.bow + 0.4, to: -1.4, count: 10 });
  railing(b, path, { height: 0.5, bars: 1, paint: PALETTE.steel });
  railing(b, path.map(([x, y, z]): Vec3 => [-x, y, z]), { height: 0.5, bars: 1, paint: PALETTE.steel });
  b.mirrorX((m) => { for (const z of [-1.5, 1, 3.2]) m.at({ x: form.half(z, 0.35) + 0.06, y: 0.42, z, ry: -Math.PI / 2 }, (t) => tyreFender(t, { r: 0.2, rope: 0.3 })); });
  if (b.detail) b.mirrorX((m) => {
    // Taxi chequers along the side.
    dip(m, BLACK);
    for (let i = 0; i < 24; i++) {
      const z = -1.7 + i * 0.22, h = 0.46 + (i % 2) * 0.12, at = (y: number, q: number): Vec3 => [form.half(q, y) + 0.012, y, q];
      m.quad(at(h, z + 0.22), at(h, z), at(h + 0.12, z), at(h + 0.12, z + 0.22));
    }
  });
  navigationLights(b, { side: [1.14, HEAD + 0.1, BROW], mast: [0, ROOF + 0.75, 0.4], stern: [0, rim(L / 2) + 0.05, L / 2 - 0.1], r: 0.04 });
  b.mat('steel').tube([[0, ROOF, 0.4], [0, ROOF + 0.75, 0.4]], 0.018, { segments: 5 });
  b.at({ y: ROOF + 0.07, z: -1.05 }, (m) => searchlight(m, { r: 0.1 }));
  b.anchor('exhaust', [0, -0.2, L / 2 + 0.5]);
}
