import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { dip, hull, hullColliders, hullForm, navigationLights, PALETTE, strake, type HullForm } from '@kit/boat/index.ts';
import { bridgeDeck, funnels, TOP } from './upper.ts';

export { HELM, TOP } from './upper.ts';

/** Car deck, the height on which the `ferries` module lands its ramp. */
export const DECK = 2.35;
const L = 82, W = 8.2, END = L * 0.44, HINGE = L * 0.483;
/** The ramps rest on a quay 1.2 m over the water. */
const RAMP = 5.4, DROP = Math.asin((DECK - 1.2) / RAMP);

const WHITE = '#f4f3ee', BLUE = '#1c4d79', STEEL = '#59666a';

const hullLines = (): HullForm => hullForm({ length: L, beam: W * 2, draft: 2.4, freeboard: DECK - 0.05, entry: 0.2, bowShape: 0.36, rake: 5, stem: 0.8, stern: 'canoe', run: 0.2, sternShape: 0.36, sternRake: 5, fullness: 5, flare: 0.1 });

function body(b: ModelBuilderApi): void {
  const form = hullLines();
  hull(b, form, { side: BLUE, bottom: PALETTE.antifouling, boot: { paint: '#16181b', height: 0.35 }, stripe: { paint: WHITE, height: 0.22, below: 0.45 } });
  if (b.lod === 0) strake(b, form, { below: 0.14, radius: 0.2, paint: '#16181b' });
  const plan: Vec2[] = [[-W * 0.62, -L * 0.485], [W * 0.62, -L * 0.485], [W, -END], [W, END], [W * 0.62, L * 0.485], [-W * 0.62, L * 0.485], [-W, END], [-W, -END]];
  dip(b, STEEL).extrude(plan, 0.35, { y: DECK - 0.35 });
  hullColliders(b, form, DECK, 3);
  b.collideBox(W * 2, 0.35, END * 2, { y: DECK - 0.35 }).collideBox(W * 1.24, 0.35, L * 0.97, { y: DECK - 0.35 });
}

/** Lanes, side casings with their windows and the rails at both open ends. */
function carDeck(b: ModelBuilderApi): void {
  if (b.lod < 2) {
    b.mat('line-white');
    for (const x of [-3.1, 0, 3.1]) b.box(0.13, 0.012, L * 0.9, { x, y: DECK, skip: 'blrfk' });
    b.mat('line-yellow').mirrorX((m) => {
      m.box(0.18, 0.012, L * 0.86, { x: 6.2, y: DECK, skip: 'blrfk' });
      for (const s of [1, -1]) m.box(5.8, 0.012, 0.35, { x: 3.1, y: DECK, z: s * (L * 0.46), skip: 'blrfk' });
    });
  }
  const half = 17, h = TOP - DECK - 0.3, x = W - 0.75;
  b.mirrorX((m) => {
    dip(m, WHITE).box(1.5, h, half * 2, { x, y: DECK, skip: 'bt' }).collideBox(1.5, h, half * 2, { x, y: DECK });
    // Rounded ends of the casings, painted like the hull.
    for (const s of [1, -1]) dip(m, BLUE).at({ x, y: DECK, z: s * half }, (c) => c.cylinder(0.75, h, { segments: 10 }));
    if (m.lod === 2) return;
    dip(m, BLUE).box(1.54, 0.55, half * 2, { x, y: DECK, skip: 'bfk' });
    for (let z = -14; z <= 14; z += 2.8) {
      m.mat('window').box(0.02, 1, 1.5, { x: W + 0.01, y: DECK + 2.1, z, skip: 'lbk' });
      if (m.detail) dip(m, BLUE).box(0.03, 0.08, 1.7, { x: W + 0.02, y: DECK + 2.02, z }).box(0.03, 0.08, 1.7, { x: W + 0.02, y: DECK + 3.1, z });
    }
    // Stair doors, fire boxes and deck lamps towards the lanes.
    for (const z of [-9, 9]) {
      dip(m, '#2a333a').box(0.04, 2.1, 1.1, { x: W - 1.52, y: DECK, z });
      dip(m, '#b7332a').box(0.14, 0.6, 0.6, { x: W - 1.56, y: DECK + 1, z: z + 1.5 });
      m.mat('led-white').box(0.06, 0.14, 1.4, { x: W - 1.53, y: TOP - 0.75, z });
    }
  });
  b.mirrorX((m) => {
    for (const s of [1, -1]) {
      const path: Vec3[] = [[W - 0.12, DECK, s * (half + 0.8)], [W - 0.12, DECK, s * END], [W * 0.62, DECK, s * L * 0.482]];
      for (let i = 0; i < 2; i++) {
        const p = path[i]!, q = path[i + 1]!, dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz);
        m.at({ x: (p[0] + q[0]) / 2, y: DECK, z: (p[2] + q[2]) / 2, ry: Math.atan2(dx, dz) }, (w) => {
          dip(w, WHITE).box(0.14, 1.15, len).collideBox(0.14, 1.15, len);
          dip(w, BLUE).box(0.22, 0.09, len, { y: 1.15 });
        });
      }
      // Bollards beside the hinge.
      if (m.lod < 2) for (const k of [0.35, 0.75]) dip(m, '#1a1b1d').cylinder(0.14, 0.5, { x: W * 0.62 - k, y: DECK, z: s * (L * 0.47), segments: 8 });
    }
  });
}

