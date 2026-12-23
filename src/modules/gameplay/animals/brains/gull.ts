/** Gulls (and crows): they circle, hang in the wind behind ferries, sit on roofs, dive for simit and fight for fish. */
import { clamp, damp, TAU } from '@core';
import type { Creature } from '../life/creature.ts';
import { likes } from '../life/food.ts';
import { danger, flat, fly, follow, halt, walk, wings, WINGS } from '../life/moving.ts';
import type { Morsel, Surroundings, Vessel } from '../life/surroundings.ts';

const PACE = 0.3;

interface Flight {
  /** Centre, radius and height of the circle, direction of turn. */
  x: number;
  z: number;
  r: number;
  y: number;
  side: 1 | -1;
  angle: number;
  /** Place behind the ferry: metres aft, to the side, above. */
  vessel: Vessel | null;
  aft: number;
  beam: number;
  up: number;
  food: Morsel | null;
}
const flights = new WeakMap<Creature, Flight>();

function flight(c: Creature): Flight {
  let f = flights.get(c);
  if (!f) flights.set(c, (f = { x: c.home.x, z: c.home.z, r: c.rng.range(12, 34), y: c.home.y + c.rng.range(12, 30), side: c.rng.chance(0.5) ? 1 : -1, angle: c.rng.next() * TAU, vessel: null, aft: c.rng.range(2, 15), beam: c.rng.range(-8, 8), up: c.rng.range(3, 10), food: null }));
  return f;
}

/** Bird life at the first moment: some in the air, some on a roof, some on the water or the quay. */
export function settleGull(c: Creature, w: Surroundings): void {
  const roll = c.rng.next(), crow = c.species === 'crow';
  if (roll < (crow ? 0.25 : 0.52)) return soar(c, w, true);
  const roost = roll < 0.82 ? w.roost(c, 45) : null;
  if (roost) {
    Object.assign(c.position, roost);
    c.perch = roost.y;
    sit(c, c.rng.range(10, 90));
  } else if (!crow && w.water(c.position.x, c.position.z)) float(c, c.rng.range(15, 60));
  else ground(c);
}

export function soar(c: Creature, w: Surroundings, placed = false): void {
  const f = flight(c);
  c.leavePerch();
  c.enter('fly', c.rng.range(25, 90));
  f.y = Math.max(w.ground(f.x, f.z), 0) + c.rng.range(c.species === 'crow' ? 8 : 12, c.species === 'crow' ? 20 : 38);
  if (!placed) return;
  c.position.x = f.x + Math.cos(f.angle) * f.r;
  c.position.z = f.z + Math.sin(f.angle) * f.r;
  c.position.y = f.y;
  c.velocity.x = -Math.sin(f.angle) * f.side * 8;
  c.velocity.z = Math.cos(f.angle) * f.side * 8;
  c.yaw = Math.atan2(-c.velocity.x, -c.velocity.z);
  c.play('glide', 0.01);
}

function sit(c: Creature, seconds: number): void {
  halt(c);
  c.pitch = c.roll = 0;
  c.enter('perched', seconds);
  c.play(c.rng.weighted({ stand: 4, rest: 3, preen: 2 }), 0.5);
}

function float(c: Creature, seconds: number): void {
  halt(c);
  c.enter('float', seconds);
  c.play('rest', 0.5);
  c.velocity.x = c.rng.range(-0.15, 0.15);
  c.velocity.z = c.rng.range(-0.15, 0.15);
}

function ground(c: Creature): void {
  halt(c);
  c.enter('idle', c.rng.range(2, 6));
  c.play(c.rng.weighted({ stand: 4, peck: 2, preen: 1, call: c.species === 'gull' ? 0.7 : 0 }), 0.4);
}

/** Up and away; used by the scare as well. */
export function takeOff(c: Creature, w: Surroundings, fromX = c.position.x, fromZ = c.position.z): void {
  const a = Math.atan2(c.position.z - fromZ, c.position.x - fromX) + c.rng.range(-0.6, 0.6);
  soar(c, w);
  c.velocity.x = Math.cos(a) * 2.5;
  c.velocity.z = Math.sin(a) * 2.5;
  c.velocity.y = 2.2;
  c.play('flap', 0.12, 4.2);
}

