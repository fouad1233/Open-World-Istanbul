/** The life of the city: mosques at dusk, the bridge, İstiklal, Karaköy, the towers, snow, the bazaar, a cat, a simit cart, the campus, the fort. */
import { orbit } from '../path.mjs';

/** Places are thought in metres of the world (x east, z south); a shot wants [lat, lon] and [east, north] from there. */
const ll = ([x, z]) => [41.01999 - (z - 1.1) / 111054, 28.97312 + (x + 158.1) / 84102];
const rel = ([x, z], [ox, oz]) => [x - ox, oz - z];
const key = (o, t, [x, u, z], [lx, lu, lz], fov) => ({ t, from: [x - o[0], u, o[1] - z], look: [lx - o[0], lu, o[1] - lz], fov });

/** Cars that the shot moves itself, along a straight line: at `p` + `dir` * (`from` + `speed` * t). */
const drive = (cars) => async (g) => {
  await g.eval(async (list) => {
    const qa = window.__qa, world = qa.service('world');
    window.__k = [];
    for (const c of list) {
      const x = c.p[0] + c.dir[0] * c.from, z = c.p[1] + c.dir[1] * c.from;
      const v = await qa.car(c.id, { at: [x, world.surfaceHeight(x, z, c.y + 3), z], mode: 'kinematic' });
      v.mode = 'kinematic';
      v.place([x, world.surfaceHeight(x, z, c.y + 3), z], Math.atan2(-c.dir[0], -c.dir[1]) + (c.speed < 0 ? Math.PI : 0), [0, 0, 0]);
      window.__k.push(v);
    }
    await qa.run(3);
  }, cars);
};
const move = (list, t) => {
  const world = window.__qa.service('world');
  list.forEach((c, i) => {
    const d = c.from + c.speed * t, x = c.p[0] + c.dir[0] * d, z = c.p[1] + c.dir[1] * d;
    const yaw = Math.atan2(-c.dir[0], -c.dir[1]) + (c.speed < 0 ? Math.PI : 0);
    window.__k[i].place([x, world.surfaceHeight(x, z, c.y + 3), z], yaw, [c.dir[0] * c.speed, 0, c.dir[1] * c.speed]);
  });
};
const driving = (cars) => ({ setup: drive(cars), each: move, arg: cars });

// ---------------------------------------------------------------- Hagia Sophia and the Blue Mosque
const SOFIA = [424.8, 1273.8];
const sofia = (time, from, to, radius, up, fov) => ({
  at: ll(SOFIA), stand: [-90, -120], time, weather: 'few-clouds', seconds: 2.9, focus: [-100, -130],
  camera: orbit({ radius, up: [up, up - 8], lookUp: 52, from, to, seconds: 2.9, fov }).map((k, i) => ({ ...k, look: [-45 + i * 2, 52, -55] })),
});

// ---------------------------------------------------------------- anglers on Galata Bridge
const BRIDGE = [-158.1, 1.1];
const anglers = (time, a, b, lookA, lookB, fov, lens, sharp) => ({
  at: ll(BRIDGE), stand: [-34, -32], time, weather: 'few-clouds', seconds: 2.6, lens, sharp, samples: 24, focus: [-45, -45], preroll: 2,
  camera: [{ t: 0, from: a, look: lookA, fov }, { t: 2.6, from: b, look: lookB, fov }],
});

// ---------------------------------------------------------------- the tram on İstiklal
const TRAM_AT = [213, -1512], TRAM_DIR = [0.886, -0.464];
const tram = (time, lateral, height, fov, lens) => {
  const o = TRAM_AT, side = (k, along) => [o[0] + 0.464 * k + TRAM_DIR[0] * along, o[1] + 0.886 * k + TRAM_DIR[1] * along];
  const eye = (t) => { const [x, z] = side(lateral, t * 0.5); return [x, 73.1 + height, z]; };
  const look = (d) => [o[0] + TRAM_DIR[0] * d, 74.9, o[1] + TRAM_DIR[1] * d];
  return {
    at: ll(o), stand: [-14, -9], time, weather: 'few-clouds', seconds: 2.5, lens, sharp: 24, samples: 24, focus: [14, 8], preroll: 3,
    camera: [key(o, 0, eye(0), look(30), fov), key(o, 2.5, eye(2.5), look(19), fov)],
    ...driving([{ id: 'tram-nostalgic', p: o, dir: TRAM_DIR, from: 33, speed: -4.5, y: 73 }]),
  };
};

/** Takes the traffic of the game out of a driven shot: a minibus in front of the lens is the end of it. */
const onlyOurs = ({ setup, each, arg }) => ({
  setup, arg: { cars: arg, move: each.toString() },
  each: ({ cars, move }, t) => {
    const vehicles = window.__qa.service('vehicles');
    for (const v of [...vehicles.all]) if (v.mode !== 'parked' && !window.__k.includes(v) && Math.hypot(v.position.x - cars[0].p[0], v.position.z - cars[0].p[1]) < 60) vehicles.despawn(v);
    (0, eval)(`(${move})`)(cars, t);
  },
});