/** One node per ramp, resting on the quay: a car drives straight on. */
function ramps(b: ModelBuilderApi): void {
  for (const [s, name] of [[-1, 'ramp.front'], [1, 'ramp.back']] as const) b.at({ z: s * HINGE, ry: s < 0 ? 0 : Math.PI }, (m) => m.node(name, [0, DECK, 0], (r) => {
    r.at({ rx: -DROP }, (p) => {
      const w = W * 1.18;
      dip(p, STEEL).box(w, 0.2, RAMP, { y: -0.2, z: -RAMP / 2 }).collideBox(w, 0.25, RAMP, { y: -0.25, z: -RAMP / 2 });
      if (p.lod === 2) return;
      p.mat('line-yellow').box(w, 0.012, 0.3, { z: -RAMP + 0.2, skip: 'b' });
      if (p.detail) { dip(p, '#3f4a4e'); for (let i = 1; i < 11; i++) p.box(w - 0.4, 0.03, 0.07, { z: -i * 0.47, skip: 'b' }); }
      dip(p, WHITE).mirrorX((q) => q.box(0.16, 0.5, RAMP, { x: w / 2 - 0.08, z: -RAMP / 2, taper: [1, 1] }));
      // Arms of the hoist from the deck to the lip.
      dip(p, BLUE).mirrorX((q) => q.tube([[w / 2 + 0.1, 0.1, -RAMP + 0.6], [w / 2 + 0.05, 1.7, 0.9]], 0.07, { segments: 5 }));
    });
  }));
}

function fittings(b: ModelBuilderApi): void {
  const form = hullLines();
  if (b.lod < 2) for (let z = -28; z <= 28; z += 7) b.mirrorX((m) => {
    m.at({ x: form.half(z, 1.4) + 0.16, y: 1.35, z, rz: Math.PI / 2 }, (t) => t.mat('rubber').torus(0.5, 0.2, { segments: 10 }));
    if (m.detail) m.mat('rubber').tube([[form.half(z, 1.4) + 0.1, 1.8, z], [form.half(z, 2.2) + 0.02, DECK, z]], 0.03, { segments: 3 });
  });
  navigationLights(b, { side: [3.9, TOP + 6, -10.5], mast: [0, TOP + 10.4, 0], stern: [0, TOP + 0.6, 22], r: 0.12 });
  for (const z of [-30, -12, 0, 12, 30]) b.light([0, Math.abs(z) > 20 ? 6.5 : TOP - 0.6, z], { color: '#ffe9c4', intensity: 70, range: 16 });
  for (const s of [1, -1]) {
    b.sign('SARAYBURNU', 8, 1, { x: s * (W + 0.05), y: DECK + 3.55, z: 0, ry: (-s * Math.PI) / 2, background: WHITE, color: BLUE, font: 'serif', glow: 0.25 });
    b.sign('SARAYBURNU', 5.4, 0.6, { x: s * (form.half(s * 24, 1.5) + 0.06), y: 1.3, z: s * 24, ry: (-s * Math.PI) / 2, background: BLUE, color: '#ffffff', font: 'serif', glow: 0 });
    b.sign('HAREM – SİRKECİ', 6, 0.55, { x: 0, y: TOP - 0.05, z: s * 22.66, ry: s > 0 ? Math.PI : 0, background: BLUE, color: '#ffffff', font: 'sans', glow: 0.5 });
  }
}

/** The ship from 150 m on: the same outline out of a few blocks, with the window rows as single panes. */
function silhouette(b: ModelBuilderApi): void {
  if (b.lod === 1) {
    for (let z = -14; z <= 14; z += 2.8) b.mirrorX((m) => m.mat('window').box(0.02, 1, 1.5, { x: W + 0.01, y: DECK + 2.1, z, skip: 'lbk' }));
    for (let z = -11; z <= 11; z += 2.2) b.mirrorX((m) => dip(m, WHITE).box(0.02, 1.2, 0.25, { x: 6.55, y: TOP + 1.05, z, skip: 'lbk' }));
    b.mirrorX((m) => dip(m, WHITE).box(0.06, 0.08, 45, { x: W - 0.1, y: TOP + 1.05 }));
    b.mirrorX((m) => dip(m, PALETTE.black).box(1.45, 0.8, 2.45, { x: 4.8, y: TOP + 6.2 }));
    dip(b, WHITE).cylinder(0.12, 7, { y: TOP + 2.9, segments: 5 });
    for (const s of [1, -1]) dip(b, 'window').box(6.05, 0.9, 3.45, { y: TOP + 3.9, z: s * 9.4, skip: 'tb' });
  }
  hull(b, hullLines(), { side: BLUE, bottom: BLUE });
  dip(b, STEEL).box(W * 2, 0.2, END * 2, { y: DECK - 0.2 });
  b.mirrorX((m) => dip(m, WHITE).box(1.5, TOP - DECK, 34, { x: W - 0.75, y: DECK, skip: 'bt' }));
  dip(b, WHITE).box(W * 2, 0.4, 45, { y: TOP - 0.3 }).box(13, 2.8, 26, { y: TOP, skip: 'b' });
  dip(b, 'window').box(13.05, 1, 25, { y: TOP + 1.1, skip: 'tbfk' });
  for (const s of [1, -1]) dip(b, WHITE).box(6, 2.4, 3.4, { y: TOP + 2.9, z: s * 9.4 });
  b.mirrorX((m) => dip(m, PALETTE.ochre).box(1.4, 4, 2.4, { x: 4.8, y: TOP + 2.9 }));
  for (const s of [1, -1]) dip(b, STEEL).box(9.6, 0.25, RAMP, { y: 1.55, z: s * (HINGE + RAMP / 2) });
}

export function drawCarFerry(b: ModelBuilderApi, far = false): void {
  // One node for the fixed parts: the panes then are one draw call, not one per side.
  b.node('body', [0, 0, 0], (m) => {
    if (far) return silhouette(m);
    body(m);
    carDeck(m);
    bridgeDeck(m);
    funnels(m);
    fittings(m);
    ramps(m);
  });
}
