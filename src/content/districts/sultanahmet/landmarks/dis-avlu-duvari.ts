import type { LandmarkBuilder } from '@contracts';
import { courtyardWall, gate, Parts } from '@kit/ottoman/index.ts';

/**
 * Wall of the outer court of the mosque along the Hippodrome, with barred windows and three gates. Origin: the middle gate, on the axis of
 * the mosque, 106 m before the dome; −Z = the square. The wall climbs with the street, so every length has its own height.
 */
/** Ground above y = 0 (38.9 m) at every eighth metre from x = −52 to 76, read from the terrain. */
const GROUND = [-1.07, -0.95, -0.85, -0.61, -0.42, -0.38, -0.02, 0.34, 0.39, 0.62, 0.89, 0.92, 1.46, 1.4, 1.55, 1.58, 1.4];
const X0 = -52, STEP = 8, GATES = [1, 6, 13];

export default {
  build(b) {
    const parts = new Parts();
    for (let i = 0; i + 1 < GROUND.length; i++) {
      const y = Math.min(GROUND[i]!, GROUND[i + 1]!), x = X0 + STEP * (i + 0.5);
      if (!GATES.includes(i)) { parts.at(b, { x, y: y - 0.5, z: 0 }, () => courtyardWall(b, { length: STEP, h: 3.3, stone: 'limestone-pale' }, parts)); continue; }
      const main = i === 6, w = main ? 3.6 : 2.6, rest = (STEP - w - 2) / 2;
      b.at(x, y - 0.2, 0.3, () => gate(b, { w, h: main ? 4.6 : 3.4, depth: main ? 2 : 1.2 }));
      for (const s of [1, -1]) parts.at(b, { x: x + (s * (STEP - rest)) / 2, y: y - 0.5, z: 0 }, () => courtyardWall(b, { length: rest, h: 3.3, windows: 0, stone: 'limestone-pale' }, parts));
      // The iron chain made even the sultan bow his head when he rode in.
      if (main && b.detail) b.mat('iron-black').chain([[x - w / 2, y + 3.1, -0.4], [x + w / 2, y + 3.1, -0.4]], 0.035, { sag: 0.75 });
    }
    parts.flush(b, 3);
    b.light([0, 3.6, -1.4], { color: '#ffd9a0', intensity: 60, range: 8, when: 'night' });
    b.anchor('photo.1', [0, 0, -9], Math.PI).anchor('lean.1', [-10, -0.4, -0.35], 0).anchor('lean.2', [10, 0.3, -0.35], 0);
  },
} satisfies LandmarkBuilder;
