/** How `profile.mjs` moves the player. Everything but `answerQuestions` runs inside the page, so it may use nothing from this file. */

/** A new game asks whether the player wants to be shown around: no. */
export async function answerQuestions(tab, sleep) {
  const asks = () => !!window.owi.services.tryGet('dialog')?.open;
  let calm = 0;
  for (let i = 0; i < 40 && calm < 12; i++) {
    calm++;
    if (await tab.evaluate(asks)) {
      calm = 6;
      await tab.keyboard.press('Backspace', { delay: 120 });
    }
    await sleep(250);
  }
}

/** Notes every shader program that is written from now on (it should have been written behind the loading screen), and what it costs to hand work to the workers. */
export function watchShaders() {
  const posts = (window.__posts = {}), post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (message, ...rest) {
    const t = performance.now();
    post.call(this, message, ...rest);
    const p = (posts[message?.name ?? message?.type ?? '?'] ??= { count: 0, ms: 0, worst: 0 }), ms = performance.now() - t;
    p.count++;
    p.ms += ms;
    p.worst = Math.max(p.worst, ms);
  };
  const nodes = window.owi.services.get('render').renderer._nodes, build = nodes._createNodeBuilder, shaders = (window.__shaders = []), since = performance.now();
  nodes._createNodeBuilder = function (thing, material) {
    const builder = build.call(this, thing, material), write = builder.build;
    builder.build = function (...rest) {
      const t = performance.now(), path = [];
      for (let o = thing.object; o; o = o.parent) if (o.name) path.push(o.name);
      try {
        return write.apply(this, rest);
      } finally {
        shaders.push({ ms: performance.now() - t, at: t - since, what: `${path.slice(0, 3).join(' < ') || '?'}  [${material.name || material.type}]${thing.scene?.overrideMaterial || /shadow/i.test(thing.passId ?? '') ? ' shadow' : ''}` });
      }
    };
    return builder;
  };
}

/** Puts the player beside the track of a tram and turns the camera along it; the keys do the walking. */
export async function followTrack(line) {
  const s = window.owi.services, player = s.get('player'), camera = s.get('camera'), rails = s.get('rails'), end = rails.ways.get(line).length;
  const d = (at) => Math.hypot(rails.sample(line, at).x - player.position.x, rails.sample(line, at).z - player.position.z), sign = d(0) < d(end) ? 1 : -1;
  // Two and a half metres beside the track, out of the way of the tram.
  const place = (way) => {
    const p = rails.sample(line, sign > 0 ? way : end - way);
    return { x: p.x + Math.cos(p.yaw) * 2.5, z: p.z - Math.sin(p.yaw) * 2.5 };
  };
  await player.teleport(place(60));
  const w = (window.__walk = { way: 0, jumps: 0 });
  let x = player.position.x, z = player.position.z, stuck = 0, along = 60;
  const timer = setInterval(() => {
    const p = player.position, step = Math.hypot(p.x - x, p.z - z);
    if (step < 6) w.way += step;
    [x, z] = [p.x, p.z];
    while (Math.hypot(place(along).x - x, place(along).z - z) < 8) along += 2;
    const goal = place(along);
    stuck = step < 0.1 && !window.owi.time.paused ? stuck + 1 : 0;
    if (stuck > 25) {
      // Something stands in the way that a person would walk around.
      stuck = 0;
      w.jumps++;
      void player.teleport(place(along + 4));
    }
    camera.lookTo?.(Math.atan2(-(goal.x - x), -(goal.z - z)) + (stuck > 8 ? 0.9 : 0));
  }, 200);
  w.end = () => clearInterval(timer);
}

/** Sits in a vehicle that is led along the roads (or straight ahead at `height`) at an even speed. Every picture moves it by the time that has really passed. */
export async function travel({ id, from, to, kmh, height, metres, seconds }) {
  const s = window.owi.services, world = s.get('world'), player = s.get('player'), vehicles = s.get('vehicles');
  const at = ([lat, lon]) => world.toLocal([lat, lon]), a = at(from), b = at(to);
  const route = height ? null : s.get('roads').route([a.x, a.z], [b.x, b.z]);
  const line = route?.points.map((p) => (Array.isArray(p) ? { x: p[0], z: p.at(-1) } : p)) ?? [a, b];
  await player.teleport({ x: line[0].x, z: line[0].z });
  const ground = (x, z) => Math.max(0, world.surfaceHeight(x, z)), v = await vehicles.spawn(id, { position: [line[0].x, ground(line[0].x, line[0].z) + height + 0.3, line[0].z], yaw: 0, mode: 'kinematic', tags: ['owned', 'mission'] });
  player.enterVehicle(v);
  v.mode = 'kinematic';
  const began = performance.now(), speed = kmh / 3.6;
  let way = 0, leg = 0, on = 0, last = began, y = ground(line[0].x, line[0].z) + height;
  await new Promise((done) => {
    const step = () => {
      const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      way += speed * dt;
      on += speed * dt;
      let p = line[leg], q = line[leg + 1], long = Math.hypot(q.x - p.x, q.z - p.z);
      while (on > long && leg + 2 < line.length) {
        on -= long;
        leg++;
        [p, q] = [line[leg], line[leg + 1]];
        long = Math.hypot(q.x - p.x, q.z - p.z);
      }
      if ((on > long && !height) || way > metres || now - began > seconds * 1000) return done();
      const k = on / (long || 1), x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k, yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z));
      y += (ground(x, z) + height - y) * Math.min(1, dt * (height ? 0.5 : 8));
      v.place([x, y, z], yaw, [-Math.sin(yaw) * speed, 0, -Math.cos(yaw) * speed]);
      requestAnimationFrame(step);
    };
    step();
  });
  vehicles.leave(player);
  return { way, jumps: 0 };
}
