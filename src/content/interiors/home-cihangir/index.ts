import type { InteriorDef, ModelBuilderApi } from '@contracts';
import '@contracts/ext/interiors.ts';
import { E, furniture, HEIGHT, N, plan, S, W } from './plan.ts';

const PI = Math.PI;

/** Tiles that only one side of a wall shows. */
function tiles(b: ModelBuilderApi): void {
  const h = 1.45, wall = (x: number, z: number, w: number, ry: number, height = h): void => void b.at({ x, z, ry }, (c) => {
    c.mat('tile-white', '#e9efec').box(w, height, 0.012, { z: -0.006 }).mat('tile-white', '#3e7f86').box(w, 0.05, 0.018, { y: height, z: -0.009 });
  });
  // Bathroom: all round, with a band in turquoise.
  wall((W - 2.3) / 2, S, 3.4, 0, 1.9);
  wall((W - 2.3) / 2, 0.12, 3.4, PI, 1.9);
  wall(W, S / 2, S, -PI / 2, 1.9);
  // Kitchen: behind the worktops, with a field of İznik over the stove.
  wall(E, -2.4, 4.4, PI / 2, 1.42);
  b.at({ x: E - 0.012, y: 0.92, z: -2.36, ry: PI / 2 }, (c) => c.mat('iznik').box(0.62, 0.52, 0.012, { z: -0.006 }));
}

export default {
  id: 'home-cihangir',
  name: { tr: 'Cihangir’deki ev', en: 'The flat in Cihangir' },
  size: { x: 11.6, y: 3.6, z: 10.4 },
  spawn: { position: [0.55, 0.02, 1.55], yaw: 0.12 },
  view: { scene: 'bosphorus', height: 62, headingDeg: 112 },
  door: { at: [41.03205, 28.98395], headingDeg: 110 },
  stock: { 'menemen-mix': 1, 'borek-tray': 2, 'karniyarik-raw': 1, lentils: 1, 'cake-batter': 1, 'sucuk-eggs-raw': 1, ayran: 2, 'white-cheese': 1, olives: 1 },
  plan,
  furniture,

  build(b) {
    tiles(b);
    b.at(0.1, HEIGHT, -2.4, (c) => c.mat('white', '#efe9dc').at({ rx: PI }, (k) => k.lathe([[0.45, 0], [0.43, 0.02], [0.38, 0.012], [0.35, 0.03], [0.17, 0.015], [0.14, 0.036], [0, 0.03]], { segments: 40 }).ring(18, 0.265, (p) => p.sphere(0.042, { y: 0.008, squash: 0.45, segments: 8 }))));
    // Railing of the balcony: cast iron with a wooden top.
    b.balustrade([[2.65, -0.02, N - 0.32], [2.65, -0.02, -5.65], [4.45, -0.02, -5.65], [4.45, -0.02, N - 0.32]], { style: 'bars', h: 1, step: 0.11 });
    for (const [x, z, w, d] of [[2.65, -5.2, 0.06, 1], [4.45, -5.2, 0.06, 1], [3.55, -5.65, 1.9, 0.06]] as const) b.collideBox(w, 1.05, d, { x, z });
    // Washing line with three pegs and a tea towel.
    b.mat('white').cable([2.65, 1.7, -5.3], [4.45, 1.7, -5.3], 0.06, 0.003).mat('fabric', '#d9e4e2').box(0.4, 0.5, 0.008, { x: 4.1, y: 1.15, z: -5.3 });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0.6, 0, S - 0.02);
    f('balcony-door', 3.5, 0, N - 0.18, PI);
    f('cooker', E - 0.03, 0, -2.36, PI / 2);
    f('sink', E - 0.02, 0, -3.16, PI / 2);
    f('fridge', E - 0.02, 0, -0.84, PI / 2);
    f('bin', 2.52, 0, -0.75, -PI / 2);
    f('table', 4.5, 0.762, 1.2);
    f('seat.1', 4.18, 0.48, 0.6, PI);
    f('seat.2', 4.85, 0.48, 0.6, PI);
    f('seat.3', 4.2, 0.48, 1.8, 0.12);
    f('seat.4', 4.86, 0.48, 1.82, -0.2);
    f('seat.sofa1', -1.72, 0.5, -2.95, -PI / 2);
    f('seat.sofa2', -1.72, 0.5, -1.98, -PI / 2);
    f('seat.divan', 0.6, 0.47, -5.02, PI);
    f('television', 2.46, 0, -2.45, PI / 2);
    f('radio', -1.62, 0.823, -0.1);
    f('cat', -0.35, 0.47, -5.05, 2.4);
    f('bed', W + 0.05, 0.52, -2.45, -PI / 2);
    f('wardrobe', -4.35, 0, -0.03);
    f('mirror', 1.85, 0, S - 0.02);
    f('shower', W + 0.02, 0, 1.15, -PI / 2);
    f('basin', -3.45, 0, 0.13, PI);
    f('toilet', -4.05, 0, S - 0.02);

    f('lamp-ceiling.salon', 0.1, HEIGHT - 0.03, -2.4);
    f('lamp-floor.salon', 1.9, 0, -3.3, PI / 2);
    f('lamp-table.salon', -1.25, 0.823, -0.25);
    f('lamp-ceiling.hall', 0.1, HEIGHT, 1.1);
    f('lamp-ceiling.kitchen', 4.5, HEIGHT - 0.25, 1.2);
    f('lamp-wall.kitchen', E - 0.36, 1.78, -2.36, PI / 2);
    f('lamp-ceiling.bedroom', -4, HEIGHT, -2.3);
    f('lamp-table.bedroom', W + 0.24, 0.553, -3.58);
    f('lamp-wall.bath', -3.45, 2.05, 0.13, PI);
    f('switch.salon', 1.33, 1.15, 0.0);
    f('switch.hall', -0.1, 1.15, S - 0.02);
    f('switch.kitchen', 2.63, 1.15, 0.45, -PI / 2);
    f('switch.bedroom', -2.43, 1.15, -1.4, PI / 2);
    f('switch.bath', -2.29, 1.15, 0.55, -PI / 2);
    f('daylight.salon', 0.1, 1.7, -4.7);
    f('daylight.kitchen', 3.5, 1.6, -4.2);
    f('daylight.bedroom', -4, 1.7, -4.2);
  },
  interactables: () => [],
} satisfies InteriorDef;
