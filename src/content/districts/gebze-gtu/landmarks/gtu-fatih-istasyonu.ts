import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import type { Skin } from './parts/front.ts';
import { BLACK, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * GTÜ-Fatih station of the Marmaray line: an island platform between the tracks, a glazed hall above it with white roofs that roll like waves, a bridge
 * to both sides of the campus. Origin: middle of the hall; x runs along the tracks (east), -Z looks north; y = 0 is the rail head.
 * Plan: OpenStreetMap (platform 230 x 9.4 m, hall 41 x 10.7 m, bridge 37 m); roofs after the official campus map (no photograph found).
 */
const P: Skin = ['granite', '#b9b6ae'], GLASS = '#7f98a3';
const EDGE = 1.08, DECK = 6.9, HALL = { x: 20.6, z0: -6.2, z1: 4.6 } as const, BRIDGE = { x: 4.2, z0: -16.4, z1: 21 } as const;

/** Sheet that rolls along x: thin white skin over [x0, x1] and [z0, z1]. */
function wave(b: ModelBuilderApi, x0: number, x1: number, z0: number, z1: number, y: (x: number) => number): void {
  const n = b.lod === 0 ? 40 : b.lod === 1 ? 16 : 6, t = 0.22;
  for (let i = 0; i < n; i++) {
    const [a, c] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n], [p, q] = [y(a), y(c)];
    b.mat('metal-painted', '#eceeed').quad([a, p + t, z1], [c, q + t, z1], [c, q + t, z0], [a, p + t, z0]).quad([a, p, z0], [c, q, z0], [c, q, z1], [a, p, z1]);
    if (b.lod < 2) b.quad([c, q, z0], [a, p, z0], [a, p + t, z0], [c, q + t, z0]).quad([a, p, z1], [c, q, z1], [c, q + t, z1], [a, p + t, z1]);
  }
}

