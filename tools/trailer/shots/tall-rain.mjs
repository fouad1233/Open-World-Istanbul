/** Four upright shots for the film of one minute: a taxi in the rain, he himself walking in it, the gate of the university and the cat. */
import { SHOTS as STREETS } from './streets.mjs';
import { dimmed, nobody } from './tall.mjs';

const deg = Math.PI / 180;

/* ---- the street in Karaköy, read off the taxi of the wide shot: it drives its lane 1.4 m right of the middle ---- */
const wet = STREETS['karakoy-rain'];
const [taxi, sedan] = wet.arg.cars;
const perp = [-taxi.dir[1], taxi.dir[0]];
/** Metres of the world [x, z]; the camera keys of the wide shot are counted from the middle. */
const MIDDLE = taxi.p.map((v, i) => v - perp[i] * 1.4);
const street = (along, right) => MIDDLE.map((v, i) => v + taxi.dir[i] * along + perp[i] * right);
const inStreet = (along, right, up) => {
  const [x, z] = street(along, right);
  return [x - MIDDLE[0], up, MIDDLE[1] - z];
};
const roadAt = (g, [x, z]) => g.eval(([px, pz]) => window.__qa.service('world').surfaceHeight(px, pz, 12), [x, z]);

/** `a` and `b` are [along, right, height above the road] of the eye and of what it looks at. */
const rain = (a, b, fov) => {
  const camera = [0, 2].map((t) => ({ t }));
  const cars = [{ ...taxi, from: 13, speed: -4.2 }, { ...sedan, from: 9 }];
  return {
    ...wet, seconds: 2, camera, sharp: 7, arg: { ...wet.arg, cars },
    setup: async (g) => {
      await wet.setup(g);
      // Dipped head lamps bloom in the rain into white discs as large as the car (issue #136): the taxi drives on its day lights.
      await g.eval(() => (window.__k[0].lights = 'off'));
      const y = await roadAt(g, street(4, 1.4));
      camera.forEach((k, i) => {
        const [eye, look] = [a, b][i];
        Object.assign(k, { from: inStreet(eye[0], eye[1], y + eye[2]), look: inStreet(look[0], look[1], y + look[2]), fov });
      });
    },
  };
};

/* ---- he walks through the rain and does not mind ---- */
const WALKS = 226.7; // degrees: down the street, towards where the taxi shot looks from
/** Lives in the page: nobody and no car of the game between him and the lens, and our lamp stays before his face. */
const way = () => {
  const qa = window.__qa, him = qa.player, people = qa.service('npcs'), vehicles = qa.service('vehicles');
  const s = Math.sin(him.yaw), c = Math.cos(him.yaw);
  const beside = (o) => {
    const x = o.position.x - him.position.x, z = o.position.z - him.position.z;
    return [-s * x - c * z, c * x - s * z];
  };
  for (const who of [...people.all]) {
    const [ahead, right] = beside(who);
    if (ahead > -1.2 && ahead < 8 && Math.abs(right) < 1.4) people.despawn(who);
  }
  for (const v of [...vehicles.all]) if (v.mode !== 'parked' && Math.hypot(...beside(v)) < 14) vehicles.despawn(v);
  window.__dryLamp?.position.set(him.position.x - s * 1.6 + c * -0.9, him.position.y + 2.2, him.position.z - c * 1.6 - s * -0.9);
};
const dry = (from, look, fov, start) => ({
  at: wet.at, stand: ((p) => [p[0] - MIDDLE[0], MIDDLE[1] - p[1]])(street(...start)), heading: WALKS, time: 21.6, weather: 'rain',
  seconds: 2, follow: 'player', preroll: 3, lens: 0.022, samples: 24, each: way,
  camera: [{ t: 0, from: from[0], look, fov }, { t: 2, from: from[1], look, fov }],
  setup: async (g) => {
    await g.eval(() => (window.__dryLamp = window.__qa.service('lights').add({ position: [0, 0, 0], color: '#ffd9b0', intensity: 22, range: 9, when: 'always' })));
    // Put before him at once: a lamp far from the camera fades in only when it comes near.
    await g.eval(`(${way})()`);
    for (const id of ['walk', 'move-y']) await g.tab.keyboard.down(await g.key(id));
  },
  after: async (g) => {
    for (const id of ['walk', 'move-y']) await g.tab.keyboard.up(await g.key(id));
    await g.eval(() => (window.__dryLamp?.remove(), (window.__dryLamp = null)));
  },
});

