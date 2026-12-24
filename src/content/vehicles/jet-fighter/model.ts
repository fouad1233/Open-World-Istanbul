/** Single-engine delta with canards, of no real type and no real air force. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import {
  belt, Body, bothSides, canopy, cockpitHole, cockpitTub, ejectionSeat, emblem, finPlace, flankPlace, flashLights, foldingGear, fuselage, hidden, hinged, instrumentPanel, jetNozzle, landingLight,
  navigationLights, onSide, pitot, ringZone, skinText, stick, strut, turned, Wing, wing, type AircraftWheel, type Side,
} from '@kit/aircraft/index.ts';
import { dip, type Paint } from '@kit/boat/paint.ts';

const BODY = new Body({
  top: [[-7.6, 1.9], [-6.8, 2.12], [-5.8, 2.36], [-4.9, 2.54], [-2.6, 2.86], [-0.8, 2.96], [2.6, 2.86], [6, 2.62]],
  bottom: [[-7.6, 1.78], [-6.8, 1.62], [-5.6, 1.46], [-3.4, 1.28], [0, 1.18], [3.4, 1.26], [6, 1.42]],
  half: [[-7.6, 0.05], [-6.8, 0.26], [-5.6, 0.45], [-4, 0.56], [-2.4, 0.74], [0, 0.98], [3, 0.95], [6, 0.63]],
  waist: [[-7.6, 0.5], [-3, 0.45], [6, 0.5]], upper: [[-7.6, 2], [-3, 2.1], [1, 2.3], [6, 2]], lower: [[-7.6, 2], [-2, 3.2], [3, 2.8], [6, 2]], noseCap: 0.12,
});
const GLASS = new Body({
  top: [[-5.45, 2.4], [-4.9, 2.78], [-4.2, 3.16], [-3.5, 3.32], [-2.8, 3.26], [-1.9, 2.98], [-1.4, 2.84]], bottom: [[-5.45, 2.2], [-1.4, 2.5]],
  half: [[-5.45, 0.18], [-4.7, 0.39], [-3.6, 0.45], [-2.5, 0.38], [-1.4, 0.14]], waist: 0.36, noseCap: 0.3, tailCap: 0.2,
});
/** Boxy intake on the flank with a slanted mouth, around its own middle. */
const DUCT = new Body({ top: [[-3.2, 0.56], [-1.6, 0.6], [1.2, 0.46], [4.2, 0.08]], bottom: [[-3.2, -0.48], [-1.6, -0.52], [1.2, -0.42], [4.2, -0.12]], half: [[-3.2, 0.4], [-1.6, 0.46], [1.2, 0.36], [4.2, 0.06]], upper: 5, lower: 5 });
const DELTA = new Wing({ ribs: [{ at: [0.6, 2.02, -1.75], chord: 6.55, thick: 0.035 }, { at: [1.3, 2.0, -0.85], chord: 5.6, thick: 0.042 }, { at: [4.15, 1.93, 3.05], chord: 1.55, thick: 0.045 }] });
const CANARD = new Wing({ ribs: [{ at: [0.62, 2.62, -3.1], chord: 1.72, thick: 0.045 }, { at: [2.1, 2.72, -1.95], chord: 0.62, thick: 0.045 }], tip: 0.04 });
const FIN = new Wing({ ribs: [{ at: [0, 2.72, 0.7], chord: 5.2, thick: 0.025 }, { at: [0, 3.05, 2.15], chord: 3.6, thick: 0.045 }, { at: [0, 4.85, 4.15], chord: 1.55, thick: 0.045 }], tip: 0.05 });

export const WHEELS: readonly AircraftWheel[] = [
  { node: 'wheel.nose', at: [0, 0.27, -3.2], r: 0.27, w: 0.15, steer: true }, { node: 'wheel.left', at: [-1.3, 0.38, 1.35], r: 0.38, w: 0.23 }, { node: 'wheel.right', at: [1.3, 0.38, 1.35], r: 0.38, w: 0.23 },
];
const SEAT: Vec3 = [0, 2.2, -3.5];
export const SEATS: readonly SeatDef[] = [{ id: 'driver', role: 'driver', position: SEAT, entry: [-1.6, 0, -3.8], pose: 'sit-drive' }];
const MOUTH = 6.95;

