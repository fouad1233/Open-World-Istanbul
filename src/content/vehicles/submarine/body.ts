import type { ModelBuilderApi, Vec3 } from '@contracts';
import { boatSeat, dip, podSections, propeller, railing } from '@kit/boat/index.ts';

export const HELM: [number, number, number] = [0.42, 0.25, -2.15];

const YELLOW = '#f4bd1f', RED = '#d8402c', DARK = '#1f2a33', BRASS = 'brass';
/** Axis of the pressure hull over the water, and its radius. */
const Y = -0.1, R = 1.35, NOSE = -2.7;

/** A ring that faces to the side, for portholes and rims. */
const ring = (b: ModelBuilderApi, x: number, y: number, z: number, r: number, tube: number): void =>
  void b.at({ x, y, z, rz: Math.PI / 2 }, (t) => t.torus(r, tube, { segments: 16 }));

function hullBody(b: ModelBuilderApi): void {
  const rows = [[NOSE, R * 0.96, Y - R * 0.96, Y + R * 0.96], [-1.2, R, Y - R, Y + R], [1.2, R, Y - R, Y + R], [2.6, R * 0.72, Y - R * 0.68, Y + R * 0.72], [3.7, R * 0.26, Y - R * 0.2, Y + R * 0.28]] as const;
  dip(b, YELLOW).loft(podSections(rows, 2, b.lod === 0 ? 36 : 10), { smooth: true, capStart: false });
  rivets(b);
  b.collideBox(R * 1.7, R * 1.8, 6.2, { y: Y - R * 0.9, z: 0 }).collideBox(R * 1.1, R * 1.2, 2, { y: Y - R * 0.6, z: -3.4 });
  // Red keel band and the collar of the nose window.
  dip(b, RED).loft(podSections([[NOSE, R * 0.965, Y - R * 0.965, Y - R * 0.5], [-1.2, R + 0.012, Y - R - 0.012, Y - R * 0.5]], 2, 12), { capStart: false, capEnd: false });
  b.at({ y: Y, z: NOSE, rx: Math.PI / 2 }, (m) => dip(m, RED).torus(R * 0.96, 0.12, { segments: m.lod === 0 ? 28 : 10 }));
}

/** Rows of rivets along the seams of the plates. */
function rivets(b: ModelBuilderApi): void {
  if (b.lod > 0) return;
  dip(b, '#c99a14');
  for (const z of [-2.45, -1.05, 1.05]) for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    b.sphere(0.028, { x: Math.cos(a) * (R + 0.004), y: Y + Math.sin(a) * (R + 0.004) - 0.028, z, segments: 5 });
  }
}

/** Glass nose with the cockpit in it: lining, floor, two seats, console and wheel. */
function bubble(b: ModelBuilderApi): void {
  const n = b.lod === 0 ? 18 : 8, steps = b.lod === 0 ? 7 : 3, r = R * 0.94;
  const at = (i: number, k: number): Vec3 => {
    const a = (i / n) * Math.PI * 2, e = (k / steps) * (Math.PI / 2);
    return [Math.cos(a) * r * Math.cos(e), Y + Math.sin(a) * r * Math.cos(e), NOSE - Math.sin(e) * r * 1.05];
  };
  b.mat('glass', '#9fd4dc');
  for (let i = 0; i < n; i++) for (let k = 0; k < steps; k++) {
    if (k === steps - 1) b.polygon([at(i, k), at(i, steps), at(i + 1, k)]);
    else b.quad(at(i + 1, k), at(i, k), at(i, k + 1), at(i + 1, k + 1));
  }
  if (b.lod > 0) return void dip(b, DARK).at({ y: Y, z: NOSE + 0.1, rx: Math.PI / 2 }, (m) => m.cylinder(r, 0.05, { segments: 10 }));
  for (let i = 0; i < 4; i++) dip(b, BRASS).tube(Array.from({ length: steps + 1 }, (_, k) => at((i / 4) * n + n / 8, k)), 0.035, { segments: 5 });
  // Inside of the pressure hull: seen through the glass.
  const inner = R * 0.93, back = -1;
  dip(b, '#3d6f73');
  for (let i = 0; i < n; i++) {
    const p = (j: number, z: number): Vec3 => [Math.cos((j / n) * Math.PI * 2) * inner, Y + Math.sin((j / n) * Math.PI * 2) * inner, z];
    b.quad(p(i, NOSE), p(i + 1, NOSE), p(i + 1, back), p(i, back)).polygon([[0, Y, back], p(i, back), p(i + 1, back)]);
  }
  dip(b, '#59666a').box(1.9, 0.08, 1.9, { y: -0.2, z: -2.3 });
  for (const x of [HELM[0], -HELM[0]]) b.at({ x, y: -0.14, z: HELM[2] }, (m) => boatSeat(m, { w: 0.55, base: 0.2, paint: 'leather#c9452e' }));
  dip(b, DARK).box(1.7, 0.36, 0.4, { y: -0.12, z: -3.1, bevel: 0.08 });
  b.mat('led-green').box(0.3, 0.16, 0.02, { x: -0.35, y: 0.27, z: -3.0 }).mat('led-amber').box(0.12, 0.08, 0.02, { x: 0, y: 0.3, z: -3.0 }).mat('led-blue').box(0.25, 0.16, 0.02, { x: -0.72, y: 0.25, z: -3.0 });
  // The ship's wheel; merged, a vehicle may only use six draw calls.
  b.at({ x: HELM[0], y: 0.45, z: -2.75 }, (w) => {
    w.at({ rx: Math.PI / 2 }, (t) => t.mat(BRASS).torus(0.22, 0.025, { segments: 18 }));
    for (let i = 0; i < 6; i++) w.tube([[0, 0, 0], [Math.cos(i * 1.047) * 0.29, Math.sin(i * 1.047) * 0.29, 0]], 0.012, { segments: 5 });
  });
  b.light([0, 0.7, -2.6], { color: '#8ff0e0', intensity: 10, range: 4 });
}

