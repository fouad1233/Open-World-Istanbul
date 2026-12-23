/** Camera drone: a toy for tourists on Çamlıca hill, a tool for missions. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { cameraBall } from './fittings.ts';
import { hidden, strut } from './frame.ts';

export interface DroneOptions {
  /** Distance between two motors across the middle. 0.35 = camera drone, 1.2 = carrier drone. */
  size?: number;
  paint?: Paint;
  /** Parcel below the body. */
  parcel?: boolean;
}

/** Camera drone with four rotors, 35 cm by default. Nodes: `rotor.main.1` … `rotor.main.4` with `.blur` veils, `camera`. Stands on y = 0. */
export function cameraDrone(b: ModelBuilderApi, o: DroneOptions = {}): void {
  const { size = 0.35, paint = 'plastic#c9ccce', parcel = false } = o;
  b.at({ s: size / 0.35 }, (c) => {
    const dark: Paint = 'plastic#24272b', body = 0.085, tips: ReadonlyArray<readonly [Vec3, string]> = [[[-0.13, body + 0.035, -0.115], '1'], [[0.13, body + 0.035, -0.115], '2'], [[-0.13, body + 0.02, 0.115], '3'], [[0.13, body + 0.02, 0.115], '4']];
    dip(c, paint).box(0.085, 0.055, 0.21, { y: body - 0.02, round: 0.02, taper: [0.8, 0.86] });
    dip(c, dark).box(0.062, 0.03, 0.13, { y: body + 0.018, z: 0.015, round: 0.012 });
    for (const [p, k] of tips) {
      strut(dip(c, paint), [Math.sign(p[0]) * 0.03, body, p[2] * 0.6], [p[0], p[1] - 0.018, p[2]], 0.024, 0.016, { taper: 0.75, segments: 6 });
      dip(c, dark).cylinder(0.014, 0.024, { x: p[0], y: p[1] - 0.02, z: p[2], segments: 10 });
      strut(dip(c, paint), [p[0], p[1] - 0.015, p[2]], [p[0] * 1.04, 0, p[2] * 1.02], 0.012, 0.008, { segments: 5 });
      if (c.lod === 2) continue;
      if (c.detail) c.mat(p[2] < 0 ? 'led-red' : 'led-green').box(0.012, 0.004, 0.01, { x: p[0], y: p[1] - 0.027, z: p[2] });
      const blades = (d: ModelBuilderApi): void => {
        dip(d, dark);
        for (const s of [0, Math.PI]) d.at({ ry: s + 0.5 }, (e) => {
          const g: Vec3[] = [[0, 0.004, -0.004], [0.03, 0.009, -0.013], [0.078, 0.006, -0.008], [0.08, 0.004, 0.002], [0.03, 0.002, 0.009], [0, 0.004, 0.004]];
          e.polygon([...g].reverse()).polygon(g.map(([x, y, z]): Vec3 => [x, y - 0.0012, z]));
        });
      };
      if (c.detail) c.node(`rotor.main.${k}`, p, blades);
      else c.at(p[0], p[1], p[2], blades);
      hidden(c, `rotor.main.${k}.blur`, p, (d) => d.mat('glass', '#8f979c').cylinder(0.08, 0.0015, { y: 0.004, segments: 20 }));
    }
    if (c.detail) {
      cameraBall(c, [0, body - 0.008, -0.095], 0.022);
      c.mat('lamp').box(0.02, 0.006, 0.004, { y: body + 0.02, z: 0.106 });
      c.mat('black').box(0.014, 0.012, 0.003, { x: 0.024, y: body, z: -0.105 }).box(0.014, 0.012, 0.003, { x: -0.024, y: body, z: -0.105 });
    }
    if (parcel) dip(c, 'paper#b98a55').box(0.1, 0.07, 0.12, { y: 0.0, z: 0.01 });
  });
  b.collideBox(size, 0.12 * (size / 0.35), size * 0.9);
}
