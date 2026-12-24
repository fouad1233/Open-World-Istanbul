/** Off the ground: a boat from the quay, a helicopter, a plane, a parachute. */
import { ALONG, RUNWAY } from './cars.mjs';

const QUAY = [41.02215, 28.97665];
const inside = () => window.__qa.player.vehicle === window.__qa.v;
const now = () => {
  const { player: p, v } = window.__qa, f = window.__qa.service('flight')?.readout(v);
  return { x: v.position.x, y: v.position.y, z: v.position.z, v: v.speed, health: v.health, mode: p.mode, clip: p.character.animation, me: p.health, above: f?.aboveGround ?? 0, climb: f?.climb ?? 0, air: f?.airspeed ?? 0, heading: f?.heading ?? 0, roll: f?.roll ?? 0 };
};
const me = () => {
  const p = window.__qa.player;
  return { mode: p.mode, clip: p.character.animation, health: p.health, grounded: p.grounded, y: p.position.y, down: -p.velocity.y, v: Math.hypot(p.velocity.x, p.velocity.z) };
};
const board = async (g) => {
  await g.tap('enter-exit');
  const on = await g.run(8, inside);
  await g.run(1);
  return !!on;
};

export const craft = {
  async boat(g) {
    await g.go(QUAY, 0);
    const edge = await g.eval(async () => {
      const qa = window.__qa, { x, z } = qa.player.position, w = qa.service('world');
      await qa.wait(w.prepare(x, z, 300));
      for (let r = 2; r < 200; r++) for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2, at = (d) => ({ x: x - Math.sin(a) * d, z: z - Math.cos(a) * d }), wet = (d) => w.isWater(at(d).x, at(d).z);
        if (!wet(r) || !wet(r + 8) || !wet(r + 30) || [3, 6].some((d) => w.waterDepth(at(r + d).x, at(r + d).z) < 1.6)) continue;
        await qa.wait(qa.player.teleport(at(r - 1), a));
        // Alongside, as close as the bank lets it.
        const boat = at(r + 4.5), v = await qa.car('speedboat', { at: [boat.x, 0.2, boat.z], turn: Math.PI / 2, mode: 'dynamic' });
        await qa.run(1.5);
        return { height: qa.round(qa.player.position.y), away: qa.round(Math.hypot(v.position.x - qa.player.position.x, v.position.z - qa.player.position.z)) };
      }
      return null;
    });
    if (!edge) return [false, 'no water near the quay'];
    const on = await board(g);
    if (!on) return [false, `${JSON.stringify(edge)}: cannot get on board; ${await g.eval(() => {
      const { player: p, v } = window.__qa, near = [...window.__qa.service('vehicles').all].filter((o) => Math.hypot(o.position.x - p.position.x, o.position.z - p.position.z) < 12);
      return `${p.mode} in ${p.vehicle?.def.id ?? 'nothing'}, boat ${v.alive ? '' : 'sunk '}at ${v.position.y.toFixed(1)} m, ${Math.hypot(v.position.x - p.position.x, v.position.z - p.position.z).toFixed(1)} m away, ${v.speed.toFixed(1)} m/s, heard: ${window.__boarding}; near: ${near.map((o) => o.def.id).join(' ')}`;
    })}`];
    await g.picture('boat-helm', { from: [-3, 2.4, -1.5], at: [0, 1, 0.3] });
    const run = await g.hold('throttle', () => g.watch(8, now));
    await g.picture('boat');
    await g.hold(['throttle', 'steer'], () => g.run(2));
    await g.hold('brake', () => g.run(8, () => Math.abs(window.__qa.v.speed) < 1));
    await g.tap('enter-exit');
    await g.run(2.5);
    const out = await g.eval(me);
    await g.picture('boat-left', { turn: 140 });
    await g.tap('enter-exit');
    const again = await g.run(5, inside);
    return [run.at(-1).v > 6 && out.mode !== 'vehicle' && !!again, `from the quay (${edge.height} m high): on board, ${(run.at(-1).v * 3.6).toFixed(0)} km/h after 8 s, out: ${out.mode} (${out.clip}), ${again ? 'and back in from the water' : 'cannot get back in'}`];
  },
  async helicopter(g) {
    await g.go(RUNWAY, ALONG);
    await g.eval(async () => void (await window.__qa.car('helicopter-news', { ahead: 0, right: 5, mode: 'parked' })));
    const on = await board(g);
    if (!on) return [false, 'cannot get in'];
    await g.picture('helicopter-seat', { from: [-3, 1.8, -4], at: [0, 1.3, -1] });
    const up = await g.hold('collective', () => g.watch(16, now)), high = up.at(-1).above;
    const ahead = await g.hold('-pitch', () => g.watch(6, now)), fast = ahead.at(-1).air;
    await g.picture('helicopter');
    await g.hold('pitch', () => g.run(5, () => window.__qa.v.speed < 3));
    await g.run(3);
    const hover = await g.watch(1, now);
    const down = await g.hold('-collective', () => g.watch(45, now)), landed = down.findIndex((s) => s.above < 0.4);
    await g.run(1);
    const end = await g.eval(now);
    await g.tap('enter-exit');
    await g.run(2.5);
    const out = await g.eval(me);
    return [high > 15 && fast > 8 && landed > 0 && end.health > 900 && out.mode === 'foot' && out.clip === 'idle', `${high.toFixed(0)} m up in 16 s, ${(fast * 3.6).toFixed(0)} km/h, hovers at ${hover.at(-1).climb.toFixed(2)} m/s, ${landed > 0 ? `down after ${(landed / 30).toFixed(0)} s` : `still ${end.above.toFixed(0)} m up`}, damage ${(1000 - end.health).toFixed(0)}, out: ${out.mode} (${out.clip})`];
  },
  async plane(g) {
    await g.go(RUNWAY, ALONG);
    await g.eval(async () => void (await window.__qa.car('trainer-plane', { ahead: 0, right: 4, mode: 'parked' })));
    const on = await board(g);
    if (!on) return [false, 'cannot get in'];
    const start = await g.eval(() => ({ x: window.__qa.v.position.x, y: window.__qa.v.position.y, z: window.__qa.v.position.z, yaw: window.__qa.v.yaw }));
    await g.picture('plane-seat', { from: [-2.6, 2.1, -4.2], at: [0, 1.7, -1.4] });
    const roll = await g.hold('throttle', () => g.watch(12, now));
    const climb = await g.hold(['throttle', 'pitch'], () => g.watch(14, now)), off = climb.findIndex((s) => s.above > 3);
    await g.picture('plane');
    await g.hold('throttle', () => g.run(3));
    const level = await g.watch(3, now), top = Math.max(...climb.map((s) => s.above));
    await g.hold(['throttle', 'roll'], () => g.run(2));
    await g.run(2.5);
    const after = await g.eval(now);
    // On the approach of the same runway, engine idle, no hand on the stick: it flares by itself.
    await g.eval(async (start) => {
      const { v } = window.__qa, s = Math.sin(start.yaw), c = Math.cos(start.yaw), back = -80;
      await window.__qa.wait(window.__qa.service('world').prepare(start.x, start.z, 500));
      v.place([start.x - s * back, start.y + 25, start.z - c * back], start.yaw, [-s * 32, -1.5, -c * 32]);
      await window.__qa.run(0.1);
    }, start);
    const glide = await g.hold('brake', () => g.eval(async () => {
      const qa = window.__qa, all = [];
      let next = 0;
      await qa.run(60, (_, t) => {
        const f = qa.service('flight').readout(qa.v);
        if (t >= next) all.push(`${f.aboveGround.toFixed(0)}m ${(f.airspeed * 3.6).toFixed(0)}km/h ${f.climb.toFixed(1)} roll ${(f.roll * 57).toFixed(0)} pitch ${(f.pitch * 57).toFixed(0)}`), next += 3;
        return f.aboveGround < 6;
      });
      return all;
    }));
    const touch = await g.hold('brake', () => g.watch(14, now));
    await g.run(1);
    const end = await g.eval(now);
    await g.picture('plane-landed', { turn: 40 });
    return [off >= 0 && level.at(-1).above > 10 && after.mode === 'vehicle' && end.health > 800 && Math.abs(end.v) < 8, `${(roll.at(-1).air * 3.6).toFixed(0)} km/h after 12 s, ${off >= 0 ? `airborne ${(12 + off / 30).toFixed(0)} s` : 'does not leave the ground'}, ${top.toFixed(0)} m at the top of the climb, on the way ${[...roll, ...climb].filter((s, i) => i % 60 === 0).map((s) => `${s.heading.toFixed(0)}°/${s.above.toFixed(0)}m/${(s.air * 3.6).toFixed(0)}${s.health < 1000 ? `/${s.health.toFixed(0)}` : ''}`).join(' ')}, then ${level.at(-1).above.toFixed(0)} m, level at ${level.at(-1).climb.toFixed(1)} m/s; lands by itself: ${(-Math.min(...touch.slice(0, 90).map((s) => s.climb))).toFixed(1)} m/s down at most, ${(end.v * 3.6).toFixed(0)} km/h in the end, damage ${(1000 - end.health).toFixed(0)}, me ${end.me.toFixed(0)} (${glide.join(' | ')})`];
  },
  async bail(g) {
    await g.go(RUNWAY, ALONG);
    await g.eval(async () => {
      const qa = window.__qa, v = await qa.car('helicopter-news', { ahead: 0, right: 5, mode: 'parked' }), p = v.position;
      qa.player.enterVehicle(v, 'driver');
      await qa.run(6, () => qa.player.vehicle === v);
      v.place([p.x, p.y + 180, p.z], v.yaw, [0, 0, 0]);
      v.mode = 'dynamic';
      await qa.run(1);
    });
    await g.tap('enter-exit');
    await g.run(1.6);
    const out = await g.eval(me);
    await g.tap('jump');
    await g.run(2);
    const open = await g.eval(me);
    await g.picture('bail', { turn: 150, pitch: 12 });
    const down = await g.run(90, () => window.__qa.player.mode === 'foot');
    await g.run(2);
    const end = await g.eval(me);
    return [out.mode === 'foot' && open.mode === 'parachute' && !!down && end.health > 90, `out at 180 m: ${out.mode}, ${out.down.toFixed(0)} m/s down, then ${open.mode}, lands with ${end.health.toFixed(0)} health (${end.clip})`];
  },
  async parachute(g) {
    await g.go(RUNWAY, ALONG);
    await g.eval(async () => {
      const qa = window.__qa, { x, y, z } = qa.player.position;
      await qa.wait(qa.player.teleport([x, y + 260, z]));
      qa.service('camera').lookTo(qa.player.yaw, -0.5);
    });
    const free = await g.watch(3, me);
    await g.picture('free-fall', { turn: 60 });
    await g.tap('jump');
    const open = await g.run(1, () => window.__qa.player.mode === 'parachute');
    const glide = await g.hold('move-y', () => g.watch(6, me));
    await g.picture('parachute', { turn: 150, pitch: -4 });
    const down = await g.run(90, () => window.__qa.player.mode === 'foot');
    await g.run(2.5);
    const end = await g.eval(me);
    await g.picture('parachute-landed', { turn: 150 });
    return [!!open && !!down && end.health > 95 && end.clip === 'idle', `falls ${free.at(-1).down.toFixed(0)} m/s (${free.at(-1).clip}), ${open ? 'opens' : 'does not open'}, sinks ${glide.at(-1).down.toFixed(1)} and flies ${glide.at(-1).v.toFixed(1)} m/s, ${down ? 'lands' : 'never lands'}: ${end.clip}, health ${end.health.toFixed(0)}`];
  },
};
