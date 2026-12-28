import { expect, it } from 'vitest';
import { Ignition } from './ignition.ts';

/** Seconds at which each thing happens. */
function drive(hurryFrom: number, dt: number): Record<string, number> {
  const i = new Ignition(), at: Record<string, number> = {};
  i.begin();
  for (let t = dt; t < 5; t += dt) {
    const cue = i.step(dt, t >= hurryFrom);
    if (cue) at[cue] = t;
    if (i.running) at.engine ??= t;
  }
  return at;
}

it.each([0.012, 0.033, 0.1])('lets one thing begin after the other, pictures every %s s', (dt) => {
  const at = drive(Infinity, dt);
  expect(at.belt).toBeGreaterThan(0.4);
  expect(at.starter! - at.belt!).toBeGreaterThan(0.6);
  expect(at.engine! - at.starter!).toBeGreaterThan(0.6);
  expect(at.engine).toBeLessThan(2.4);
});

it('starts at once for somebody who steps on the gas', () => {
  const at = drive(0.1, 1 / 30);
  expect(at.belt).toBeUndefined();
  expect(at.starter).toBeLessThan(0.15);
  expect(at.engine).toBeLessThan(0.55);
});

it('revs up once when the engine catches', () => {
  const i = new Ignition();
  i.begin();
  let most = 0;
  for (let t = 0; t < 2.3; t += 0.033) i.step(0.033, false), (most = Math.max(most, i.flare));
  expect(most).toBeGreaterThan(0.9);
  for (let t = 0; t < 2; t += 0.033) i.step(0.033, false);
  expect(i.flare).toBeLessThan(0.02);
});

it('does nothing to an engine that has been running all the time', () => {
  const i = new Ignition();
  expect(i.running).toBe(true);
  expect(i.flare).toBe(0);
  expect(i.step(0.03, true)).toBeNull();
});
