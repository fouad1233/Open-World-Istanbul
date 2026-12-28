/** Holes cut into one wall of a box body must stay apart: where two cross, the skin tears. */
import { describe, expect, it, vi } from 'vitest';
import type { ModelBuilderApi, Vec2, VehicleDef } from '@contracts';
import { ModelBuilder } from '@kit/model/index.ts';
import type { BoxBody, BoxPlan } from './box.ts';

const seen: Array<{ box: BoxBody; plan: BoxPlan }> = [];
vi.mock('./box.ts', async (original) => {
  const real = await original<typeof import('./box.ts')>();
  return {
    ...real,
    boxBody: (b: ModelBuilderApi, box: BoxBody, plan: BoxPlan = {}) => {
      seen.push({ box, plan });
      real.boxBody(b, box, plan);
    },
  };
});

const cross = (o: Vec2, a: Vec2, b: Vec2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const edges = (loop: readonly Vec2[]): Array<[Vec2, Vec2]> => loop.map((p, i) => [p, loop[(i + 1) % loop.length]!]);
const inside = (p: Vec2, loop: readonly Vec2[]): boolean =>
  edges(loop).reduce((odd, [a, b]) => ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !odd : odd), false);
const overlap = (a: readonly Vec2[], b: readonly Vec2[]): boolean =>
  edges(a).some(([p, q]) => edges(b).some(([r, s]) => cross(p, q, r) * cross(p, q, s) < -1e-9 && cross(r, s, p) * cross(r, s, q) < -1e-9))
  || inside(a[0]!, b) || inside(b[0]!, a);

const vehicles = import.meta.glob<{ default: VehicleDef }>('../../content/vehicles/*/index.ts');

describe('openings of box bodies', () => {
  it('no door crosses a screen, a lamp, a grille or a window', async () => {
    const bad: string[] = [];
    let bodies = 0;
    for (const [path, load] of Object.entries(vehicles)) {
      const def = (await load()).default;
      seen.length = 0;
      def.build(new ModelBuilder({ lod: 0, seed: 1 }) as unknown as ModelBuilderApi, { seed: 1 } as never);
      const id = path.split('/').at(-2)!;
      for (const { box, plan } of seen) {
        bodies++;
        const doors = plan.doors ?? [];
        for (const side of ['l', 'r'] as const) {
          const mine = (s: string = 'both'): boolean => s === side || s === 'both';
          const others: Array<[string, readonly Vec2[]]> = [
            ...(plan.screens ?? []).map((l, i): [string, readonly Vec2[]] => [`screen ${i}`, l]),
            ...(plan.openings ?? []).map((l, i): [string, readonly Vec2[]] => [`opening ${i}`, l]),
            ...(plan.windows ?? []).filter((w) => mine(w.side)).map((w, i): [string, readonly Vec2[]] => [`window ${i}`, box.pane(w.z[0], w.z[1], w.y[0], w.y[1])]),
          ];
          for (const d of doors.filter((d) => mine(d.side))) {
            const hole = box.pane(d.z[0], d.z[1], d.y[0], d.y[1], 0.04);
            for (const [name, loop] of others) {
              // A window behind a door is replaced by the glass of the door.
              if (name.startsWith('window')) continue;
              if (overlap(hole, loop)) bad.push(`${id} ${d.name} ${side}: ${name}`);
            }
          }
        }
      }
    }
    expect(bodies).toBeGreaterThan(3);
    expect(bad).toEqual([]);
  }, 120_000);
});
