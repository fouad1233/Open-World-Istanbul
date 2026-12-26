/** The whole game with real fingers on the glass of a phone; needs `--phone`. Numbers say what the thumbs achieved. */
import { ALONG, RUNWAY } from './cars.mjs';

export const SQUARE = [41.03715, 28.98545];
const QUAY = [41.02215, 28.97665], VIEW = { x: 560, y: 60 };

const inside = () => window.__qa.player.vehicle === window.__qa.v;
const me = () => {
  const p = window.__qa.player, c = window.__qa.service('camera');
  return { x: p.position.x, y: p.position.y, z: p.position.z, mode: p.mode, crouch: p.crouching, clip: p.character.animation, grounded: p.grounded, yaw: c.yaw, pitch: c.pitch, health: p.health };
};
const now = () => {
  const { player: p, v } = window.__qa, f = window.__qa.service('flight')?.readout(v);
  return { x: v.position.x, y: v.position.y, z: v.position.z, yaw: v.yaw, v: v.speed, kmh: v.speed * 3.6, mode: p.mode, above: f?.aboveGround ?? 0, air: f?.airspeed ?? 0, roll: f?.roll ?? 0, controls: { ...v.controls } };
};
const way = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const degrees = (a, b) => (Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * 180) / Math.PI;
const n = (v, digits = 0) => v.toFixed(digits);

export async function go(g, place, heading) {
  await g.go(place, heading);
  // The step `tutorial` presses a key, and with keys there are no buttons on the glass.
  await g.fingers.tap(VIEW.x, VIEW.y);
  await g.run(0.2);
}
/** Middle of a button on the glass, or null when it cannot be pressed: not there, or something else lies on top of it. */
export const find = (g, id) => g.eval((name) => {
  const e = document.querySelector(name.startsWith('.') ? name : `.tc-front [data-id="${name}"]`), r = e?.getBoundingClientRect();
  if (!r?.width) return null;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
  return e === top || e.contains(top) ? { x, y, w: r.width, h: r.height } : null;
}, id);
export async function press(g, id, finger) {
  const at = await find(g, id);
  if (!at) throw new Error(`no button "${id}" under the thumb; there are ${await g.eval(() => [...document.querySelectorAll('.tc-front [data-id]')].filter((e) => e.getBoundingClientRect().width).map((e) => e.dataset.id).join(' ') || 'none')}`);
  await g.fingers.down(finger, at.x, at.y);
  return at;
}
export async function tap(g, id, seconds = 0.1) {
  await press(g, id, 8);
  await g.run(seconds);
  await g.fingers.up(8);
  await g.run(0.1);
}
/** Fingers on these buttons while `work` runs. */
export async function hold(g, ids, work) {
  const fingers = [ids].flat().map((id, i) => [id, 20 + i]);
  for (const [id, finger] of fingers) await press(g, id, finger);
  try {
    return await work();
  } finally {
    for (const [, finger] of fingers) await g.fingers.up(finger);
    await g.run(0.05);
  }
}
/** Left thumb on the stick, pushed `x`, `y` pixels away from where it lands. */
export async function stick(g, x, y, work) {
  await g.fingers.down(1, 100, 260);
  await g.fingers.move(1, 100 + x / 2, 260 + y / 2);
  await g.fingers.move(1, 100 + x, 260 + y);
  try {
    return await work();
  } finally {
    await g.fingers.up(1);
    await g.run(0.05);
  }
}
/** Another finger wipes over the picture. */
async function wipe(g, dx, dy, finger = 2) {
  await g.fingers.down(finger, VIEW.x, VIEW.y);
  for (let i = 1; i <= 6; i++) {
    await g.fingers.move(finger, VIEW.x + (dx * i) / 6, VIEW.y + (dy * i) / 6);
    await g.run(1 / 30);
  }
  await g.fingers.up(finger);
  await g.run(0.1);
}
/** Thumb on the wheel, `x` pixels to the side. */
async function wheel(g, x, work) {
  const at = await press(g, '.tc-wheel', 1);
  for (let i = 1; i <= 5; i++) await g.fingers.move(1, at.x + (x * i) / 5, at.y);
  try {
    return await work();
  } finally {
    await g.fingers.up(1);
    await g.run(0.05);
  }
}
const spawn = (g, id, options) => g.eval(async ([name, o]) => void (await window.__qa.car(name, o)), [id, options ?? {}]);
async function board(g) {
  await g.run(0.4);
  await tap(g, 'board');
  const on = await g.run(8, inside);
  await g.run(1);
  if (!on) throw new Error('the button "board" does not get the player in');
}
async function leave(g) {
  await tap(g, 'exit');
  const out = await g.run(5, () => window.__qa.player.vehicle === null);
  await g.run(1.5);
  return !!out;
}
/** At the shore, looking at the water. */
const shore = (g) => g.eval(async () => {
  const qa = window.__qa, { x, z } = qa.player.position, w = qa.service('world');
  await qa.wait(w.prepare(x, z, 300));
  for (let r = 2; r < 200; r++) for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, at = (d) => ({ x: x - Math.sin(a) * d, z: z - Math.cos(a) * d });
    if (![r, r + 8, r + 30].every((d) => w.isWater(at(d).x, at(d).z)) || [3, 6].some((d) => w.waterDepth(at(r + d).x, at(r + d).z) < 1.6)) continue;
    return { x: at(r + 14).x, z: at(r + 14).z, yaw: a };
  }
  return null;
});

