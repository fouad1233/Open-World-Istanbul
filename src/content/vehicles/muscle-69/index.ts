import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { aerial, bumperStrip, carBody, carDef, classicShape, onSurface, skin, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Five metres of fastback: straight nose, waist drawn in at the doors, hips over fat rear tyres. */
const shape = classicShape({ length: 5.28, width: 1.948, height: 1.33, wheelbase: 2.97, frontOverhang: 0.95, wheel: { radius: 0.335, width: 0.235 }, clearance: 0.17 }, {
  rearWheel: { radius: 0.36, width: 0.31 }, tuck: 0.03, archGap: 0.045, flare: [0.014, 0.02],
  spine: [[-2.64, 0.8], [-2.4, 0.83], [-1.69, 0.895], [-0.74, 0.945], [1.28, 0.99], [2.0, 0.99], [2.45, 0.985], [2.64, 0.97]],
  belt: [[-2.64, 0.795], [-2.4, 0.82], [-1.69, 0.872], [-0.6, 0.878], [0.1, 0.868], [0.7, 0.9], [1.28, 0.95], [2.0, 0.945], [2.64, 0.915]],
  waist: [[-2.64, 0.9], [-1.69, 0.955], [-0.4, 0.932], [0.3, 0.925], [1.1, 0.958], [1.6, 0.955], [2.64, 0.86]],
  flank: [[0, 0.11], [0.16, 0.05], [0.36, 0.022], [0.6, 0.002], [0.74, 0, 'corner'], [0.88, 0.025], [1, 0.05]],
  nose: [[0.17, 0.2], [0.36, 0.1], [0.46, 0.05], [0.53, 0.03, 'corner'], [0.72, 0.02], [0.76, 0, 'corner'], [0.8, 0.012]],
  tail: [[0.22, 0.22], [0.4, 0.09], [0.56, 0.03], [0.7, 0.022], [0.97, 0.004]],
  noseBow: 0.07, noseCorner: 0.09, tailBow: 0.07, tailCorner: 0.11, crown: 0.75, shoulder: [0.035, 0.025, 0.035],
  cabin: {
    cowl: -0.72, header: 0.02, roofEnd: 0.98, heel: 1.5, roof: [[-0.06, 1.268], [0.2, 1.318], [0.45, 1.33], [0.98, 1.29]], roofWidth: [[-0.06, 0.575], [0.4, 0.6], [0.98, 0.56]],
    screenBow: [0.22, 0.12], heelBow: [0.06, 0.05], screenCorner: [0.14, 0.12], heelCorner: [0.12, 0.1], roofDrop: 0.05, bulge: [0.02, 0.03, 0.01], seat: 0.02,
  },
});

/** Two fins of sheet metal that carry the roof line past the upright rear window down to the boot. */
function sailPanels(b: ModelBuilderApi, p: Panels): void {
  const { glass: g, deck, roof, width } = p.car;
  const z0 = 0.86, z1 = 2.12, n = b.lod === 0 ? 14 : b.lod === 1 ? 5 : 2, x0 = g.rim(g.side(z0, 9)[0])[0], top0 = roof.height(x0, z0) - 0.006;
  b.mirrorX((c) => {
    c.mat('paint').ao(1);
    const rows = Array.from({ length: n + 1 }, (_, i): Vec3[] => {
      const t = i / n, z = z0 + (z1 - z0) * t, foot = width(z) - 0.075, low = deck.height(foot, z) - 0.012, low0 = deck.height(foot, z0);
      // Tangent to the roof in front, sinks into the boot behind.
      const high = Math.max(low + 0.006, low + (top0 - low) * (1 - t ** 1.5) ** 1.12), k = Math.min(1, (high - low) / (top0 - low0));
      const x = foot + (x0 + 0.012 - foot) * k, thick = 0.13 - 0.05 * t;
      return [[foot + 0.006, low, z], [foot + (x - foot) * 0.5 + 0.02 * k, (low + high) / 2, z], [x + 0.004, high - 0.018 * k, z], [x - 0.022, high, z], [x - thick, high - 0.012 * k, z], [foot - thick - 0.02, low, z]];
    });
    const pos = rows.flat(2), idx: number[] = [], m = rows[0]!.length;
    for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) {
      const q = i * m + k;
      idx.push(q, q + 1, q + m + 1, q, q + m + 1, q + m);
    }
    c.mesh(pos, idx);
  });
}

