import { angleDelta, dampAngle } from '@core';
import type { Mover, Street } from '../mind/street.ts';
import { isFoot, isRoad, roomOf } from '../nav/cells.ts';
import type { Person } from './person.ts';

/** Metres somebody looks ahead for others. */
const SIGHT = 2.6;
/** Seconds without progress until a new way is looked for. */
const PATIENCE = 2.5;
const slot = { right: 0, back: 0 };

/** Every frame: moves the body on. A few array reads per person. */
export function advance(p: Person, s: Street, dt: number): void {
  const { position: o, velocity: v, handle } = p;
  if (p.flying) return fly(p, s, dt);
  if (p.fixed) {
    if (p.facing !== null) handle.yaw = p.yaw = dampAngle(p.yaw, p.facing, 6, dt);
    return;
  }
  let vx = v.x, vz = v.z;
  if (p.dodge > 0) {
    p.dodge -= dt;
    vx += p.dodgeX;
    vz += p.dodgeZ;
  }
  if (vx || vz) {
    const x = o.x + vx * dt, z = o.z + vz * dt;
    // Walls stop only the part of the step that leads into them.
    if (s.map.free(x, z) || !s.map.free(o.x, o.z)) {
      o.x = x;
      o.z = z;
    } else {
      // Slide along the wall, and a little towards the middle of the own square metre: corners do not hold anybody.
      if (s.map.free(x, o.z)) o.x = x;
      else v.x = (Math.floor(o.x) + 0.5 - o.x) * 0.8;
      if (s.map.free(o.x, z)) o.z = z;
      else v.z = (Math.floor(o.z) + 0.5 - o.z) * 0.8;
    }
    o.y += v.y * dt;
  }
  const speed = Math.hypot(v.x, v.z), want = speed > 0.25 ? Math.atan2(-v.x, -v.z) : p.facing;
  if (want !== null) handle.yaw = p.yaw = dampAngle(p.yaw, want, speed > 2.5 ? 9 : 5.5, dt);
}

/** A few times a second: where to put the next steps. */
export function steer(p: Person, s: Street, dt: number): void {
  if (p.flying || p.fixed) return;
  const { position: o, velocity: v } = p;
  let wx = 0, wz = 0, pace = p.pace;
  const party = p.party, leader = party && party.leader !== p && p.task?.id === 'together' ? party.leader : null;
  if (leader) {
    party!.slot(p, roomOf(s.map.cell(leader.position.x, leader.position.z)), slot);
    const sn = Math.sin(leader.yaw), cs = Math.cos(leader.yaw), { x: lx, z: lz } = leader.position;
    let tx = lx + cs * slot.right + sn * slot.back, tz = lz - sn * slot.right + cs * slot.back;
    if (!isFoot(s.map.cell(tx, tz)) && isFoot(s.map.cell(lx, lz))) {
      // The pavement is too narrow: one behind the other.
      const back = party!.members.indexOf(p) * 0.85;
      tx = lx + sn * back;
      tz = lz + cs * back;
    }
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), lead = Math.hypot(leader.velocity.x, leader.velocity.z);
    if (d > 9 || (d > 2.5 && p.next < p.path.length)) return walk(p, s, dt, p.stride * 1.5);
    p.stop();
    if (lead > 0.2 || d > 0.35) {
      const k = Math.min(1.5, d * 0.9);
      wx = leader.velocity.x + (dx / (d || 1)) * k;
      wz = leader.velocity.z + (dz / (d || 1)) * k;
      pace = Math.min(Math.hypot(wx, wz), Math.max(lead * 1.45, p.stride * 1.35));
    } else pace = 0;
    p.stuck = lead > 0.5 && d > 2 && Math.hypot(v.x, v.z) < 0.3 ? p.stuck + dt : 0;
    return drive(p, s, dt, wx, wz, pace);
  }
  walk(p, s, dt, pace);
}

