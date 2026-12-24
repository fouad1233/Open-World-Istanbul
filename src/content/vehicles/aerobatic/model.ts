/** Single-seat unlimited aerobatic aeroplane with a sunburst on its wings. Drawn level, then set on its tail wheel. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  across, aircraftSeat, belt, Body, bothSides, canopy, checkers, coat, cockpitHole, cockpitTub, exhaustPipe, flankPlace, fuselage, gridOf, instrumentPanel, navigationLights, onFlank, onSide, onSkin,
  pedals, propeller, registration, ringZone, skinText, springGear, stick, strut, tailWheel, TailStance, Wing, wing, type AircraftWheel, type WingZone, type Zone,
} from '@kit/aircraft/index.ts';
import { dip, type Paint } from '@kit/boat/paint.ts';
import { clamp, densify } from '@kit/vehicle/curve.ts';
import { cutRegion } from '@kit/vehicle/region.ts';
import { skin } from '@kit/vehicle/surface.ts';

const BODY = new Body({
  top: [[-2.55, 1.42], [-2.2, 1.52], [-1.4, 1.58], [-0.3, 1.62], [1.4, 1.58], [2.5, 1.4], [3.5, 1.28]],
  bottom: [[-2.55, 0.94], [-2.2, 0.8], [-1.4, 0.68], [-0.1, 0.66], [1.3, 0.8], [3.5, 1.1]],
  half: [[-2.55, 0.33], [-2.1, 0.41], [-1.2, 0.39], [0.2, 0.36], [1.6, 0.24], [3.5, 0.045]],
  upper: [[-2.55, 2.5], [0, 2.7], [2, 2]], lower: [[-2.55, 2.5], [0, 3.2], [2, 2.4]], noseCap: 0.2,
});
const GLASS = new Body({
  top: [[-0.72, 1.6], [-0.4, 1.8], [0.05, 2.02], [0.55, 2.1], [1.1, 2.0], [1.75, 1.66], [2.0, 1.5]], bottom: [[-0.72, 1.35], [2.0, 1.2]],
  half: [[-0.72, 0.18], [-0.35, 0.29], [0.3, 0.33], [1.0, 0.28], [2.0, 0.09]], waist: 0.3, noseCap: 0.28, tailCap: 0.2,
});
const HINGE = 0.7, TIP = 3.72;
const WING = new Wing({ ribs: [{ at: [0, 1.06, -1.12], chord: 1.72, thick: 0.15 }, { at: [TIP - 0.05, 1.06, -0.78], chord: 0.82, thick: 0.13 }], tip: 0.05 });
const PLANE = new Wing({ ribs: [{ at: [0, 1.3, 2.52], chord: 1.0, thick: 0.08 }, { at: [1.5, 1.3, 2.78], chord: 0.64, thick: 0.08 }], tip: 0.04 });
const FIN = new Wing({ ribs: [{ at: [0, 1.22, 2.5], chord: 1.36, thick: 0.07 }, { at: [0, 2.5, 3.12], chord: 0.8, thick: 0.08 }], tip: 0.05 });
const MAIN: AircraftWheel = { node: 'wheel.main', at: [0.86, 0.19, -1.12], r: 0.19, w: 0.13 };
const TAIL: AircraftWheel = { node: 'wheel.tail', at: [0, 0.78, 3.38], r: 0.07, w: 0.045, steer: true };
const STANCE = new TailStance(MAIN, TAIL);

export const WHEELS: readonly AircraftWheel[] = [
  ...bothWheels(STANCE.wheel(MAIN)), STANCE.wheel(TAIL),
];
export const SEAT: Vec3 = STANCE.place([0, 1.12, 0.78]);

function bothWheels(w: AircraftWheel): AircraftWheel[] {
  return [{ ...w, node: `${w.node}.l`, at: across(-1, w.at) }, { ...w, node: `${w.node}.r` }];
}

/** Where the rays of the sun cross the hinge of the ailerons, metres from the middle: pairs of from and to. */
const RAYS: readonly Vec2[] = [[0.72, 0.98], [1.26, 1.62], [2.02, 2.5], [3.02, TIP]];

