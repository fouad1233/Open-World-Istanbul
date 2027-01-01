/**
 * Everything that drives. Real traffic never does the right thing in the right two seconds, so every vehicle here is led along a line on the
 * road (`lines`) as a function of the time of the film: the same in the rehearsal, in a still and in the film.
 */

/** Lives in the page: a smooth line along the lanes. `via` = [lat, lon] to drive through, `lane` 0 is next to the middle of the road; `points` = the line itself. */
function buildLine(roads, toLocal, { via, points, lane = 0, soft = 6 }) {
  let raw = [];
  if (points) raw = points.map(([lat, lon, y]) => { const p = toLocal([lat, lon]); return [p.x, y ?? 0, p.z]; });
  else for (let i = 1; i < via.length; i++) {
    const [a, b] = [via[i - 1], via[i]].map((at) => { const p = toLocal(at); return [p.x, p.z]; }), route = roads.route(a, b, { mode: 'car' });
    if (!route) throw new Error(`no way from ${via[i - 1]} to ${via[i]}`);
    for (const { edge, direction } of route.edges) {
      const e = roads.edge(edge), lanes = direction > 0 ? e.lanesForward : e.lanesBackward, rim = Math.min(5, e.length / 3);
      for (let s = rim; ; s = Math.min(e.length - rim, s + 4)) {
        const p = roads.sample({ edge, direction, lane: Math.min(lane, Math.max(0, lanes - 1)), s });
        raw.push([p.x, p.y, p.z]);
        if (s >= e.length - rim - 1e-6) break;
      }
    }
  }
  raw = raw.filter((p, i) => !i || Math.hypot(p[0] - raw[i - 1][0], p[2] - raw[i - 1][2]) > 0.4);
  const even = (list) => {
    const out = [list[0]];
    let left = 2;
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]);
      let at = left;
      for (; at <= d; at += 2) out.push(a.map((v, k) => v + ((b[k] - v) * at) / d));
      left = at - d;
    }
    return out;
  };
  let line = even(raw);
  const reach = Math.max(1, Math.round(soft / 2));
  for (let k = 0; k < 3; k++) line = line.map((_, i) => {
    const r = Math.min(reach, i, line.length - 1 - i), part = line.slice(i - r, i + r + 1);
    return [0, 1, 2].map((n) => part.reduce((sum, p) => sum + p[n], 0) / part.length);
  });
  return even(line);
}

