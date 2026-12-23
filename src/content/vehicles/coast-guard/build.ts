import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  anchor, bollards, bulwark, deck, dip, ensign, house, housePlan, hull, hullColliders, hullForm, lifeRaft, lifeRing, mast, navigationLights,
  PALETTE, propeller, radar, railing, satDome, searchlight, shell, sportWheel, strake, boatSeat,
} from '@kit/boat/index.ts';

const L = 27, B = 6.3;
const WHITE = 'metal-painted#f4f5f3', RED = 'metal-painted#c8202a', BLUE = 'metal-painted#1b2f63', GREY = 'metal-painted#6d747a';
const form = hullForm({ length: L, beam: B, draft: 1.35, freeboard: 1.6, bowRise: 1.05, sternRise: -0.2, sheerBow: 0.6, entry: 0.55, bowShape: 0.82, rake: 4.6, stem: 0.85, transom: 0.94, transomFoot: -0.4, run: 0.32, flare: 0.5, chine: { height: 0.38, width: 0.9, bow: 0.5 } });
export const MAIN = 1.25;
const floor = (z: number): number => form.sheer(z) - 0.32;
/** Deckhouse roof and the helm in the bridge above it. */
const HOUSE = MAIN + 2.35;
export const HELM: Vec3 = [0.55, HOUSE, -2.2];

/** White patrol cutter with the red diagonal stripe: low deckhouse, raked bridge, radar mast, gun mount and a RIB aft. */
export function draw(b: ModelBuilderApi): void {
  hull(b, form, { side: WHITE, bottom: '#23262b', boot: { paint: '#23262b', height: 0.18 } });
  strake(b, form, { below: 0.3, radius: 0.08, paint: GREY });
  bulwark(b, form, { deck: floor, paint: WHITE, cap: GREY, capWidth: 0.12 });
  deck(b, form, { y: floor, inset: 0.04, paint: '#8b9297' });
  hullColliders(b, form, floor, 5);
  stripes(b);
  superstructure(b);
  if (b.lod === 2) return;
  b.mirrorX((m) => propeller(m, null, [1.2, -1.0, L * 0.45], { r: 0.45, paint: 'steel' }));
  rig(b);
  foredeck(b);
  if (b.detail) stern(b);
  else b.box(2, 0.6, 4, { y: floor(10.4), z: 10.4 });
  markings(b);
}

/** A band on the skin that leans towards the bow: `z` at the boot, `lean` metres forward at the rail. */
function band(b: ModelBuilderApi, paint: string, z: number, width: number, lean: number): void {
  const rows = b.detail ? 8 : 3;
  dip(b, paint).mirrorX((m) => {
    for (let i = 0; i < rows; i++) {
      const at = (row: number, dz: number): Vec3 => {
        const t = row / rows, q = z + dz - lean * t, y = 0.18 + (form.sheer(q) - 0.2) * t;
        return [form.half(q, y) + 0.022, y, q];
      };
      m.quad(at(i, width), at(i, 0), at(i + 1, 0), at(i + 1, width));
    }
  });
}

function stripes(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  band(b, RED, -5.6, 1.5, 1.9);
  band(b, WHITE, -3.95, 0.18, 1.9);
  band(b, BLUE, -3.77, 0.42, 1.9);
}

