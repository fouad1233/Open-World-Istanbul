import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { carBody, carDef, chinLip, coupeShape, exhausts, skin, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** No straight line anywhere: a drop with a long bonnet, a round glasshouse set far back and full hips. */
const shape = coupeShape({ length: 4.515, width: 1.81, height: 1.275, wheelbase: 2.55, frontOverhang: 0.985, wheel: { radius: 0.324, width: 0.24 }, clearance: 0.13 }, {
  rearWheel: { radius: 0.33, width: 0.275 }, tuck: 0.01, archGap: 0.03, flare: [0.034, 0.042],
  spine: [[-2.257, 0.565], [-2.05, 0.665], [-1.65, 0.755], [-1.27, 0.81], [-0.66, 0.875], [0.9, 0.905], [1.28, 0.92], [1.9, 0.9], [2.257, 0.85]],
  belt: [[-2.257, 0.56], [-2.05, 0.675], [-1.65, 0.78], [-1.27, 0.822], [-0.4, 0.818], [0.4, 0.832], [1.28, 0.892], [1.9, 0.878], [2.257, 0.81]],
  waist: [[-2.257, 0.75], [-1.27, 0.868], [-0.25, 0.848], [0.4, 0.852], [1.28, 0.885], [2.257, 0.785]],
  flank: [[0, 0.07], [0.1, 0.022], [0.22, 0.022], [0.45, 0.026], [0.7, 0.002], [0.86, 0.02], [1, 0.06]],
  nose: [[0.15, 0.07], [0.24, 0.015], [0.35, 0], [0.46, 0.025], [0.565, 0.11]],
  tail: [[0.2, 0.13], [0.32, 0.03], [0.48, 0], [0.6, 0.012], [0.72, 0.04], [0.85, 0.06]],
  noseBow: 0.42, noseCorner: 0.42, tailBow: 0.26, tailCorner: 0.34, crown: 0.4, shoulder: [0.075, 0.05, 0.045],
  cabin: {
    cowl: -0.64, header: 0.05, roofEnd: 0.8, heel: 1.74, roof: [[-0.03, 1.212], [0.22, 1.264], [0.4, 1.275], [0.8, 1.235]], roofWidth: [[-0.03, 0.515], [0.4, 0.545], [0.8, 0.465]],
    screenBow: [0.34, 0.16], heelBow: [0.28, 0.14], screenCorner: [0.2, 0.14], heelCorner: [0.3, 0.18], bulge: [0.03, 0.045, 0.06], seat: 0.016,
  },
});

/** Black film over the strip of metal between door and rear side window: the glass reads as one long line. */
function pillarFilm(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const loop = p.doorGlassLoop(), top = Math.max(...loop.map((q) => q[1])), last = (v: number): number => Math.max(...loop.filter((q) => Math.abs(q[1] - v) < 1e-3).map((q) => q[0]));
  const low = last(0), high = last(top);
  b.mirrorX((c) => skin(c.mat('black').ao(1), p.car.glass, [[low - 0.004, 0], [high - 0.004, top], [high + 0.045, top], [low + 0.045, 0]], { offset: 0.002 }));
}
/** Hoop from hip to hip: one aerofoil section that climbs, turns and crosses the tail above roof height. */
function hoop(b: ModelBuilderApi, p: Panels): void {
  const { deck } = p.car, z0 = 1.86, foot = deck.height(0.7, z0 + 0.1) - 0.02;
  // Front view (x, y), from the lid to the middle.
  const arc = b.lod === 0 ? [180, 165, 150, 135, 120, 105] : b.lod === 1 ? [180, 135, 100] : [180, 100], R = 0.21, top = 1.235;
  const path: Vec2[] = [[0.715, foot], [0.72, (foot + top - R) / 2], ...arc.map((d): Vec2 => [0.512 - Math.cos((d * Math.PI) / 180) * R, top - R + Math.sin((d * Math.PI) / 180) * R]), [0.3, top + 0.006], [0, top + 0.01]];
  const section: Vec2[] = b.lod === 0 ? [[0, 0], [0.02, 0.014], [0.08, 0.017], [0.225, 0.004], [0.225, -0.006], [0.09, -0.016], [0.02, -0.012]] : [[0, 0], [0.08, 0.016], [0.225, 0], [0.08, -0.016]];
  const rows = path.map(([x, y], i): Vec3[] => {
    const [ax, ay] = path[Math.max(0, i - 1)]!, [cx, cy] = path[Math.min(path.length - 1, i + 1)]!, l = Math.hypot(cx - ax, cy - ay), rise = (y - foot) / (top - foot);
    // Outward normal of the hoop; the stands are broad at the foot, everything leans back.
    const [nx, ny] = i === path.length - 1 ? [0, 1] : [(cy - ay) / l, -(cx - ax) / l], wide = 1.1 - 0.1 * rise, back = 0.1 * rise ** 1.4;
    return section.map(([dz, d]) => [x + nx * d, y + ny * d + (rise > 0.9 ? dz * 0.09 : 0), z0 + back + dz * wide]);
  });
  const m = section.length, idx: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < m; k++) {
    const q = i * m + k, r = i * m + ((k + 1) % m);
    idx.push(q, r, r + m, q, r + m, q + m);
  }
  b.mirrorX((c) => c.mat('paint').ao(1).mesh(rows.flat(2), idx));
}