/** Lives in the page: makes the vehicles of a shot and `window.__play(t)`, which puts them where they are at the second t. */
async function cast({ lines, cars, stars = 0, traffic = 0, touch = false, wet = false }) {
  const qa = window.__qa, p = qa.player, world = qa.service('world'), roads = qa.service('roads'), wanted = qa.service('wanted'), vfx = qa.service('vfx'), { settings, time } = window.owi;
  const way = Object.fromEntries(Object.entries(lines).map(([name, spec]) => [name, buildLine(roads, (at) => world.toLocal(at), spec)]));
  window.__uncast?.();
  const before = settings.get('trafficDensity'), size = settings.get('uiScale') ?? 1, { update } = wanted.dispatch;
  // The film is often seen small.
  settings.set('uiScale', 1.4);
  wanted.immune = !stars;
  settings.set('trafficDensity', traffic);
  // Our own police, not that of the control room.
  wanted.dispatch.update = () => {};
  const mix = (keys, t) => {
    if (typeof keys === 'number') return keys;
    const i = keys.findIndex((k) => k[0] > t);
    if (i < 0) return keys.at(-1)[1];
    if (!i) return keys[0][1];
    const [a, b] = [keys[i - 1], keys[i]], k = (t - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k);
  };
  /** Where a car is at the second t. */
  const where = (c, t) => {
    const line = way[c.line], i = Math.max(0, Math.min(line.length - 3, (c.s + c.v * t + ((c.a ?? 0) * t * t) / 2) / 2)), n = Math.floor(i), k = i - n;
    const dir = (m) => { const a = line[Math.max(0, m - 1)], b = line[Math.min(line.length - 1, m + 1)]; return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
    const a = dir(n), b = dir(n + 1), d = a.map((v, j) => v + (b[j] - v) * k), yaw = Math.atan2(-d[0], -d[2]), u = mix(c.u ?? 0, t);
    const at = line[n].map((v, j) => v + (line[n + 1][j] - v) * k);
    return [at[0] + Math.cos(yaw) * u, at[1] + mix(c.up ?? 0, t), at[2] - Math.sin(yaw) * u, yaw];
  };
  const turn = (q, yaw, pitch, roll) => {
    const [a, b, c] = [pitch, yaw, roll].map((v) => v / 2), [s1, s2, s3] = [a, b, c].map(Math.sin), [c1, c2, c3] = [a, b, c].map(Math.cos);
    Object.assign(q, { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 - s1 * s2 * c3, w: c1 * c2 * c3 + s1 * s2 * s3 });
  };
  /** Radians to the left that a curve asks for. */
  const bank = (c, t) => {
    const course = (at) => { const a = where(c, at - 0.05), b = where(c, at + 0.05); return Math.atan2(a[0] - b[0], a[2] - b[2]); }, d = course(t + 0.2) - course(t - 0.2);
    return Math.atan((c.v * Math.atan2(Math.sin(d), Math.cos(d))) / 0.4 / 9.81);
  };
  const all = [];
  for (const c of cars) {
    const [x, y, z, yaw] = where(c, 0), v = await qa.car(c.id, { at: [x, y, z], turn: yaw - p.yaw, mode: 'kinematic' });
    if (c.color) v.paint(c.color);
    if (all.length) qa.service('drivers').drive(v, {}).release();
    v.mode = 'kinematic';
    // With the engine on the game shows the rotor as a veil: from behind and in the small it is a grey plate. We turn the blades ourselves.
    v.engineOn = !c.flies;
    v.siren = !!c.siren;
    if (c.flies) v.onGround = false;
    all.push({ c, v, smoke: [] });
  }
  const own = all[0];
  for (let i = 0; i < 6 && p.vehicle !== own.v; i++) {
    p.enterVehicle(own.v);
    await qa.run(1.5, () => p.vehicle === own.v);
  }
  if (p.vehicle !== own.v) throw new Error(`the player does not get in: ${p.mode}`);
  // The traffic that was here already would stand in the way.
  const vehicles = qa.service('vehicles'), mine = new Set(all.map(({ v }) => v));
  for (const v of [...vehicles.all]) if (!mine.has(v) && v.mode !== 'parked' && /car|bike/.test(v.def.kind)) vehicles.despawn(v);
  own.v.mode = 'kinematic';
  // Whoever gets in puts the lamps back to automatic.
  for (const { c, v } of all) if (c.lights) v.lights = c.lights;
  p.invincible = true;
  qa.v = own.v;
  /** Nobody stands in the lanes when we come: who is there goes while he is still small. */
  const npcs = qa.service('npcs'), lanes = Object.values(way).flat().filter(([x, , z]) => Math.hypot(x - own.v.position.x, z - own.v.position.z) < 650);
  const clear = (near) => {
    for (const who of [...npcs.all]) {
      const { x, z } = who.position;
      if (Math.hypot(x - own.v.position.x, z - own.v.position.z) > near && lanes.some((a) => (a[0] - x) ** 2 + (a[2] - z) ** 2 < 18)) npcs.despawn(who);
    }
  };
  let last = null, swept = -1;
  const point = { x: 0, y: 0, z: 0 };
  window.__play = (t) => {
    const dt = last === null || t <= last ? 1 / 60 : t - last;
    last = t;
    if (t <= 0 || t > swept + 0.2) {
      swept = t;
      clear(t <= 0 ? 0 : 60);
    }
    // The lean of a vehicle follows from the way it has made since the last placing, and the shutter makes uneven steps.
    time.dt = dt;
    for (const { c, v, smoke } of all) {
      if (v.mode !== 'kinematic' || !v.alive) continue;
      const [x, y, z, along] = where(c, t), [bx, by, bz] = where(c, t - 0.02), slip = mix(c.slip ?? 0, t);
      const velocity = [(x - bx) / 0.02, (y - by) / 0.02, (z - bz) / 0.02], course = Math.abs(c.v) > 0.5 ? Math.atan2(-velocity[0], -velocity[2]) : along, yaw = course + slip;
      v.place([x, y, z], yaw, velocity);
      if (c.flies) for (const [part, axis, rate] of [['rotor.main', 'y', 38], ['rotor.tail', 'x', 90]]) v.model.node(part)?.rotation && (v.model.node(part).rotation[axis] = t * rate);
      if (c.flies) turn(v.motion.shown.turn, yaw, mix(c.pitch ?? 0, t), mix(c.roll ?? 0, t) + bank(c, t));
      else if (c.lean) turn(v.motion.shown.turn, yaw, Math.atan2(velocity[1], Math.hypot(velocity[0], velocity[2])), bank(c, t) * c.lean + (c.tilt ?? 0));
      if (c.brake) v.controls.brake = mix(c.brake, t);
      if (!c.slip) continue;
      v.motion.steer = Math.max(-0.6, Math.min(0.6, -slip * 0.9));
      const { rear, side } = v.motion.track, hard = Math.min(1, Math.max(0, (Math.abs(slip) - 0.1) / 0.3));
      for (const [i, w] of [-side, side].entries()) {
        point.x = x + Math.cos(yaw) * w + Math.sin(yaw) * rear;
        point.y = v.position.y + 0.03;
        point.z = z - Math.sin(yaw) * w + Math.cos(yaw) * rear;
        if (hard > 0) vfx.skid(v.id * 16 + i, point, 0.2, hard);
        smoke[i] ??= vfx.emitter('tire-smoke', point, { rate: 0, scale: c.smoke ?? 1.3 });
        smoke[i].move(point);
        smoke[i].setRate(hard * (wet ? 0.4 : 3));
      }
    }
    if (stars && wanted.level !== stars) wanted.set(stars);
    // Stars out of sight of the police blink.
    if (stars) wanted.file.sighted(p.position);
  };
  // What a shot has changed in the game must not be seen in the next one.
  window.__uncast = () => {
    window.__uncast = null;
    clearInterval(watch);
    for (const { smoke } of all) for (const s of smoke) s.stop();
    settings.set('trafficDensity', before);
    settings.set('uiScale', size);
    wanted.immune = false;
    wanted.set(0);
    wanted.dispatch.update = update;
    qa.service('input').device = 'keyboard';
    document.getElementById('drive-hud')?.remove();
  };
  const watch = setInterval(() => p.vehicle !== own.v && window.__uncast?.(), 200);
  qa.service('input').device = touch ? 'touch' : 'keyboard';
  // Messages, names, what people say: only the map, the stars and the speed are of use here.
  const style = document.getElementById('drive-hud') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'drive-hud' }));
  style.textContent = 'body > :not(#game) * { visibility: hidden !important } ' + ['.hud-radar', '.hud-drive', '.hud-stars', ...(touch ? ['.tc-front'] : [])].map((c) => `body > :not(#game) ${c}, body > :not(#game) ${c} *`).join(', ') + ' { visibility: visible !important }';
  await qa.run(3, (_, t) => window.__play(Math.min(0, t - 3)));
  if (stars) wanted.set(stars);
}

