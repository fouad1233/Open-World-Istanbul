/** Moments of skill: a tug of war on one key, a quick reaction, a leap, a landing. */
import type { ActionId, LocalText, Vec3 } from '@contracts';
import type { MissionPlace } from '@contracts/ext/missions.ts';
import type { Attempt } from './attempt.ts';

/** The bar starts in the middle; every tap lifts it, the opponent presses it down, harder as time goes on. */
export async function wrestle(m: Attempt, strength: number, text?: LocalText): Promise<boolean> {
  const input = m.game.services.tryGet('input');
  let bar = 0.5, time = 0;
  if (text) m.objective(text);
  const row = m.line({ tr: 'Bilek', en: 'Arm' }, () => '█'.repeat(Math.round(bar * 12)).padEnd(12, '░'));
  try {
    return await m.waits.ask({ kind: 'wrestle', keys: ['interact'] }, (dt) => {
      time += dt;
      if (input?.pressed('interact')) bar += 0.062;
      bar -= dt * strength * (0.2 + 0.012 * time) * (1 + 0.5 * Math.sin(time * 1.9));
      return bar >= 1 ? true : bar <= 0 ? false : undefined;
    });
  } finally {
    row();
  }
}

export async function react(m: Attempt, key: ActionId, opts: { text: LocalText; within: number }): Promise<boolean> {
  const input = m.game.services.tryGet('input');
  let left = opts.within;
  m.objective(opts.text);
  m.sound('ui.notify');
  return m.waits.ask({ kind: 'react', keys: [key] }, (dt) => (input?.pressed(key) ? true : (left -= dt) <= 0 ? false : undefined));
}

/** All wheels off the ground, or for vehicles without wheel data clearly above it. */
function flies(m: Attempt): boolean {
  const v = m.player?.vehicle;
  if (!v) return false;
  if (v.wheels?.length) return v.wheels.every((w) => !w.grounded);
  const { x, y, z } = v.position, world = m.game.services.tryGet('world');
  return !!world && y - world.surfaceHeight(x, z, y + 1) > 0.6;
}

export async function leap(m: Attempt, metres: number, text?: LocalText): Promise<{ metres: number; seconds: number }> {
  if (text) m.objective(text);
  let from: Vec3 | null = null, seconds = 0;
  return m.waits.ask({ kind: 'leap', vehicle: m.player?.vehicle ?? undefined }, (dt) => {
    const v = m.player?.vehicle, p = v?.position;
    if (!p) {
      from = null;
      return undefined;
    }
    if (flies(m)) {
      from ??= [p.x, p.y, p.z];
      seconds += dt;
      return undefined;
    }
    if (!from) return undefined;
    const far = Math.hypot(p.x - from[0], p.z - from[2]), result = { metres: far, seconds };
    from = null;
    seconds = 0;
    if (far >= metres) return result;
    if (far > 3) m.game.events.emit('ui:toast', { text: { tr: `${far.toFixed(1)} m · en az ${metres} m lazım`, en: `${far.toFixed(1)} m · you need ${metres} m` }, seconds: 3 });
    return undefined;
  });
}

export async function landing(m: Attempt, at: MissionPlace, opts: { radius: number; text?: LocalText }): Promise<number> {
  if (opts.text) m.objective(opts.text);
  const live = m.places.live(at), g = m.guide(live, 'target', opts.radius, { way: false });
  let flown = false;
  try {
    return await m.waits.ask({ kind: 'landing', at: live, radius: opts.radius }, () => {
      g.move();
      const p = m.player;
      if (!p) return undefined;
      const air = p.mode === 'parachute' || (!p.grounded && Math.abs(p.velocity.y) > 4);
      if (air) flown = true;
      return flown && !air && (p.grounded || p.mode === 'swim') ? m.distance(live()) : undefined;
    });
  } finally {
    g.remove();
  }
}