export function aerobatic(b: ModelBuilderApi, o: { base: Paint; ray: Paint; accent: Paint; number: string; registration: string }): void {
  const { base, ray, accent } = o;
  STANCE.draw(b, (c) => {
    const slash = (z: number, w: number, paint: Paint, back = 0.75): Zone => ({ outline: [[z, 0.66], [z + w, 0.66], [z + w + back, 1.56], [z + back, 1.56]], paint });
    fuselage(c, BODY, {
      paint: base, step: b.lod === 2 ? 0.3 : 0.1, holes: [{ outline: cockpitHole(-0.36, 1.5, 0.26) }], seams: [-1.62],
      zones: [ringZone(BODY, -2.54, -1.62, ray, 0.4), slash(-1.38, 0.1, accent, 0.4), slash(1.35, 0.32, ray), slash(1.82, 0.26, ray), slash(2.22, 0.2, ray), belt([[-1.1, 0.98], [1.7, 1.05]], [[-1.0, 1.02], [1.8, 1.08]], accent)],
    });
    cockpitTub(c, { z: [-0.46, 1.55], half: [0.28, 0.17], y: [0.86, 1.52], paint: 'metal-painted#3c4145' });
    canopy(c, GLASS, { sill: [1.62, 1.56], bows: [-0.18], frame: accent });
    aircraftSeat(c, [0, 1.12, 0.78], { kind: 'chair', paint: 'fabric#1f2226', legs: 0.22 });
    stick(c, 'stick', [0, 0.82, 0.36], 0.46);
    c.at(0, 1.3, 0.12, (d) => instrumentPanel(d, { w: 0.46, h: 0.26, pilot: 0, style: 'glass', hood: 0.1 }));
    pedals(c, 'pedals', [0, 0.83, -0.1]);

    propeller(c, 'prop', [0, 1.19, -2.64], { r: 1.0, blades: 3, chord: 0.2, spinner: [0.21, 0.5], spinnerPaint: ray, paint: 'metal-painted#24272a', tip: 'scimitar', tipPaint: 'metal-painted#f1efe8', pitch: [0.7, 0.3] });
    bothSides((side) => onSkin(c, onFlank(BODY, side, -2.5, 1.2), (d) => d.at({ rx: -Math.PI / 2, s: [1, 1, 0.55] }, (e) => e.mat('black').cylinder(0.1, 0.012, { segments: 14 }))));
    for (const s of [1, -1]) exhaustPipe(c, [[s * 0.17, 0.86, -2.0], [s * 0.19, 0.69, -1.9], [s * 0.19, 0.63, -1.55]], 0.045);

    /* wings: rays in front of the hinge, the same colours carried on over the ailerons */
    bothSides((side, n) => {
      const bands: WingZone[] = RAYS.map((r) => ({ span: r, chord: [HINGE, 1], paint: ray, face: 'top' }));
      wing(c, WING, { paint: base, flaps: [{ name: `aileron.${n}`, span: [0.5, TIP - 0.04], hinge: HINGE }], zones: c.lod === 2 ? [] : [...bands, ...checkers(1.1, TIP + 0.05, 7, 7, accent, 'bottom')] }, side);
      onSide(c, side, (d) => rays(d, ray, accent));
      if (c.detail) onSide(c, side, (d) => {
        // Spades: little plates under the ailerons that make them light.
        strut(dip(d, 'steel'), [2.1, 1.0, 0.0], [2.1, 0.84, -0.3], 0.02, 0.012, { segments: 5 });
        dip(d, ray).box(0.26, 0.012, 0.18, { x: 2.1, y: 0.83, z: -0.36, bevel: 0.004 });
        // Sighting frame that the pilot lines up with the horizon.
        dip(d, accent).tube([[TIP, 1.07, -0.62], [TIP + 0.02, 1.4, -0.4], [TIP + 0.02, 1.07, -0.18], [TIP + 0.02, 0.76, -0.4], [TIP, 1.04, -0.62]], 0.008, { segments: 5 });
      });
      wing(c, PLANE, { paint: base, flaps: [{ name: `elevator.${side > 0 ? 'right' : 'left'}`, span: [0.12, 1.48], hinge: 0.5 }], zones: c.lod === 2 ? [] : [{ span: [0.5, 0.7], paint: ray }, { span: [0.9, 1.12], paint: ray }, { span: [1.32, 2], paint: ray }] }, side);
      const place = flankPlace(BODY, side, 0.62, 1.16);
      skinText(c, place, o.number, 0.26, { paint: accent, weight: 0.22, slant: 0.2 });
    });
    wing(c, FIN, { paint: base, flaps: [{ name: 'rudder', span: [0.12, 1.26], hinge: 0.46 }], zones: (c.lod === 2 ? [] : [0.3, 0.62, 0.94]).map((u, i): WingZone => ({ span: [u, u + 0.14 + i * 0.03], paint: ray })) });
    if (c.lod < 2) springGear(c, { wheel: MAIN, belly: [0.2, 0.7, -1.08], paint: base, chord: 0.13, pants: ray });
    if (c.lod < 2) tailWheel(c, TAIL, [0, 1.12, 3.05]);
    registration(c, BODY, o.registration, 2.86, 1.16, 0.1, { paint: accent });
    navigationLights(c, [TIP + 0.02, 1.06, -0.55], null, 0.018);
    c.collideBox(0.8, 0.92, 6, { y: 0.68, z: 0.4 }).collideBox(0.6, 0.5, 2.2, { y: 1.55, z: 0.7 }).collideBox(7.5, 0.18, 1.3, { y: 0.97, z: -0.45 }).collideBox(3.1, 0.08, 0.9, { y: 1.26, z: 3 }).collideBox(0.1, 1.2, 0.9, { y: 1.3, z: 3.4 });
    c.anchor('smoke', [0.19, 0.6, -1.45]).anchor('seat.driver', [0, 1.12, 0.78]);
  });
}

/** Sunburst on the fixed part of the right wing: wedges that start at the nose of the root and end at the hinge. */
function rays(b: ModelBuilderApi, paint: Paint, edge: Paint): void {
  const from: Vec2 = [0.1, -1.45];
  const onHinge = (x: number): Vec2 => [x, WING.middle(x, HINGE)[2] + 0.02];
  const lay = (corners: Vec2[], ink: Paint, k: number): void => {
    const region = densify(corners, b.lod === 2 ? 0.8 : 0.12).map(([x, z]): Vec2 => {
      const u = clamp(x, 0.05, WING.span - 0.002);
      return [u, WING.v(clamp((z - WING.middle(u, 0)[2]) / WING.chord(u), 0.002, HINGE - 0.012))];
    });
    skin(dip(b, ink), WING, cutRegion(region, []), { step: gridOf(b, 0.1), offset: coat(b, 0.004) * k });
  };
  RAYS.forEach(([x0, x1], i) => {
    const last = i === RAYS.length - 1;
    // The last ray runs out over the tip.
    if (b.lod === 0) lay([from, onHinge(x0 - 0.06), onHinge(x0)], edge, 1);
    lay(last ? [from, onHinge(x0), onHinge(x1), [x1, WING.middle(x1, 0)[2] + 0.28]] : [from, onHinge(x0), onHinge(x1)], paint, 1.4);
  });
}