/** Setup and steering of a shot. */
const play = (spec) => ({
  preroll: 0.3,
  async setup(g) {
    await g.eval(([lines, code, s]) => {
      window.buildLine = (0, eval)(`(${lines})`);
      return (0, eval)(`(${code})`)(s);
    }, [buildLine.toString(), cast.toString(), spec]);
  },
  each: (_, t) => window.__play(t),
});

/** Other people on the road: one car every `gap` metres from `s` on, in changing lanes (`u`), `v` metres a second. */
const IDS = ['egeli-sedan', 'clia-hatch', 'taxi', 'panel-van', 'kompakt-suv', 'dolmus', 'focal-hatch', 'atmaca-wagon', 'merkur-s', 'transit-van', 'haci-124'];
const people = (line, n, s, gap, v, lanes, from = 0) => Array.from({ length: n }, (_, i) => ({ id: IDS[(i * 3 + from) % IDS.length], line, s: s + gap * i + ((i * 7) % 5), v: v + ((i * 5) % 4) - 1.5, u: lanes[i % lanes.length] }));

// Lines. The side of the road is that of the lane, `u` metres to the right of it.
const BRIDGE_NORTH = { via: [[41.0182, 28.9717], [41.0225, 28.9748]], lane: 1 };
const BRIDGE_SOUTH = { via: [[41.0213, 28.97405], [41.0166, 28.9757]], lane: 1 };
const SALACAK = { via: [[41.0235, 29.0065], [41.0165, 29.0098]], lane: 1 };
const TO_EUROPE = { via: [[41.0415, 29.0385], [41.049, 29.0308]], lane: 1 }, TO_ASIA = { via: [[41.049, 29.0308], [41.0415, 29.0385]], lane: 1 };
const TARLABASI = { via: [[41.03756, 28.98412], [41.03553, 28.97562]], lane: 1 };