/** Supercharger with belt drive and a scoop with three throttle flaps, through a hole in the bonnet. */
function blower(b: ModelBuilderApi, p: Panels): void {
  const z = -1.22, y = p.car.deck.height(0, z) - 0.02;
  if (b.lod === 2) return void b.mat('steel').box(0.3, 0.32, 0.5, { y, z });
  b.at({ y, z }, (c) => {
    c.mat('steel', '#c9ced2').ao(1);
    if (!b.detail) {
      c.box(0.3, 0.19, 0.5, { skip: 'b' }).box(0.34, 0.15, 0.36, { y: 0.19, z: 0.02, skip: 'b' });
      return;
    }
    c.mat('black').ao(0.6).box(0.44, 0.03, 0.72, { bevel: 0.01, z: -0.02 });
    c.mat('steel', '#b9bec3').ao(0.95);
    // Ribbed case: two rotor housings under a flat lid.
    c.mirrorX((d) => d.at({ x: 0.075, y: 0.1, z: -0.23, rx: Math.PI / 2 }, (e) => e.cylinder(0.082, 0.46, { segments: 18 })));
    c.box(0.3, 0.055, 0.46, { y: 0.015 }).box(0.26, 0.03, 0.44, { y: 0.165, bevel: 0.006 });
    for (let i = 0; i < 9; i++) c.mirrorX((d) => d.box(0.02, 0.1, 0.012, { x: 0.156, y: 0.05, z: -0.2 + i * 0.05 }));
    // Pulleys and toothed belt in front.
    const pulley = (x: number, py: number, r: number): void => void c.at({ x, y: py, z: -0.3, rx: -Math.PI / 2 }, (d) => {
      d.mat('steel', '#dde1e4').lathe([[r, -0.035], [r, 0.035], [r * 0.7, 0.04], [r * 0.62, 0.02], [0, 0.026]], { segments: 22, caps: false });
    });
    pulley(0, 0.115, 0.072);
    pulley(0.12, 0.03, 0.03);
    c.mat('black').ao(1);
    for (const x of [-0.076, 0.076]) c.box(0.008, 0.17, 0.06, { x, y: -0.05, z: -0.3 });
    // Scoop: polished shell that opens forwards.
    c.at({ y: 0.195, z: 0.03 }, (d) => {
      const shell: Vec2[] = [[-0.23, 0.02], [-0.25, 0.135], [-0.2, 0.168], [0.02, 0.165], [0.17, 0.1], [0.19, 0]];
      d.mat('steel', '#e2e5e7').ao(1);
      const half = 0.19, rows = [-1, -0.9, 0.9, 1].map((s) => shell.map(([sz, sy]): Vec3 => [s * half, sy - (Math.abs(s) === 1 && sy > 0.05 ? 0.018 : 0), sz])), m = shell.length, idx: number[] = [];
      for (let i = 0; i < 3; i++) for (let k = 1; k < m - 1; k++) idx.push(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, i * m + k, (i + 1) * m + k + 1, (i + 1) * m + k);
      d.mesh(rows.flat(2), idx).polygon(rows[0]!).polygon([...rows[3]!].reverse());
      d.box(0.38, 0.022, 0.42, { z: -0.02 });
      d.mat('black').ao(0.4).box(0.36, 0.115, 0.004, { y: 0.022, z: -0.225 });
      d.mat('metal-painted', '#b3141b').ao(1);
      for (const x of [-0.115, 0, 0.115]) d.at({ x, y: 0.078, z: -0.231, rx: -Math.PI / 2 }, (e) => e.cylinder(0.046, 0.006, { segments: 16 }));
      d.mat('chrome').box(0.33, 0.008, 0.01, { y: 0.074, z: -0.242 });
    });
    // Braided lines and bolts.
    c.mirrorX((d) => d.mat('steel').tube([[0.15, 0.17, 0.14], [0.21, 0.16, 0.1], [0.22, 0.04, 0.06], [0.2, -0.02, 0.05]], 0.009, { segments: 6 }));
  });
}