/** Along the path. */
function walk(p: Person, s: Street, dt: number, pace: number): void {
  const { position: o, velocity: v, path } = p;
  let wx = 0, wz = 0;
  if (p.next < path.length && pace > 0) {
    let to = path[p.next]!, dx = to.x - o.x, dz = to.z - o.z, d = Math.hypot(dx, dz);
    // Reached, or already past it.
    const last = p.next === path.length - 1, near = last ? 0.35 : 0.75;
    if (d < near || (d < 1.6 && !last && dx * v.x + dz * v.z < 0)) {
      p.next++;
      p.waited = 0;
      if (p.next >= path.length) return drive(p, s, dt, 0, 0, 0);
      to = path[p.next]!;
      dx = to.x - o.x;
      dz = to.z - o.z;
      d = Math.hypot(dx, dz);
    }
    if (to.cross && !isRoad(s.map.cell(o.x, o.z)) && !s.mayCross(p, to.x, to.z)) {
      p.waited += dt;
      p.facing = Math.atan2(-dx, -dz);
      p.stuck = 0;
      return drive(p, s, dt, 0, 0, 0);
    }
    if (to.cross) pace = Math.max(pace, Math.min(pace * 1.25, 1.9));
    if (last && d < 1.2) pace *= 0.45 + d * 0.45;
    wx = dx;
    wz = dz;
    const speed = Math.hypot(v.x, v.z);
    p.stuck = speed < pace * 0.3 ? p.stuck + dt : Math.max(0, p.stuck - dt);
    if (speed > pace * 0.6) p.jams = Math.max(0, p.jams - dt * 0.15);
    if (p.stuck > PATIENCE) {
      // Something the map does not know, unless it is only somebody who stands there. Remember it, look for another way.
      const lx = o.x + (dx / d) * 0.9, lz = o.z + (dz / d) * 0.9;
      let somebody = false;
      s.near(lx, lz, 1, (q) => {
        somebody ||= q !== p && q.far(lx, lz) < 0.9;
      });
      if (!somebody) s.map.learn(lx, lz);
      const end = path[path.length - 1]!;
      p.stuck = 0;
      if (++p.jams > 1 || !s.send(p, end.x, end.z, p.pace)) p.stop();
      return;
    }
  }
  drive(p, s, dt, wx, wz, pace);
}