const DRIFT = { lines: { a: BRIDGE_NORTH }, cars: [{ id: 'taxi', line: 'a', s: 934, v: 13.2, u: [[0, 0], [2.2, 1]], slip: [[0, -0.55], [0.6, -0.9], [2.2, -0.6]], smoke: 2 }] };
const CHASE = {
  stars: 4, wet: true, lines: { a: BRIDGE_NORTH, b: BRIDGE_SOUTH },
  cars: [
    { id: 'muscle-69', line: 'a', s: 1066, v: 25, u: [[0, -0.6], [1.2, 0.5], [2.4, -0.6]], color: '#b3261e', lights: 'off' },
    { id: 'police-sedan', line: 'a', s: 1060.5, v: 25.4, u: [[0, 3.5], [1.3, 2.8], [2.4, 3.4]], siren: true, lights: 'off' },
    { id: 'police-suv', line: 'a', s: 1054, v: 25.8, u: [[0, -2.4], [1.3, -2.9], [2.4, -2.2]], siren: true, lights: 'off' },
    { id: 'police-sedan', line: 'a', s: 1046, v: 26, u: [[0, 1.2], [2.4, 0.6]], siren: true, lights: 'off' },
    ...people('b', 5, 40, 34, 13, [0, 2.6]),
  ],
};
const CHASE_AIR = {
  stars: 5, lines: { a: TO_EUROPE, b: TO_ASIA },
  cars: [
    { id: 'muscle-69', line: 'a', s: 640, v: 42, u: [[0, 0], [1.1, -3.2], [2.2, 0.4]], color: '#b3261e' },
    { id: 'police-sedan', line: 'a', s: 630.5, v: 42.4, u: [[0, -2.8], [1.3, -0.4], [2.2, -2.6]], siren: true },
    { id: 'police-suv', line: 'a', s: 624, v: 42.6, u: [[0, 1], [1.4, -3.3], [2.2, 1]], siren: true },
    { id: 'police-sedan', line: 'a', s: 617, v: 42.8, u: [[0, -3], [2.2, 0]], siren: true },
    ...people('a', 7, 690, 47, 21, [3.3, 3.3, -3.4, 3.3]), ...people('b', 13, 330, 42, 22, [0, 3.3, -3.3, 0], 4),
  ],
};
const RUSH = {
  lines: { a: TARLABASI },
  cars: [
    { id: 'taxi', line: 'a', s: 225, v: 33, u: [[0, 1], [1.1, 0.3], [2.2, 1]] },
    { id: 'clia-hatch', line: 'a', s: 239, v: 13, u: -3 }, { id: 'dolmus', line: 'a', s: 253, v: 13, u: -3.1 }, { id: 'atmaca-wagon', line: 'a', s: 269, v: 13, u: -3 },
    { id: 'egeli-sedan', line: 'a', s: 233, v: 14, u: 4 }, { id: 'taxi', line: 'a', s: 250, v: 14, u: 3.9 }, ...people('a', 5, 205, -13, 15, [-3, 0.6, 3.6]),
  ],
};
const MOTORBIKE = { lines: { a: SALACAK }, cars: [{ id: 'chopper', line: 'a', s: 222, v: 24, u: [[0, 0.9], [2.1, -0.3]], lean: 1, tilt: 0.35, color: '#c4161c' }, { id: 'clia-hatch', line: 'a', s: 196, v: 23, u: 0 }] };
/** Over the Galata Bridge towards the mosques and sideways round the bend. */
const LAPTOP = {
  lines: { a: BRIDGE_SOUTH, b: BRIDGE_NORTH },
  cars: [
    { id: 'cavallo-296', line: 'a', s: 262, v: 40, a: -1.5, u: [[0, 0.5], [1, -2.6], [2, -2.6], [3, 1.6], [4.2, 1.6], [5.3, -2.5], [6.4, -2.5], [7.2, -1.2], [8.1, -2.4], [10.4, -1.5]], slip: [[5, 0], [5.9, 0.5], [7.2, 0.55], [8.2, 0]], color: '#c4161c' },
    { id: 'taxi', line: 'a', s: 292, v: 14, u: 1.2 }, { id: 'egeli-sedan', line: 'a', s: 330, v: 14, u: -2.6 }, { id: 'dolmus', line: 'a', s: 354, v: 13, u: -2.5 }, { id: 'city-bus', line: 'a', s: 620, v: 8, u: 2.6 },
    ...people('b', 8, 1000, 38, 15, [0, 2.6]),
  ],
};
/** Between the lanes of the Bosphorus Bridge. `meets` = seconds at which the motorcycle passes the cars of a lane; it changes sides at 3 and 6.6. */
const meets = (u, ids, seconds) => seconds.map((t, i) => ({ id: ids[i % ids.length], line: 'a', s: 130 + 23 * t, v: 19, u }));
const PHONE = {
  touch: true, lines: { a: TO_EUROPE, b: TO_ASIA },
  cars: [
    { id: 'superbike', line: 'a', s: 130, v: 42, u: [[0, 1.65], [2.5, 1.65], [3.6, -2.05], [6, -2.05], [7.2, 1.65], [10.4, 1.65]], lean: 0.6, color: '#c4161c' },
    ...meets(-0.4, ['taxi', 'clia-hatch', 'egeli-sedan'], [1.2, 2.1, 4.4, 5.3, 8, 9.3, 11.5]), ...meets(-3.7, ['kompakt-suv', 'dolmus'], [2.9, 4, 5.7, 7.4, 10]), ...meets(3.7, ['atmaca-wagon', 'city-bus', 'taxi'], [0.7, 2.4, 4.9, 7.7, 8.8, 10.2]),
    ...people('b', 12, 300, 45, 22, [0, 3.3, -3.3], 4),
  ],
};
const FLIGHT = {
  // From the palace gardens past Hagia Sophia, over the square and along the Blue Mosque: metres above the sea.
  lines: { a: { soft: 40, points: [[41.0116, 28.9834, 74], [41.0102, 28.982, 76], [41.0083, 28.981, 80], [41.0068, 28.9791, 82], [41.006, 28.9768, 82], [41.0052, 28.9748, 86], [41.0035, 28.9715, 94]] } },
  cars: [{ id: 'helicopter-news', line: 'a', s: 30, v: 50, flies: true, pitch: -0.05, color: '#c4161c' }],
};

