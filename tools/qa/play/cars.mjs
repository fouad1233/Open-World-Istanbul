/** Doors, seats, thefts and what a car does on a runway: speed, brakes, bends, walls, on its roof. Two wheels as well. */

/** Western end of the old runway 05/23 of Atatürk Airport and its direction: flat and empty for more than a kilometre. */
export const RUNWAY = [40.96714, 28.81289], ALONG = 59;
const SQUARE = [41.03715, 28.98545], STREET = [41.03555, 28.98395];

const inside = () => window.__qa.player.vehicle === window.__qa.v;
const outside = () => window.__qa.player.vehicle === null;
const now = () => {
  const { player: p, v } = window.__qa;
  return { x: v.position.x, y: v.position.y, z: v.position.z, yaw: v.yaw, v: v.speed, gear: v.gear, health: v.health, mode: p.mode, clip: p.character.animation, px: p.position.x, pz: p.position.z };
};
const me = () => {
  const p = window.__qa.player;
  return { mode: p.mode, clip: p.character.animation, health: p.health, grounded: p.grounded, x: p.position.x, y: p.position.y, z: p.position.z, v: Math.hypot(p.velocity.x, p.velocity.z) };
};
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const spawn = (g, id, options) => g.eval(async ([name, o]) => void (await window.__qa.car(name, o)), [id, options ?? {}]);
/** Straight into the seat, for steps that are about driving. */
const sit = (g, seat) => g.eval(async (s) => {
  window.__qa.player.enterVehicle(window.__qa.v, s ?? undefined);
  await window.__qa.run(5, () => window.__qa.player.vehicle === window.__qa.v);
  await window.__qa.run(0.7);
  return window.__qa.player.vehicle === window.__qa.v;
}, seat ?? null);
/** Out with the key; the body must stand on its feet and walk afterwards. */
async function getOut(g) {
  await g.tap('enter-exit');
  const out = await g.run(4, outside);
  await g.run(2.2);
  const stands = await g.eval(me), walk = await g.hold('move-y', () => g.watch(1, me));
  await g.run(0.8);
  const end = await g.eval(me), hits = await g.eval(() => window.__hits.join(', ')), ok = !!out && stands.clip === 'idle' && stands.mode === 'foot' && walk.at(-1).v > 2 && end.clip === 'idle';
  return { ok, text: out ? `out: ${stands.clip}, walks ${walk.at(-1).v.toFixed(1)} m/s, ${end.clip}${hits ? `, hurt: ${hits}` : ''}` : 'cannot get out' };
}

