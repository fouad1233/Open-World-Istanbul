import type { ModelBuilderApi, Vec3 } from '@contracts';
import { bulwark, deck, dip, hull, hullColliders, hullForm, oar, railing, strake, type HullForm } from '@kit/boat/index.ts';
import { drawKiosk } from './kiosk.ts';

export const HELM: [number, number, number] = [0, 0.75, 13.2];
export const KIOSK: [number, number, number] = [0, 0.8, 9.6];

const WHITE = 'wood-painted#f5f1e6', LAC = 'wood-painted#7e1f24', GREEN = 'wood-painted#1f5a45', GOLD = 'gold';
const FLOOR = 0.12, PAIRS = 13, FIRST = -9.6, STEP = 1.25;

const lines = (): HullForm => hullForm({ length: 31, beam: 3, draft: 0.5, freeboard: 0.85, bowRise: 0.95, sternRise: 1.25, sheerBow: 0.34, sheerStern: 0.3, entry: 0.45, bowShape: 0.85, rake: 4, stem: 0.8, stern: 'canoe', sternShape: 0.8, sternRake: 2.6, run: 0.36, fullness: 2.2, flare: 0.12 });

/** Red band under the gunwale with gilded scrolls and pearls, as carved on the barges of the palace. */
function frieze(b: ModelBuilderApi, form: HullForm): void {
  const at = (z: number, below: number, out: number): Vec3 => {
    const y = form.sheer(z) - below;
    return [form.half(z, y) + out, y, z];
  };
  const zs = form.stations(b.lod === 0 ? 40 : 12, -13.6, 13.8);
  b.mirrorX((m) => {
    dip(m, LAC);
    for (let i = 0; i + 1 < zs.length; i++) m.quad(at(zs[i + 1]!, 0.45, 0.014), at(zs[i]!, 0.45, 0.014), at(zs[i]!, 0.09, 0.014), at(zs[i + 1]!, 0.09, 0.014));
    for (const below of [0.09, 0.45]) dip(m, GOLD).tube(zs.map((z) => at(z, below, 0.028)), 0.026, { segments: m.lod === 0 ? 5 : 3 });
    if (m.lod > 0) return;
    for (let z = -12.6, i = 0; z <= 13; z += 0.56, i++) {
      const [x, y] = at(z, 0.27, 0.03), up = i % 2 ? 1 : -1;
      m.at({ x, y, z, rz: Math.PI / 2 }, (t) => t.torus(0.1, 0.019, { segments: 9, start: up > 0 ? 0.4 : 3.5, sweep: 4.6 }));
      const [px, py, pz] = at(z + 0.28, 0.27 - up * 0.07, 0.03);
      m.sphere(0.035, { x: px, y: py - 0.02, z: pz, segments: 5 });
    }
  });
}

/** The gilded hawk on the prow with raised wings, and the scrolled stern post. */
function figureheads(b: ModelBuilderApi, form: HullForm): void {
  const y = form.sheer(form.bow), z = form.bow;
  b.mat(GOLD).tube([[0, y - 0.35, z + 0.5], [0, y + 0.02, z + 0.05], [0, y + 0.1, z - 0.55], [0, y + 0.22, z - 1.15]], 0.075, { segments: 7 });
  b.at({ y: y + 0.45, z: z - 1.2 }, (m) => {
    m.at({ rx: -0.5 }, (t) => t.sphere(0.2, { squash: 1.45, segments: 10 }));
    m.sphere(0.12, { y: 0.3, z: -0.2, segments: 9 });
    m.at({ y: 0.34, z: -0.3, rx: -Math.PI / 2 - 0.35 }, (t) => t.cone(0.05, 0.18, { segments: 6 }));
    m.mirrorX((s) => {
      const wing: Vec3[] = [[0.1, 0.12, -0.05], [0.55, 0.62, 0.05], [1.02, 0.95, 0.35], [0.82, 0.66, 0.4], [0.92, 0.55, 0.55], [0.6, 0.38, 0.5], [0.66, 0.25, 0.62], [0.12, -0.05, 0.3]];
      s.polygon(wing).polygon([...wing].reverse());
    });
    const tail: Vec3[] = [[-0.06, -0.14, 0.15], [0.06, -0.14, 0.15], [0.22, -0.2, 0.7], [0, -0.14, 0.62], [-0.22, -0.2, 0.7]];
    m.polygon(tail).polygon([...tail].reverse());
  });
  const ys = form.sheer(form.stern), zs = form.stern;
  b.tube([[0, ys - 0.4, zs - 0.5], [0, ys + 0.2, zs], [0, ys + 0.85, zs + 0.22], [0, ys + 1.25, zs + 0.05], [0, ys + 1.2, zs - 0.3], [0, ys + 0.92, zs - 0.28], [0, ys + 0.95, zs - 0.08]], 0.075, { segments: 7 });
}