/** Towards (wx, wz) with `pace`, around everybody who is in the way. */
function drive(p: Person, s: Street, dt: number, wx: number, wz: number, pace: number): void {
  const { position: o, velocity: v } = p, l = Math.hypot(wx, wz);
  if (l > 1e-3) {
    wx /= l;
    wz /= l;
  } else pace = 0;
  let px = 0, pz = 0, slow = 1;
  const meet = (x: number, z: number, vx: number, vz: number, size: number, mate: boolean): void => {
    const dx = x - o.x, dz = z - o.z, d2 = dx * dx + dz * dz;
    if (d2 > SIGHT * SIGHT || d2 < 1e-6) return;
    const d = Math.sqrt(d2), gap = d - size - 0.28;
    // Too close: apart, whoever they are. Friends may touch elbows.
    if (gap < (mate ? 0.02 : 0.14)) {
      const k = ((mate ? 0.02 : 0.14) - gap) * 5;
      px -= (dx / d) * k;
      pz -= (dz / d) * k;
    }
    if (mate || pace < 0.1) return;
    const ahead = dx * wx + dz * wz;
    if (ahead < 0.1) return;
    const off = dx * -wz + dz * wx, closing = (v.x - vx) * wx + (v.z - vz) * wz, room = size + 0.42;
    if (Math.abs(off) > room || closing < 0.05) return;
    // Pass on the side with more room; head-on both step to their right.
    const side = Math.abs(off) < 0.12 ? 1 : off > 0 ? -1 : 1, k = ((room - Math.abs(off)) / room) * (1 - ahead / (SIGHT + 0.4)) * 2.1;
    px += -wz * side * k;
    pz += wx * side * k;
    if (gap < 0.5) slow = Math.min(slow, 0.35 + gap);
  };
  s.near(o.x, o.z, SIGHT, (q) => {
    if (q !== p && Math.abs(q.position.y - o.y) < 1.6) meet(q.position.x, q.position.z, q.velocity.x, q.velocity.z, 0.28, q.party !== null && q.party === p.party);
  });
  const me = s.player;
  if (me?.onFoot && Math.abs(me.position.y - o.y) < 1.8) meet(me.position.x, me.position.z, me.velocity.x, me.velocity.z, 0.32, false);
  for (const m of s.movers) {
    const dx = o.x - m.x, dz = o.z - m.z;
    if (dx * dx + dz * dz < (m.long + 2) ** 2 && Math.abs(m.y - o.y) < 3) aroundCar(m, dx, dz);
  }
  function aroundCar(m: Mover, dx: number, dz: number): void {
    // Into the frame of the car: a = along, b = across.
    const sn = Math.sin(m.yaw), cs = Math.cos(m.yaw), a = -dx * sn - dz * cs, b = dx * cs - dz * sn, over = 0.55, ia = m.long + over - Math.abs(a), ib = m.wide + over - Math.abs(b);
    if (ia <= 0 || ib <= 0) return;
    const k = 2.4, sa = Math.sign(a) || 1, sb = Math.sign(b) || 1;
    if (ib < ia) {
      px += cs * sb * k * Math.min(1, ib * 2);
      pz += -sn * sb * k * Math.min(1, ib * 2);
      // Along the side towards the end that is closer to the goal.
      const t = Math.sign(-wx * sn - wz * cs) || 1;
      px += -sn * t * 0.8;
      pz += -cs * t * 0.8;
    } else {
      px += -sn * sa * k * Math.min(1, ia * 2);
      pz += -cs * sa * k * Math.min(1, ia * 2);
    }
  }
  let tx = wx * pace * slow + px, tz = wz * pace * slow + pz;
  const t = Math.hypot(tx, tz), top = Math.max(pace * 1.15, 0.8);
  if (t > top) {
    tx *= top / t;
    tz *= top / t;
  }
  // Nobody is pushed onto the road.
  if (pace < 2.4 && (px || pz) && isRoad(s.map.cell(o.x + tx * 0.5, o.z + tz * 0.5)) && !isRoad(s.map.cell(o.x, o.z)) && !p.path[p.next]?.cross) {
    tx = wx * pace * slow * 0.6;
    tz = wz * pace * slow * 0.6;
  }
  if (pace < 0.05 && Math.hypot(tx, tz) < 0.12) tx = tz = 0;
  const k = 1 - Math.exp(-dt * (pace > 2.4 ? 5 : 7));
  v.x += (tx - v.x) * k;
  v.z += (tz - v.z) * k;
  if (tx === 0 && tz === 0 && Math.hypot(v.x, v.z) < 0.08) v.x = v.z = 0;
  // Height: meet the ground of the next step when the feet get there.
  const nx = o.x + v.x * dt, nz = o.z + v.z * dt, there = s.map.free(nx, nz) ? s.ground(nx, nz, o.y + 1.2) : Infinity;
  // Behind a wall or a ledge the ground belongs to somebody else.
  const g = Math.abs(there - o.y) < 1 ? there : s.ground(o.x, o.z, o.y + 1.2);
  if (Math.abs(g - o.y) > 1.5 || (!v.x && !v.z)) {
    o.y = g;
    v.y = 0;
  } else v.y = (g - o.y) / Math.max(dt, 1 / 60);
  const speed = Math.hypot(v.x, v.z);
  if (speed > 0.12 || p.task?.id === 'stroll' || p.task?.id === 'together') p.gait(speed);
  else if (pace > 0) p.gait(0);
}

/** Through the air after a blow, then sliding to rest. */
function fly(p: Person, s: Street, dt: number): void {
  const { position: o, velocity: v } = p;
  v.y -= 9.81 * dt;
  const x = o.x + v.x * dt, z = o.z + v.z * dt;
  if (s.map.free(x, z)) {
    o.x = x;
    o.z = z;
  } else v.x = v.z = 0;
  o.y += v.y * dt;
  const g = s.ground(o.x, o.z, o.y + 1.2);
  if (o.y <= g) {
    o.y = g;
    v.y = v.y < -4 ? -v.y * 0.18 : 0;
    const k = Math.exp(-dt * 5);
    v.x *= k;
    v.z *= k;
    if (Math.hypot(v.x, v.z) < 0.2 && v.y === 0) {
      v.x = v.z = 0;
      p.flying = false;
    }
  }
  p.handle.yaw = p.yaw;
}

/** How far somebody has to turn to see this place, 0..π. */
export const turnTowards = (p: Person, x: number, z: number): number => Math.abs(angleDelta(p.yaw, Math.atan2(p.position.x - x, p.position.z - z)));
