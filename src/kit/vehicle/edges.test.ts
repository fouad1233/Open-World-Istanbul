import { describe, expect, it } from 'vitest';
import { buildModel } from '../model/index.ts';
import * as kit from './index.ts';
import { PlanCurve } from './plan.ts';
import { GAP, HALF_GAP } from './surface.ts';

const size = { length: 4.5, width: 1.8, height: 1.48, wheelbase: 2.62, frontOverhang: 0.86, wheel: { radius: 0.325, width: 0.205 } };
const panels = (shape: kit.CarShape, change: Partial<kit.PanelPlan> = {}): kit.Panels => {
  let p!: kit.Panels;
  buildModel((b) => {
    const body = kit.carBody(shape);
    p = new kit.Panels(b, body, kit.panelPlan(body, change));
    b.mat('black').box(1, 1, 1);
  }, { lod: 0, seed: 'x' });
  return p;
};
const width = (loop: readonly (readonly [number, number])[]): number => Math.max(...loop.map((q) => q[0])) - Math.min(...loop.map((q) => q[0]));

describe('outline of a car from above', () => {
  it('is the same whether or not a line starts at z = 0', () => {
    const at = (front: number): PlanCurve => new PlanCurve({ front, back: front + 2, width: kit.curve([[-1, 0.6], [3, 0.6]]), noseBow: 0.1, noseCorner: 0.2, tailBow: 0.1, tailCorner: 0.2 });
    const zero = at(0), other = at(-0.5);
    for (const s of [0, 0.1, 0.5, 1.2, 2, 2.8]) expect(zero.z(s) - other.z(s)).toBeCloseTo(0.5, 6);
  });
});

describe('panel gaps', () => {
  it('leave two doors as far apart as a door and the body', () => {
    const p = panels(kit.saloonShape(size));
    // Along the straight side the two outlines overlap by what the inset takes away too much.
    const front = p.doorLoop(0, true), rear = p.doorLoop(1, true), at = p.doorEdge(1)[0]![0];
    expect(Math.min(...front.map((q) => Math.abs(q[0] - at - (GAP - HALF_GAP))))).toBeLessThan(1e-9);
    expect(Math.min(...rear.map((q) => Math.abs(q[0] - at + (GAP - HALF_GAP))))).toBeLessThan(1e-9);
    expect(width(p.doorLoop(0, true)) - width(p.doorLoop(0))).toBeCloseTo(GAP - HALF_GAP, 6);
  });

  it('end at the same place on every grid', () => {
    for (const cowl of [-0.98, -0.94, -0.9]) {
      const p = panels(kit.saloonShape(size, { cabin: { cowl } })), w = p.plan.bonnetWidth;
      expect(Math.max(...p.cowlLoop().map((q) => q[0]))).toBeCloseTo(w + 0.02, 2);
      expect(Math.max(...p.bonnetLoop().map((q) => q[0]))).toBeCloseTo(w, 2);
    }
  });

  it('follow a crease that is close to the boot sill', () => {
    const p = panels(kit.saloonShape(size)), { wall } = p.car, crease = wall.creases.v[wall.creases.v.length - 1]!;
    const y = wall.at(wall.plan.length, crease)[1], low = (sill: number): number => Math.min(...panels(kit.saloonShape(size), { bootSill: sill }).bootWallLoop().map((q) => q[1]));
    expect(low(y + 0.01)).toBeCloseTo(crease, 6);
    expect(low(y + 0.05)).toBeGreaterThan(crease + 0.02);
  });
});

describe('side windows', () => {
  it('keep a top however much the door edge leans', () => {
    for (const doorLean of [-0.1, -0.5, -0.9]) {
      const p = panels(kit.coupeShape({ ...size, height: 1.32 }), { doors: [-0.75, 0.5], doorLean }), high = Math.max(...p.doorGlassLoop().map((q) => q[1]));
      expect(width(p.doorGlassLoop().filter((q) => q[1] > high - 1e-6))).toBeGreaterThan(0.14);
    }
  });

  it('have no splinter of glass behind the last door', () => {
    let kept = 0;
    for (let end = 0.9; end < 1.6; end += 0.02) {
      const { quarter } = panels(kit.saloonShape(size), { glassEnd: [end, end - 0.4] }).panes();
      if (!quarter) continue;
      expect(width(quarter)).toBeGreaterThan(0.08);
      kept++;
    }
    expect(kept).toBeGreaterThan(5);
  });
});
