import { turnTowards } from '../body/movement.ts';
import type { Person } from '../body/person.ts';
import type { Street } from './street.ts';
import { RANK, start } from './task.ts';
import { Call, Fight, Flee, Freeze } from './tasks/danger.ts';

/** Seconds between two remarks to the player from anybody, and from the same person. */
const ANYBODY = 9, SAME = 60;

/** What somebody notices five times a second: cars that come at them, a weapon, the player who runs into them. */
export function sense(p: Person, s: Street, dt: number): void {
  const rank = p.task?.rank ?? 0;
  if (rank >= RANK.body || p.flying) return;
  cars(p, s);
  const me = s.player;
  if (!me?.onFoot || Math.abs(me.position.y - p.position.y) > 3) return;
  const d = p.far(me.position.x, me.position.z);
  if (d > 26) return;
  if (me.armed && rank < RANK.danger && !p.tags.has('interior')) weapon(p, s, d, dt);
  else if (d < 0.75 && me.speed > 1.5) bumped(p, s, me.speed);
  else if (d < 3.2 && rank <= RANK.social) meets(p, s, d);
}

/** Out of the way of a bumper: a jump to the side, and a few words. */
function cars(p: Person, s: Street): void {
  if (p.dodge > 0 || p.fixed) return;
  const { x, y, z } = p.position;
  for (const m of s.movers) {
    if (m.speed < 2.5 || Math.abs(m.y - y) > 2.5) continue;
    const dx = x - m.x, dz = z - m.z, ux = m.vx / m.speed, uz = m.vz / m.speed, along = dx * ux + dz * uz - m.long, off = dx * -uz + dz * ux;
    if (along < -m.long || along > m.speed * 1.5 + 1 || Math.abs(off) > m.wide + 0.65) continue;
    const side = off >= 0 ? 1 : -1, quick = p.tags.has('elder') ? 2.2 : 3.6;
    p.dodgeX = -uz * side * quick;
    p.dodgeZ = ux * side * quick;
    p.dodge = Math.min(0.75, (m.wide + 0.9 - Math.abs(off)) / quick + 0.15);
    p.fear = Math.min(1, p.fear + 0.25);
    const line = p.distance < 30 && s.now - p.spoke > 6 ? s.line(p, 'car') : null;
    if (line) p.say(line, 2.4);
    if (m.player && m.speed > 9 && p.rng.chance(0.12)) p.later.unshift(new Call('reckless', [m.x, m.y, m.z]));
    if (m.speed > 7 && (p.task?.rank ?? 0) < RANK.ordered) start(p, s, new Flee([m.x, m.y, m.z], 3, false));
    return;
  }
}

function weapon(p: Person, s: Street, d: number, dt: number): void {
  const me = s.player!, seen = d < 5 || turnTowards(p, me.position.x, me.position.z) < 1.5;
  if (!seen || p.tags.has('police')) return;
  // A gun that only hangs there makes people uneasy; one that points at them stops their heart.
  const at = turnFrom(me, p), pointed = me.aims && at < 0.22 && d < 16;
  p.fear = Math.min(1, p.fear + dt * (pointed ? 5 : me.aims ? 1.4 : 0.35));
  if (p.fear < 0.55) return;
  const { courage } = p.kin, luck = p.rng.next(), from = [me.position.x, me.position.y, me.position.z] as const;
  if (pointed && luck < 0.72) start(p, s, new Freeze());
  else if (courage > 0.6 && luck < courage * 0.35 && d < 7) start(p, s, new Fight(s.suspect!));
  else if (d > 14 && luck < 0.35) start(p, s, new Call('weapon', from));
  else start(p, s, new Flee(from, 16));
}

const turnFrom = (me: { position: Readonly<{ x: number; z: number }>; yaw: number }, p: Person): number => {
  const a = Math.atan2(me.position.x - p.position.x, me.position.z - p.position.z) - me.yaw;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

function bumped(p: Person, s: Street, speed: number): void {
  if (s.now - p.noticed < 1.2) return;
  p.noticed = s.now;
  p.anger += speed > 4 ? 0.45 : 0.22;
  p.gesture('hit', true);
  const me = s.player!, line = s.line(p, p.anger > 0.8 ? 'angry' : 'bump');
  if (line) p.say(line, 2.6);
  if (speed > 5.2 && p.rng.chance(0.35)) p.damage({ amount: 2, type: 'collision', impulse: [me.velocity.x * 40, 60, me.velocity.z * 40] });
  else if (p.anger > 1 && p.kin.courage > 0.4) start(p, s, new Fight(s.suspect!));
}

/** The player stands close by: a look, a greeting, a remark about the hat. */
function meets(p: Person, s: Street, d: number): void {
  const me = s.player!;
  if (me.speed > 2.4 || s.now - p.noticed < SAME || turnTowards(p, me.position.x, me.position.z) > 1.1) return;
  p.noticed = s.now;
  p.handle.lookAt({ x: me.position.x, y: me.position.y + 1.6, z: me.position.z });
  if (s.now - s.remarked < ANYBODY) return;
  if (!p.rng.chance(d < 2 ? 0.55 : 0.3)) return;
  const line = (p.rng.chance(0.4) ? s.line(p, 'looks') : null) ?? s.line(p, 'greet');
  if (!line) return;
  s.remarked = s.now;
  p.say(line, 3);
  if (p.rng.chance(0.25) && !p.umbrella) p.gesture('wave', true);
}