export interface JetLook { upper: Paint; shade: Paint; lower: Paint; mark: Paint; ink: Paint; number: string }

export function jetFighter(b: ModelBuilderApi, o: JetLook): void {
  const { upper, shade, lower, mark, ink } = o;
  fuselage(b, BODY, {
    paint: upper, step: b.lod === 2 ? 0.35 : 0.2, seams: [-6.5, -2.1, 1.1, 3.4, 5.1], holes: [{ outline: cockpitHole(-4.85, -2.2, 0.35) }],
    zones: [
      // Pale belly with a soft wavy edge, darker cloud on the back.
      { broad: true, paint: lower, outline: [[-7.45, 1.74], [-5.6, 1.72], [-3.5, 1.62], [-1.6, 1.66], [0.6, 1.56], [3, 1.62], [5, 1.72], [5, 0, 'bottom'], [-7.45, 0, 'bottom']] },
      { paint: shade, outline: [[-1.3, 0, 'top'], [-1.2, 0.5, 'top'], [-0.4, 2.3], [0.9, 2.2], [1.7, 0.6, 'top'], [2.2, 0, 'top']] },
      ringZone(BODY, -7.59, -6.5, ink), { outline: [[-6.5, 0, 'top'], [-6.4, 0.22, 'top'], [-4.9, 0.36, 'top'], [-4.9, 0, 'top']], paint: ink },
      belt([[-6.3, 1.94], [-2.75, 2.02]], [[-6.3, 2.0], [-2.75, 2.16]], mark), ringZone(BODY, 5.1, 5.96, 'steel#6f6a65'),
    ],
  });
  cockpit(b, ink);
  bothSides((side, n) => {
    const name = side > 0 ? 'right' : 'left';
    b.at(side * 0.98, 1.9, 0, (c) => onSide(c, side, (d) => intake(d, upper, ink)));
    wing(b, DELTA, {
      paint: upper, flaps: [{ name: `flap.${n}`, span: [0.55, 1.95], hinge: 0.87 }, { name: `aileron.${n}`, span: [2.0, 3.45], hinge: 0.78 }],
      zones: [{ span: [0, 9], paint: lower, face: 'bottom' }, { span: [3.05, 9], paint: mark, face: 'top' }, ...(b.lod < 2 ? [{ span: [1.4, 2.3] as Vec2, chord: [0.2, 0.62] as Vec2, paint: shade, face: 'top' as const }, { span: [2.93, 3.0] as Vec2, paint: ink, face: 'top' as const }] : [])], seams: [0.72, 2.4],
    }, side);
    canard(b, side, name, upper, mark);
    // Launch rail on the wing tip, empty: only the smoke tank of the display team.
    b.at(side * 4.2, 1.93, 3.0, (c) => {
      dip(c, ink);
      turned(c, [[0, -1.5], [0.05, -1.25], [0.085, -0.8], [0.09, 1.2], [0.06, 1.7], [0, 1.75]], { segments: 10 });
    });
    if (b.lod < 2) foldingGear(b, { name: `gear.${name}`, top: [side * 1.0, 1.4, 1.1], wheels: [WHEELS[side > 0 ? 2 : 1]!], r: 0.08, door: { paint: lower, w: 0.42, h: 0.55 } });
    // Air brake edge and the bay lines beside the nozzle.
    if (b.detail) strut(dip(b, ink), [side * 0.66, 2.55, 3.7], [side * 0.6, 2.5, 5.0], 0.03, 0.02, { segments: 4 });
    skinText(b, finPlace(FIN, side, 0.62, 0.44), o.number, 0.5, { paint: ink, weight: 0.2 });
    emblem(b, finPlace(FIN, side, 1.62, 0.36), 'tulip', 0.62, mark === 'paint' ? 'metal-painted#f1efe8' : mark);
    emblem(b, flankPlace(BODY, side, -5.75, 2.02), 'gull', 0.34, 'metal-painted#f1efe8');
    skinText(b, flankPlace(BODY, side, -3.9, 1.74), 'BORA', 0.16, { paint: ink, weight: 0.2, slant: 0.2 });
  });
  wing(b, FIN, { paint: upper, flaps: [{ name: 'rudder', span: [0.5, 1.98], hinge: 0.8 }], zones: [{ span: [1.3, 9], chord: [0, 1], paint: mark }, { span: [1.2, 1.26], paint: ink }] });
  if (b.lod < 2) foldingGear(b, { name: 'gear.nose', top: [0, 1.5, -3.05], wheels: [WHEELS[0]!], r: 0.062, door: { paint: lower, w: 0.3, h: 0.5 } });
  engine(b);

  navigationLights(b, [4.3, 1.95, 2.0], [0, 4.55, 5.75], 0.03);
  flashLights(b, [0, 2.98, 0.2], [], 0.04);
  landingLight(b, [0, 0.98, -3.32], 0.07);
  b.anchor('seat.driver', SEAT).anchor('exhaust', [0, 2.02, MOUTH + 0.2]).anchor('smoke.left', [-4.2, 1.93, 4.8]).anchor('smoke.right', [4.2, 1.93, 4.8]);
  b.collideBox(1.1, 1.5, 5, { y: 1.4, z: -4.9 }).collideBox(2.6, 1.6, 7, { y: 1.22, z: 0.8 }).collideBox(1.3, 1.3, 2.8, { y: 1.36, z: 5.5 }).collideBox(8.4, 0.14, 3, { y: 1.9, z: 2.9 }).collideBox(4.2, 0.1, 1.3, { y: 2.62, z: -2.1 }).collideBox(0.14, 2.1, 2.6, { y: 2.8, z: 4.2 });
}