/** Intercooler behind the mouth; two ribbons along the flank, our own drawing. */
function cooler(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const z = p.car.noseAt(0.3) + 0.1;
  b.mat('steel', '#a7adb3').ao(0.85).box(0.78, 0.17, 0.05, { y: 0.2, z });
  for (let i = 0; i < 6; i++) b.mat('steel', '#dfe3e6').box(0.76, 0.006, 0.012, { y: 0.21 + i * 0.028, z: z - 0.028 });
}

function ribbons(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const { wall } = p.car, tracks: ReadonlyArray<[material: string, tint: string, y0: (t: number) => number, y1: (t: number) => number]> = [
    ['metal-painted', '#d8dcdf', (t) => 0.3 + 0.06 * t, (t) => 0.345 + 0.17 * t ** 1.6],
    ['metal-painted', '#15171a', (t) => 0.36 + 0.17 * t ** 1.6, (t) => 0.375 + 0.2 * t ** 1.6],
  ];
  const from = -0.88, to = 0.9, n = b.lod === 0 ? 12 : 4;
  for (const [z0, z1] of p.flank(from, to)) for (const [material, tint, low, high] of tracks) {
    const at = (i: number): { z: number; t: number } => ({ z: z0 + ((z1 - z0) * i) / n, t: (z0 + ((z1 - z0) * i) / n - from) / (to - from) });
    const line = (f: (t: number) => number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => wall.side(at(i).z, f(at(i).t)));
    skin(b.mat(material, tint).ao(1), wall, [...line(low), ...line(high).reverse()], { offset: 0.004, step: 0.1 });
  }
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', bonnetWidth: 0.66, bootWidth: 0.62, bootSill: 0.79, frameless: true, frame: 'black', doors: [-0.78, 0.52], doorLean: -0.05, glassEnd: [1.12, 0.7], pillars: [0.075, 0.18], trim: '#232528' },
  wheels: { rim: 'five', rimSize: 0.765, color: '#c6cacd', lip: 'chrome', calliper: '#c4161c' },
  head: [{ shape: [[0.47, 0.495], [0.45, 0.545], [0.62, 0.625], [0.86, 0.685], [1.06, 0.705], [1.12, 0.67], [1.0, 0.575], [0.8, 0.51], [0.6, 0.485]], round: 0.03, look: 'projector', count: 3, indicator: 0.14, depth: 0.05, bowl: 'dark' }],
  tail: [{ shape: [[0.37, 0.61], [0.36, 0.7], [0.42, 0.755], [0.84, 0.765], [1.0, 0.735], [1.0, 0.65], [0.88, 0.605]], round: 0.035, look: 'rings', count: 3, indicator: 0.2, depth: 0.035 }],
  grilles: [
    { shape: [[0, 0.185], [0.42, 0.185], [0.47, 0.29], [0.38, 0.385], [0, 0.4]], round: 0.035, look: 'open', depth: 0.14 },
    { shape: [[0.6, 0.215], [0.58, 0.31], [0.66, 0.365], [0.88, 0.4], [0.92, 0.27]], round: 0.025, look: 'mesh', count: 6, depth: 0.08 },
    { shape: [[0, 0.235], [0.6, 0.235], [0.68, 0.34], [0, 0.34]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'oval', front: 0.505, size: 0.03, color: '#9aa1a7' },
  mirror: 'sport', handle: 'flush', aerial: null, wipers: 2,
  plates: { front: 0.45, rear: 0.5 },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { style: 'modern', dash: '#17181b', seat: '#1f2126', seatMaterial: 'leather', wheelStyle: 'three', strip: 'carbon', lining: '#2b2c2f' } },
  decor: ribbons,
  extra: (b, p) => {
    chinLip(b, p, 'black', 0.03, 0.025);
    pillarFilm(b, p);
    cooler(b, p);
    b.at({ z: -0.05 }, (c) => exhausts(c, p, { x: 0.5, y: 0.27 }, 'single', 0.064));
  },
  bootExtra: hoop,
};
carBody(shape).deck.coarse = 1.2;

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'i6', horn: 'car' },
  physics: { mass: 1570, power: 290, topSpeedKmh: 285, redlineRpm: 7600, gears: [3.83, 2.36, 1.69, 1.31, 1, 0.79], grip: 1.2, drift: 0.45, downforce: 260, maxSteerDeg: 38 },
});
