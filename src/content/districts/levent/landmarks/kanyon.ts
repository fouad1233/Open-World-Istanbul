import type { LandmarkBuilder, Vec2, Vec3 } from '@contracts';
import { FACADES, rectPlan, tower } from '@kit/towers/index.ts';

/** Kanyon: an open-air mall. Two banks of terraces bend along a winding street, an egg-shaped cinema stands in the middle and a
 *  curved residence block rises behind. Origin: middle of the street, −Z north, the street runs east–west. */
const HALF = 105, STEP = 14, LEVEL = 4.6, LEVELS = 5;
const bend = (x: number): number => 17 * Math.sin((x + 30) / 62);

/** Strip between two distances from the middle of the street (negative = north), as an outline. */
function strip(from: number, to: number, half = HALF): Vec2[] {
  const xs = Array.from({ length: Math.round((2 * half) / STEP) + 1 }, (_, i) => -half + (i * 2 * half) / Math.round((2 * half) / STEP));
  return [...xs.map((x): Vec2 => [x, bend(x) + from]), ...xs.reverse().map((x): Vec2 => [x, bend(x) + to])];
}

export default {
  build(b) {
    const far = b.lod > 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < LEVELS; i++) {
        const near = 8 + i * 2.2, back = 34, y = i * LEVEL, half = HALF - i * 4;
        if (far && i !== 0) continue;
        if (far) {
          b.mat('curtain-wall', '#a9aca6').extrude(strip(side * 12, side * 34, HALF - 8), LEVELS * LEVEL);
          continue;
        }
        b.mat('curtain-wall', i ? '#8aa0a8' : '#d8b98a').extrude(strip(side * (near + 1.4), side * back, half - 1), LEVEL - 0.7, { y });
        b.mat('stucco-white', '#e9e4d9').extrude(strip(side * near, side * (back + 0.6), half), 0.7, { y: y + LEVEL - 0.7 });
        b.mat('plaster', '#a8713f').extrude(strip(side * (near + 0.25), side * (near + 1.5), half - 0.5), 0.12, { y: y + LEVEL - 0.82 });
        const edge = strip(side * (near + 0.15), side * (near + 0.3), half - 1);
        b.balustrade(edge.slice(0, edge.length / 2).map(([x, z]): Vec3 => [x, y + LEVEL, z]), { style: 'glass' });
        if (i === 0) b.mat('glass-lit').extrude(strip(side * (near + 1.3), side * (near + 1.4), half - 2), 2.6, { y: 0.4 });
      }
      // The north side ends before Ecza Sokağı cuts its western corner.
      b.collideBox(side < 0 ? 153 : 2 * HALF - 40, LEVELS * LEVEL, 16, { x: side < 0 ? 8.5 : 0, z: side * 25 });
    }
    // The cinema: a ribbed egg on a short neck.
    b.at(28, 0, bend(28) - 22, (c) => {
      c.mat('metal-painted', '#c5c9cc').cylinder(6, 9, { segments: 16 });
      c.lathe([[6, 8], [12, 13], [14, 20], [12.5, 27], [8, 32], [0.2, 34.5]], { segments: b.lod === 2 ? 8 : far ? 14 : 28 });
      if (c.detail) for (const [r, y] of [[12.1, 13], [14.1, 20], [12.6, 27], [8.1, 32]] as const) c.mat('iron-black').torus(r, 0.12, { y, segments: 28 });
    });
    // Residence: a slab of balconies behind the north terraces, along this side of Ecza Sokağı.
    for (let k = -2; k <= 2; k++) {
      b.at({ x: k * 27 - 12, z: -33.5 - k * 3.6, ry: 0.133 }, (c) => {
        if (c.lod) c.mat('curtain-wall', '#c9c6bd').box(27, 66, 13);
        else tower(c, { plan: rectPlan(27, 13), floors: 16, floorHeight: 3.5, facade: FACADES.residence, lobby: { h: 6 }, crown: 'flat' });
      });
    }
    if (!b.detail) return;
    // Street furniture of the canyon: red sunshades, young trees, strings of light at night.
    for (let x = -88; x <= 88; x += 16) {
      const z = bend(x);
      b.mat('iron-black').cylinder(0.06, 2.6, { x, z: z - 3 });
      b.mat('paint', '#b4312b').cone(1.7, 0.7, { x, y: 2.5, z: z - 3, segments: 10 });
      b.mat('bark').cylinder(0.14, 3, { x: x + 8, z: z + 3.5 });
      b.mat('leaves', '#6f8f4a').sphere(1.6, { x: x + 8, y: 2.6, z: z + 3.5, segments: 8 });
      b.anchor(`sit.${(x + 88) / 16 + 1}`, [x + 1.4, 0.45, z - 3], 0);
    }
    for (const x of [-60, 0, 60]) b.light([x, 4, bend(x)], { color: '#ffc98a', intensity: 90, range: 24, when: 'night' });
    b.sign('KANYON', 16, 2.4, { x: HALF + 0.2, y: 14, z: bend(HALF) - 17, ry: -Math.PI / 2, background: '#26272a', color: '#f4efe6', glow: 1 });
    b.anchor('photo.1', [-70, 0, bend(-70)], -Math.PI / 2).anchor('door.main', [HALF - 4, 0, bend(HALF)], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