function superstructure(b: ModelBuilderApi): void {
  // Long low deckhouse with a row of small windows.
  b.at({ y: MAIN - 0.05, z: 1.4 }, (m) => house(m, {
    plan: housePlan(4.3, 11, { front: 1.4, facets: 5 }), h: 2.3, paint: WHITE, frame: GREY, glass: 'window', collide: true,
    windows: { w: 0.65, h: 0.5, sill: 1.35, gap: 0.75 }, doors: [{ x: 0, z: 5.5, w: 0.9, h: 1.9 }], roof: { overhang: 0.18, thickness: 0.1, paint: WHITE, edge: GREY },
  }));
  b.at({ y: HOUSE, z: -1.6 }, (m) => {
    house(m, {
      plan: housePlan(3.5, 3.6, { front: 1.1, facets: 5 }), h: 2.05, paint: WHITE, frame: '#1a1d22', interior: m.lod ? undefined : '#9aa3a8', glass: m.lod ? 'window' : 'glass', collide: true,
      windows: { w: 0.66, h: 0.72, sill: 0.95, gap: 0.09 }, doors: [{ x: 0, z: 1.8, w: 0.8, h: 1.85 }], roof: { overhang: 0.35, thickness: 0.14, paint: WHITE, edge: WHITE },
    });
    if (m.lod === 2) return;
    dip(m, '#2b2f36').box(2.6, 0.8, 0.45, { z: -1.2, bevel: 0.04 }).mat('neon', '#1d6a8e').box(0.5, 0.01, 0.3, { x: -0.6, y: 0.81, z: -1.15 }).box(0.5, 0.01, 0.3, { x: 0.05, y: 0.81, z: -1.15 });
    sportWheel(m, [0.55, 1.0, -0.88], { r: 0.2 });
    m.mirrorX((s) => s.at({ x: 0.6, z: -0.35 }, (t) => boatSeat(t, { base: 0.42, paint: 'leather#1f2226', accent: 'leather#1b2f63' })));
    m.anchor('seat.driver', [0.55, 0.85, -0.35]).light([0, 1.8, 0], { color: '#ff7a5a', intensity: 4, range: 3 });
  });
  // Funnel casing aft of the bridge.
  b.at({ y: HOUSE, z: 3.6 }, (m) => shell(m, [[-1.1, 1.1, 0.8, 0, 0.7], [-0.4, 1.2, 0.9, 0, 1.2], [1.4, 1.1, 0.85, 0, 1.15]], { paint: WHITE }));
  if (b.lod < 2) {
    dip(b, '#17191c').box(1.6, 0.12, 0.9, { y: HOUSE + 1.2, z: 4.3, bevel: 0.03 });
    b.mirrorX((m) => m.at({ x: 1.14, y: HOUSE + 0.35, z: 3.7, ry: -Math.PI / 2 }, (t) => dip(t, '#17191c').box(1.2, 0.4, 0.02)));
  }
}

function rig(b: ModelBuilderApi): void {
  const roof = HOUSE + 2.19;
  b.at({ y: roof, z: -0.6 }, (m) => mast(m, { h: 4.2, r: 0.1, lamps: 2, radar: false, yard: 2.1, paint: WHITE, rake: 0.16 }));
  b.mirrorX((m) => m.mat('steel').tube([[1.1, roof, 0.3], [0.05, roof + 2.4, -0.25]], 0.05, { segments: 6 }));
  dip(b, WHITE).box(1.5, 0.1, 0.8, { y: roof + 1.5, z: -0.62 });
  radar(b, [0, roof + 1.62, -0.7], { span: 1.7 });
  b.at({ y: roof, z: -2.3 }, (m) => searchlight(m, { r: 0.2 }));
  b.mirrorX((m) => m.at({ x: 1.15, y: roof, z: -0.9 }, (t) => satDome(t, { r: 0.28 })));
  // Blue light bar over the bridge front.
  dip(b, '#17191c').box(1.5, 0.08, 0.26, { y: roof, z: -2.95 });
  b.mirrorX((m) => m.mat('led-blue').box(0.46, 0.16, 0.22, { x: 0.45, y: roof + 0.08, z: -2.95, bevel: 0.03 }));
  b.light([0, roof + 0.4, -2.95], { color: '#3a70ff', intensity: 30, range: 14, when: 'always' });
  b.mat('steel').tube([[1.3, roof, 0.1], [1.45, roof + 2.6, 0.5]], 0.015, { segments: 4 }).tube([[-1.3, roof, 0.1], [-1.45, roof + 2.6, 0.5]], 0.015, { segments: 4 });
}

function foredeck(b: ModelBuilderApi): void {
  // Deck gun under a cover-free mount.
  b.at({ y: floor(-7.6), z: -7.6 }, (m) => {
    dip(m, GREY).cylinder(0.55, 0.45, { segments: 14 }).box(0.8, 0.55, 0.9, { y: 0.45, bevel: 0.12 });
    dip(m, '#2a2d31').tube([[0, 0.82, -0.3], [0, 0.92, -2.1]], 0.06, { segments: 8 }).tube([[0, 0.92, -1.7], [0, 0.945, -2.15]], 0.085, { segments: 8 });
    m.collideBox(0.9, 1.1, 1);
  });
  b.at({ y: floor(-10.6), z: -10.6 }, (m) => bollards(m, { size: 0.9 }));
  b.at({ x: 0.7, y: floor(-11) + 0.1, z: -11 }, (m) => anchor(m, { size: 0.75 }));
  const path = form.edge({ inset: 0.09, from: form.bow + 0.25, to: -4.5, count: 10 });
  for (const s of [1, -1]) railing(b, path.map(([x, y, z]): Vec3 => [s * x, y, z]), { height: 0.75, bars: 2, paint: PALETTE.steel, spacing: b.detail ? 1.5 : 4 });
  const aft = form.edge({ inset: 0.09, from: 7.2, to: L / 2 - 0.15, count: 6 });
  for (const s of [1, -1]) railing(b, aft.map(([x, y, z]): Vec3 => [s * x, y, z]), { height: 0.75, bars: b.detail ? 2 : 1, paint: PALETTE.steel, spacing: b.detail ? 1.5 : 4 });
  if (!b.detail) return;
  const x = 1.7;
  railing(b, [[x, HOUSE, 6.7], [x, HOUSE, 2], [x, HOUSE, -0.2]], { height: 0.9, bars: 2, paint: PALETTE.steel });
  railing(b, [[-x, HOUSE, -0.2], [-x, HOUSE, 2], [-x, HOUSE, 6.7], [x, HOUSE, 6.7]], { height: 0.9, bars: 2, paint: PALETTE.steel });
}

