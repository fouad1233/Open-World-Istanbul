/** Pillars and roof edges in black, so that glass and roof read as one visor. */
import type { ModelBuilderApi } from '@contracts';
import type { CarBody } from '@kit/vehicle/index.ts';

type Mesh = ModelBuilderApi['mesh'];
type Mat = ModelBuilderApi['mat'];

/** Runs `draw`; painted sheet metal that stands above bonnet and boot comes out black instead. */
export function blackVisor(b: ModelBuilderApi, car: CarBody, draw: () => void): void {
  const mesh = b.mesh, mat = b.mat, side = car.shape.width / 2 - 0.08;
  let painted = false;
  b.mat = function (this: ModelBuilderApi, ...args: Parameters<Mat>) {
    painted = args[0] === 'paint';
    return mat.apply(this, args);
  } as Mat;
  b.mesh = function (this: ModelBuilderApi, positions, indices, opts) {
    if (!painted) return mesh.call(this, positions, indices, opts);
    // Mirrors stand further out than the glasshouse and keep the paint.
    const high = (i: number): boolean => {
      const [x, y, z] = [Math.abs(positions[i * 3]!), positions[i * 3 + 1]!, positions[i * 3 + 2]!];
      return x < side && z > car.shape.cabin.cowl && z < car.shape.cabin.heel + 0.05 && y > car.deck.height(x, z) + 0.02;
    };
    const low: number[] = [], top: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const t = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
      (t.some(high) ? top : low).push(...t);
    }
    if (low.length) mesh.call(this, positions, low, opts);
    if (top.length) {
      mat.call(this, 'black');
      mesh.call(this, positions, top, opts);
      mat.call(this, 'paint');
    }
    return this;
  } as Mesh;
  try {
    draw();
  } finally {
    b.mesh = mesh;
    b.mat = mat;
  }
}
