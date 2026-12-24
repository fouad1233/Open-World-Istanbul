import type { ModelBuilderApi } from '@contracts';
import { dip, hull, hullForm, PALETTE, tug } from '@kit/boat/index.ts';

const RED = '#c8421f';
/** Floor of the wheelhouse of the kit tug. */
export const HELM: [number, number, number] = [0, 6.2, -4.8];

const MOVES = ['radar', 'propeller'];

/** Instances and fixed nodes of the kit become plain geometry: a vehicle may only use six draw calls. */
function merged(b: ModelBuilderApi, draw: () => void): void {
  const { instances, node } = b;
  b.instances = (places, fn) => {
    for (const p of places) b.at(p, fn);
    return b;
  };
  b.node = (name, pivot, fn) => (MOVES.includes(name) ? node.call(b, name, pivot, fn) : b.at({ x: pivot[0], y: pivot[1], z: pivot[2] }, fn));
  draw();
  Object.assign(b, { instances, node });
}

/** Fire monitors, beacons, coiled hawsers and the towing hook. */
function extras(b: ModelBuilderApi): void {
  b.mirrorX((m) => {
    m.at({ x: 2.1, y: 6.15, z: -2.4 }, (t) => {
      dip(t, RED).cylinder(0.2, 0.7, { segments: 8 }).tube([[0, 0.6, 0], [0, 1.05, -0.15], [0.2, 1.2, -0.9]], 0.12, { segments: 8 });
      dip(t, '#c9a23c').tube([[0.2, 1.2, -0.9], [0.27, 1.24, -1.2]], 0.09, { segments: 8 });
    });
    m.mat('led-amber').cylinder(0.11, 0.18, { x: 1.4, y: 8.95, z: -5.8, segments: 8 });
  });
  dip(b, 'fabric#c8b184');
  for (const [x, z] of [[-2.6, 7.4], [2.7, 9.6], [-1.8, -10]] as const) for (let i = 0; i < 4; i++) b.torus(0.55 - i * 0.07, 0.07, { x, y: (z < 0 ? 2.05 : 1.1) + i * 0.1, z, segments: 14 });
  dip(b, '#2a2c30').box(0.5, 1.1, 0.5, { y: 1, z: 7.4 }).tube([[0, 2, 7.4], [0, 2.25, 7.9], [0, 1.85, 8.05]], 0.11, { segments: 8 });
  // The hawser runs aft to the stern.
  dip(b, 'fabric#c8b184').tube([[0, 2.05, 7.95], [0.3, 1.25, 10], [0.2, 1.2, 12.6]], 0.07, { segments: 6 });
}

function silhouette(b: ModelBuilderApi): void {
  const form = hullForm({ length: 28, beam: 9.6, draft: 3.4, freeboard: 1.7, bowRise: 1.5, sternRise: 0.1, sheerBow: 0.55, entry: 0.34, bowShape: 0.5, rake: 3, stem: 0.8, stern: 'cruiser', sternShape: 0.34, sternRake: 1.4, run: 0.26, transomFoot: 0.1, fullness: 4, flare: 0.2 });
  hull(b, form, { side: '#1b1d21', bottom: PALETTE.antifouling });
  dip(b, PALETTE.cream).box(6, 2.6, 11, { y: 1, z: -3, skip: 'b' }).box(5, 2.3, 6.4, { y: 3.6, z: -4.4, skip: 'b' }).box(4, 2.6, 3.6, { y: 5.9, z: -4.8, skip: 'b' });
  dip(b, 'window').box(4.05, 1.2, 3.65, { y: 6.8, z: -4.8, skip: 'tb' });
  b.mirrorX((m) => dip(m, RED).box(0.9, 3.6, 1.7, { x: 1.9, y: 3.6, z: 0.9 }));
  dip(b, PALETTE.white).cylinder(0.14, 5, { y: 8.5, z: -4.5, segments: 4, caps: false });
}

export function drawTug(b: ModelBuilderApi, far = false): void {
  b.node('body', [0, 0, 0], (m) => {
    if (far) return silhouette(m);
    merged(m, () => {
      tug(m, { name: 'PEHLİVAN' });
      if (m.lod === 0) extras(m);
    });
  });
}