/** Flight from the deck down to `low`, `dir` along x, 2.6 m wide. */
function flight(b: ModelBuilderApi, x: number, z: number, dir: 1 | -1, low: number): void {
  const steps = Math.round((DECK - low) / 0.165), run = 0.3, rise = (DECK - low) / steps;
  b.at({ x, z, y: low, ry: dir > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => {
    // The builder climbs towards +Z, so the foot of the flight lies far away from the deck.
    b.at({ z: -steps * run }, () => {
      b.solid(() => b.mat(...P).stairs(2.6, rise, run, b.lod === 2 ? 4 : steps, { solid: false }));
      if (b.detail) for (const s of [-1, 1]) for (const h of [0.95, 0.5]) b.mat('steel').tube([[s * 1.25, h, 0], [s * 1.25, DECK - low + h, steps * run]], 0.03, { segments: 6 });
    });
  });
}

export default {
  build(b) {
    // Island platform with yellow lines.
    b.solid(() => b.mat(...P).box(230, EDGE + 0.8, 7.6, { y: -0.8, z: 0.6 }));
    if (b.lod < 2) for (const z of [-2.5, 3.7]) b.mat('metal-painted', '#e0b63a').box(229, 0.012, 0.14, { y: EDGE, z, skip: 'b' });
    // Deck of hall and bridge.
    b.solid(() => {
      b.mat('concrete', '#c4c2bc').box(HALL.x * 2, 0.6, HALL.z1 - HALL.z0, { y: DECK - 0.6, z: (HALL.z0 + HALL.z1) / 2 });
      for (const [z0, z1] of [[BRIDGE.z0, HALL.z0], [HALL.z1, BRIDGE.z1]] as const) b.box(BRIDGE.x * 2, 0.6, z1 - z0, { y: DECK - 0.6, z: (z0 + z1) / 2 });
    });
    for (const x of [-18, -8, 8, 18]) for (const z of [-0.4, 1.6]) {
      b.mat('concrete', '#c4c2bc').cylinder(0.42, DECK - 0.6 - EDGE, { x, y: EDGE, z, segments: 14, caps: false });
      b.collideCylinder(0.42, DECK - 0.6, { x, z });
    }
    for (const z of [-15.6, 13.4, 20.2]) for (const x of [-3.4, 3.4]) {
      b.mat('concrete', '#c4c2bc').box(0.8, DECK + 0.6, 0.8, { x, y: -1.2, z });
      b.collideBox(0.8, DECK, 0.8, { x, z });
    }
    glassWalls(b);
    wave(b, -HALL.x - 5, HALL.x + 5, HALL.z0 - 1.6, HALL.z1 + 1.6, (x) => DECK + 4.1 + Math.cos(x / 5.2) * 0.85 - Math.abs(x) * 0.045);
    b.at({ ry: Math.PI / 2 }, () => {
      wave(b, -HALL.z1 - 17.4, -HALL.z1 - 1.4, -5, 5, (x) => DECK + 3.4 + Math.sin(x / 2.6) * 0.4);
      wave(b, -HALL.z0 + 1.4, -HALL.z0 + 11.2, -5, 5, (x) => DECK + 3.4 + Math.sin(x / 2.6) * 0.4);
    });
    // Canopies over the platform on both sides of the hall.
    for (const s of [-1, 1]) {
      const [a, c] = s > 0 ? [HALL.x + 6, 76] : [-76, -HALL.x - 6];
      wave(b, a, c, -3.6, 4.8, (x) => EDGE + 3.9 + Math.cos(x / 5.2) * 0.45);
      for (let x = a + 3; x < c; x += 9.4) {
        b.mat(...WHITE_METAL).cylinder(0.13, 3.9 + Math.cos(x / 5.2) * 0.45, { x, y: EDGE, z: 0.6, segments: 10, caps: false });
        b.collideCylinder(0.13, 4.5, { x, z: 0.6 });
        if (b.detail) b.mat('metal-painted', '#4c5358').box(1.7, 0.07, 0.46, { x: x + 2.6, y: EDGE + 0.43, z: 0.6 }).box(1.5, 0.43, 0.08, { x: x + 2.6, y: EDGE, z: 0.6 });
        if (b.detail && Math.round(x / 9.4) % 2) b.anchor(`sit.${Math.round((x + 80) / 9.4)}`, [x + 2.6, EDGE + 0.5, 0.45], 0);
      }
      flight(b, s * HALL.x, 0.6, s as 1 | -1, EDGE);
      flight(b, s * BRIDGE.x, BRIDGE.z0 + 1.6, s as 1 | -1, -0.4);
      flight(b, s * BRIDGE.x, BRIDGE.z1 - 1.6, s as 1 | -1, -0.4);
      if (b.detail) for (const x of [s * 40, s * 88]) board(b, [x, EDGE, 0.6]);
      b.light([s * 45, EDGE + 3.6, 0.6], { color: '#f4f6f2', intensity: 170, range: 22, when: 'night' });
    }
    // Lifts, one on each side of the line.
    for (const z of [BRIDGE.z0 + 1.6, BRIDGE.z1 - 1.6]) b.mat('glass-dark', GLASS).box(2.2, DECK + 4.2, 2.2, { x: 0, y: -0.6, z: z + Math.sign(z) * 2.7, skip: 'b' });
    b.light([0, DECK + 3.2, -1], { color: '#f4f6f2', intensity: 260, range: 24, when: 'night' });
  },
} satisfies LandmarkBuilder;

/** Panes round the hall and along the bridge, open where the stairs begin. */
function glassWalls(b: ModelBuilderApi): void {
  const pane = (x0: number, z0: number, x1: number, z1: number, h: number): void => {
    const l = Math.hypot(x1 - x0, z1 - z0);
    b.at({ x: (x0 + x1) / 2, y: DECK, z: (z0 + z1) / 2, ry: Math.atan2(-(z1 - z0), x1 - x0) }, () => {
      b.mat('window', GLASS).box(l, h, 0.05, { skip: 'tb' });
      b.collideBox(l, h, 0.12);
      if (b.detail) for (let i = 0; i <= Math.round(l / 1.6); i++) b.mat(...WHITE_METAL).box(0.07, h, 0.14, { x: -l / 2 + (l * i) / Math.round(l / 1.6), skip: 'tb' });
      if (b.lod < 2) b.mat(...WHITE).box(l, 0.12, 0.16, { y: h }).box(l, 0.25, 0.1);
    });
  };
  const { x, z0, z1 } = HALL, k = BRIDGE;
  pane(-x, z0, -k.x, z0, 3);
  pane(k.x, z0, x, z0, 3);
  pane(-x, z1, -k.x, z1, 3);
  pane(k.x, z1, x, z1, 3);
  for (const s of [-1, 1]) {
    pane(s * x, z0, s * x, -0.9, 3);
    pane(s * x, 2.1, s * x, z1, 3);
    pane(s * k.x, k.z0 + 3.1, s * k.x, z0, 2.3);
    pane(s * k.x, z1, s * k.x, k.z1 - 3.1, 2.3);
  }
  pane(-k.x, k.z0, k.x, k.z0, 2.3);
  pane(-k.x, k.z1, k.x, k.z1, 2.3);
}

/** Name board on two posts. */
function board(b: ModelBuilderApi, at: Vec3): void {
  b.at(...at, () => {
    for (const s of [-1, 1]) b.mat(...BLACK).box(0.08, 2.6, 0.08, { x: s * 1.6 });
    for (const r of [0, Math.PI]) b.at({ ry: r }, () => b.sign('GTÜ - FATİH', 3.2, 0.62, { y: 2.25, z: -0.05, background: '#1c2a4a', color: '#ffffff', glow: 0.7 }));
  });
}