/** Chrome keel that parts the grille, chrome frame around it, small indicators under the bumper, black panel around the tail lamps. */
function brightwork(b: ModelBuilderApi, p: Panels): void {
  bumperStrip(b, p, 'nose', 0.47, 0.98, 'chrome', '#eef0f2', 0.105);
  bumperStrip(b, p, 'tail', 0.56, 1.0, 'chrome', '#eef0f2', 0.11);
  if (!b.detail) return;
  const { wall } = p.car, [, y, z] = wall.at(...wall.nose(0, 0.64));
  b.mat('chrome').ao(1).box(0.05, 0.19, 0.03, { y: y - 0.1, z: z - 0.012, bevel: 0.01 });
  b.mirrorX((c) => {
    // Bulbs behind the ribbed glass, large enough to be seen from the end of the street.
    for (const a of [0.6, 0.77]) onSurface(c, wall, ...wall.nose(a, 0.641), (d) => d.at({ rx: -Math.PI / 2 }, (e) => e.mat('headlight', '#e3ebf3').lathe([[0.05, 0], [0.034, 0.008], [0, 0.012]], { segments: 14, caps: false })), -0.035);
    c.mat('indicator', '#e08a2c');
    skin(c, wall, [wall.nose(0.58, 0.325), wall.nose(0.58, 0.365), wall.nose(0.74, 0.365), wall.nose(0.74, 0.325)], { offset: 0.004 });
    // Side marker lamps.
    skin(c, wall, [wall.side(-2.42, 0.64), wall.side(-2.42, 0.67), wall.side(-2.3, 0.67), wall.side(-2.3, 0.64)], { offset: 0.004 });
    c.mat('taillight', '#c8170d');
    skin(c, wall, [wall.side(2.3, 0.72), wall.side(2.3, 0.75), wall.side(2.42, 0.75), wall.side(2.42, 0.72)], { offset: 0.004 });
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'boot', bonnetWidth: 0.72, bootWidth: 0.6, bootSill: 0.872, frameless: true, frame: 'paint', doorLean: 0, doors: [-1.05, 0.38], glassEnd: [0.9, 0.62], pillars: [0.06, 0.16], glassTrim: 'chrome', trim: '#1b1c1e' },
  wheels: { rim: 'five', rimSize: 0.62, color: '#6d7276', lip: 'chrome', calliper: '#2b2c2e' },
  rearWheels: { rimSize: 0.6 },
  head: [{ shape: [[0.5, 0.548], [0.5, 0.735], [0.87, 0.735], [0.87, 0.548]], round: 0.015, look: 'round', count: 2, indicator: 0, depth: 0.07, frame: 'chrome' }],
  tail: [{ shape: [[0.07, 0.7], [0.07, 0.815], [0.8, 0.815], [0.8, 0.7]], round: 0.02, look: 'slats', count: 3, indicator: 0.2, depth: 0.045, frame: 'chrome' }],
  grilles: [
    { shape: [[0, 0.548], [0.485, 0.548], [0.485, 0.735], [0, 0.735]], round: 0.012, look: 'vertical', count: 26, depth: 0.09, frame: 'chrome', frameWidth: 0.008 },
    { shape: [[0, 0.26], [0.5, 0.26], [0.5, 0.36], [0, 0.36]], look: 'slats', count: 3, depth: 0.07 },
  ],
  mirror: 'round', mirrorPaint: 'chrome', handle: 'chrome', aerial: null,
  plates: { front: 0.3, rear: 0.44, series: 'DTT' },
  exhaust: { x: 0.52, y: 0.27, style: 'pair', r: 0.04 },
  cabin: { rows: 1, kind: 'bucket', look: { style: 'classic', dash: '#141517', seat: '#1b1b1d', seatMaterial: 'leather', wheelStyle: 'three', carpet: '#121314', lining: '#202123' } },
  doorExtra: (b, p) => {
    // Twin scallops pressed into the front of the door; the kit draws the right door and mirrors it.
    b.mat('black').ao(1);
    for (const z of [-0.78, -0.6]) skin(b, p.car.wall, [p.car.wall.side(z + 0.02, 0.5), p.car.wall.side(z - 0.03, 0.72), p.car.wall.side(z + 0.03, 0.72), p.car.wall.side(z + 0.04, 0.5)], { offset: 0.002 });
  },
  bonnetExtra: blower,
  extra: (b, p) => {
    sailPanels(b, p);
    // Far away the bonnet is no part of its own and draws no extras.
    if (!b.detail) blower(b, p);
    brightwork(b, p);
    aerial(b, p, 0.2, 'whip', 0.3);
  },
};
carBody(shape).wall.coarse = 1.15;

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 1780, power: 420, topSpeedKmh: 245, redlineRpm: 6400, gears: [2.66, 1.91, 1.39, 1], grip: 1.0, drift: 0.7, maxSteerDeg: 40, downforce: 40, suspension: { hz: 1.45, damping: 0.4, travel: 0.17 }, centreOfMass: [0, 0.44, -0.22] },
});