export const touch = {
  async 'touch-walk'(g) {
    await go(g, SQUARE, 0);
    const a = await g.eval(me);
    await stick(g, 0, -50, () => g.run(2));
    const b = await g.eval(me);
    await stick(g, 0, -110, () => g.run(2));
    const c = await g.eval(me);
    await wipe(g, 120, 0);
    const d = await g.eval(me);
    // Both thumbs at once, a third finger on a button.
    let e, jumped;
    await stick(g, 0, -50, async () => {
      await wipe(g, -120, 0);
      await press(g, 'jump', 3);
      jumped = (await g.watch(0.5, me)).some((s) => !s.grounded);
      await g.fingers.up(3);
      const from = await g.eval(me);
      await g.run(1);
      e = { still: way(from, await g.eval(me)), turned: degrees(d, from) };
      await g.picture('touch-walk');
    });
    const f = await g.eval(me);
    await g.run(1);
    const rest = way(f, await g.eval(me));
    return [way(a, b) > 2 && way(b, c) > way(a, b) * 1.4 && Math.abs(degrees(c, d)) > 30 && e.still > 1 && Math.abs(e.turned) > 30 && jumped && rest < 1, `walks ${n(way(a, b), 1)} m, runs ${n(way(b, c), 1)} m in 2 s; 120 px turn ${n(degrees(c, d))}°, while walking ${n(e.turned)}°; third finger ${jumped ? 'jumps' : 'does NOT jump'}, still walks ${n(e.still, 1)} m; let go: ${n(rest, 1)} m`];
  },
  async 'touch-moves'(g) {
    await go(g, SQUARE, 0);
    await tap(g, 'crouch');
    await g.run(0.4);
    const low = await g.eval(me);
    await tap(g, 'crouch');
    await g.run(0.4);
    const high = await g.eval(me);
    await tap(g, 'run');
    const a = await g.eval(me);
    await stick(g, 0, -50, () => g.run(2));
    const run = way(a, await g.eval(me)), off = await g.eval(() => !document.querySelector('[data-id="run"]').classList.contains('on'));
    // Taken out of the hand by the system: nothing may stay pressed.
    await g.fingers.down(1, 100, 260);
    await g.fingers.move(1, 100, 200);
    await g.run(0.5);
    await g.eval(() => window.dispatchEvent(new Event('blur')));
    await g.run(0.8);
    const b = await g.eval(me);
    await g.run(1);
    const stuck = way(b, await g.eval(me));
    await g.fingers.up(1);
    await tap(g, 'hit');
    const punch = await g.eval(me);
    return [low.crouch && !high.crouch && run > 6 && off && stuck < 0.3, `crouches ${low.crouch}, up again ${!high.crouch}; run button ${n(run, 1)} m in 2 s, off afterwards ${off}; after a call ${n(stuck, 2)} m; fist: ${punch.clip}`];
  },
  async 'touch-car'(g) {
    await go(g, RUNWAY, ALONG);
    await spawn(g, 'taxi', { ahead: 0, right: 3 });
    await board(g);
    const a = await g.eval(now);
    const fast = await hold(g, 'gas', () => g.watch(5, now));
    const steered = await hold(g, 'gas', () => wheel(g, 50, async () => {
      const s = await g.watch(1.5, now);
      await g.picture('touch-drive');
      return s;
    }));
    const straight = await g.watch(1, now);
    // The thumb slides from the gas to the brake without leaving the glass.
    const gas = await press(g, 'gas', 2), brake = await find(g, 'brake');
    await g.run(0.3);
    await g.fingers.move(2, (gas.x + brake.x) / 2, brake.y);
    await g.fingers.move(2, brake.x, brake.y);
    const slow = await g.watch(5, now), stop = slow.findIndex((s) => s.v < 0.5);
    await g.run(2);
    const back = await g.eval(now);
    await g.fingers.up(2);
    const before = await g.eval(() => window.__qa.service('radio')?.current ?? null);
    await tap(g, 'radio');
    const station = await g.eval(() => window.__qa.service('radio')?.current ?? null);
    const hornOn = await hold(g, 'horn', async () => {
      await g.run(0.1);
      return g.eval(() => window.__qa.v.controls.horn);
    });
    const hand = await hold(g, 'hand', async () => {
      await g.run(4, () => Math.abs(window.__qa.v.speed) < 0.5);
      return g.eval(now);
    });
    await tap(g, 'view');
    await wipe(g, 100, 0);
    const out = await leave(g), left = await g.eval(() => ({ ...window.__qa.v.controls }));
    return [fast.at(-1).v > 8 && Math.abs(degrees(fast.at(-1), steered.at(-1))) > 10 && Math.abs(straight.at(-1).controls.steer) < 0.05 && stop > 0 && back.v < -0.5 && hornOn && Math.abs(hand.v) < 1 && out && !left.throttle, `${n(fast.at(-1).kmh)} km/h in 5 s, ${n(way(a, fast.at(-1)))} m; 50 px on the wheel: ${n(degrees(fast.at(-1), steered.at(-1)))}° in 1.5 s at steer ${n(steered.at(-1).controls.steer, 2)}, then ${n(straight.at(-1).controls.steer, 2)}; gas to brake: ${stop > 0 ? `stands after ${n(stop / 30, 1)} s` : 'does NOT stop'}, back ${n(back.kmh)} km/h; horn ${hornOn}, handbrake ${n(hand.kmh, 1)} km/h, radio ${before} -> ${station}; out ${out}`];
  },
  async 'touch-bike'(g) {
    await go(g, RUNWAY, ALONG);
    await spawn(g, 'commuter-125', { ahead: 0, right: 2 });
    await board(g);
    const run = await hold(g, 'gas', () => g.watch(5, now)), bend = await hold(g, 'gas', () => wheel(g, -40, () => g.watch(1.5, now)));
    await hold(g, 'brake', () => g.run(6, () => window.__qa.v.speed < 0.5));
    const health = await g.eval(() => window.__qa.player.health), out = await leave(g);
    return [run.at(-1).v > 6 && degrees(run.at(-1), bend.at(-1)) > 8 && health > 95 && out, `${n(run.at(-1).kmh)} km/h in 5 s, 40 px to the left: ${n(degrees(run.at(-1), bend.at(-1)))}° in 1.5 s, health ${n(health)}, off ${out}`];
  },
  async 'touch-water'(g) {
    await go(g, QUAY, 0);
    const at = await shore(g);
    if (!at) return [false, 'no water near the quay'];
    await g.eval(async ({ x, z, yaw }) => {
      await window.__qa.wait(window.__qa.player.teleport([x, 0.2, z], yaw));
      window.__qa.service('camera').lookTo(yaw);
      await window.__qa.run(1.5);
    }, at);
    const a = await g.eval(me);
    await stick(g, 0, -50, () => g.run(3));
    const b = await g.eval(me);
    await hold(g, 'dive', () => g.run(2));
    const deep = await g.eval(me);
    await hold(g, 'jump', () => g.run(4));
    const up = await g.eval(me);
    await g.eval(async () => {
      const { player: p } = window.__qa, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      await window.__qa.car('speedboat', { at: [p.position.x + 4 * c, 0.2, p.position.z - 4 * s], mode: 'dynamic' });
    });
    await g.run(1);
    await board(g);
    const run = await hold(g, 'gas', () => g.watch(5, now)), bend = await hold(g, 'gas', () => wheel(g, 60, () => g.watch(2, now)));
    await g.picture('touch-boat');
    await hold(g, 'brake', () => g.run(8, () => window.__qa.v.speed < 1));
    const out = await leave(g);
    return [a.mode === 'swim' && way(a, b) > 2 && deep.y < b.y - 0.6 && up.y > deep.y + 0.5 && run.at(-1).v > 4 && Math.abs(degrees(run.at(-1), bend.at(-1))) > 8 && out, `${a.mode}: ${n(way(a, b), 1)} m in 3 s, dives ${n(b.y - deep.y, 1)} m, up ${n(up.y - deep.y, 1)} m; boat ${n(run.at(-1).kmh)} km/h in 5 s, turns ${n(degrees(run.at(-1), bend.at(-1)))}° in 2 s, out ${out}`];
  },
  async 'touch-helicopter'(g) {
    await go(g, RUNWAY, ALONG);
    await spawn(g, 'helicopter-news', { ahead: 0, right: 5 });
    await board(g);
    const up = await hold(g, 'climb', () => g.watch(14, now));
    const ahead = await stick(g, 0, -50, () => g.watch(5, now));
    const a = ahead.at(-1), side = await hold(g, 'yaw-left', () => g.watch(2, now));
    await stick(g, 15, -45, () => hold(g, 'climb', () => g.picture('touch-helicopter')));
    await g.run(4);
    const hover = await g.eval(now), down = await hold(g, 'sink', () => g.watch(60, now)), landed = down.findIndex((s) => s.above < 0.4);
    await g.run(1);
    const out = await leave(g);
    return [up.at(-1).above > 12 && a.air > 6 && degrees(a, side.at(-1)) > 15 && landed > 0 && out, `${n(up.at(-1).above)} m up in 14 s, ${n(a.air * 3.6)} km/h ahead, turns ${n(degrees(a, side.at(-1)))}° in 2 s, hovers at ${n(hover.air * 3.6)} km/h, ${landed > 0 ? `lands after ${n(landed / 30)} s` : 'does NOT land'}, out ${out}`];
  },
  async 'touch-plane'(g) {
    await go(g, RUNWAY, ALONG);
    await spawn(g, 'trainer-plane', { ahead: 0, right: 4 });
    await board(g);
    const roll = await hold(g, 'gas', () => g.watch(12, now));
    const climb = await hold(g, 'gas', () => stick(g, 0, 45, () => g.watch(12, now)));
    const bank = await hold(g, 'gas', () => stick(g, 50, 0, () => g.watch(2, now)));
    await g.picture('touch-plane');
    return [climb.at(-1).above > 10 && Math.abs(bank.at(-1).roll) > 0.15, `${n(roll.at(-1).air * 3.6)} km/h after 12 s, ${n(climb.at(-1).above)} m high after 12 more, leans ${n((bank.at(-1).roll * 180) / Math.PI)}° in 2 s`];
  },
  async 'touch-parachute'(g) {
    await go(g, RUNWAY, ALONG);
    await g.eval(async () => {
      const qa = window.__qa, { x, y, z } = qa.player.position;
      await qa.wait(qa.player.teleport([x, y + 220, z]));
    });
    await g.run(2.5);
    await tap(g, 'jump');
    const open = await g.run(1.5, () => window.__qa.player.mode === 'parachute'), a = await g.eval(me);
    const b = await stick(g, 30, -45, async () => {
      await g.run(5);
      return g.eval(me);
    });
    const down = await g.run(90, () => window.__qa.player.mode === 'foot');
    await g.run(2);
    const end = await g.eval(me);
    return [!!open && way(a, b) > 15 && !!down && end.health > 90, `${open ? 'opens' : 'does NOT open'}, flies ${n(way(a, b))} m in 5 s, lands with ${n(end.health)} health`];
  },
  async 'touch-weapon'(g) {
    await go(g, RUNWAY, ALONG);
    const ids = await g.eval(() => {
      const c = window.__qa.service('combat');
      for (const id of ['kirlangic', 'esekarisi']) c.give(id, 60);
      c.select?.(null);
      return [...(c.owned?.keys() ?? [])];
    });
    await g.run(0.6);
    await tap(g, 'weapon');
    await g.run(0.8);
    const armed = await g.eval(() => window.__qa.service('combat').current?.def.id ?? null);
    const rounds = () => g.eval(() => [...window.__qa.service('combat').owned.values()].reduce((s, o) => s + o.magazine + o.ammo, 0)), before = await rounds();
    await tap(g, 'aim');
    await g.run(0.4);
    const aiming = await g.eval(() => window.__qa.service('combat').aiming), a = await g.eval(me), at = await press(g, 'fire', 4);
    // The finger on the trigger drags the view along.
    for (let i = 1; i <= 5; i++) {
      await g.fingers.move(4, at.x - i * 12, at.y);
      await g.run(0.05);
    }
    await g.fingers.up(4);
    const b = await g.eval(me), fired = before - await rounds();
    await g.picture('touch-armed');
    await tap(g, 'aim');
    await tap(g, 'reload');
    await g.run(2);
    // Held: the wheel. The other thumb takes the next one.
    await press(g, 'weapon', 5);
    await g.run(1);
    const open = await g.eval(() => !document.querySelector('.combat-wheel')?.hidden);
    await g.fingers.up(5);
    await g.run(0.5);
    await tap(g, 'weapon');
    await g.run(0.6);
    const empty = await g.eval(() => window.__qa.service('combat').current?.def.id ?? 'fists');
    return [!!armed && aiming && fired > 0 && Math.abs(degrees(a, b)) > 5 && open, `has ${ids.join(' ')}, takes ${armed}, aims ${aiming}, ${fired} shots, 60 px on the trigger turn ${n(degrees(a, b))}°, wheel ${open}, then ${empty}`];
  },
  async 'touch-use'(g) {
    // The nearest thing that can be used, with the prompt as the button.
    await go(g, SQUARE, 0);
    const menu = () => window.__qa.service('menus')?.current ?? null, context = () => window.__qa.service('input').context, text = [];
    await tap(g, 'pause');
    await g.run(0.5);
    const paused = await g.eval(menu);
    await g.eval(() => window.__qa.service('menus').close());
    await g.run(0.3);
    await tap(g, 'phone');
    await g.run(0.6);
    const phone = await g.eval(context);
    await g.picture('touch-phone');
    await g.eval(() => window.__qa.service('phone')?.close?.());
    await g.run(0.6);
    const radar = await find(g, '.map-radar');
    if (radar) await g.fingers.tap(radar.x, radar.y);
    await g.run(1);
    const map = await g.eval(context);
    const closer = await g.eval(() => {
      const e = [...document.querySelectorAll('#ui button')].find((b) => /^(Kapat|Haritayı kapat|Geri)/.test(b.ariaLabel || b.textContent) && b.getBoundingClientRect().width), r = e?.getBoundingClientRect();
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    });
    if (closer) await g.fingers.tap(closer.x, closer.y);
    await g.run(0.8);
    const closed = await g.eval(context) === 'foot';
    if (!closed) await g.eval(() => void window.__qa.service('input').inject('qa', { actions: { cancel: true } }));
    await g.run(0.2);
    await g.eval(() => window.__qa.service('input').inject('qa', null));
    await g.run(0.6);
    text.push(`pause opens ${paused}, phone ${phone}, radar ${radar ? map : 'is covered'}, ${closed ? 'closed with a finger' : `the map cannot be closed with ${closer ? 'its button' : 'a finger'}`}`);
    let used = false;
    await g.eval(() => {
      window.__used = null;
      window.__off?.();
      const i = window.__qa.service('interaction');
      window.__off = i?.add?.({ id: 'touch-test', position: window.__qa.player.position, radius: 3, priority: 99, prompt: { tr: 'Kapıyı aç', en: 'Open the door' }, use: () => void (window.__used = 1) });
    });
    await g.run(0.6);
    const at = await find(g, '.ix-prompt');
    if (at) {
      await g.fingers.down(6, at.x, at.y);
      await g.run(0.2);
      await g.fingers.up(6);
      await g.run(0.3);
      used = await g.eval(() => !!window.__used || window.__qa.service('input').context !== 'foot' || window.__qa.player.mode !== 'foot');
    }
    // Whoever plays next must find the prompts of the city.
    await g.eval(() => window.__off?.());
    text.push(`prompt ${at ? `${n(at.w)} x ${n(at.h)} px, ${used ? 'works' : 'does nothing'}` : 'not there'}`);
    return [!!paused && phone !== 'foot' && map === 'map' && closed && !!at && used, text.join('; ')];
  },
};

// Only with --phone: play.mjs leaves the group out of a run with keys.
Object.defineProperty(touch, 'fingers', { value: true });
