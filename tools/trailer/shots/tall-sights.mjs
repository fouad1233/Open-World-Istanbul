/** The sights of the upright film: Hagia Sophia from the air, the Maiden's Tower by day, the anglers of Galata Bridge, the red tram, snow on Galata, a ferry, Süleymaniye at night. */
import { orbit } from '../path.mjs';
import { SHOTS as STREETS } from './streets.mjs';
import { SHOTS as WATER } from './water.mjs';
import { also, dimmed, turned } from './tall.mjs';

const rad = (deg) => (deg * Math.PI) / 180;
/** [e, n] at `far` metres towards `bearing` from `[e, n]`. */
const plan = ([e, n], bearing, far) => [e + Math.sin(rad(bearing)) * far, n + Math.cos(rad(bearing)) * far];
/** [e, u, n] of that place, `up` above the sea. */
const polar = (from, bearing, far, up) => {
  const [e, n] = plan(from, bearing, far);
  return [e, up, n];
};
const keys = (seconds, a, b) => [{ t: 0, from: a[0], look: a[1], fov: a[2] }, { t: seconds, from: b[0], look: b[1], fov: b[2] }];

/* ---- Hagia Sophia, the evening sun behind us and the Bosphorus behind it ---- */
const DOME = [-45, -25];
/** `a` and `b`: [bearing of the camera from the dome, its distance, its height, height looked at, fov]. */
const sophia = (time, a, b) => {
  const view = ([bearing, far, up, lookUp, fov]) => [polar(DOME, bearing, far, up), [DOME[0], lookUp, DOME[1]], fov];
  return { ...STREETS.ayasofya, time, seconds: 2.2, camera: keys(2.2, view(a), view(b)), setup: async () => {} };
};

/* ---- the Maiden's Tower by day: low and fast over the water, gulls across our way ---- */
const TOWER = [-20, 0];
/** Lives in the page. Gulls on straight ways, each [x, y, z, yaw, speed] of the world. */
const soar = (birds, t) => {
  window.__tallGulls.forEach((c, i) => {
    const [x, y, z, yaw, speed] = birds[i], d = speed * t;
    c.leavePerch();
    Object.assign(c, { mode: 'led', perch: 0, think: 1e9, timer: 1e9, yaw, roll: 0.25 * Math.sin(t * 2 + i), pitch: 0 });
    c.position.x = x - Math.sin(yaw) * d;
    c.position.z = z - Math.cos(yaw) * d;
    c.position.y = y + Math.sin(t * 2.2 + i) * 0.4;
    c.play(Math.sin(t * 1.4 + i * 1.7) > -0.3 ? 'flap' : 'glide', 0.25, 2.8);
  });
};
/** The camera comes from `bearing`, from `far` to `near` metres; `places` are gulls [off the way, up, distance from the tower]. */
const maiden = (time, { bearing, far, near, places }) => {
  // Height of the camera above the sea, of the look point, angle of view.
  const up = 3.5, lookUp = 21, fov = 52;
  const at = WATER['maidens-tower'].at;
  // The world: metres east and south of its own origin.
  const [x0, z0] = [(at[1] - 28.97312) * 84102 - 158.1, 1.1 - (at[0] - 41.01999) * 111054];
  const birds = places.map(([side, height, out], i) => {
    const [e, n] = plan(plan(TOWER, bearing, out), bearing + 90, side);
    // They cross our way, one to the left, the next to the right.
    return [x0 + e, height, z0 - n, -rad(bearing + (i % 2 ? 100 : -100)), 5];
  });
  // The tower stands right of the look point as seen from `bearing`: the camera and its look are shifted by as much.
  const centre = plan(TOWER, bearing - 90, 13);
  const view = (far, side) => [polar(plan(centre, bearing + 90, side), bearing, far, up), [centre[0], lookUp, centre[1]], fov];
  return {
    at, stand: [480, -140], time, weather: 'few-clouds', seconds: 2.2, focus: [0, 0], samples: 16, preroll: 1,
    camera: keys(2.2, view(far, 4), view(near, -2)),
    arg: birds, each: soar,
    setup: async (g) => {
      await g.eval(async (list) => {
        const qa = window.__qa, animals = qa.service('animals');
        window.__tallGulls = list.map((b, i) => animals.spawn('gull', [b[0], b[1], b[2]], { persistent: true, seed: 31 + i * 7 }));
        await qa.run(1);
      }, birds);
    },
    after: async (g) => {
      await g.eval(() => {
        for (const c of window.__tallGulls) window.__qa.service('animals').despawn(c);
        window.__tallGulls = null;
      });
    },
  };
};

/* ---- the anglers: the camera is set from where the nearest of them really stands ---- */
const BRIDGE = [-158.1, 1.1];
/** Lives in the page: the angler nearest to `near` [x, z] and the bearing along the row that runs on towards `along`. */
const row = async ({ near, along }) => {
  await window.__qa.run(3);
  const men = [...window.__qa.service('npcs').all].filter((p) => p.carries === 'fishing-rod').map((p) => p.position);
  const him = men.reduce((best, p) => (Math.hypot(p.x - near[0], p.z - near[1]) < Math.hypot(best.x - near[0], best.z - near[1]) ? p : best));
  const s = Math.sin(rad(along)), n = Math.cos(rad(along));
  function rad(deg) { return (deg * Math.PI) / 180; }
  const on = men.map((p) => [p.x - him.x, him.z - p.z]).filter(([e, u]) => e * s + u * n > 3 && e * s + u * n < 40 && Math.abs(e * n - u * s) < 6);
  const sum = on.reduce(([a, b], [e, u]) => [a + e, b + u], [0, 0]);
  return { at: [him.x, him.y, him.z], bearing: on.length ? (Math.atan2(sum[0], sum[1]) * 180) / Math.PI : along };
};
/** Nobody but the anglers near the camera. Lives in the page. */
const onlyAnglers = () => {
  const people = window.__qa.service('npcs'), eye = window.__tallEye;
  for (const p of [...people.all]) if (p.carries !== 'fishing-rod' && Math.hypot(p.position.x - eye[0], p.position.z - eye[1]) < 6) people.despawn(p);
};
/**
 * `back` and `side` metres from him (side: away from the water), `up` of the camera above his feet, `turn` of the look from the row
 * towards the water and `pan` more by the end, `rise` of the look in degrees. A warm lamp of our own stands beside the camera: the sun is behind him.
 */