/** Conning tower with hatch, periscope and flag; the deck walk in front of and behind it. */
function tower(b: ModelBuilderApi): void {
  const n = b.lod === 0 ? 20 : 8;
  const top = Y + R, outline = (w: number, d: number): Array<readonly [number, number]> => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * w, Math.sin(a) * d] as const;
  });
  b.at({ z: 0.1 }, (m) => {
    dip(m, YELLOW).extrude(outline(0.68, 1.05), 1.25, { y: top - 0.15, taper: 0.9 }).collideBox(1.2, 1.25, 1.8, { y: top - 0.15 });
    dip(m, RED).extrude(outline(0.66, 1.02), 0.16, { y: top + 0.82, taper: 0.99 });
    if (m.lod === 2) return;
    dip(m, '#c99a14').cylinder(0.42, 0.14, { y: top + 1.1, z: 0.2, segments: 14 });
    ring(m, 0, top + 1.3, 0.2, 0.16, 0.025);
    for (const s of [1, -1]) {
      dip(m, BRASS);
      ring(m, s * 0.64, top + 0.45, -0.2, 0.2, 0.045);
      m.mat('window').at({ x: s * 0.62, y: top + 0.45, z: -0.2, rz: Math.PI / 2 }, (t) => t.cylinder(0.18, 0.06, { y: -0.03, segments: 14 }));
    }
    railing(m, [[0.55, top + 1.1, -0.2], [0.4, top + 1.1, -0.75], [-0.4, top + 1.1, -0.75], [-0.55, top + 1.1, -0.2]], { height: 0.35, bars: 0, paint: 'steel', spacing: 0.4 });
    // The periscope turns: the boats module spins the node `radar`.
    dip(m, 'steel').cylinder(0.07, 1.3, { y: top + 1.1, z: -0.45, segments: 8 });
    m.node('radar', [0, top + 2.4, -0.45], (p) => {
      dip(p, RED).box(0.18, 0.2, 0.42, { z: -0.1, bevel: 0.05 });
      p.mat('headlight').at({ y: 0.1, z: -0.32, rx: -Math.PI / 2 }, (t) => t.cylinder(0.07, 0.02, { segments: 10 }));
    });
    m.mat('steel').cylinder(0.02, 1.2, { y: top + 1.1, z: 0.8, segments: 5 }).mat('fabric', '#c8141c').polygon([[0, top + 2.3, 0.82], [0, top + 1.85, 0.82], [0, top + 1.85, 1.55], [0, top + 2.3, 1.55]]).polygon([[0, top + 2.3, 1.55], [0, top + 1.85, 1.55], [0, top + 1.85, 0.82], [0, top + 2.3, 0.82]]);
  });
  dip(b, '#59666a').box(0.8, 0.08, 3.6, { y: top - 0.04, z: 0.3 }).collideBox(0.8, 0.08, 3.6, { y: top - 0.04, z: 0.3 });
  if (b.lod > 0) return;
  b.mirrorX((m) => railing(m, [[0.55, top - 0.1, -1.35], [0.55, top - 0.1, -0.9]], { height: 0.45, bars: 0, paint: 'steel', spacing: 0.45 }));
  // The workshop's mascot rides along.
  dip(b, '#ffd83d').sphere(0.17, { y: top + 0.17, z: -1.5, squash: 0.8, segments: 10 }).sphere(0.11, { y: top + 0.36, z: -1.6, segments: 8 });
  dip(b, '#ef7d1a').box(0.09, 0.04, 0.1, { y: top + 0.33, z: -1.72 });
}