export function gullBrain(c: Creature, dt: number, w: Surroundings): void {
  c.timer -= dt;
  const f = flight(c), wing = WINGS[c.species as 'gull'];
  switch (c.mode) {
    case 'fly': {
      // Ahead on the circle, the circle drifts with the wind and breathes.
      const a = Math.atan2(c.position.z - f.z, c.position.x - f.x) + f.side * 0.55;
      const y = f.y + Math.sin(w.now * 0.21 + f.angle) * 4;
      fly(c, dt, f.x + Math.cos(a) * f.r, y, f.z + Math.sin(a) * f.r, wing.cruise * (0.9 + 0.12 * Math.sin(w.now * 0.4 + f.angle * 3)));
      wings(c, y - c.position.y > 1.5 ? 0.7 : c.species === 'crow' ? 0.45 : Math.sin(w.now * 0.5 + f.angle * 5) > 0.75 ? 0.4 : 0);
      break;
    }
    case 'escort': escort(c, dt, w, f); break;
    case 'dive': {
      const m = f.food;
      if (!m || m.left <= 0 || c.timer <= 0) {
        soar(c, w);
        break;
      }
      fly(c, dt, m.x, m.y + 0.15, m.z, wing.cruise * 1.35);
      wings(c, c.position.y - m.y > 2 ? 0 : 0.8);
      if (Math.hypot(c.position.x - m.x, c.position.y - m.y, c.position.z - m.z) < 0.9) seize(c, w, m);
      break;
    }
    case 'land': {
      const left = Math.hypot(c.goal.x - c.position.x, c.goal.y - c.position.y, c.goal.z - c.position.z), near = left < 5;
      fly(c, dt, c.goal.x, c.goal.y + (near ? 0 : Math.min(3, left * 0.18)), c.goal.z, near ? 4.5 : wing.cruise, near);
      if (near) c.play('brake', 0.3, 3.6);
      else wings(c, c.goal.y > c.position.y ? 0.8 : 0.2);
      if (left < 0.18) touch(c, w);
      else if (c.timer <= 0) soar(c, w);
      break;
    }
    case 'float':
      c.position.x += c.velocity.x * dt;
      c.position.z += c.velocity.z * dt;
      c.position.y = damp(c.position.y, w.ground(c.position.x, c.position.z) - 0.045 * c.scale, 8, dt);
      c.pitch = damp(c.pitch, 0, 4, dt);
      c.roll = 0.05 * Math.sin(w.now * 1.3 + f.angle);
      break;
    case 'stroll': case 'eat':
      if (walk(c, dt, w) < 0.2 || c.timer <= 0) {
        if (c.mode === 'eat' && f.food && f.food.left > 0) seize(c, w, f.food);
        else ground(c);
      }
      break;
    default:
      if (c.perch === null) follow(c, dt, w);
  }

  if ((c.think -= dt) > 0) return;
  c.think = PACE + c.rng.next() * 0.1;
  const down = c.mode === 'perched' || c.mode === 'float' || c.mode === 'idle' || c.mode === 'stroll' || c.mode === 'eat';
  if (down && disturbed(c, w)) return;
  if (w.food.length && c.mode !== 'dive' && c.mode !== 'eat' && seekFood(c, w, f)) return;
  if (c.species === 'gull' && c.mode === 'fly' && w.vessels.length && c.rng.chance(0.25)) join(c, w, f);
  if (c.timer <= 0) next(c, w, f);
  if (c.species === 'gull' && c.rng.chance(c.mode === 'escort' ? 0.02 : 0.006)) w.voice(c, c.rng.chance(0.7) ? 'animal.gull' : 'animal.gull-laugh', 0.8);
  if (c.species === 'crow' && c.rng.chance(0.006)) w.voice(c, 'animal.crow', 0.8);
}

/** Hangs in the moving air behind the ferry, slides from side to side, falls back and catches up. */
function escort(c: Creature, dt: number, w: Surroundings, f: Flight): void {
  const v = f.vessel;
  if (!v || !w.vessels.includes(v) || c.timer <= 0 || Math.hypot(v.velocity.x, v.velocity.z) < 1) {
    f.vessel = null;
    f.x = c.position.x;
    f.z = c.position.z;
    soar(c, w);
    return;
  }
  const s = w.now * 0.35 + f.angle * 4, aft = v.length / 2 + f.aft + Math.sin(s * 0.7) * 3, beam = f.beam + Math.sin(s) * 2.6, up = f.up + Math.sin(s * 1.3 + 1) * 1.1;
  const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), x = v.position.x + sn * aft + cs * beam, z = v.position.z + cs * aft - sn * beam, y = v.position.y + up + 2;
  // Velocity relative to the ship: the target moves, so aim ahead of it.
  const p = c.position, gap = Math.hypot(x - p.x, y - p.y, z - p.z), speed = Math.hypot(v.velocity.x, v.velocity.z);
  const k = Math.min(1, 6 / Math.max(gap, 0.1)) * 0.9, gx = v.velocity.x + (x - p.x) * k, gy = (y - p.y) * k, gz = v.velocity.z + (z - p.z) * k, want = Math.hypot(gx, gy, gz) || 1;
  fly(c, dt, p.x + (gx / want) * 40, p.y + (gy / want) * 40, p.z + (gz / want) * 40, Math.min(want, speed + 7));
  wings(c, gap > 7 ? 0.8 : Math.sin(s * 2.3) > 0.45 ? 0.5 : 0);
  if (gap < 12) c.yaw += clamp(((v.yaw - c.yaw + Math.PI * 3) % TAU) - Math.PI, -1, 1) * Math.min(1, dt * 1.5);
}

