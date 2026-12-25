import type { ModelBuilderApi, Vec3 } from '@contracts';
import { dip, gulet, hull, hullForm, PALETTE, sandal, tyreFender } from '@kit/boat/index.ts';

/** Nodes of the kit boats that stay movable; the others merge into the hull, a vehicle may only use six draw calls. */
const MOVES = ['wheel', 'propeller'];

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

/** What the crew hangs on the boat: the tender on its davits, fenders, a ladder, lanterns. */
function extras(b: ModelBuilderApi): void {
  dip(b, PALETTE.steel).mirrorX((m) => {
    m.tube([[1.5, 1.6, 11.3], [1.5, 3.1, 11.9], [1.5, 3.05, 13.3]], 0.07, { segments: 6 });
    m.tube([[1.5, 3.05, 13.2], [1.5, 1.95, 13.2]], 0.012, { segments: 3 });
  });
  b.at({ y: 1.5, z: 13.2, ry: Math.PI / 2 }, (m) => sandal(m, { length: 3.6, side: 'wood-painted#f3eede', stripe: 'wood-painted#1f5f8b', oars: false, motor: true }));
  for (const z of [-4, 1, 6]) b.mirrorX((m) => m.at({ x: 3.4, y: 0.9, z, ry: -Math.PI / 2 }, (t) => tyreFender(t, { r: 0.32, rope: 0.7 })));
  // Boarding ladder and brass lanterns.
  dip(b, PALETTE.steel);
  for (const x of [-3.4, -3.62]) b.tube([[x, 0, 3.4], [x, 2.3, 3.4]], 0.03, { segments: 4 }).tube([[x, 0, 2.9], [x, 2.3, 2.9]], 0.03, { segments: 4 });
  for (let i = 0; i < 6; i++) b.box(0.26, 0.04, 0.5, { x: -3.5, y: 0.2 + i * 0.3, z: 3.15 });
  b.mirrorX((m) => m.mat('gold').cylinder(0.11, 0.05, { x: 1.9, y: 3.25, z: 7.1, segments: 8 }).mat('led-amber').cylinder(0.08, 0.2, { x: 1.9, y: 3.05, z: 7.1, segments: 8 }));
  b.light([0, 3, 7], { color: '#ffc27a', intensity: 20, range: 9 });
}

/** The gulet from 500 m on: hull, house and two bare masts with their furled sails. */
function silhouette(b: ModelBuilderApi): void {
  const form = hullForm({ length: 24, beam: 6.6, draft: 2.2, freeboard: 1.35, bowRise: 1.5, sternRise: 0.75, sheerBow: 0.6, sheerStern: 0.5, entry: 0.48, bowShape: 0.8, rake: 5.2, stem: 0.75, stern: 'cruiser', sternShape: 0.36, sternRake: 1.6, run: 0.4, transomFoot: 0.25, fullness: 2.5, flare: 0.35 });
  hull(b, form, { side: 'wood-dark#9a5c30', bottom: PALETTE.antifouling });
  dip(b, 'wood-dark#9a5c30').box(3.7, 1.9, 6.4, { y: 0.8, z: 1.4, skip: 'b' });
  for (const [z, h] of [[-2.9, 15], [5.2, 12.5]] as const) {
    dip(b, PALETTE.varnish).cylinder(0.16, h, { top: 0.08, y: 0.8, z, segments: 4, caps: false });
    dip(b, 'canvas-awning#efe8d6').box(0.35, 0.35, 5.5, { y: 3.7, z: z + 3 });
  }
  dip(b, 'canvas-awning#f0ead9').box(4.6, 0.12, 5, { y: 3.9, z: 8.5 });
  const tip: Vec3 = [0, 3.6, -15];
  dip(b, PALETTE.varnish).tube([[0, 2.75, -10.4], tip], 0.12, { segments: 3 });
}

export function drawGulet(b: ModelBuilderApi, far = false): void {
  b.node('body', [0, 0, 0], (m) => {
    if (far) return silhouette(m);
    merged(m, () => {
      gulet(m, { name: 'AYIŞIĞI' });
      if (m.lod === 0) extras(m);
    });
  });
}
