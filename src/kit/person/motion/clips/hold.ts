/** One arm that carries something while the rest of the body does something else. Played on top of other clips, right arm only. */
import type { ClipDef } from '../clip.ts';
import { apply, hand, type HandOptions } from '../controls.ts';
import { drift, wave } from '../curves.ts';

/** Forearm forward, thumb up: a glass stands upright. */
const LEVEL: HandOptions = { on: 'chest', point: [-0.12, 0.05, -1], palm: [-1, 0, 0], elbow: [0.35, -1, 0.25], curl: 0.7, thumb: 0.6 };

const carry = (x: number, y: number, z: number, o: HandOptions = LEVEL): ClipDef => ({
  seconds: 5, loop: true, fps: 10,
  author: (c, u) => apply(c, { armR: hand(x, y + 0.006 * wave(u, 1), z + 0.006 * drift(u, 1), o) }),
});

export const HOLD = {
  /** Food, drinks, flowers, a book: in front of the lower ribs. */
  'hold.level': carry(0.15, 1.1, -0.3),
  /** Umbrella, balloon, flag: the fist before the shoulder. */
  'hold.high': carry(0.15, 1.27, -0.24),
  /** Hanging tray, lantern: away from the legs. */
  'hold.tray': carry(0.3, 1.14, -0.34),
} satisfies Record<string, ClipDef>;