/** Thwarts, rowers' anchors and the long painted oars with their gilded blades. */
function oars(b: ModelBuilderApi, form: HullForm): void {
  for (let i = 0; i < PAIRS; i++) {
    const z = FIRST + i * STEP;
    b.anchor(`npc.rower.${i * 2 + 1}`, [0.4, 0.5, z], Math.PI).anchor(`npc.rower.${i * 2 + 2}`, [-0.4, 0.5, z], Math.PI);
    if (b.lod === 2) continue;
    dip(b, 'wood-dark#8a5230').box(2 * form.half(z, 0.45) - 0.14, 0.05, 0.26, { y: 0.45, z });
    dip(b, LAC).mirrorX((m) => m.box(0.36, 0.09, 0.3, { x: 0.4, y: 0.5, z }));
    b.mirrorX((m) => {
      const x = form.half(z, 0.6) - 0.6, y = form.sheer(z) + 0.06;
      // Looms from the rower's hands over the gunwale, blades just above the water.
      m.at({ x, y, z: z - 0.45, ry: 1.36 }, (t) => t.at({ rx: 0.19 }, (r) => oar(r, { length: 5.2, paint: WHITE, blade: GOLD })));
      if (m.detail) m.mat(GOLD).cylinder(0.035, 0.14, { x: form.half(z - 0.3, form.sheer(z - 0.3)) - 0.05, y: form.sheer(z - 0.3), z: z - 0.3, segments: 6 });
    });
  }
}

/** The barge from 150 m on: hull, red and gold band, oars and the crimson kiosk. */
function silhouette(b: ModelBuilderApi, form: HullForm): void {
  hull(b, form, { side: WHITE, bottom: WHITE, stripe: { paint: LAC, height: 0.34, below: 0.1 } });
  dip(b, GOLD).box(2.3, 0.18, 3.3, { y: 2.3, z: 9.3 }).tube([[0, 0.9, -15], [0, 2.1, -16.6]], 0.14, { segments: 3 });
  dip(b, 'fabric#8e1626').box(2.2, 0.8, 3.1, { y: 2.48, z: 9.3, taper: 0.4, skip: 'b' });
  if (b.lod === 2) return void dip(b, GOLD).box(2.1, 1.9, 0.15, { y: 0.4, z: 9.3 });
  b.mirrorX((m) => {
    for (const z of [7.75, 10.85]) dip(m, GOLD).box(0.09, 1.9, 0.09, { x: 1.05, y: 0.4, z, skip: 'tb' });
    for (let i = 0; i < PAIRS; i++) dip(m, WHITE).tube([[0.7, 0.95, FIRST + i * STEP - 0.45], [4.6, 0.12, FIRST + i * STEP + 0.3]], 0.05, { segments: 3, caps: false });
  });
}

export function drawCaique(b: ModelBuilderApi, far = false): void {
  const form = lines();
  b.node('body', [0, 0, 0], (m) => {
    if (far) return silhouette(m, form);
    hull(m, form, { side: WHITE, bottom: WHITE, boot: { paint: GREEN, height: 0.09 } });
    bulwark(m, form, { deck: FLOOR, paint: LAC, cap: GOLD, capWidth: 0.14, thickness: 0.05 });
    deck(m, form, { y: FLOOR, inset: 0.05, paint: 'wood-deck#a88256' });
    strake(m, form, { below: 0.58, radius: 0.028, paint: GOLD });
    hullColliders(m, form, FLOOR, 4);
    frieze(m, form);
    figureheads(m, form);
    oars(m, form);
    drawKiosk(m, { y: FLOOR, z: 9.3 });
    // A gilded rail round the after deck, where the helmsman sits.
    if (m.lod === 0) m.mirrorX((s) => railing(s, form.stations(6, 11.3, 14).map((z): Vec3 => [form.half(z, form.sheer(z)) - 0.09, form.sheer(z), z]), { height: 0.36, bars: 0, paint: GOLD, spacing: 0.35 }));
    dip(m, LAC).box(0.9, 0.3, 0.7, { y: 0.35, z: 13.25, bevel: 0.1 });
    dip(m, GOLD).box(0.7, 0.23, 0.55, { y: FLOOR, z: 13.25 });
    m.anchor('seat.driver', HELM);
    // Red flag with its crescent on a gilded staff.
    m.mat(GOLD).cylinder(0.025, 2.2, { y: 1.5, z: 14.4, segments: 6 }).sphere(0.07, { y: 3.75, z: 14.4, segments: 6 });
    m.mat('fabric', '#b5121b').polygon([[0, 3.65, 14.42], [0, 2.85, 14.42], [0.1, 2.8, 15.6], [0.1, 3.55, 15.6]]).polygon([[0.1, 3.55, 15.6], [0.1, 2.8, 15.6], [0, 2.85, 14.42], [0, 3.65, 14.42]]);
  });
}