/** All-moving foreplane. The game lowers trailing edges when the nose goes down; in front of the wing it has to be the other way round, so the node looks backwards. */
function canard(b: ModelBuilderApi, side: Side, name: string, paint: Paint, mark: Paint): void {
  const draw = (c: ModelBuilderApi): void => wing(c, CANARD, { paint, root: true, zones: [{ span: [1.12, 9], paint: mark }] }, side);
  if (!b.detail) return draw(b);
  const [x, y, z] = [side * 0.62, 2.62, -2.2];
  b.at({ x, y, z, ry: Math.PI }, (c) => c.node(`elevator.${name}`, [0, 0, 0], (d) => d.at({ ry: Math.PI }, (e) => e.at(-x, -y, -z, draw))));
}

/** Nozzle with two flames: `prop.blur` is the short one the game shows while the engine runs, `nozzle.flame` the long one of the afterburner. */
function engine(b: ModelBuilderApi): void {
  const r = 0.62;
  jetNozzle(b, 'nozzle', [0, 2.02, 5.96], { r, length: MOUTH - 5.96, petals: 18 });
  if (!b.detail) return;
  b.node('prop', [0, 2.02, 6.12], (c) => {
    dip(c, 'metal-painted#4a3f38');
    turned(c, [[0, 0], [r * 0.2, 0.02], [r * 0.12, 0.2], [0, 0.26]], { segments: 10 });
    for (let i = 0; i < 9; i++) c.at({ rz: (i / 9) * Math.PI * 2 }, (d) => d.box(0.05, r * 0.62, 0.02, { y: r * 0.1, ry: 0.6 }));
  });
  hidden(b, 'prop.blur', [0, 2.02, 6.3], (c) => {
    // Shock diamonds: a bright string of beads inside a thin veil.
    const beads: Vec2[] = [[0, 0]];
    for (let i = 0; i < 5; i++) beads.push([r * (0.42 - i * 0.07), 0.32 + i * 0.5], [r * (0.13 - i * 0.02), 0.6 + i * 0.5]);
    c.mat('led-amber', '#ffc07a');
    turned(c, [...beads, [0, 2.95]], { segments: 12, open: true });
    c.mat('glass', '#ff7a2a');
    turned(c, [[r * 0.6, 0], [r * 0.68, 0.6], [r * 0.5, 1.7], [r * 0.24, 2.8], [0, 3.6]], { segments: 14, open: true });
    c.mat('led-blue', '#9db8ff');
    turned(c, [[r * 0.6, 0.02], [r * 0.64, 0.2], [r * 0.655, 0.42]], { segments: 14, open: true });
  });
}