// ---------------------------------------------------------------- rain in Karaköy
const KARA = [140, -399.7], NE = [0.728, -0.686];
const street = (along, right) => [KARA[0] + NE[0] * along + 0.686 * right, KARA[1] + NE[1] * along + 0.728 * right];
const rain = (time, eye, to, fov, lens, cars) => ({
  at: ll(KARA), stand: rel(street(-9, 4), KARA), time, weather: 'rain', seconds: 2.2, lens, sharp: 8, samples: 24, focus: [0, 0], preroll: 3,
  camera: eye.map((e, i) => { const [x, z] = street(e[0], e[1]), [lx, lz] = street(to[i][0], to[i][1]); return key(KARA, i * 2.2, [x, e[2], z], [lx, to[i][2], lz], fov); }),
  ...onlyOurs(driving(cars.map(([id, lane, from, speed]) => ({ id, p: street(0, lane), dir: NE, from, speed, y: 7 })))),
});

// ---------------------------------------------------------------- the towers of Levent
const IS = [3069, -7001];
const levent = (time, a, b, lookA, lookB, fov, focus) => ({
  at: ll(IS), stand: [60, -60], time, weather: 'few-clouds', seconds: 1.6, focus,
  camera: [{ t: 0, from: a, look: lookA, fov }, { t: 1.6, from: b, look: lookB, fov }],
});

// ---------------------------------------------------------------- snow on Galata
const GALATA = [-66.4, -625.2];
const snow = (time, from, to, radius, up, lookUp, fov) => ({
  at: ll(GALATA), stand: [-40, -40], time, weather: 'snow', seconds: 1.6, preroll: 4,
  camera: orbit({ radius, up, lookUp, from, to, seconds: 1.6, fov, steps: 3 }),
});

// ---------------------------------------------------------------- Kalpakçılar, the gold street of the Grand Bazaar
const bazaar = (a, dir, up, fov) => ({
  at: ll(a), stand: rel([a[0] - dir[0] * 3, a[1] - dir[1] * 3], a), time: 15, weather: 'clear', seconds: 1.3, focus: 'camera', preroll: 4,
  camera: [0, 1.3].map((t) => key(a, t, [a[0] + dir[0] * t * 3.5, 52.4 + up, a[1] + dir[1] * t * 3.5], [a[0] + dir[0] * (14 + t * 3.5), 54.3, a[1] + dir[1] * (14 + t * 3.5)], fov)),
});

// ---------------------------------------------------------------- a cat on the shore of Salacak, the old city behind
/** The shore is not known on paper and a cat goes where it likes: the camera is set from where it really is. */
/** Sits (the game's own cats of a room do) and faces `faces` degrees from north. */
const cat = (x, time, bearing, far, above, lookAbove, fov, lens, faces) => {
  const o = [x, 80.6], a = (bearing * Math.PI) / 180, e = Math.sin(a), n = Math.cos(a);
  const camera = [0, 1.3].map((t) => ({ t, from: [0, 0, 0], look: [0, 0, 0], fov }));
  return {
    at: ll(o), stand: [7, -5], time, weather: 'few-clouds', seconds: 1.3, lens, sharp: far, samples: 24, focus: [0, 0], preroll: 0.5, camera,
    // Nobody walks between the cat and the lens.
    arg: o,
    each: ([x, z]) => {
      const people = window.__qa.service('npcs');
      for (const p of [...people.all]) if (Math.hypot(p.position.x - x, p.position.z - z) < 5) people.despawn(p);
    },
    setup: async (g) => {
      const p = await g.eval(async ([cx, cz, yaw]) => {
        const qa = window.__qa, service = qa.service('animals'), y = qa.service('world').surfaceHeight(cx, cz);
        for (const c of window.__beasts ?? []) service.despawn(c);
        const c = service.spawn('cat', [cx, y, cz], { persistent: true, seed: 7, house: true });
        c.yaw = yaw;
        c.play('sit', 0);
        [c.timer, c.shut] = [1000, false];
        window.__beasts = [c, service.spawn('gull', [cx - 5, y + 2.5, cz - 3], { persistent: true }), service.spawn('gull', [cx - 9, y + 3.5, cz + 2], { persistent: true })];
        await qa.run(2);
        return [c.position.x, c.position.y, c.position.z];
      }, [o[0], o[1], (-faces * Math.PI) / 180]);
      camera.forEach((k, i) => {
        const slide = (i - 0.5) * 0.1, px = p[0] - o[0], pn = o[1] - p[2];
        k.from = [px - e * far + n * slide, p[1] + above, pn - n * far - e * slide];
        k.look = [px + n * slide * 0.5, p[1] + lookAbove, pn - e * slide * 0.5];
      });
    },
  };
};

