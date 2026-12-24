import { Session as TMP } from './session.mjs?a2';
/** What two legs do: gaits, jumping, stairs, slopes, water, falls, death, the view and the pause. */

const SQUARE = [41.03715, 28.98545], STAIRS = [41.01973, 29.00794], QUAY = [41.02215, 28.97665];
const now = () => {
  const p = window.__qa.player;
  return { x: p.position.x, y: p.position.y, z: p.position.z, v: window.__qa.fast(p.velocity), grounded: p.grounded, clip: p.character.animation, mode: p.mode, health: p.health };
};
const range = (list) => `${Math.min(...list).toFixed(2)}..${Math.max(...list).toFixed(2)}`;
const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const counted = (list) => [...new Set(list)].map((k) => `${k} ${list.filter((x) => x === k).length}`).join(', ');

export const body = {
  async tmp(g) {
    Object.setPrototypeOf(g, TMP.prototype);
    return [true, 'patched'];
  },
  async gaits(g) {
    await g.go(SQUARE, 0);
    const speed = async (keys, seconds) => {
      const all = await g.hold(keys, () => g.watch(seconds, now));
      return { v: mean(all.slice(-15).map((s) => s.v)), clip: all.at(-1).clip, all };
    };
    const stroll = await speed(['move-y', 'AltLeft'], 1.5);
    const run = await speed('move-y', 1.5);
    await g.hold('move-y', async () => (await g.run(0.6), g.picture('run', { turn: 100 })));
    const sprint = await speed(['move-y', 'sprint'], 2);
    const stop = await g.watch(1.5, now), way = Math.hypot(stop.at(-1).x - stop[0].x, stop.at(-1).z - stop[0].z);
    const back = await speed('-move-y', 1);
    await g.run(1);
    const still = await g.watch(0.5, now), drift = Math.hypot(still.at(-1).x - still[0].x, still.at(-1).z - still[0].z);
    const ok = stroll.v > 1.2 && stroll.v < 1.9 && run.v > 3.5 && run.v < 6 && sprint.v > 5.5 && sprint.v < 8 && way < 2 && still.at(-1).clip === 'idle' && drift < 0.02;
    return [ok, `stroll ${stroll.v.toFixed(2)} (${stroll.clip}), run ${run.v.toFixed(2)} (${run.clip}), sprint ${sprint.v.toFixed(2)} (${sprint.clip}), stops in ${way.toFixed(2)} m, back ${back.v.toFixed(2)}, then ${still.at(-1).clip}`];
  },
  async jump(g) {
    await g.go(SQUARE, 0);
    const code = await g.key('jump'), one = async () => {
      await g.tab.keyboard.down(code);
      const all = await g.watch(1.4, now);
      await g.tab.keyboard.up(code);
      return all;
    };
    const up = await one(), height = Math.max(...up.map((s) => s.y)) - up[0].y, air = up.filter((s) => !s.grounded).length / 30;
    const far = await g.hold(['move-y', 'sprint'], async () => {
      await g.run(1.5);
      return one();
    }), flown = far.filter((s) => !s.grounded), length = flown.length ? Math.hypot(flown.at(-1).x - flown[0].x, flown.at(-1).z - flown[0].z) : 0;
    await g.run(1);
    const end = await g.eval(now);
    return [height > 0.45 && height < 0.8 && end.grounded, `standing ${height.toFixed(2)} m high, ${air.toFixed(2)} s; at a sprint ${length.toFixed(1)} m far; clips ${counted(up.map((s) => s.clip))}; then ${end.clip}`];
  },
  async crouch(g) {
    await g.go(SQUARE, 0);
    await g.tap('crouch');
    await g.run(0.6);
    const low = await g.eval(() => window.__qa.player.crouching);
    await g.picture('crouch', { turn: 110 });
    const walk = await g.hold('move-y', () => g.watch(1.2, now));
    await g.tap('crouch');
    await g.run(0.6);
    const high = await g.eval(() => window.__qa.player.crouching), end = await g.eval(now);
    return [low && !high && end.clip === 'idle', `${low ? 'down' : 'stays up'}, creeps ${walk.at(-1).v.toFixed(2)} m/s (${walk.at(-1).clip}), ${high ? 'stays down' : 'up again'}, ${end.clip}`];
  },
  async stairs(g) {
    // The steps down to the water at Salacak: from their lowest tread upwards.
    await g.go(STAIRS, 0);
    const flight = await g.eval(async () => {
      const qa = window.__qa, physics = qa.service('physics'), { position: p } = qa.player;
      const high = (x, z) => physics.raycast({ x, y: p.y + 12, z }, { x: 0, y: -1, z: 0 }, 40, { layers: ['static', 'terrain'] })?.point[1] ?? -99;
      let best = null;
      for (let gx = -16; gx <= 16; gx += 2) for (let gz = -16; gz <= 16; gz += 2) for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, x = p.x + gx, z = p.z + gz, h = [0, 1, 2, 3, 4, 5, 6].map((d) => high(x - Math.sin(a) * d, z - Math.cos(a) * d)), rises = h.slice(1).map((y, k) => y - h[k]);
        if (h[0] < 0.3 || rises.some((r) => r < 0.1 || r > 0.75)) continue;
        if (!best || h[6] - h[0] > best.rise) best = { x, y: h[0], z, yaw: a, rise: h[6] - h[0] };
      }
      if (!best) return null;
      await qa.wait(qa.player.teleport([best.x, best.y + 0.05, best.z], best.yaw));
      qa.service('camera').lookTo(best.yaw);
      await qa.run(0.5);
      return best;
    });
    if (!flight) return [false, 'no flight of stairs at Salacak'];
    const up = await g.hold('move-y', () => g.watch(1.4, now));
    await g.picture('stairs', { turn: 90 });
    await g.eval(() => window.__qa.service('camera').lookTo(window.__qa.player.yaw + Math.PI));
    const down = await g.hold('move-y', () => g.watch(1.2, now));
    const rise = up.at(-1).y - up[0].y, falls = down.filter((s) => s.clip === 'fall' || s.clip === 'jump').length;
    const steps = down.slice(1).map((s, i) => Math.abs(s.y - down[i].y));
    return [rise > 1 && down[0].y - down.at(-1).y > 0.5 && falls === 0, `up ${rise.toFixed(1)} m (${counted(up.map((s) => s.clip))}), down ${(down[0].y - down.at(-1).y).toFixed(1)} m (${counted(down.map((s) => s.clip))}), biggest jump of the picture ${Math.max(...steps).toFixed(2)} m`];
  },
  async slope(g) {
    // Kumbaracı Yokuşu, 13 % on average: the way down that no house stands in.
    await g.go([41.02840, 28.97665], 136);
    const down = await g.eval(() => {
      const { position: p } = window.__qa.player, w = window.__qa.service('world'), physics = window.__qa.service('physics');
      let best = null;
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2, h = [0, 5, 10, 15, 20].map((d) => w.surfaceHeight(p.x - Math.sin(a) * d, p.z - Math.cos(a) * d, p.y + 2));
        const drop = h[0] - h[4], free = !physics.raycast({ x: p.x, y: p.y + 1.1, z: p.z }, { x: -Math.sin(a), y: -Math.max(0, drop) / 20, z: -Math.cos(a) }, 19, { layers: ['static', 'vehicle', 'prop'] });
        if (free && (!best || drop > best.drop)) best = { yaw: a, drop };
      }
      if (best) window.__qa.service('camera').lookTo(best.yaw);
      return best;
    });
    if (!down) return [false, 'no free way down'];
    const all = await g.hold('move-y', () => g.watch(4, now)), air = all.filter((s) => !s.grounded).length;
    await g.picture('slope', { turn: 90 });
    await g.run(1);
    const rest = await g.watch(1, now), slid = Math.hypot(rest.at(-1).x - rest[0].x, rest.at(-1).z - rest[0].z);
    return [all[0].y - all.at(-1).y > 1 && air < 4 && slid < 0.05, `${((down.drop / 20) * 100).toFixed(0)} % downhill, ${(all[0].y - all.at(-1).y).toFixed(1)} m lower, ${counted(all.map((s) => s.clip))}, ${air} steps in the air, slides ${slid.toFixed(3)} m at rest`];
  },
  async swim(g) {
    await g.go(QUAY, 0);
    // Runs straight to the nearest water, over the edge, as a child on Karaköy would.
    const water = await g.eval(() => {
      const { position: p } = window.__qa.player, w = window.__qa.service('world');
      for (let r = 2; r < 160; r += 1) for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2, at = (d) => w.isWater(p.x - Math.sin(a) * d, p.z - Math.cos(a) * d);
        if (at(r) && at(r + 6) && at(r + 14)) {
          window.__edge = { yaw: a, r };
          window.__qa.service('camera').lookTo(a);
          return { r, x: p.x - Math.sin(a) * (r - 5), z: p.z - Math.cos(a) * (r - 5), yaw: a };
        }
      }
      return null;
    });
    if (!water) return [false, 'no water near the quay'];
    await g.eval(async (w) => {
      await window.__qa.wait(window.__qa.player.teleport({ x: w.x, z: w.z }, w.yaw));
      await window.__qa.run(0.5);
    }, water);
    const wet = await g.hold('move-y', async () => {
      for (let i = 0; i < 6; i++) {
        if (await g.run(1.2, () => window.__qa.player.mode === 'swim')) return true;
        await g.tap('jump');
      }
      return false;
    });
    if (!wet) return [false, `never reached the water: ${JSON.stringify(await g.eval(now))}`];
    const swim = await g.hold('move-y', () => g.watch(3, now));
    await g.picture('swim', { turn: 70 });
    await g.run(1.5);
    const tread = await g.eval(now);
    await g.eval((yaw) => window.__qa.service('camera').lookTo(yaw + Math.PI), water.yaw);
    const out = await g.hold('move-y', () => g.run(20, () => window.__qa.player.grounded && window.__qa.player.position.y > 0.4));
    await g.run(1.5);
    await g.picture('swim-out', { turn: 160 });
    const end = await g.eval(now);
    return [!!out && end.mode === 'foot' && end.grounded, `in, swims ${swim.at(-1).v.toFixed(2)} m/s (${swim.at(-1).clip}), body ${range(swim.slice(-30).map((s) => s.y))} m, still: ${tread.clip}; ${out ? `out again at ${end.y.toFixed(1)} m, ${end.clip}` : 'cannot climb out'}`];
  },
  async fall(g) {
    await g.go(SQUARE, 0);
    const drop = async (metres) => {
      const before = await g.eval(async (h) => {
        const qa = window.__qa, p = qa.player, { x, y, z } = p.position;
        p.health = p.maxHealth;
        await qa.wait(p.teleport([x, y + h, z]));
        return p.health;
      }, metres);
      await g.run(4, () => window.__qa.player.grounded);
      const lost = before - (await g.eval(now)).health, all = await g.watch(3.5, now);
      return { lost, clips: counted(all.map((s) => s.clip)), end: all.at(-1).clip };
    };
    const three = await drop(3), eight = await drop(8);
    const twelve = await drop(12);
    return [three.lost < 1 && eight.lost > 3 && twelve.lost > eight.lost && eight.end === 'idle', `3 m: -${three.lost.toFixed(0)} (${three.clips}); 8 m: -${eight.lost.toFixed(0)} (${eight.clips}); 12 m: -${twelve.lost.toFixed(0)} (${twelve.clips})`];
  },
  async death(g) {
    await g.go(SQUARE, 0);
    await g.eval(() => window.__qa.player.damage({ amount: 1000, type: 'fall' }));
    await g.run(2.5);
    const dead = await g.eval(now);
    await g.picture('death');
    const alive = await g.eval(async () => {
      const qa = window.__qa, end = performance.now() + 60000;
      while (performance.now() < end) if (await qa.run(1, () => qa.player.mode === 'foot')) return true;
      return false;
    });
    await g.run(1.5);
    const end = await g.eval(now), walked = await g.hold('move-y', () => g.watch(1, now));
    await g.picture('respawn');
    return [dead.mode === 'dead' && alive && end.health > 50 && walked.at(-1).v > 2, `${dead.mode} (${dead.clip}), then ${end.mode} with ${end.health} health, ${end.clip}, walks ${walked.at(-1).v.toFixed(1)} m/s`];
  },
  async cameras(g) {
    await g.go(SQUARE, 0);
    const seen = [], bad = [];
    for (let i = 0; i < 2; i++) {
      seen.push(await g.eval(() => window.__qa.service('camera').mode));
      await g.hold('move-y', () => g.run(1));
      await g.picture(`camera-foot-${i}`);
      await g.tap('camera');
    }
    // Back against a wall: the view may come close but not go inside.
    await g.go([41.02562, 28.97415], 0);
    let least = 9;
    for (let i = 0; i < 12; i++) {
      const r = await g.eval(async (a) => {
        const qa = window.__qa;
        qa.service('camera').lookTo(a);
        await qa.run(0.3);
        const c = qa.service('render').camera.position, p = qa.player.position;
        return { clear: qa.cameraClear(), d: Math.hypot(c.x - p.x, c.y - p.y - 1.5, c.z - p.z) };
      }, (i / 12) * Math.PI * 2);
      if (!r.clear) bad.push(i * 30);
      least = Math.min(least, r.d);
    }
    return [seen.length === 2 && new Set(seen).size === 2 && !bad.length, `${seen.join(', ')}; beside a wall never nearer than ${least.toFixed(2)} m${bad.length ? `, inside something at ${bad.join('°, ')}°` : ''}`];
  },
  async pause(g) {
    await g.go(SQUARE, 0);
    const state = () => ({ paused: window.owi.time.paused, menu: window.__qa.service('menus')?.current ?? null, x: window.__qa.player.position.x, t: window.owi.time.elapsed });
    const before = await g.eval(state);
    await g.tap('pause');
    await g.hold('move-y', () => g.run(1));
    const held = await g.eval(state);
    await g.picture('pause');
    await g.tab.keyboard.press('Escape', { delay: 60 });
    await g.run(0.3);
    const after = await g.eval(state), walk = await g.hold('move-y', () => g.watch(1, now));
    return [held.paused && !after.paused && !after.menu && Math.abs(held.x - before.x) < 0.1 && walk.at(-1).v > 2, `${held.menu ?? 'no menu'}, clock ${held.t - before.t < 0.3 ? 'stands' : 'runs on'}; continues ${after.paused ? 'NOT' : `and walks ${walk.at(-1).v.toFixed(1)} m/s`}`];
  },
};
