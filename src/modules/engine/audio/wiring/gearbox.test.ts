import { describe, expect, it } from 'vitest';
import type { VehicleDef } from '@contracts';
import { CHANCE, gearboxOf, isTuned, Lift, PAUSE, Shift, wander, type Gearbox, type Play } from './gearbox.ts';

const def = (o: { cls?: string; engine?: string; gears?: number; tags?: string[]; type?: string }): VehicleDef =>
  ({ class: o.cls ?? 'sedan', tags: o.tags, sound: { engine: o.engine ?? 'i4' }, physics: { type: o.type ?? 'car', gears: new Array(o.gears ?? 5).fill(1) } }) as unknown as VehicleDef;

describe('gearboxOf', () => {
  it.each<[string, Parameters<typeof def>[0], Gearbox]>([
    ['old saloon', { tags: ['classic', 'turkish'] }, 'manual'],
    ['taxi', { cls: 'taxi', engine: 'diesel' }, 'manual'],
    ['motorcycle', { cls: 'motorcycle', engine: 'moto', gears: 6, type: 'bike' }, 'manual'],
    ['sports car', { cls: 'sports', engine: 'i6', gears: 6 }, 'manual'],
    ['luxury saloon', { engine: 'i6', gears: 8, tags: ['luxury'] }, 'automatic'],
    ['super car', { cls: 'super', engine: 'v12', gears: 6 }, 'automatic'],
    ['racing car', { cls: 'race', engine: 'f1', gears: 8 }, 'sequential'],
    ['rally car', { cls: 'rally', engine: 'i3' }, 'sequential'],
    ['lorry', { cls: 'truck', engine: 'truck' }, 'heavy'],
    ['bus', { cls: 'bus', engine: 'bus' }, 'heavy'],
    ['electric car', { engine: 'electric', gears: 1, tags: ['electric', 'luxury'] }, 'none'],
    ['electric car with a wrong list of gears', { engine: 'electric', gears: 5 }, 'none'],
    ['scooter', { cls: 'scooter', engine: 'scooter', gears: 1, type: 'bike' }, 'none'],
    ['tram', { cls: 'tram', engine: 'tram', type: 'rail' }, 'none'],
  ])('%s', (_, o, box) => expect(gearboxOf(def(o))).toBe(box));
});

describe('Shift', () => {
  const out: Play = { load: 1, revs: 1, blip: 0 }, DT = 1 / 60;
  const run = (s: Shift, gear: number, seconds: number) => {
    const sounds: string[] = [];
    let least = 1, blip = 0, revs = 1;
    for (let t = 0; t < seconds; t += DT) {
      const id = s.step(DT, gear, out);
      if (id) sounds.push(id);
      least = Math.min(least, out.load);
      blip = Math.max(blip, out.blip);
      revs = Math.max(revs, out.revs);
    }
    return { sounds, least, blip, revs };
  };
  it('sounds once for a change and leaves the engine as it was', () => {
    const s = new Shift('manual', 1);
    expect(run(s, 1, 1).sounds).toEqual([]);
    const up = run(s, 2, 2);
    expect(up.sounds).toEqual(['vehicle.gear']);
    expect(up.least).toBeLessThan(0.2);
    expect(up.blip).toBe(0);
    expect(out).toEqual({ load: 1, revs: 1, blip: 0 });
  });
  it('moves the lever once when gears are skipped in a hurry', () => {
    const s = new Shift('manual', 5);
    expect([4, 3].flatMap((g) => run(s, g, 0.3).sounds)).toEqual(['vehicle.gear']);
    expect(run(s, 2, 0.3).sounds).toEqual(['vehicle.gear']);
  });
  it('gives gas between the gears on the way down only', () => {
    const down = run(new Shift('sequential', 4), 3, 1);
    expect(down.blip).toBeGreaterThan(0.5);
    expect(down.revs).toBeGreaterThan(1.05);
  });
  it('an automatic box hardly lets go', () => expect(run(new Shift('automatic', 2), 3, 1).least).toBeGreaterThan(0.4));
  it('moves only the lever into reverse, and says nothing about neutral', () => {
    const s = new Shift('manual', 1), r = run(s, -1, 1);
    expect(r.sounds).toHaveLength(1);
    expect(r.least).toBe(1);
    expect(run(s, 0, 1).sounds).toEqual([]);
  });
  it('an electric car never shifts', () => expect(run(new Shift('none', 1), 2, 1)).toEqual({ sounds: [], least: 1, blip: 0, revs: 1 }));
});

describe('Lift', () => {
  it('belongs to sports, race and tuned cars', () => {
    expect(isTuned(def({ cls: 'sports' }))).toBe(true);
    expect(isTuned(def({ tags: ['tuned'] }))).toBe(true);
    expect(isTuned(def({ tags: ['classic'] }))).toBe(false);
  });
  const drive = (lift: Lift, revs: number, random: number, changes = 40): number => {
    let n = 0;
    // One second of full throttle, one second without, again and again.
    for (let i = 0; i < changes * 60; i++) if (lift.step(1 / 60, i % 120 < 60 ? 1 : 0, revs, () => random)) n++;
    return n;
  };
  it('crackles rarely and only at high revs', () => {
    expect(drive(new Lift(), 0.9, 0)).toBeLessThanOrEqual(Math.ceil(40 / PAUSE));
    expect(drive(new Lift(), 0.9, 0)).toBeGreaterThan(1);
    expect(drive(new Lift(), 0.5, 0)).toBe(0);
    expect(drive(new Lift(), 0.9, CHANCE + 0.01)).toBe(0);
  });
  it('is silent when the foot stays down', () => {
    const l = new Lift();
    for (let i = 0; i < 1200; i++) expect(l.step(1 / 60, 1, 0.95, () => 0)).toBe(false);
  });
});

it('breathes slowly and little', () => {
  let step = 0, most = 0;
  for (let t = 0; t < 60; t += 1 / 60) {
    step = Math.max(step, Math.abs(wander(t + 1 / 60, 3) - wander(t, 3)));
    most = Math.max(most, Math.abs(wander(t, 3)));
  }
  expect(step).toBeLessThan(0.03);
  expect(most).toBeLessThanOrEqual(1);
});