function join(c: Creature, w: Surroundings, f: Flight): void {
  for (const v of w.vessels) {
    if (flat(c, v.position) > 170 || Math.hypot(v.velocity.x, v.velocity.z) < 2) continue;
    f.vessel = v;
    c.enter('escort', c.rng.range(60, 200));
    return;
  }
}

function disturbed(c: Creature, w: Surroundings): boolean {
  if (c.perch !== null && c.perch > (w.player?.position.y ?? 0) + 3) return false;
  const m = danger(c, w.movers, 2.2, (k) => (k.kind !== 'boat' && k.speed > 2.4) || k.kind === 'dog'), p = w.player;
  if (m) takeOff(c, w, m.x, m.z);
  else if (p && flat(c, p.position) < (p.speed > 2.5 ? 5 : 1.5) && Math.abs(p.position.y - c.position.y) < 3) takeOff(c, w, p.position.x, p.position.z);
  else return false;
  return true;
}

function seekFood(c: Creature, w: Surroundings, f: Flight): boolean {
  if (c.species === 'crow' && !c.rng.chance(0.3)) return false;
  for (const m of w.food) {
    const d = flat(c, m);
    if (m.left <= 0 || !likes(c.species, m.item) || d > 70 || (w.now < c.full && d > 6)) continue;
    f.food = m;
    if (c.perch === null && !m.flying && d < 4 && (c.mode === 'idle' || c.mode === 'stroll')) {
      c.goal.x = m.x;
      c.goal.z = m.z;
      c.pace = 1.1;
      c.enter('eat', 6);
    } else {
      if (c.mode === 'perched' || c.mode === 'float' || c.mode === 'idle') {
        c.velocity.y = 2;
        c.leavePerch();
      }
      c.enter('dive', 9);
    }
    return true;
  }
  return false;
}

/** Has it. On the ground the others want it too. */
function seize(c: Creature, w: Surroundings, m: Morsel): void {
  m.left--;
  c.full = w.now + c.rng.range(4, 14);
  w.voice(c, 'animal.gull', 0.9);
  if (m.flying || w.water(m.x, m.z)) {
    soar(c, w);
    c.velocity.y = 2.5;
    return;
  }
  c.position.y = w.ground(c.position.x, c.position.z, c.position.y + 0.5);
  halt(c);
  c.enter('idle', c.rng.range(1.5, 3.5));
  c.play(m.left > 0 && c.rng.chance(0.6) ? 'squabble' : 'peck', 0.2);
}

function touch(c: Creature, w: Surroundings): void {
  Object.assign(c.position, c.goal);
  c.pitch = c.roll = 0;
  const level = w.ground(c.goal.x, c.goal.z, c.goal.y + 0.5);
  if (w.water(c.goal.x, c.goal.z)) float(c, c.rng.range(20, 80));
  else if (c.goal.y > level + 0.6) {
    c.perch = c.goal.y;
    sit(c, c.rng.range(20, 120));
  } else ground(c);
}

function next(c: Creature, w: Surroundings, f: Flight): void {
  const roll = c.rng.next();
  if (c.mode === 'fly' || c.mode === 'escort') {
    const roost = roll < 0.55 ? w.roost(c, 60) : null;
    if (roost) Object.assign(c.goal, roost);
    else if (roll < 0.85) {
      // Down to the water or to an open place.
      const a = c.rng.next() * TAU, r = c.rng.range(5, 40), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, wet = w.water(x, z);
      if (!(wet ? c.species === 'gull' : w.walkable(x, z) > 0.3)) {
        c.timer = 6;
        return;
      }
      Object.assign(c.goal, { x, y: w.ground(x, z), z });
    } else {
      f.x += c.rng.range(-30, 30);
      f.z += c.rng.range(-30, 30);
      if (Math.hypot(f.x - c.home.x, f.z - c.home.z) > 90) [f.x, f.z] = [c.home.x, c.home.z];
      f.r = c.rng.range(10, 36);
      c.timer = c.rng.range(20, 60);
      return;
    }
    c.enter('land', 22);
    return;
  }
  if (c.mode === 'perched' || c.mode === 'float') {
    if (roll < 0.35) takeOff(c, w);
    else if (c.mode === 'float') c.timer = 20;
    else {
      sit(c, c.rng.range(15, 60));
      if (c.species === 'gull' && roll > 0.85) {
        c.play('call', 0.3);
        c.timer = 3;
        w.voice(c, 'animal.gull-laugh', 1);
      }
    }
    return;
  }
  if (roll < 0.5) {
    c.goal.x = c.position.x + c.rng.range(-3, 3);
    c.goal.z = c.position.z + c.rng.range(-3, 3);
    if (w.walkable(c.goal.x, c.goal.z) > 0.1) {
      c.pace = 0.55;
      c.enter('stroll', 8);
      return;
    }
  }
  if (roll < 0.68) takeOff(c, w);
  else ground(c);
}