/** Portholes, fins, lamps, the ringed screw and the name. */
function fittings(b: ModelBuilderApi): void {
  if (b.lod < 2) for (const s of [1, -1]) {
    for (const z of [-0.55, 0.45, 1.4]) {
      const x = s * (z > 1.2 ? R * 0.96 : R);
      dip(b, BRASS);
      ring(b, x, 0.28, z, 0.27, 0.06);
      b.mat('window').at({ x: x - s * 0.06, y: 0.28, z, rz: Math.PI / 2 }, (t) => t.cylinder(0.25, 0.1, { y: -0.05, segments: 16 }));
      if (b.detail) for (let i = 0; i < 8; i++) b.mat(BRASS).sphere(0.022, { x: x + s * 0.06, y: 0.28 + Math.sin(i * 0.785) * 0.27, z: z + Math.cos(i * 0.785) * 0.27, segments: 4 });
    }
  }
  b.mirrorX((m) => {
    dip(m, RED).box(0.95, 0.1, 0.8, { x: R + 0.35, y: Y, z: -1.55, taper: [1, 1], bevel: 0.04 });
    dip(m, RED).box(1.1, 0.1, 0.75, { x: 0.85, y: Y, z: 3.3, bevel: 0.04 });
    // Headlamps on stalks beside the glass nose.
    dip(m, DARK).cylinder(0.19, 0.3, { x: 1.05, y: 0.62, z: -2.8, segments: 10 });
    m.at({ x: 1.05, y: 0.77, z: -2.95, rx: -Math.PI / 2 }, (t) => {
      dip(t, BRASS).cylinder(0.2, 0.2, { segments: 12 });
      t.mat('headlight').cylinder(0.16, 0.02, { y: 0.2, segments: 12 });
    });
  });
  dip(b, RED).extrude([[-0.06, -0.55], [0.06, -0.55], [0.05, 0.5], [-0.05, 0.5]], 1.25, { y: Y + 0.1, z: 3.35, taper: 0.55 });
  propeller(b, 'propeller', [0, Y, 4.05], { r: 0.52, blades: 4 });
  b.at({ y: Y, z: 4.05, rx: Math.PI / 2 }, (m) => dip(m, DARK).torus(0.62, 0.06, { segments: m.lod === 0 ? 20 : 8 }));
  b.mat('steel').tube([[0, Y, 3.6], [0, Y, 4.05]], 0.07, { segments: 6 });
  for (const s of [1, -1]) b.sign('SARI LEVREK', 1.35, 0.26, { x: s * (R * 0.91 + 0.02), y: 0.42, z: -1.6, ry: (-s * Math.PI) / 2, background: DARK, color: '#ffd83d', font: 'sans', glow: 0.2 });
  b.light([1.05, 0.77, -3.2], { color: '#e8f6ff', intensity: 160, range: 25, direction: [0, -0.15, -1], angle: 0.4 });
}

export function drawSubmarine(b: ModelBuilderApi, far = false): void {
  b.node('body', [0, 0, 0], (m) => {
    if (far) return void dip(m, YELLOW).loft(podSections([[-3.9, 0.2, Y - 0.2, Y + 0.2], [NOSE, R, Y - R, Y + R], [1.6, R, Y - R, Y + R], [3.8, 0.25, Y - 0.2, Y + 0.25]], 2, 8)).box(1.2, 1.25, 1.9, { y: Y + R - 0.15, z: 0.1, taper: 0.85 }).mat('steel').cylinder(0.07, 1.4, { y: Y + R + 1.1, z: -0.35, segments: 4 });
    hullBody(m);
    bubble(m);
    tower(m);
    fittings(m);
  });
  b.anchor('seat.driver', HELM);
}
