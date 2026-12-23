import { describe, expect, it } from 'vitest';
import { chooseClip, stepLength, type Motion } from './gait.ts';

const motion = (m: Partial<Motion>): Motion => ({ grounded: true, sliding: false, crouched: false, swimming: false, gliding: false, forward: m.speed ?? 0, speed: 0, climb: 0, airTime: 0, ...m });
const clip = (m: Partial<Motion>, now: Parameters<typeof chooseClip>[1] = 'idle') => chooseClip(motion(m), now).id;

describe('gait', () => {
  it('goes from standing over walking and running to sprinting', () => {
    expect([0, 1.4, 4, 7].map((speed) => clip({ speed }))).toEqual(['idle', 'walk', 'run', 'sprint']);
  });

  it('plays a clip faster when the feet are faster', () => {
    const slow = chooseClip(motion({ speed: 1.2 }), 'walk').rate, fast = chooseClip(motion({ speed: 1.9 }), 'walk').rate;
    expect(fast).toBeGreaterThan(slow);
  });

  it('does not show a fall on every kerb', () => {
    expect(clip({ grounded: false, airTime: 0.05, speed: 4, climb: -0.5 }, 'run')).toBe('run');
    expect(clip({ grounded: false, airTime: 0.8, climb: -6 }, 'run')).toBe('fall');
  });

  it('swims with movement and treads water without', () => {
    expect(clip({ swimming: true, speed: 1.6 })).toBe('swim');
    expect(clip({ swimming: true })).toBe('tread');
  });

  it('takes longer steps at speed', () => {
    expect(stepLength(1.4, false)).toBeLessThan(stepLength(4, false));
    expect(stepLength(7, false)).toBeLessThan(2.4);
  });
});
