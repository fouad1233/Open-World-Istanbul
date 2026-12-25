/** One stretch of the Theodosian walls from measured runs: inner wall, outer wall, moat and gates. Model axes = world axes (heading 0). */
import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { innerWall, PlanLine, moat, outerWall, rubbleHeap, vegetableBeds, wallGate } from '@kit/fortress/index.ts';
import data from './lines.json' with { type: 'json' };

export interface Gate { x: number; y: number; z: number; yaw: number; name: string; road: number }
export interface Stretch {
  decay: number;
  restored: number;
  gardens: number;
  seed: number;
  inner: Vec3[][];
  outer: Vec3[][];
  moat: Vec3[][];
  gates: Gate[];
}

const STRETCHES = data as unknown as Record<string, Stretch>;

function ruinEnds(b: ModelBuilderApi, run: readonly Vec3[], r: number): void {
  for (const [end, next] of [[run[0]!, run[1]!], [run[run.length - 1]!, run[run.length - 2]!]]) {
    const dx = next![0] - end![0], dz = next![2] - end![2], l = Math.hypot(dx, dz) || 1;
    b.at(end![0] + (dx / l) * r * 0.6, end![1], end![2] + (dz / l) * r * 0.6, () => rubbleHeap(b, { r }));
  }
}

function gate(b: ModelBuilderApi, g: Gate, restored: boolean): void {
  b.at({ x: g.x, y: g.y, z: g.z, ry: g.yaw }, () => {
    const w = g.road ? 8.5 : 5, h = g.road ? 7 : 5.5;
    wallGate(b, { w, h, wallH: 12, head: 'arch', style: restored ? 'restored' : 'theodosian', decay: restored ? 0.05 : 0.18, leaves: g.road ? false : { open: 1.2, arched: true }, towerH: 19, seed: g.name.length });
    // The name over the arch, on both faces.
    for (const [z, ry] of [[-2.75, 0], [2.75, Math.PI]] as const) b.at({ x: 0, y: h + 1.9, z, ry }, () => {
      b.mat('marble').box(g.name.length * 0.62 + 1, 1.3, 0.14, { z: 0.08 });
      b.mat('marble', '#4a3d2c');
      b.text(g.name, 0.75, { y: 0.3, z: -0.02 });
    });
  });
}

/** The skyline: curtain and towers as plain boxes. */
function farWall(b: ModelBuilderApi, run: readonly Vec3[]): void {
  const line = new PlanLine(run);
  b.mat('limestone', '#b4a488');
  for (let s = 0; s < line.length - 1; s += 40) {
    const to = Math.min(line.length, s + 40), p = line.frame((s + to) / 2, 0, -2.4);
    b.at(p, () => b.box(to - s + 0.5, 11, 4.8, { skip: 'b' }));
  }
  for (let s = 27.5; s < line.length; s += 55) {
    const p = line.frame(s, 0, 4.4);
    b.at(p, () => b.box(11, 18.5, 11, { skip: 'b' }));
  }
}

/** Lettuce and chard in the bed of the moat, a patch every 28 m. */
function gardens(b: ModelBuilderApi, run: readonly Vec3[]): void {
  const line = new PlanLine(run);
  line.spread(28).forEach((s, i) => b.at(line.frame(s, line.at(s).y, 9), () => vegetableBeds(b, { w: 9, d: 12, crop: i % 4 })));
}

export function stretch(id: string): LandmarkBuilder {
  return {
    build(b) {
      const s = STRETCHES[id]!, style = s.restored ? 'restored' : 'theodosian', ivy = s.restored ? 0.08 : 0.3;
      if (b.lod === 2) {
        for (const path of s.inner) farWall(b, path);
        return;
      }
      for (const path of s.inner) {
        innerWall(b, { path, decay: s.decay, style, ivy, seed: s.seed, breaches: s.restored ? 0 : s.decay * 0.6 });
        if (s.decay > 0.3) ruinEnds(b, path, 3.5);
      }
      for (const path of s.outer) outerWall(b, { path, decay: Math.min(1, s.decay * 1.3), style, ivy, seed: s.seed + 40 });
      for (const path of b.lod === 0 ? s.moat : []) {
        moat(b, { path, gardens: false, decay: Math.min(1, s.decay * 1.5) });
        if (s.gardens) gardens(b, path);
      }
      for (const g of s.gates) gate(b, g, s.restored > 0);
    },
  };
}
