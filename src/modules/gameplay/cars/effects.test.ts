import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SurfaceType, VfxService } from '@contracts';
import { TyreEffects } from './effects.ts';
import { drive, SAMPLES, track, type Run } from './rig.ts';

beforeAll(() => RAPIER.init());

/** Notes what is asked for instead of showing it. */
function recorder() {
  const started: string[] = [], rates = new Map<number, number>();
  let marks = 0, live = 0;
  const vfx = {
    skid: () => void marks++,
    emitter(id: string, _at: unknown, opts: { rate: number }) {
      const key = started.push(id);
      live++;
      rates.set(key, opts.rate);
      return { move() {}, setRate: (r: number) => void rates.set(key, r), stop: () => void live-- };
    },
  } as unknown as VfxService;
  return { vfx, started, get marks() { return marks; }, get live() { return live; }, get busy() { return [...rates.values()].some((r) => r > 0); } };
}

function ride(opts: { surface?: SurfaceType; wetness?: number; speed: number }, seconds: number, control: (r: Run) => void) {
  const r = drive(SAMPLES.taxi, track(), opts), notes = recorder(), fx = new TyreEffects(notes.vfx, r.vehicle, r.car.wheels as never);
  r.step(seconds, () => {
    control(r);
    fx.update(1 / 60, r.car.speed, opts.wetness ?? 0, true);
  });
  return { r, notes, fx };
}

describe('tyre effects', () => {
  it('a slide leaves marks and smoke, driving along does not', () => {
    const calm = ride({ speed: 15 }, 2, (r) => void (r.vehicle.controls.throttle = 0.3));
    expect(calm.notes.marks).toBe(0);
    expect(calm.notes.started).toEqual([]);
    const slide = ride({ speed: 20 }, 1.5, (r) => Object.assign(r.vehicle.controls, { handbrake: 1, steer: 1 }));
    expect(slide.notes.marks).toBeGreaterThan(40);
    expect(slide.notes.started).toContain('tire-smoke');
  });

  it('dust on sand, spray in the rain, and nothing is left when it stands', () => {
    expect(ride({ speed: 12, surface: 'sand' }, 0.5, () => {}).notes.started).toContain('dust');
    const wet = ride({ speed: 20, wetness: 1 }, 5, (r) => {
      (r.vehicle as { driver: unknown }).driver = { kind: 'npc' };
      r.vehicle.controls.brake = r.time > 1 ? 1 : 0;
    });
    expect(wet.notes.started).toContain('spray');
    expect(wet.notes.busy).toBe(false);
    for (let i = 0; i < 90; i++) wet.fx.update(1 / 60, 0, 1, true);
    expect(wet.notes.live).toBe(0);
  });
});
