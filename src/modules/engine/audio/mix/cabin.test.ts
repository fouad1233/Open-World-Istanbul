import { describe, expect, it } from 'vitest';
import { SOUND_IDS, soundInfo } from '../catalogue.ts';
import { Cabin, OpenRide } from './cabin.ts';

const sit = (radio: boolean, seconds = 5): Cabin => {
  const c = new Cabin();
  for (let t = 0; t < seconds; t += 1 / 30) c.update(1 / 30, radio);
  return c;
};
const db = (gain: number): number => 20 * Math.log10(gain);

describe('a car with closed windows', () => {
  it('leaves people, steps, birds, doors and foreign radios outside', () => {
    const c = sit(true);
    for (const id of ['people.crowd', 'people.cafe', 'step.concrete', 'animal.gull', 'animal.dog', 'body.cloth', 'home.tea-spoon', 'radio.shop.x', 'radio.car.x', 'ambience.market-cry', 'ambience.street-band', 'vehicle.door-close', 'water.quay']) {
      expect(c.left(id, false, 'ambience')!.gain, id).toBeCloseTo(0, 5);
    }
  });
  it('lets through what warns, and makes the rest of the street a dull murmur', () => {
    const c = sit(true);
    for (const id of ['horn.car', 'siren.police', 'crash.heavy', 'weapon.pistol']) {
      expect(db(c.left(id, false, 'sfx')!.gain), id).toBeGreaterThan(-4);
      expect(c.left(id, false, 'sfx')!.cutoff, id).toBeGreaterThan(1500);
    }
    for (const id of ['engine.diesel', 'tyre.roll', 'ambience.traffic', 'weather.wind']) {
      expect(db(c.left(id, false, 'engine')!.gain), id).toBeLessThan(-15);
      expect(c.left(id, false, 'engine')!.cutoff, id).toBeLessThan(300);
    }
  });
  it('keeps the own car out of the range of melody and voices while the radio plays', () => {
    const on = { ...sit(true).left('engine.v8', true, 'engine')! }, off = { ...sit(false).left('engine.v8', true, 'engine')! };
    expect(on.cutoff).toBeLessThan(200);
    expect(off.cutoff).toBeGreaterThan(on.cutoff);
    expect(off.gain).toBeGreaterThan(on.gain);
    for (const id of SOUND_IDS.filter((x) => soundInfo(x).bus === 'engine')) expect(sit(true).left(id, true, 'engine')!.cutoff, id).toBeLessThan(1200);
  });
  it('never touches speech', () => {
    expect(sit(true).left('people.crowd', false, 'voice')).toBeNull();
  });
  it('shuts out the street as the door closes, not in one step', () => {
    const c = new Cabin();
    c.update(1 / 30, false);
    expect(c.left('people.crowd', false, 'ambience')!.gain).toBeGreaterThan(0.8);
    for (let i = 0; i < 30; i++) c.update(1 / 30, false);
    expect(c.left('people.crowd', false, 'ambience')!.gain).toBeLessThan(0.03);
  });
});

it('without a roof the wind of the own speed takes the murmur of the city away, never a warning', () => {
  const ride = new OpenRide(), crowd = (): number => ride.left('people.crowd', false, 'ambience')!.gain;
  ride.update(0);
  expect(crowd()).toBe(1);
  ride.update(22);
  expect(crowd()).toBeLessThan(0.2);
  expect(ride.left('engine.i4', false, 'engine')!.gain).toBeGreaterThan(2 * crowd());
  for (const id of ['horn.car', 'siren.police', 'crash.light']) expect(ride.left(id, false, 'sfx'), id).toBeNull();
  expect(ride.left('engine.moto', true, 'engine')).toBeNull();
});