const move = (seconds, a, b) => [{ t: 0, from: a[0], look: a[1], fov: a[2] }, { t: seconds, from: b[0], look: b[1], fov: b[2] }];
const shot = (spec, rest) => ({ ...play(spec), hud: true, ...rest });

export const SHOTS = {
  'drift': shot(DRIFT, { at: [41.0182, 28.9717], time: 19.5, weather: 'few-clouds', seconds: 2.2, watch: 'vehicle', camera: move(2.2, [[27, 5, 12], [-1.5, 1.5, 0], 30], [[27, 5, 13], [-1, 1.2, 0], 46]) }),
  'rush': shot(RUSH, { at: [41.0365, 28.9805], time: 19.3, weather: 'few-clouds', seconds: 2.2, follow: 'vehicle', camera: move(2.2, [[-1.75, 0.6, 3.9], [0.5, 0.95, -5], 72], [[-1.45, 0.5, 3.5], [0.5, 0.95, -5], 72]) }),
  'chase': shot(CHASE, { at: [41.0195, 28.9727], time: 20.75, weather: 'rain', seconds: 2.2, preroll: 3, follow: 'vehicle', lag: 0.2, camera: move(2.2, [[2.4, 1.5, 6.6], [0.5, 1.3, -6], 52], [[2, 1.3, 5.8], [0.5, 1.3, -6], 52]) }),
  'chase-air': shot(CHASE_AIR, { at: [41.0454, 29.0342], time: 20.75, weather: 'few-clouds', seconds: 2.2, follow: 'vehicle', lag: 0.5, camera: move(2.2, [[-4, 10, -35], [0, 2, 12], 42], [[-1, 8.5, -31], [0, 2, 12], 42]) }),
  'motorbike': shot(MOTORBIKE, { at: [41.0212, 29.0066], time: 19.35, weather: 'few-clouds', seconds: 2.1, samples: 16, hud: false, follow: 'vehicle', camera: move(2.1, [[-3.3, 0.45, 1.9], [0.1, 0.85, 0], 48], [[-3.1, 0.5, 2.6], [0.1, 0.85, 0], 48]) }),
  'ride-laptop': shot(LAPTOP, { at: [41.0195, 28.9727], time: 19.4, weather: 'few-clouds', seconds: 7.4, follow: 'vehicle', lag: 0.55, camera: [{ t: 0, from: [2.4, 1, -5.5], look: [0, 1.1, 5], fov: 62 }, { t: 2.5, from: [0.4, 1.7, -6.3], look: [0, 1.5, 6], fov: 58 }, { t: 7.4, from: [0, 1.8, -6.5], look: [0, 1.5, 6], fov: 58 }] }),
  'ride-window': shot(FLIGHT, { at: [41.0085, 28.98], time: 6.6, weather: 'few-clouds', seconds: 10.4, follow: 'vehicle', lag: 0.6, camera: move(10.4, [[3, 2.4, -15.5], [0, 1.5, 12], 50], [[-4, 3, -15], [0, 1.5, 12], 50]) }),
  'ride-phone': shot(PHONE, { at: [41.0437, 29.0362], time: 19.3, weather: 'clear', seconds: 10.4, follow: 'vehicle', lag: 0.25, camera: move(10.4, [[0.5, 1.5, -3.8], [0, 1.7, 6], 66], [[-0.5, 1.5, -3.7], [0, 1.7, 6], 66]) }),
};