/** For a shot whose ground is not known on paper: heights above it, set when the world is there. */
const onGround = (shot, eyeUp, lookUp) => ({
  ...shot,
  setup: async (g) => {
    const y = await g.eval(([x, z]) => window.__qa.service('world').surfaceHeight(x, z), shot.spot);
    for (const k of shot.camera) [k.from[1], k.look[1]] = [y + eyeUp, y + lookUp];
  },
});

// ---------------------------------------------------------------- a simit cart at Eminönü
const CART = [-304, 288.3];
const simit = (time, bearing, far, fov, lens) => {
  const a = (bearing * Math.PI) / 180;
  const eye = (b, d) => [CART[0] + Math.sin(b) * d, 0, CART[1] - Math.cos(b) * d];
  return { spot: CART, at: ll(CART), stand: [-9, 8], time, weather: 'few-clouds', seconds: 1.3, lens, sharp: far, samples: 24, focus: [0, 0], preroll: 5,
    camera: [key(CART, 0, eye(a - 0.05, far), [CART[0], 0, CART[1]], fov), key(CART, 1.3, eye(a + 0.05, far * 0.95), [CART[0], 0, CART[1]], fov)] };
};

// ---------------------------------------------------------------- the campus in Gebze
const CAMPUS = [32260, 23640];
const campus = (time, from, to, radius, up, fov) => ({
  at: ll(CAMPUS), stand: [20, -20], time, weather: 'few-clouds', seconds: 1.6,
  camera: orbit({ radius, up, lookUp: 12, from, to, seconds: 1.6, fov, steps: 3 }),
});

// ---------------------------------------------------------------- Rumeli Hisarı and the second bridge
const FORT = [6821, -7196];
const fort = (time, a, b, lookA, lookB, fov) => ({
  at: ll(FORT), stand: [-60, -30], time, weather: 'few-clouds', seconds: 1.6, focus: [60, 0],
  camera: [{ t: 0, from: a, look: lookA, fov }, { t: 1.6, from: b, look: lookB, fov }],
});

/** He himself on foot through the crowd of İstiklal, as one plays. Only the map is left of the interface. */
const run = {
  at: ll(TRAM_AT), stand: [-6, -3], heading: 62, time: 19.3, weather: 'few-clouds', seconds: 2.2, hud: true, follow: 'player', lag: 0.25, preroll: 1,
  setup: async (g) => {
    await g.eval(() => {
      const style = document.getElementById('drive-hud') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'drive-hud' }));
      style.textContent = 'body > :not(#game) * { visibility: hidden !important } body > :not(#game) .hud-radar, body > :not(#game) .hud-radar * { visibility: visible !important }';
      window.owi.settings.set('uiScale', 1.4);
    });
    for (const id of ['move-y', 'sprint']) await g.tab.keyboard.down(await g.key(id));
  },
  after: async (g) => {
    for (const id of ['move-y', 'sprint']) await g.tab.keyboard.up(await g.key(id));
    await g.eval(() => (document.getElementById('drive-hud')?.remove(), window.owi.settings.set('uiScale', 1)));
  },
  camera: [{ t: 0, from: [0.75, 1.7, -3.1], look: [0.25, 1.35, 4], fov: 62 }, { t: 2.2, from: [0.4, 1.6, -2.7], look: [0.25, 1.35, 4], fov: 62 }],
};

export const SHOTS = {
  run,
  // The Blue Mosque stands right behind Hagia Sophia at the start and comes out to the left.
  ayasofya: sofia(19.7, 37, 60, 400, 112, 22),
  anglers: anglers(19.2, [-42, 7.35, -38.4], [-43.8, 7.3, -41.8], [-52, 6.6, -49.5], [-53.8, 6.6, -53], 32, 0.025, 5),
  tram: tram(19.75, -2.2, 2.4, 21, 0.06),
  'karakoy-rain': rain(21.6, [[0, 3.1, 7.35], [1.2, 3.0, 7.4]], [[12, 0.6, 7.5], [13, 0.6, 7.5]], 46, 0.015, [['taxi', 1.4, 17, -7], ['egeli-sedan', -1.8, 7, 3]]),
  'levent-night': levent(21.4, [200, 298, -205], [15, 284, -95], [-260, 240, 60], [-330, 240, 120], 58, [-120, -20]),
  snow: snow(19.45, 228, 240, 118, [86, 83], 70, 40),
  bazaar: bazaar([-596, 1115], [0.974, -0.228], 1.7, 55),
  cat: cat(2830, 19.65, 304, 1.35, 0.3, 0.2, 30, 0.016, 40),
  simit: onGround(simit(18.9, 25, 3.9, 44, 0.03), 0.95, 1.4),
  campus: campus(18.8, 52, 70, 200, [68, 62], 36),
  fort: fort(7.2, [345, 16, -490], [290, 22, -440], [115, 52, -20], [80, 52, -10], 28),
};
