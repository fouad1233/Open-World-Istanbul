/** The big street dogs: they sleep in everybody's way, know the neighbourhood, and cannot stand motorbikes at night. */
import type { Creature } from '../life/creature.ts';
import { danger, escape, flat, follow, GAITS, halt, walk, wander } from '../life/moving.ts';
import { likes } from '../life/food.ts';
import type { Surroundings } from '../life/surroundings.ts';

const G = GAITS.dog;
const PACE = 0.25;

export function settleDog(c: Creature, w: Surroundings): void {
  if (c.rng.chance(w.night > 0.5 ? 0.45 : 0.78)) rest(c, c.rng.range(10, 100));
  else idle(c, c.rng.range(1, 8));
}

function rest(c: Creature, seconds: number): void {
  halt(c);
  c.enter('rest', seconds);
  const clip = c.rng.weighted({ side: 5, lie: 3, sleep: 2.5, sit: seconds < 20 ? 2 : 0 });
  c.play(clip, 1);
  c.shut = clip === 'side' || clip === 'sleep' || (clip === 'lie' && c.rng.chance(0.4));
}

function idle(c: Creature, seconds: number): void {
  halt(c);
  c.enter('idle', seconds);
  c.shut = false;
  c.play(c.rng.weighted({ sit: 4, stand: 3, scratch: 0.7, stretch: 0 }), 0.6);
}

function bark(c: Creature, w: Surroundings, volume = 1): void {
  c.play('bark', 0.15);
  if (w.now - c.voiced < 0.55) return;
  c.voiced = w.now + c.rng.range(0, 0.5);
  w.voice(c, 'animal.dog', volume);
}

export function petDog(c: Creature, seconds: number): void {
  halt(c);
  c.enter('petted', seconds);
  c.play('petted', 0.4);
  c.shut = false;
}

export function dogBrain(c: Creature, dt: number, w: Surroundings): void {
  c.timer -= dt;
  const moving = c.mode === 'stroll' || c.mode === 'flee' || c.mode === 'eat' || c.mode === 'follow' || c.mode === 'chase';
  if (moving) {
    const left = walk(c, dt, w);
    if (c.mode === 'follow') heel(c, left, w);
    else if (left < 0.25 || c.timer <= 0) arrive(c, w);
  } else follow(c, dt, w);

  if ((c.think -= dt) > 0) return;
  c.think = PACE + c.rng.next() * 0.08;
  if (c.mode === 'petted') {
    if (c.timer > 0) return;
    idle(c, 4);
    c.play('sit', 0.6);
  }
  if (c.mode !== 'flee') {
    // A car has to come close before a dog gets up.
    const car = danger(c, w.movers, c.mode === 'rest' ? 0.9 : 1.4, (m) => (m.kind === 'car' || m.kind === 'bike') && m.speed > 2.5);
    if (car && c.mode !== 'chase') {
      c.shut = false;
      escape(c, w, car.x, car.z, 6);
      c.pace = G.run * 0.8 * c.scale;
      c.enter('flee', 2.5);
      return;
    }
    if (annoyed(c, w)) return;
    notice(c, w);
    if (w.now > c.full && c.mode !== 'eat' && smell(c, w)) return;
  }
  if (c.timer <= 0 && (c.mode === 'rest' || c.mode === 'idle')) next(c, w);
}

/** At night every motorbike is an enemy. */
function annoyed(c: Creature, w: Surroundings): boolean {
  if (w.night < 0.5) return false;
  for (const m of w.movers) {
    if (m.kind !== 'bike' || m.speed < 3) continue;
    const d = flat(c, m);
    if (d > 24) continue;
    c.shut = false;
    c.whom = c.watching = m;
    if (d < 15 && c.trust > 0.35) {
      // Runs along for a few metres, always beside the wheel and never before it.
      c.goal.x = m.x + m.vx * 0.35 + (m.vz / m.speed) * 2.2;
      c.goal.z = m.z + m.vz * 0.35 - (m.vx / m.speed) * 2.2;
      if (flat(c, c.home) < 45 && w.walkable(c.goal.x, c.goal.z) > 0) {
        if (c.mode !== 'chase') c.enter('chase', 5);
        c.pace = G.run * 0.85 * c.scale;
      }
    }
    if (c.mode !== 'chase') {
      halt(c);
      c.yaw += clampTurn(Math.atan2(c.position.x - m.x, c.position.z - m.z) - c.yaw);
      c.enter('idle', 1.4);
      bark(c, w);
    } else if (w.now - c.voiced > 0.6) {
      c.voiced = w.now;
      w.voice(c, 'animal.dog', 1);
    }
    return true;
  }
  return false;
}

