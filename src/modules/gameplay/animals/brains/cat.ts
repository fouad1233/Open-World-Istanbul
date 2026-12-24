/** Cats: they sleep where it is warm, walk along walls, run from dogs and cars, and come when they feel like it. */
import type { ClipId } from '@kit/animal/index.ts';
import type { Creature } from '../life/creature.ts';
import { beginLeap, danger, escape, flat, follow, GAITS, halt, leap, walk, wander } from '../life/moving.ts';
import { likes } from '../life/food.ts';
import type { Surroundings } from '../life/surroundings.ts';

const G = GAITS.cat;
/** Seconds between two thoughts. */
const PACE = 0.22;

export function settleCat(c: Creature, w: Surroundings): void {
  if (!c.rng.chance(w.night > 0.5 ? 0.4 : 0.62)) return idle(c, c.rng.range(1, 8));
  // First the place, then the pose: nobody lies at full length on a chair.
  const p = c.rng.chance(0.75) ? w.perch(c, 12) : null;
  if (p) {
    Object.assign(c.position, { x: p.x, y: p.y, z: p.z });
    c.yaw = p.yaw;
    c.perch = p.y;
    c.release = p.release;
  }
  rest(c, c.rng.range(5, 70));
}

function rest(c: Creature, seconds: number): void {
  halt(c);
  c.enter('rest', seconds);
  const deep = seconds > 18;
  const clip: ClipId = deep ? c.rng.weighted({ sleep: 5, side: c.perch === null ? 2 : 0, lie: 2 }) : c.rng.weighted({ lie: 4, sit: 3 });
  c.play(clip, 0.9);
  c.shut = clip === 'sleep' || clip === 'side' || (clip === 'lie' && c.rng.chance(0.4));
}

function idle(c: Creature, seconds: number): void {
  halt(c);
  c.enter('idle', seconds);
  c.shut = false;
  c.play(c.rng.weighted({ sit: 5, groom: c.perch === null ? 3 : 2, stand: 2, scratch: 0.8 }), 0.5);
}

function run(c: Creature, w: Surroundings, x: number, z: number, seconds: number, metres: number): void {
  c.shut = false;
  c.watching = null;
  escape(c, w, x, z, metres);
  c.enter('flee', seconds);
  c.pace = G.run * c.scale;
  if (c.perch !== null) jumpDown(c, w);
}

function jumpDown(c: Creature, w: Surroundings): void {
  c.leavePerch();
  const dx = c.goal.x - c.position.x, dz = c.goal.z - c.position.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, 1.5), x = c.position.x + (dx / d) * r, z = c.position.z + (dz / d) * r;
  const goal = { ...c.goal };
  beginLeap(c, { x, y: w.ground(x, z, c.position.y), z });
  c.home.x = x;
  c.home.z = z;
  after.set(c, goal);
}

/** Where a cat runs after it has landed. */
const after = new WeakMap<Creature, { x: number; y: number; z: number }>();

/** A cat in a room: asleep, or awake and looking on. */
export function nap(c: Creature): void {
  halt(c);
  c.perch = c.position.y;
  c.enter('rest', c.rng.range(20, 80));
  c.play(c.rng.weighted({ sleep: 5, lie: 3, sit: 1 }), 0.9);
  c.shut = c.clip === 'sleep' || (c.clip === 'lie' && c.rng.chance(0.4));
}

export function catBrain(c: Creature, dt: number, w: Surroundings): void {
  if (c.house) {
    if ((c.timer -= dt) <= 0) nap(c);
    return;
  }
  if (c.jump) {
    if (leap(c, dt)) return;
    const goal = after.get(c);
    after.delete(c);
    if (goal && c.mode === 'flee') Object.assign(c.goal, goal);
    else if (c.mode === 'climb') {
      c.perch = c.position.y;
      if (c.rng.chance(0.5)) rest(c, c.rng.range(20, 90));
      else idle(c, c.rng.range(4, 12));
    } else idle(c, 2);
    return;
  }
  c.timer -= dt;
  if (c.mode === 'flee' || c.mode === 'stroll' || c.mode === 'approach' || c.mode === 'eat') {
    const left = walk(c, dt, w);
    if (left < 0.15 || c.timer <= 0) arrive(c, w);
  } else if (c.perch === null) follow(c, dt, w);

  if ((c.think -= dt) > 0) return;
  c.think = PACE + c.rng.next() * 0.08;
  if (c.mode === 'petted') {
    if (c.timer > 0) return;
    c.shut = false;
    idle(c, 5);
    c.play('sit', 0.6);
  }
  if (frightened(c, w)) return;
  if (c.perch !== null && c.rng.chance(0.15)) {
    // The car under it has driven off.
    const top = w.top(c.position.x, c.position.z, c.position.y + 0.4);
    if (top === null || Math.abs(top - c.position.y) > 0.25) {
      if (!wander(c, w, c.position.x, c.position.z, 2, 5, 0.01)) Object.assign(c.goal, c.position);
      c.enter('flee', 1.5);
      c.pace = G.trot;
      jumpDown(c, w);
      return;
    }
  }
  notice(c, w);
  if (c.mode !== 'eat' && w.now > c.full && smell(c, w)) return;
  if (c.timer <= 0 && (c.mode === 'rest' || c.mode === 'idle')) next(c, w);
}