const anglers = (time, { back, side, up, turn, pan, rise, fov }) => {
  const base = STREETS.anglers;
  const shot = { ...also(base, { then: onlyAnglers.toString() }), time, weather: 'clear', seconds: 2.2, lens: 0.018, sharp: Math.hypot(back, side), preroll: 2, camera: [0, 2.2].map((t) => ({ t })) };
  shot.setup = async (g) => {
    const him = await g.eval(row, { near: [BRIDGE[0] - 45.3, BRIDGE[1] + 40.1], along: 205 });
    const [x, y, z] = him.at, here = [x - BRIDGE[0], BRIDGE[1] - z], heading = him.bearing + turn;
    let eye;
    shot.camera.forEach((k, i) => {
      // A push towards him with a little slide: the row moves against the city.
      const b = back - i * 0.55, [e, , n] = polar(polar(here, him.bearing, -b, 0).filter((_, j) => j !== 1), him.bearing - 90, side - i * 0.12, 0);
      eye ??= [e + BRIDGE[0], BRIDGE[1] - n];
      Object.assign(k, { from: [e, y + up, n], look: polar([e, n], heading + i * pan, 10, y + up + 10 * Math.tan(rad(rise))), fov });
    });
    await g.eval(([p, at]) => {
      window.__tallEye = p;
      window.__tallLamp = window.__qa.service('lights').add({ position: at, color: '#ffd2a0', intensity: 30, range: 10, when: 'always' });
    }, [eye, [eye[0] - 0.6, y + 2.2, eye[1]]]);
  };
  shot.after = async (g) => {
    await g.eval(() => (window.__tallLamp?.remove(), (window.__tallLamp = null)));
  };
  return dimmed(shot, 0.95);
};

/* ---- the tram comes towards us through İstiklal ---- */
const ALONG = [0.886, -0.464];
/** [e, u, n] from the shot's origin: `off` from the rail, `along` the street, `up` above the sea. */
const rail = (off, along, up) => [0.464 * off + ALONG[0] * along, up, -0.886 * off - ALONG[1] * along];
/** Lives in the page: the crowd stays at the sides. */
const clear = () => {
  const people = window.__qa.service('npcs'), world = window.__qa.service('world'), o = world.toLocal(window.__tallStreet);
  for (const p of [...people.all]) {
    const x = p.position.x - o.x, z = p.position.z - o.z, along = 0.886 * x - 0.464 * z, off = 0.464 * x + 0.886 * z;
    // The rails are free all the way to the tram, and the ground before the lens.
    if ((along > -3 && along < 34 && Math.abs(off) < 1.8) || (along > -3 && along < 7 && off > -3.5 && off < 1.8)) people.despawn(p);
  }
};
const tram = (time, { from, off, high, lookHigh, fov }) => {
  const base = STREETS.tram, car = { ...base.arg[0], from };
  const shot = also({ ...base, arg: [car] }, { then: clear.toString() });
  return {
    ...shot, time, seconds: 2.2, lens: 0.03, sharp: from - 7,
    camera: keys(2.2, [rail(off, 0, 73.1 + high), rail(0, from - 5, 73.1 + lookHigh), fov], [rail(off * 0.8, 1.6, 73.1 + high + 0.2), rail(0, from - 10, 73.1 + lookHigh + 0.1), fov]),
    setup: async (g) => {
      await g.eval((at) => (window.__tallStreet = at), base.at);
      await base.setup(g);
      // The game gives every new tram another of its colours: this one is the red one.
      await g.eval(() => window.__k[0].paint(window.__k[0].def.colors[0]));
    },
  };
};

const GULLS = [[-7, 8, 78], [8, 10, 70], [10, 13, 55], [-11, 12, 62], [3, 6, 88]];

export const SHOTS = {
  'tall-sophia': dimmed(sophia(18.2, [236, 280, 150, 82, 40], [250, 240, 132, 78, 40]), 1.25),
  'tall-maiden': maiden(10, { bearing: 125, far: 140, near: 102, places: GULLS }),
  // From behind: seen from the side his hands show a handle without its rod.
  'tall-anglers': anglers(18.5, { back: 2.1, side: 2.3, up: 1.25, turn: 47, pan: 3, rise: 5, fov: 60 }),
  'tall-tram': tram(18.8, { from: 25.5, off: -1, high: 2.3, lookHigh: 2.15, fov: 36 }),
  // One second each: they pass behind the names of the systems.
  'tall-snow': dimmed({ ...STREETS.snow, setup: async () => {}, time: 16.2, seconds: 1.6, camera: orbit({ radius: 104, up: [100, 94], lookUp: 74, from: 300, to: 324, seconds: 1.6, fov: 60 }) }, 1.5),
  'tall-ferry': turned(WATER.ferry, 1.6, [[-30, 2.2, -6], [-80, 10, -22], 52], [[-33, 2.4, -3], [-70, 10, -20], 52]),
  'tall-suleymaniye': turned(WATER.suleymaniye, 1.6, [[1080, 9, 400], [0, 72, 0], 16], [[1040, 11, 500], [0, 72, 0], 15]),
};
