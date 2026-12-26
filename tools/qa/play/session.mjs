/** One running game as a player and a tester see it: real keys in, numbers and pictures out. */
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';

/**
 * Lives in the page. The game is stepped by hand, thirty pictures per second of game time and nothing drawn, so a minute of play
 * takes a few seconds and gives the same numbers on every machine.
 */
function helpers() {
  const channel = new MessageChannel(), waiting = [];
  channel.port1.onmessage = () => waiting.shift()?.();
  /** Lets workers, timers and key events in between two steps. */
  const breathe = () => new Promise((r) => {
    waiting.push(r);
    channel.port2.postMessage(0);
  });
  let draw = null;
  const qa = (window.__qa = {
    dt: 1 / 30,
    cars: [],
    service: (id) => window.owi.services.tryGet(id),
    get player() { return window.owi.services.get('player'); },
    /** From now on time only passes in `run`. */
    freeze() {
      if (draw) return;
      window.owi.halt();
      draw = window.owi.hold('render');
    },
    thaw() {
      draw?.();
      draw = null;
      window.owi.run();
    },
    async run(seconds, each, arg, dt = qa.dt) {
      const real = performance.now();
      for (let i = 0; i < Math.ceil(seconds / dt - 1e-6); i++) {
        window.owi.step(dt);
        const r = each?.(arg, i * dt);
        if (r) return r;
        // Rooms write their shaders while pictures are drawn, and their guest stands still until they are ready.
        if (i % 40 === 39 && qa.service('render').compiling) await qa.draw(1);
        // The workers live in real time: at speed they get time to lay out the road ahead, or a busy machine drives into the void.
        const { pending } = qa.service('jobs');
        if (pending.worker + pending.main > 0 && qa.fast(qa.player.velocity) > 6) await new Promise((r) => setTimeout(r, 12));
        else if (i % 2) await breathe();
        if (performance.now() - real > 150000) throw new Error(`${(i * dt).toFixed(1)} s of game time took 150 s`);
      }
      return null;
    },
    async wait(promise, limit = 120) {
      let done = false, value, failure;
      promise.then((v) => (done = true, value = v), (e) => (done = true, failure = e));
      const real = performance.now();
      for (let n = 1; !done; n++) {
        window.owi.step(1 / 60);
        await new Promise((r) => setTimeout(r, 2));
        // Rooms write their shaders while pictures are drawn, as they do for a player.
        if (n % 20 === 0 && !done) await qa.draw(1);
        if (performance.now() - real > limit * 1000) throw new Error('waited too long for the world');
      }
      if (failure) throw failure;
      return value;
    },
    /** A few drawn frames in which almost no time passes. */
    async draw(frames) {
      draw?.();
      // A thing whose shader is still being built is missing from the picture: up to 60 more frames for it.
      const render = window.owi.services.get('render');
      for (let i = 0; i < frames || (i < frames + 60 && render.compiling > 0); i++) {
        await new Promise((r) => requestAnimationFrame(r));
        window.owi.step(1 / 240);
      }
      draw = window.owi.hold('render');
    },
    /** Spawns a vehicle that the next step throws away. `right`, `ahead` = metres from the player. */
    async car(id, { right = 0, ahead = 5, turn = 0, up = 0.3, mode = 'parked', tags = ['owned'], at } = {}) {
      const p = qa.player, world = qa.service('world'), { yaw } = p, s = Math.sin(yaw), c = Math.cos(yaw);
      const x = at?.[0] ?? p.position.x - s * ahead + c * right, z = at?.[2] ?? p.position.z - c * ahead - s * right;
      const v = await qa.wait(qa.service('vehicles').spawn(id, { position: [x, at?.[1] ?? world.surfaceHeight(x, z, p.position.y + 3) + up, z], yaw: yaw + turn, mode, tags }));
      qa.cars.push(v);
      qa.v = v;
      return v;
    },
    clean() {
      const p = qa.player, vehicles = qa.service('vehicles');
      if (p.vehicle) {
        vehicles.leave(p);
        // The player notices in the next step; a teleport before that would take the car along.
      }
      for (const v of qa.cars) if (vehicles.all.has(v)) vehicles.despawn(v);
      qa.cars.length = 0;
      p.invincible = false;
      p.health = p.maxHealth;
      p.stamina = 1;
      p.hunger = 0;
    },
    round: (v, n = 2) => Number(v.toFixed(n)),
    fast: (v) => Math.hypot(v.x, v.z),
    /** False when the camera is inside a wall or a vehicle. */
    cameraClear() {
      const { x, y, z } = qa.service('render').camera.position;
      return qa.service('physics').overlapSphere({ x, y, z }, 0.12, ['static', 'terrain', 'vehicle', 'prop']).length === 0;
    },
  });
}

export class Session {
  constructor(tab, out, deadline) {
    this.tab = tab;
    this.out = out;
    this.deadline = deadline;
    mkdirSync(dirname(out), { recursive: true });
  }

  prepare() {
    return this.tab.addInitScript(helpers);
  }

  /** Runs in the page; `__qa` has the helpers. */
  eval(fn, arg) {
    return this.tab.evaluate(fn, arg);
  }