function cockpit(b: ModelBuilderApi, ink: Paint): void {
  cockpitTub(b, { z: [-4.9, -2.15], half: [0.33, 0.37], y: [1.76, 2.62], paint: 'metal-painted#474e53' });
  const shell = (c: ModelBuilderApi): void => canopy(c, GLASS, { sill: [2.52, 2.84], bows: [-4.55], frame: ink, glass: 'glass#5a5236' });
  if (b.detail) hinged(b, 'canopy', [0, 2.84, -1.45], 'x', [1, 0, 0], shell);
  else return shell(b);
  ejectionSeat(b, SEAT);
  b.at(0, 2.27, -4.34, (c) => instrumentPanel(c, { w: 0.64, h: 0.34, pilot: 0, style: 'glass', paint: 'plastic#2b2f33' }));
  // Head-up display: a pane on two posts.
  b.at({ y: 2.7, z: -4.44, rx: -0.5 }, (c) => {
    c.mat('glass').box(0.2, 0.2, 0.006);
    dip(c, 'iron-black').box(0.014, 0.12, 0.02, { x: 0.105 }).box(0.014, 0.12, 0.02, { x: -0.105 });
  });
  stick(b, 'stick', [0.29, 2.28, -3.86], 0.2);
  for (const s of [-1, 1]) dip(b, 'plastic#2b2f33').box(0.14, 0.5, 1.0, { x: s * 0.3, y: 1.78, z: -3.65, bevel: 0.02 });
  dip(b, 'plastic#16181a').box(0.05, 0.1, 0.12, { x: -0.29, y: 2.28, z: -3.8, bevel: 0.015 });
  strut(dip(b, 'steel'), [0, 1.85, -7.58], [0, 1.83, -8.5], 0.03, 0.03, { taper: 0.4, segments: 6 });
  pitot(b, [0.36, 1.74, -5.9], 0.18);
  // Refuelling probe folded along the right side of the nose.
  strut(dip(b, ink), [0.42, 2.34, -4.9], [0.3, 2.22, -5.9], 0.05, 0.05, { taper: 0.6, segments: 8 });
}

/** Boxy intake: the upper lip reaches further forward, behind it the duct goes on into the dark. */
function intake(b: ModelBuilderApi, paint: Paint, lip: Paint): void {
  const n = 12, mouth = Array.from({ length: 2 * n }, (_, i): Vec2 => {
    const k = i <= n ? i : 2 * n - i, p = DUCT.at(-3.2, -DUCT.crown + (2 * DUCT.crown * k) / n);
    return [i <= n ? p[0] : -p[0], p[1]];
  });
  /** Band between two rings of the mouth, given by scale and place; looks inwards or forwards. */
  const band = (c: ModelBuilderApi, [k0, z0]: Vec2, [k1, z1]: Vec2): void => mouth.forEach(([x, y], i) => {
    const [p, q] = mouth[(i + 1) % mouth.length]!;
    c.quad([p * k0, q * k0, z0], [x * k0, y * k0, z0], [x * k1, y * k1, z1], [p * k1, q * k1, z1]);
  });
  if (!b.detail) {
    fuselage(b, DUCT, { paint, step: 0.4 });
    return void b.mat('black').polygon(mouth.map(([x, y]): Vec3 => [x, y, -3.2]).reverse());
  }
  b.warp((x, y, z) => [x, y, z - y * 0.62 * Math.min(1, Math.max(0, (-1.4 - z) / 1.6))], (c) => {
    fuselage(c, DUCT, { paint, step: 0.24, zones: [ringZone(DUCT, -3.18, -3.02, lip)] });
    band(dip(c, lip), [1, -3.2], [0.9, -3.22]);
    band(dip(c, 'metal-painted#8b959c').ao(0.55), [0.9, -3.22], [0.82, -2.6]);
    band(dip(c, 'metal-painted#4a5157').ao(0.3), [0.82, -2.6], [0.72, -1.7]);
    c.ao(1).mat('black').polygon(mouth.map(([x, y]): Vec3 => [x * 0.72, y * 0.72, -1.7]).reverse());
    // Splitter plate that keeps the slow air of the nose out.
    dip(c, lip).box(0.03, 1.0, 0.7, { x: -0.38, y: -0.47, z: -3.35, bevel: 0.01 });
  });
}
