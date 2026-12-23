/** Which clip fits what the body does. Pure. */
import type { AnimationId } from '@contracts';

/** Metres per second at which the clips are drawn. */
const WALK = 1.35, RUN = 3.4, SPRINT = 6.6, CROUCH = 1.1, SWIM = 1.4;

export interface Motion {
  grounded: boolean;
  sliding: boolean;
  crouched: boolean;
  swimming: boolean;
  gliding: boolean;
  /** Over the ground, along the view of the body: negative = backwards. */
  forward: number;
  speed: number;
  /** Upwards. */
  climb: number;
  airTime: number;
}

export interface Clip {
  id: AnimationId;
  /** Playback rate; negative = backwards. */
  rate: number;
}

const clip: Clip = { id: 'idle', rate: 1 };

/** The result is reused. */
export function chooseClip(m: Motion, now: AnimationId): Clip {
  const set = (id: AnimationId, rate = 1): Clip => {
    clip.id = id;
    clip.rate = rate;
    return clip;
  };
  if (m.gliding) return set('fall', 0.4);
  if (m.swimming) return m.speed > 0.35 ? set('swim', Math.max(0.6, m.speed / SWIM)) : set('tread');
  if (m.sliding) return set('fall', 0.6);
  // Short hops over a kerb are not worth a change of pose.
  if (!m.grounded) return m.climb > 1.5 ? set('jump') : m.airTime > 0.22 || now === 'jump' || now === 'fall' ? set('fall') : set(now);
  if (m.speed < 0.18) return set(m.crouched ? 'crouch' : 'idle', m.crouched ? 0 : 1);
  const back = m.forward < -0.3 * m.speed ? -1 : 1;
  if (m.crouched) return set('crouch', (back * m.speed) / CROUCH);
  // Between two gaits the present one stays: no flicker at the border.
  const runs = m.speed > (now === 'run' || now === 'sprint' ? 2 : 2.4), sprints = m.speed > (now === 'sprint' ? 4.9 : 5.3);
  return sprints ? set('sprint', m.speed / SPRINT) : runs ? set('run', (back * m.speed) / RUN) : set('walk', (back * m.speed) / WALK);
}

/** Metres between two footfalls at a speed. */
export function stepLength(speed: number, crouched: boolean): number {
  return crouched ? 0.5 : speed < 2.2 ? 0.5 + 0.17 * speed : Math.min(2, 0.55 + 0.21 * speed);
}
