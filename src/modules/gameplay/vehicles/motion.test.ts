import type RAPIER from '@dimforge/rapier3d-compat';
import { describe, expect, it } from 'vitest';
import { Motion } from './motion.ts';
import { pitchOf, rollOf } from './quat.ts';

const body = { setNextKinematicTranslation() {}, setNextKinematicRotation() {} } as unknown as RAPIER.RigidBody;
const motion = (): Motion => new Motion({ front: -1.3, rear: 1.3, side: 0.75 }, false, 1.5);

describe('a led car', () => {
  it('stands as the ground says from the first moment, standing still as well', () => {
    const m = motion();
    m.lead(body, [100, 5, 0], 0, [0, 0, 0], 1 / 60, false, { y: 5.4, pitch: 0.2, roll: -0.1 });
    expect(m.shown.at.y).toBeCloseTo(5.4);
    expect(pitchOf(m.shown.turn)).toBeCloseTo(0.2, 2);
    expect(rollOf(m.shown.turn)).toBeCloseTo(-0.1, 2);
  });

  it('rolls over a kerb without a jump', () => {
    const m = motion(), v = 8, dt = 1 / 60;
    let last = 0, most = 0;
    for (let i = 0; i < 60; i++) {
      m.lead(body, [0, 0, -i * v * dt], 0, [0, 0, -v], dt, false, { y: i < 20 ? 0 : 0.13, pitch: 0, roll: 0 });
      most = Math.max(most, m.shown.at.y - last);
      last = m.shown.at.y;
    }
    expect(last).toBeCloseTo(0.13, 2);
    expect(most).toBeLessThan(0.06);
  });

  it('follows its line where there is no ground', () => {
    const m = motion();
    for (let i = 0; i < 120; i++) m.lead(body, [0, i * 0.02, -i * 0.2], 0, [0, 0, -12], 1 / 60, false);
    expect(m.shown.at.y).toBeCloseTo(119 * 0.02);
    expect(pitchOf(m.shown.turn)).toBeCloseTo(Math.atan(0.1), 2);
  });
});