/** The boarding RIB on the after deck, life rafts and the ensign. */
function stern(b: ModelBuilderApi): void {
  const y = floor(10.4);
  b.at({ y, z: 10.4 }, (m) => {
    dip(m, GREY).box(1.9, 0.18, 0.25, { z: -1.2 }).box(1.9, 0.18, 0.25, { z: 1.2 });
    dip(m, 'rubber#e8622a').tube([[0.85, 0.5, 2], [0.88, 0.5, -0.9], [0.55, 0.55, -1.8], [0, 0.6, -2.15], [-0.55, 0.55, -1.8], [-0.88, 0.5, -0.9], [-0.85, 0.5, 2]], 0.24, { segments: 10 });
    dip(m, '#3a4047').box(1.3, 0.3, 3.2, { y: 0.18, z: 0.25, taper: [1.1, 1] }).box(0.55, 0.55, 0.6, { y: 0.48, z: 0.5, bevel: 0.06 });
    dip(m, '#17191c').box(0.34, 0.5, 0.42, { y: 0.5, z: 1.9, bevel: 0.07 });
    m.collideBox(2.2, 0.8, 4.2);
  });
  b.mirrorX((m) => {
    for (const z of [1.2, 2.6]) m.at({ x: 1.45, y: HOUSE, z, ry: Math.PI / 2 }, (t) => lifeRaft(t));
    m.at({ x: 2.2, y: MAIN + 1.25, z: 4.6, ry: -Math.PI / 2 }, (t) => lifeRing(t, { r: 0.34 }));
    m.mat('steel').tube([[1.6, floor(12.4), 12.4], [1.6, floor(12.4) + 1.3, 12.2], [0.8, floor(12.4) + 1.6, 11.8]], 0.07, { segments: 6 });
  });
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.2 }, (m) => ensign(m, { w: 1.7, staff: 2.6 }));
  b.light([0, HOUSE - 0.3, 7.6], { color: '#ffe3b0', intensity: 25, range: 8 }).anchor('exhaust', [0, 0.2, L / 2 + 0.2]);
}

function markings(b: ModelBuilderApi): void {
  for (const s of [1, -1]) {
    b.sign('SAHİL GÜVENLİK', 6.6, 0.78, { x: s * (form.half(2.6, 1.15) + 0.06), y: 0.55, z: 2.2, ry: s * (-Math.PI / 2), background: '#f4f5f3', color: '#1b2f63', font: 'sans', glow: 0.05 });
    const z = -8.6, y = 1.25, turn = Math.atan2(form.half(z + 0.6, y) - form.half(z - 0.6, y), 1.2);
    b.sign('TCSG-88', 1.9, 0.55, { x: s * (form.half(z, y + 0.3) + 0.08), y, z, ry: s * (-Math.PI / 2 + turn), background: '#f4f5f3', color: '#17191c', font: 'sans', glow: 0 });
    b.sign('SAHİL GÜVENLİK', 2.6, 0.3, { x: s * 2.17, y: MAIN + 0.75, z: -0.2, ry: s * (-Math.PI / 2), background: '#1b2f63', color: '#f4f5f3', font: 'sans', glow: 0.4 });
  }
  navigationLights(b, { side: [2.0, HOUSE + 1.7, -1.8], mast: [0, HOUSE + 6.45, -1.25], stern: [0, form.sheer(L / 2) + 0.1, L / 2 - 0.1], r: 0.08 });
}