export const cars = {
  async doors(g) {
    const text = [];
    let ok = true;
    for (const [side, right] of [['left', 3.2], ['right', -3.2]]) {
      await g.go(SQUARE, 0);
      // The nose of the car points where the player looks; the player stands on its left or right side.
      await spawn(g, 'taxi', { ahead: 0, right });
      await g.eval(() => window.__qa.run(0.6));
      await g.tap('enter-exit');
      const t = await g.eval(() => window.owi.time.elapsed), late = await g.run(7, () => (window.__qa.player.vehicle === window.__qa.v ? window.owi.time.elapsed : 0));
      await g.run(0.8);
      if (side === 'left') {
        await g.picture('at-the-wheel', { from: [-1.9, 1.5, -1.7], at: [-0.35, 0.85, -0.1] });
      }
      const out = late ? await getOut(g) : { ok: false, text: 'never got in' };
      if (side === 'left') await g.picture('out-of-the-taxi', { turn: 150 });
      ok &&= !!late && out.ok;
      text.push(`${side}: in after ${late ? (late - t).toFixed(1) : '-'} s, ${out.text}`);
    }
    return [ok, text.join('; ')];
  },
  async steal(g) {
    await g.go(STREET, 0);
    const found = await g.eval(async () => {
      const qa = window.__qa, vehicles = qa.service('vehicles');
      const passed = new Set();
      for (let i = 0; i < 40; i++) {
        const p = qa.player.position, near = [...vehicles.all].filter((v) => !passed.has(v) && v.driver && v.driver !== qa.player && v.def.kind === 'car' && v.def.dimensions.length < 6 && Math.hypot(v.position.x - p.x, v.position.z - p.z) < 220);
        const slow = near.sort((a, b) => Math.abs(a.speed) - Math.abs(b.speed))[0];
        if (slow) {
          // Steps into the road in front of it, as thieves do.
          const d = 6 + Math.abs(slow.speed) * 1.2, x = slow.position.x - Math.sin(slow.yaw) * d, z = slow.position.z - Math.cos(slow.yaw) * d;
          qa.v = slow;
          qa.player.invincible = true;
          await qa.wait(qa.player.teleport([x, slow.position.y + 0.3, z], slow.yaw + Math.PI));
          await qa.run(4, () => Math.abs(slow.speed) < 0.5);
          if (Math.abs(slow.speed) > 1 || Math.hypot(qa.player.position.x - slow.position.x, qa.player.position.z - slow.position.z) > 10) {
            // Drove round the player; the next one, please.
            passed.add(slow);
            continue;
          }
          return { id: slow.def.id, speed: qa.round(slow.speed), away: qa.round(Math.hypot(qa.player.position.x - slow.position.x, qa.player.position.z - slow.position.z)), cars: near.length };
        }
        await qa.run(1);
      }
      return null;
    });
    if (!found) return [false, 'no car with a driver within 220 m in 40 s'];
    // Up to the bonnet, as far as it needs.
    await g.eval(() => window.__qa.service('camera').lookTo(window.__qa.v.yaw + Math.PI));
    await g.hold('move-y', () => g.run(4, () => Math.hypot(window.__qa.player.position.x - window.__qa.v.position.x, window.__qa.player.position.z - window.__qa.v.position.z) < 4));
    await g.tap('enter-exit');
    await g.run(3, () => window.__boarding === 'steal');
    await g.run(0.5);
    await g.picture('stealing', { turn: 90 });
    const got = await g.run(7, inside);
    await g.run(1.5);
    const after = await g.eval(() => ({ driver: window.__qa.v.driver === window.__qa.player, victim: Math.min(99, ...window.__qa.service('entities').near(window.__qa.v.position, 40, ['npc']).map((n) => Math.hypot(n.position.x - window.__qa.v.position.x, n.position.z - window.__qa.v.position.z))), wanted: window.__qa.service('police')?.level ?? window.__qa.service('wanted')?.level ?? null }));
    const drive = got ? await g.hold('throttle', () => g.watch(2, now)) : [{ v: 0 }];
    await g.picture('stolen');
    return [!!got && after.driver && after.victim > 0.8 && after.victim < 40 && drive.at(-1).v > 3, `${found.id} (${found.cars} cars about, stopped at ${found.speed} m/s, ${found.away} m away): ${got ? 'mine' : 'not stolen'}, somebody stands ${after.victim.toFixed(1)} m beside it, wanted ${after.wanted}, drives ${(drive.at(-1).v * 3.6).toFixed(0)} km/h after 2 s`];
  },
  async seats(g) {
    await g.go(SQUARE, 0);
    await spawn(g, 'taxi', { right: 3 });
    const seats = await g.eval(() => window.__qa.v.def.seats.map((s) => s.id)), text = [];
    let ok = true;
    for (const id of seats) {
      const sits = await sit(g, id), height = await g.eval(() => {
        const { character } = window.__qa.player, v = window.__qa.v, h = character.bone('head', { x: 0, y: 0, z: 0 });
        return { head: h.y - v.position.y, roof: v.def.dimensions.height, clip: character.animation };
      });
      if (id === seats.at(-1)) await g.picture('back-seat', { from: [2, 1.4, -0.6], at: [0.2, 0.8, 0.5] });
      const out = sits ? await getOut(g) : { ok: false, text: 'no' };
      ok &&= sits && out.ok && height.head < height.roof;
      text.push(`${id} ${sits ? `${height.clip}, eyes ${(height.head).toFixed(2)} of ${height.roof} m, ${out.ok ? 'ok' : out.text}` : 'stays empty'}`);
    }
    return [ok, text.join('; ')];
  },
  async dashboard(g) {
    await g.go(SQUARE, 0);
    await spawn(g, 'police-sedan', { right: 3 });
    await sit(g);
    const read = () => ({ lights: window.__qa.v.lights, siren: window.__qa.v.siren, radio: window.__qa.service('radio')?.current ?? null, horn: window.__qa.v.controls.horn, engine: window.__qa.v.engineOn });
    const a = await g.eval(read), horn = await g.hold('horn', async () => (await g.run(0.2), g.eval(read)));
    await g.tap('lights');
    const b = await g.eval(read);
    await g.tap('siren');
    const c = await g.eval(read);
    await g.tap('radio-next');
    await g.run(1);
    const d = await g.eval(read);
    await g.tap('radio-next');
    await g.run(1);
    const e = await g.eval(read);
    await g.picture('siren', { turn: 150 });
    const quiet = !(await g.eval(read)).horn;
    return [a.engine && horn.horn && quiet && b.lights !== a.lights && c.siren && d.radio !== e.radio, `engine ${a.engine ? 'on' : 'off'}, horn ${horn.horn && quiet ? 'ok' : 'NO'}, lights ${a.lights} > ${b.lights}, siren ${c.siren ? 'on' : 'NO'}, radio ${a.radio} > ${d.radio} > ${e.radio}`];
  },
  async track(g) {
    await g.go(RUNWAY, ALONG);
    await spawn(g, 'taxi', { ahead: 4, mode: 'dynamic' });
    await sit(g);
    const go = await g.hold('throttle', () => g.watch(22, now)), at = (kmh) => go.findIndex((s) => s.v * 3.6 >= kmh) / 30;
    const stop = await g.hold('brake', () => g.watch(7, now)), first = stop.findIndex((s) => s.v * 3.6 < 100), still = stop.findIndex((s) => s.v < 0.3), from100 = first >= 0 && still > first ? flat(stop[first], stop[still]) : NaN;
    // Standing on the brake goes on backwards.
    const back = await g.hold('brake', () => g.watch(2.5, now));
    await g.hold('throttle', () => g.run(2.2));
    const circle = await g.hold(['steer', 'throttle'], () => g.watch(7, now)), xs = circle.slice(60).map((s) => s.x), zs = circle.slice(60).map((s) => s.z);
    const wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    const fast = go.at(-1).v * 3.6, sprint = at(100);
    return [sprint > 5 && sprint < 18 && from100 > 25 && from100 < 60 && back.at(-1).v < -1, `taxi 0-50 ${at(50).toFixed(1)} s, 0-100 ${sprint.toFixed(1)} s, ${fast.toFixed(0)} km/h after 22 s, brakes from 100 in ${from100.toFixed(0)} m, reverse ${(back.at(-1).v * 3.6).toFixed(0)} km/h, circle on full throttle ${wide.toFixed(0)} m`];
  },
  async handling(g) {
    await g.go(RUNWAY, ALONG);
    await spawn(g, 'taxi', { ahead: 4, mode: 'dynamic' });
    await sit(g);
    await g.hold('throttle', () => g.run(20, () => window.__qa.v.speed > 5));
    // Tightest circle at walking pace: the wheel hard over, a touch of throttle now and then.
    const slow = await g.hold('steer', () => g.eval(async () => {
      const qa = window.__qa, all = [];
      await qa.run(10, () => void all.push([qa.v.position.x, qa.v.position.z, qa.v.yaw]));
      return all;
    }));
    let way = 0, turned = 0;
    for (let i = 1; i < 90; i++) {
      way += Math.hypot(slow[i][0] - slow[i - 1][0], slow[i][1] - slow[i - 1][1]);
      turned += Math.abs(Math.atan2(Math.sin(slow[i][2] - slow[i - 1][2]), Math.cos(slow[i][2] - slow[i - 1][2])));
    }
    const circle = (2 * way) / turned;
    // Back to the start: after the circle the nose may point at the sea.
    await g.go(RUNWAY, ALONG);
    await spawn(g, 'taxi', { ahead: 4, mode: 'dynamic' });
    await sit(g);
    await g.hold('throttle', () => g.run(25, () => window.__qa.v.speed > 19));
    const slide = await g.hold(['steer', 'handbrake'], () => g.watch(1.6, now)), spin = Math.abs(slide.reduce((sum, s, i) => (i ? sum + Math.atan2(Math.sin(s.yaw - slide[i - 1].yaw), Math.cos(s.yaw - slide[i - 1].yaw)) : 0), 0)) * 57.3;
    await g.picture('handbrake');
    const upright = await g.eval(() => 1 - 2 * (window.__qa.v.turn.x ** 2 + window.__qa.v.turn.z ** 2));
    return [circle > 8 && circle < 14 && spin > 60 && upright > 0.9, `turning circle ${circle.toFixed(1)} m, handbrake turn at 70 km/h: ${spin.toFixed(0)}° in 1.6 s, ${upright > 0.9 ? 'on its wheels' : 'rolled over'}`];
  },
  async crash(g) {
    await g.go(RUNWAY, ALONG);
    await spawn(g, 'taxi', { ahead: 4, mode: 'dynamic' });
    await sit(g);
    await g.eval(() => {
      const { v } = window.__qa, d = 60;
      window.__wall = window.__qa.service('physics').addStatic([{ shape: 'box', center: [0, 2, 0], halfExtents: [8, 3, 0.5] }], { position: [v.position.x - Math.sin(v.yaw) * d, v.position.y, v.position.z - Math.cos(v.yaw) * d], yaw: v.yaw });
    });
    const run = await g.hold('throttle', () => g.watch(8, now)), top = Math.max(...run.map((s) => s.v)), end = run.at(-1);
    const body = await g.eval(me);
    await g.picture('crash', { turn: 130 });
    await g.eval(() => {
      const w = window.__wall;
      typeof w === 'function' ? w() : (w?.remove?.() ?? w?.dispose?.());
    });
    const out = body.mode === 'vehicle' ? await getOut(g) : { ok: true, text: `thrown out: ${body.mode}` };
    return [end.health < 950 && flat(run[0], end) < 62 && out.ok, `wall at ${(top * 3.6).toFixed(0)} km/h: car ${end.health.toFixed(0)}/1000, me ${body.health.toFixed(0)}, ${out.text}`];
  },
  async roof(g) {
    await g.go(RUNWAY, ALONG);
    await spawn(g, 'taxi', { ahead: 4, mode: 'dynamic' });
    await sit(g);
    await g.eval(async () => {
      const { v } = window.__qa, p = v.body.translation(), s = Math.sin(v.yaw / 2), c = Math.cos(v.yaw / 2);
      v.body.setTranslation({ x: p.x, y: p.y + 2.2, z: p.z }, true);
      // Half a turn about its own length.
      v.body.setRotation({ x: s, y: 0, z: c, w: 0 }, true);
      await window.__qa.run(3);
    });
    const up = await g.eval(() => 1 - 2 * (window.__qa.v.turn.x ** 2 + window.__qa.v.turn.z ** 2));
    await g.picture('on-the-roof', { turn: 120 });
    const out = await getOut(g);
    await g.picture('off-the-roof', { turn: 180 });
    return [out.ok, `${up < -0.8 ? 'lies on its roof' : `up = ${up.toFixed(2)}`}, ${out.text}`];
  },
  async bike(g) {
    await g.go(RUNWAY, ALONG);
    await spawn(g, 'commuter-125', { right: 2, ahead: 0 });
    await g.tap('enter-exit');
    const on = await g.run(7, inside);
    if (!on) return [false, 'cannot get on'];
    const run = await g.hold('throttle', () => g.watch(6, now));
    await g.picture('bike', { from: [-2.2, 1.2, -1.2], at: [0, 0.8, 0] });
    const lean = await g.hold(['throttle', 'steer'], () => g.watch(1.6, () => {
      const q = window.__qa.v.turn;
      return Math.asin(2 * (q.x * q.y + q.w * q.z)) * 57.3;
    }));
    await g.picture('bike-lean');
    const alone = await g.eval(now);
    await g.hold('brake', () => g.run(6, () => window.__qa.v.speed < 0.4));
    const out = await getOut(g);
    await g.run(1);
    await g.picture('bike-parked', { turn: 140 });
    return [alone.mode === 'vehicle' && out.ok && run.at(-1).v > 8, `${(run.at(-1).v * 3.6).toFixed(0)} km/h after 6 s, leans ${Math.max(...lean.map(Math.abs)).toFixed(0)}°, ${out.text}`];
  },
  async views(g) {
    await g.go(SQUARE, 0);
    await spawn(g, 'taxi', { ahead: 0, right: 3 });
    await sit(g);
    const seen = [];
    let clear = true;
    for (let i = 0; i < 4; i++) {
      await g.run(0.8);
      seen.push(await g.eval(() => window.__qa.service('camera').mode));
      clear &&= seen.at(-1) === 'vehicle-hood' || await g.eval(() => window.__qa.cameraClear());
      await g.picture(`camera-car-${i}`);
      await g.tap('camera');
    }
    const again = await g.eval(() => window.__qa.service('camera').mode);
    await g.eval(() => (window.__qa.service('camera').mode = 'vehicle'));
    return [new Set(seen).size >= 3 && clear, `${seen.join(', ')}, then ${again}${clear ? '' : '; inside a wall'}`];
  },
};