/* ---- the main gate in Gebze ---- */
const GATE = [40.809082, 29.365051];
/** [east, north] of the middle of the blue letters: on the north face of the white tower, 13.9 m up (landmarks/ana-kapi.ts). */
const LETTERS = [-4.26, -4.05], LETTERS_UP = 13.9;
/** `a` and `b`: [degrees the eye stands at, metres away, eye height, height looked at]. */
const campus = (time, a, b, fov) => {
  const camera = [0, 2].map((t) => ({ t }));
  return {
    at: GATE, stand: [25, 30], time, weather: 'clear', seconds: 2, focus: [0, 0], preroll: 3, camera,
    each: () => {
      const people = window.__qa.service('npcs'), eye = window.__qa.service('render').camera.position;
      for (const who of [...people.all]) if (Math.hypot(who.position.x - eye.x, who.position.z - eye.z) < 12) people.despawn(who);
    },
    setup: async (g) => {
      const ground = await g.eval((at) => {
        const world = window.__qa.service('world'), p = world.toLocal(at);
        return world.surfaceHeight(p.x, p.z, 400);
      }, GATE);
      camera.forEach((k, i) => {
        const [bearing, far, eye, look] = [a, b][i];
        const from = [LETTERS[0] + Math.sin(bearing * deg) * far, ground + eye, LETTERS[1] + Math.cos(bearing * deg) * far];
        Object.assign(k, { from, look: [LETTERS[0], ground + look, LETTERS[1]], fov });
      });
    },
  };
};

/* ---- the cat of the quay: the stage of the wide shot, our camera, and it turns its head to us ---- */
const puss = STREETS.cat;
/** `turned`: degrees the body stands away from the lens; the head follows it, as far as a neck goes. */
const cat = (time, bearing, far, above, lookAbove, fov, turned) => {
  const camera = [0, 2].map((t) => ({ t }));
  return {
    ...puss, seconds: 2, time, camera, sharp: far, lens: 0.014, preroll: 1,
    arg: puss.arg,
    each: (_, t) => {
      const beast = window.__beasts[0];
      (0, eval)(`(${window.__nobody})`)();
      // It first looks where it sits, then at the lens.
      beast.watching = t > 0.35 ? window.__qa.service('render').camera.position : null;
      [beast.timer, beast.shut] = [1000, false];
    },
    setup: async (g) => {
      await puss.setup(g);
      await g.eval((code) => (window.__nobody = code), nobody.toString());
      const p = await g.eval(async (yaw) => {
        const beast = window.__beasts[0];
        beast.yaw = yaw;
        await window.__qa.run(1);
        return [beast.position.x, beast.position.y, beast.position.z];
      }, (-(bearing + 180 - turned) * deg));
      const [x, z] = puss.arg, e = Math.sin(bearing * deg), n = Math.cos(bearing * deg);
      // A weak warm lamp beside the lens: against the evening sky the cat would be a dark shape.
      await g.eval((at) => (window.__catLamp = window.__qa.service('lights').add({ position: at, color: '#ffc890', intensity: 3.5, range: 6, when: 'always' })),
        [p[0] - (e * far * 0.5 - n * 0.6), p[1] + 0.9, p[2] + (n * far * 0.5 + e * 0.6)]);
      camera.forEach((k, i) => {
        const near = far * (1 - i * 0.14), slide = (i - 0.5) * 0.18, px = p[0] - x, pn = z - p[2];
        // The look goes a little left of the cat, which puts it in the middle of the narrow picture.
        Object.assign(k, { from: [px - e * near + n * slide, p[1] + above, pn - n * near - e * slide], look: [px - n * 0.15, p[1] + lookAbove, pn + e * 0.15], fov });
      });
    },
    after: async (g) => {
      await g.eval(() => (window.__catLamp?.remove(), (window.__catLamp = null)));
    },
  };
};

export const SHOTS = {
  'tall-rain': rain([[-1.5, 3.5, 1.1], [5, 1.3, 1.15]], [[-0.8, 3.4, 1], [4, 1.4, 1.1]], 48),
  'tall-dry': dry([[0.9, 1.3, 4.3], [0.6, 1.3, 3.8]], [0, 1.36, 0], 40, [9, 0.6]),
  'tall-campus': campus(18.6, [40, 42, 2, 11.2], [36, 36, 2.6, 11.4], 38),
  'tall-cat': dimmed(cat(20.1, 304, 2.1, 0.34, 0.29, 36, 60), 0.75),
};