function frightened(c: Creature, w: Surroundings): boolean {
  if (c.mode === 'flee') return false;
  const high = c.perch !== null;
  const m = danger(c, w.movers, high ? 0.3 : 1.7, (k) => (k.kind === 'car' || k.kind === 'bike') && k.speed > 2.5) ?? danger(c, w.movers, high ? 1 : 4.5, (k) => k.kind === 'dog' && k.speed > 0.4);
  if (m) {
    run(c, w, m.x - m.vx * 0.2, m.z - m.vz * 0.2, 4, c.rng.range(7, 13));
    return true;
  }
  const p = w.player;
  if (p?.onFoot && p.speed > 3.8 && c.friend < w.now && flat(c, p.position) < 1.6 + (1 - c.trust) * 3 && Math.abs(p.position.y - c.position.y) < 3) {
    run(c, w, p.position.x, p.position.z, 3, c.rng.range(5, 10));
    return true;
  }
  return false;
}

function notice(c: Creature, w: Surroundings): void {
  const p = w.player;
  c.watching = null;
  if (!p?.onFoot || c.shut || c.mode === 'eat' || Math.abs(p.position.y - c.position.y) > 2.5) return;
  const d = flat(c, p.position), known = c.friend > w.now;
  if (d < 7) c.watching = eyeLevel(p.position);
  // A friendly cat gets up, tail high, and comes to say hello.
  if (d < (known ? 14 : 5.5) && d > 0.9 && p.speed < 1.8 && c.mode === 'idle' && c.perch === null && (known || c.trust > 0.55) && c.rng.chance(known ? 0.3 : 0.05)) {
    greet(c, w, p.position);
    if (c.rng.chance(0.5)) w.voice(c, 'animal.cat', 0.6);
  }
}

const eyes = { x: 0, y: 0, z: 0 };
function eyeLevel(p: Readonly<{ x: number; y: number; z: number }>): typeof eyes {
  eyes.x = p.x;
  eyes.y = p.y + 1.5;
  eyes.z = p.z;
  return eyes;
}

function greet(c: Creature, _w: Surroundings, p: Readonly<{ x: number; z: number }>): void {
  const a = c.rng.range(-0.7, 0.7) + Math.atan2(c.position.z - p.z, c.position.x - p.x);
  c.goal.x = p.x + Math.cos(a) * 0.45;
  c.goal.z = p.z + Math.sin(a) * 0.45;
  c.pace = G.walk * 1.6 * c.scale;
  c.enter('approach', 12);
}

function smell(c: Creature, w: Surroundings): boolean {
  if (c.mode === 'rest' && c.shut && !c.rng.chance(0.2)) return false;
  for (const f of w.food) {
    if (f.left <= 0 || f.flying || !likes(c.species, f.item) || flat(c, f) > 16 || !w.clear(c.position.x, c.position.z, f.x, f.z)) continue;
    const a = c.rng.next() * 6.28;
    c.goal.x = f.x + Math.cos(a) * 0.2;
    c.goal.z = f.z + Math.sin(a) * 0.2;
    c.whom = f;
    c.shut = false;
    c.pace = G.trot * c.scale;
    c.enter('eat', 14);
    if (c.perch !== null) {
      c.mode = 'flee';
      jumpDown(c, w);
    }
    return true;
  }
  return false;
}

function arrive(c: Creature, w: Surroundings): void {
  const p = w.player;
  if (c.mode === 'flee') {
    halt(c);
    c.enter('idle', c.rng.range(2, 5));
    c.play('crouch', 0.3);
  } else if (c.mode === 'approach' && p && c.timer > 0 && flat(c, p.position) < 1.1) {
    // Rubs along the legs, then sits down and looks up.
    halt(c);
    c.enter('idle', c.rng.range(3, 6));
    c.play('petted', 0.4);
    w.voice(c, 'animal.cat', 0.5);
  } else if (c.mode === 'eat') {
    const f = c.whom as { left?: number } | null;
    halt(c);
    if (c.timer > 0 && f && (f.left ?? 0) > 0) {
      f.left! -= 1;
      c.full = w.now + c.rng.range(40, 120);
      c.friend = w.now + 240;
      c.enter('idle', c.rng.range(4, 7));
      c.play('eat', 0.4);
    } else idle(c, 2);
  } else idle(c, c.rng.range(3, 12));
}

/** What a cat thinks of next. */
function next(c: Creature, w: Surroundings): void {
  if (c.mode === 'rest') {
    // Nobody gets up without stretching.
    c.shut = false;
    c.enter('idle', 3.4);
    c.play('stretch', 0.6);
    return;
  }
  const roll = c.rng.next();
  if (c.perch !== null) {
    if (roll < 0.55) rest(c, c.rng.range(15, 80));
    else if (roll < 0.8) idle(c, c.rng.range(4, 10));
    else if (wander(c, w, c.position.x, c.position.z, 2, 6)) {
      c.enter('flee', 8);
      c.pace = G.walk * c.scale;
      jumpDown(c, w);
    } else idle(c, 6);
    return;
  }
  if (roll < 0.25 && c.distance > 3) {
    const p = w.perch(c, 7);
    if (p) {
      c.release = p.release;
      if (flat(c, p) < 2.2) {
        c.enter('climb', 3);
        beginLeap(c, p);
      } else {
        p.release?.();
        c.release = null;
        c.goal.x = p.x + (c.position.x - p.x) / flat(c, p);
        c.goal.z = p.z + (c.position.z - p.z) / flat(c, p);
        c.pace = G.walk * c.scale;
        c.enter('stroll', 20);
      }
      return;
    }
  }
  if (roll < 0.6 && wander(c, w, c.home.x, c.home.z, 2, 14)) {
    c.pace = G.walk * c.scale * c.rng.range(0.85, 1.3);
    c.enter('stroll', 25);
  } else if (roll < 0.78) rest(c, c.rng.range(12, 60));
  else idle(c, c.rng.range(4, 12));
}