  /** Polls in real time; false when the time is over. Only while the game runs by itself. */
  async until(fn, arg, seconds = 90) {
    const end = Math.min(performance.now() + seconds * 1000, this.deadline);
    while (performance.now() < end) {
      const r = await this.eval(fn, arg).catch(() => null);
      if (r) return r;
      await this.tab.waitForTimeout(250);
    }
    return false;
  }

  /** The key a player would press for an action or axis, without its sign. `-steer` = the key for the other way. */
  async key(id) {
    const minus = id.startsWith('-'), name = id.replace(/^[-+]/, '');
    const keys = await this.eval((n) => window.owi.services.get('input').bindings()[n] ?? [], name);
    const found = keys.find((k) => (minus ? k.startsWith('-') : !k.startsWith('-')) && !/Pad[A-Z]|Mouse|Wheel/.test(k));
    if (!found) throw new Error(`no key for ${id}`);
    return found.replace(/^[-+]/, '');
  }

  /** Seconds of game time; ends early with the first true result of `each(arg, t)`, which runs in the page after every step. */
  run(seconds, each, arg) {
    return this.eval(([s, code, a]) => window.__qa.run(s, code ? (0, eval)(`(${code})`) : null, a), [seconds, each?.toString() ?? null, arg ?? null]);
  }

  /** `sample()` after every step. */
  async watch(seconds, sample, arg) {
    return this.eval(async ([s, code, a]) => {
      const f = (0, eval)(`(${code})`), all = [];
      await window.__qa.run(s, (x, t) => void all.push(f(x, t)), a);
      return all;
    }, [seconds, sample.toString(), arg ?? null]);
  }

  async tap(id, seconds = 0.1) {
    const code = /^[A-Z]/.test(id) ? id : await this.key(id);
    await this.tab.keyboard.down(code);
    await this.run(seconds);
    await this.tab.keyboard.up(code);
    await this.run(0.07);
  }

  /** Holds the keys of these actions while `work` runs. */
  async hold(ids, work) {
    const codes = [];
    for (const id of [ids].flat()) codes.push(/^[A-Z]/.test(id) ? id : await this.key(id));
    for (const c of codes) await this.tab.keyboard.down(c);
    try {
      return await work();
    } finally {
      for (const c of codes) await this.tab.keyboard.up(c);
    }
  }

  /** A clean body at a place, early afternoon. `to` = [lat, lon] or [x, y, z] in the world. */
  async go(to, heading = 0) {
    await this.eval(async ([at, h]) => {
      const qa = window.__qa, s = window.owi.services, env = s.tryGet('environment');
      // What hurt the player since the step began; printed when it fails.
      window.__hits = [];
      window.__hears ??= window.owi.events.on('player:damaged', ({ info }) => window.__hits.push(`${info.type} ${info.amount.toFixed(0)} by ${info.source?.def?.id ?? info.source?.kind ?? '?'}${info.source && info.source === qa.v ? ' (own)' : ''} at ${qa.player.mode} ${qa.round(window.owi.time.elapsed, 0)}`));
      window.__boarding = null;
      window.__boards ??= window.owi.events.on('player:boarding', ({ phase }) => (window.__boarding = phase));
      qa.freeze();
      qa.clean();
      await qa.run(0.1);
      s.tryGet('menus')?.close?.();
      if (window.owi.time.paused) window.owi.time.paused = false;
      env?.setTime(14);
      env?.setWeather?.('clear', 0);
      const camera = s.get('camera');
      camera.mode = 'vehicle';
      camera.mode = 'follow';
      const yaw = (-h * Math.PI) / 180, p = at.length === 2 ? s.get('world').toLocal(at) : null;
      if (qa.player.mode === 'dead') await qa.wait(qa.player.respawn());
      await qa.wait(qa.player.teleport(p ? { x: p.x, z: p.z } : at, yaw));
      camera.lookTo(yaw, -0.1);
      await qa.run(0.8);
    }, [to, heading]);
  }

  /**
   * What the player sees, or the view from `turn` degrees around the body: 180 = the face.
   * `from`, `at` = camera and target in the frame of the vehicle or the body, metres [right, up, back], for a look at hands and feet.
   */
  async picture(name, { turn, pitch = -8, frames = 5, from, at = [0, 1, 0] } = {}) {
    await this.eval(async ([t, tilt, n, eye, target]) => {
      const qa = window.__qa, p = qa.player, control = qa.service('camera'), { camera } = qa.service('render');
      if (eye) {
        const o = p.vehicle ?? p, c = Math.cos(o.yaw), s = Math.sin(o.yaw), before = control.mode;
        const world = ([x, y, z]) => [o.position.x + x * c + z * s, o.position.y + y, o.position.z - x * s + z * c];
        control.mode = 'scripted';
        await qa.run(0.05);
        camera.position.set(...world(eye));
        camera.lookAt(...world(target));
        await qa.draw(n);
        control.release();
        control.mode = before;
        return;
      }
      if (t !== null) control.lookTo((p.vehicle?.yaw ?? p.yaw) + (t * Math.PI) / 180, (tilt * Math.PI) / 180);
      if (!window.owi.time.paused) await qa.run(0.1);
      await qa.draw(n);
    }, [turn ?? null, pitch, frames, from ?? null, at]);
    await this.tab.screenshot({ path: `${this.out}-${name}.png`, timeout: 100000 }).catch(() => console.log(`     no picture of ${name}`));
  }
}