function clampTurn(a: number): number {
  const t = ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return Math.max(-0.6, Math.min(0.6, t));
}

const face = { x: 0, y: 0, z: 0 };
function notice(c: Creature, w: Surroundings): void {
  const p = w.player;
  c.watching = null;
  if (!p?.onFoot) return;
  const d = flat(c, p.position), friend = c.friend > w.now && d < 30 && d > 3 && p.speed > 0.4;
  if (c.shut && !friend) return;
  if (d < 9) c.watching = Object.assign(face, { x: p.position.x, y: p.position.y + 1.5, z: p.position.z });
  // Whoever fed it has a friend until something more interesting happens.
  if (friend && (c.mode === 'idle' || c.mode === 'rest' || c.mode === 'stroll')) c.enter('follow', c.friend - w.now);
}

/** Trots behind its friend, stops when the friend stops, sits down when that takes long. */
function heel(c: Creature, left: number, w: Surroundings): void {
  const p = w.player;
  if (!p || !p.onFoot || c.friend < w.now || flat(c, p.position) > 40) {
    idle(c, 5);
    return;
  }
  const d = flat(c, p.position), back = Math.max(p.speed, 0.01);
  c.shut = false;
  c.watching = d < 9 ? Object.assign(face, { x: p.position.x, y: p.position.y + 1.5, z: p.position.z }) : null;
  if (p.speed > 0.4) {
    c.goal.x = p.position.x - (p.velocity.x / back) * 1.6 + (p.velocity.z / back) * (c.trust - 0.5) * 2;
    c.goal.z = p.position.z - (p.velocity.z / back) * 1.6 - (p.velocity.x / back) * (c.trust - 0.5) * 2;
    c.pace = Math.min(G.run, Math.max(p.speed * 1.05, d > 4 ? p.speed + 1.5 : 0)) * c.scale;
    c.whom = null;
  } else if (d > 2.4) {
    const k = 1.5 / d;
    c.goal.x = p.position.x + (c.position.x - p.position.x) * k;
    c.goal.z = p.position.z + (c.position.z - p.position.z) * k;
    c.pace = G.trot * 0.7;
  } else if (left < 0.3 && c.clip === 'stand') {
    if (c.rng.chance(0.006)) c.play('sit', 0.7);
  }
}

function smell(c: Creature, w: Surroundings): boolean {
  for (const f of w.food) {
    if (f.left <= 0 || f.flying || !likes(c.species, f.item) || flat(c, f) > 20 || !w.clear(c.position.x, c.position.z, f.x, f.z)) continue;
    const d = Math.max(flat(c, f), 0.1);
    c.goal.x = f.x + ((c.position.x - f.x) / d) * 0.6;
    c.goal.z = f.z + ((c.position.z - f.z) / d) * 0.6;
    c.whom = f;
    c.shut = false;
    c.pace = G.trot * c.scale;
    c.enter('eat', 14);
    return true;
  }
  return false;
}

function arrive(c: Creature, w: Surroundings): void {
  halt(c);
  if (c.mode === 'eat') {
    const f = c.whom as { left?: number } | null;
    if (c.timer > 0 && f && (f.left ?? 0) > 0) {
      f.left! -= 1;
      c.full = w.now + c.rng.range(60, 160);
      c.friend = w.now + c.rng.range(120, 220);
      c.enter('idle', c.rng.range(4, 6));
      c.play('eat', 0.4);
      return;
    }
  }
  if (c.mode === 'chase') {
    c.enter('idle', 3);
    bark(c, w);
    return;
  }
  idle(c, c.rng.range(3, 9));
}

function next(c: Creature, w: Surroundings): void {
  if (c.mode === 'rest' && c.rng.chance(0.6)) {
    c.shut = false;
    c.enter('idle', 3.5);
    c.play('stretch', 0.7);
    return;
  }
  const roll = c.rng.next(), roam = w.night > 0.5 ? 0.6 : 0.35;
  if (roll < roam && wander(c, w, c.home.x, c.home.z, 5, 30, 0.2)) {
    c.shut = false;
    c.pace = G.walk * c.scale * c.rng.range(0.9, 1.15);
    c.enter('stroll', 40);
  } else if (roll < 0.85) rest(c, c.rng.range(25, 120));
  else idle(c, c.rng.range(4, 12));
}
