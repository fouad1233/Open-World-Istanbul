/** Air, sea and the one quiet moment. Craft, carpet and parachute are moved by hand: places are functions of the second. */

/** Puts the player, unseen, at `at` and remembers where `at` lies in the world. */
async function base(g, at, heading = 0) {
  // The jet's water keeps rising until somebody stops it.
  await g.eval(() => window.__sky?.spray?.stop());
  await g.go(at, heading);
  await g.eval((ll) => {
    const p = window.__qa.service('world').toLocal(ll);
    window.__sky = { x: p.x, z: p.z, tilt: [0, 0] };
  }, at);
}
/** The player in a craft that `each` moves; `tilt` [nose up, bank left] radians is laid over what the module draws. */
async function board(g, id, at, heading) {
  await base(g, at, heading);
  await g.eval(async (name) => {
    const qa = window.__qa, p = qa.player, s = window.__sky;
    const v = await qa.car(name, { ahead: 0, right: 0, mode: 'kinematic' });
    p.enterVehicle(v);
    await qa.run(5, () => p.vehicle === v);
    v.mode = 'kinematic';
    s.v = v;
    const motion = v.motion, lead = motion.lead.bind(motion);
    motion.lead = (...a) => {
      lead(...a);
      const q = motion.shown.turn, turn = (x, y, z, w) => Object.assign(q, { x: q.w * x + q.x * w + q.y * z - q.z * y, y: q.w * y - q.x * z + q.y * w + q.z * x, z: q.w * z + q.x * y - q.y * x + q.z * w, w: q.w * w - q.x * x - q.y * y - q.z * z });
      const [pitch, bank] = s.tilt;
      turn(Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2));
      turn(0, 0, Math.sin(bank / 2), Math.cos(bank / 2));
    };
  }, id);
}
/**
 * `way` = { e, u, n: metres from `at` at t = 0, heading, speed m/s, climb, turn deg/s, pitch, bank, bankRate, bob }.
 * Self-contained: runs in the page.
 */
const drive = (way, t) => {
  const s = window.__sky, h = ((way.heading + (way.turn ?? 0) * t) * Math.PI) / 180, mid = ((way.heading + ((way.turn ?? 0) * t) / 2) * Math.PI) / 180;
  const e = way.e + Math.sin(mid) * way.speed * t, n = way.n + Math.cos(mid) * way.speed * t;
  s.tilt = [way.pitch ?? 0, (way.bank ?? 0) + (way.bankRate ?? 0) * t];
  s.v.place([s.x + e, way.u + (way.climb ?? 0) * t + (way.bob ?? 0) * Math.sin(t * 7), s.z - n], -h, [Math.sin(h) * way.speed, way.climb ?? 0, -Math.cos(h) * way.speed]);
};
const craft = (id, at, way) => ({
  at, each: drive, arg: way,
  setup: async (g) => {
    await board(g, id, at, way.heading);
    await g.eval(`(${drive})(${JSON.stringify(way)}, 0)`);
    await g.run(1.5);
  },
});

const LEVENT = [41.0832, 29.01], BRIDGE = [41.04537, 29.03417], GALATA = [41.02563, 28.97421], MOSQUE = [41.016069, 28.96403];
const STEPS = [41.019726, 29.007939], STRAIT = [41.0418, 29.0296], OVER = [41.0392, 29.0298];

/* ---- the jet under the bridge ---- */
const along = (s, right) => [0.423 * s + 0.906 * right, 0.906 * s - 0.423 * right];
const spray = (w, t) => {
  window.__drive(w, t);
  const s = window.__sky, p = s.v.position, h = (w.heading * Math.PI) / 180;
  window.__qa.service('vfx')?.burst('splash', { x: p.x - Math.sin(h) * w.tail, y: 0.2, z: p.z + Math.cos(h) * w.tail }, { scale: w.size });
};
/** A craft that throws water up behind it. */
const wet = (one) => ({ ...one, each: spray, setup: async (g) => (await g.eval(`window.__drive = ${drive}`), one.setup(g)) });
/** `s` metres along the strait from under the bridge, northwards positive, `right` metres east of that line; the jet flies north. */
const STRAIT_N = 25;
const jetWay = (s, right, u, speed, bank) => {
  const [e, n] = along(s, right);
  return { e, n, u, heading: STRAIT_N, speed, bank, bankRate: -bank * 0.6 };
};
/** Water torn up behind the jet. */
const fountain = (w, t) => {
  window.__drive(w, t);
  const s = window.__sky, p = s.v.position, h = (w.heading * Math.PI) / 180, at = { x: p.x - Math.sin(h) * 7, y: 0.4, z: p.z + Math.cos(h) * 7 };
  (s.spray ??= window.__qa.service('vfx').emitter('spray', at, { rate: 900, scale: 5 })).move(at);
  if (t >= 1.95) s.spray.stop();
};

const jet = () => {
  const one = wet(craft('jet-fighter', BRIDGE, jetWay(-150, 0, 5.5, 150, -0.2)));
  const [e, n] = along(14, -18), [le, ln] = along(0, 0);
  return {
    ...one, each: fountain, time: 19.5, weather: 'few-clouds', seconds: 2, preroll: 0.5, follow: 'vehicle', turn: false,
    setup: async (g) => {
      await one.setup(g);
      // Kinematic, the jet keeps its wheels out.
      await g.eval(() => {
        for (const name of ['gear.left', 'gear.right', 'gear.nose', 'wheel.nose', 'wheel.left', 'wheel.right']) {
          const part = window.__sky.v.model.node(name);
          if (part) part.visible = false;
        }
      });
    },
    camera: [0, 2].map((t) => ({ t, from: [e, -1 - t * 0.4, n], look: [le, 4, ln], fov: 65 })),
  };
};

/* ---- the leap from Galata Tower ---- */
const out = (bearing, r, u) => [Math.sin((bearing * Math.PI) / 180) * r, u, Math.cos((bearing * Math.PI) / 180) * r];
const leap = (w, t) => {
  const s = window.__sky, a = (w.bearing * Math.PI) / 180, k = t + w.lead, r = 9.4 + w.push * k;
  window.__qa.player.hold({ x: s.x + Math.sin(a) * r, y: w.y + w.up * k - w.fall * k * k, z: s.z - Math.cos(a) * r, yaw: -a }, 'fall');
};
/** The camera stays by the gallery, behind and above, and looks after him: he shrinks towards the streets. */
const jump = (bearing) => ({
  at: GALATA, time: 19.4, weather: 'few-clouds', seconds: 2.2, watch: 'player', preroll: 0.05,
  each: leap, arg: { bearing, y: 80.5, push: 6, up: 4, fall: 3.3, lead: 0.4 },
  setup: async (g) => {
    await base(g, GALATA, bearing);
    // An activity keeps the walker from falling by itself: he is where `each` holds him.
    await g.eval((b) => {
      const s = window.__sky, a = (b * Math.PI) / 180;
      window.__qa.player.beginActivity('leap', { position: [s.x + Math.sin(a) * 12, 81.5, s.z - Math.cos(a) * 12], yaw: -a, animation: 'fall' });
    }, bearing);
    await g.eval(`(${leap})(${JSON.stringify({ bearing, y: 80.5, push: 6, up: 4, fall: 3.3, lead: 0.4 })}, 0)`);
  },
  camera: [[0, 9.5, 83.4], [1.1, 14, 82.4], [2.2, 20, 78]].map(([t, r, u], i) => ({ t, from: out(bearing, r, u), look: out(bearing, 7 - i * 2.5, -1.4 + i * 0.7), fov: 72 })),
});

/* ---- under the canopy ---- */
const glide = (w, t) => {
  const s = window.__sky, p = window.__qa.player, h = ((w.heading + w.turn * t) * Math.PI) / 180;
  p.position.x = s.x + Math.sin(h) * w.speed * t;
  p.position.y = w.u - w.sink * t;
  p.position.z = s.z - Math.cos(h) * w.speed * t;
  p.yaw = -h;
  if (p.glider) p.glider.yaw = -h;
};
const parachute = (time, heading, camera) => {
  const way = { u: 165, sink: 2.5, speed: 10, heading, turn: 3 };
  return {
    at: OVER, time, weather: 'few-clouds', seconds: 2.2, follow: 'player', preroll: 1.2, each: glide, arg: way, camera,
    setup: async (g) => {
      await base(g, OVER, heading);
      await g.eval(async ([u, h]) => {
        const qa = window.__qa, s = window.__sky;
        await qa.wait(qa.player.teleport([s.x, u + 40, s.z], (-h * Math.PI) / 180));
        await qa.run(1.5);
      }, [way.u, heading]);
      await g.tap('jump');
      await g.run(1.5);
      await g.eval(`(${glide})(${JSON.stringify(way)}, 0)`);
    },
  };
};

/* ---- tea ---- */
/** The steps in metres east and north of their middle: x along the quay, z from its edge inland. */
const onSteps = (x, z) => [-0.688 * x + 0.725 * z, 0.725 * x + 0.688 * z];
/**
 * He looks at the Maiden's Tower (295 degrees) before the setting sun, turned half to the right of the camera's view; the cat sits on the quay
 * between the camera and him.
 */
const tea = () => {
  const LOOK = (295 * Math.PI) / 180, BODY = 340, BACK = 3, SIDE = -1.2, SEAT = 1.61, fov = 28;
  const [pe, pn] = onSteps(3, -0.62), [ce, cn] = onSteps(2.4, -0.55), ahead = [Math.sin(LOOK), Math.cos(LOOK)], right = [Math.cos(LOOK), -Math.sin(LOOK)];
  const eye = [pe - ahead[0] * BACK + right[0] * SIDE, SEAT + 0.72, pn - ahead[1] * BACK + right[1] * SIDE];
  const b = LOOK + (9 * Math.PI) / 180, view = [eye[0] + Math.sin(b) * 20, eye[1] - Math.tan((6 * Math.PI) / 180) * 20, eye[2] + Math.cos(b) * 20];
  const closer = [eye[0] + ahead[0] * 0.16, eye[1], eye[2] + ahead[1] * 0.16];
  return {
    at: STEPS, time: 19.8, weather: 'few-clouds', seconds: 5, player: true, preroll: 2, lens: 0.012, sharp: Math.hypot(BACK, SIDE), samples: 24, focus: [pe, pn],
    setup: async (g) => {
      await base(g, STEPS, BODY);
      await g.eval(([me, place, heading]) => {
        const qa = window.__qa, s = window.__sky, world = ([e, u, n]) => [s.x + e, u, s.z - n], animals = qa.service('animals');
        qa.player.beginActivity('tea', { position: world(me), yaw: (-heading * Math.PI) / 180, animation: 'sit-tea', hold: 'tea' });
        window.__cat && animals.despawn(window.__cat);
        const [x, y, z] = world(place);
        const it = (window.__cat = animals.spawn('cat', [x, y, z], { seed: 3, persistent: true, house: true }));
        // Upright, looking out to the tower.
        it.yaw = (-265 * Math.PI) / 180;
        it.play('sit', 0.9);
        it.shut = false;
        for (let i = 0; i < 7; i++) animals.spawn('gull', world([-30 - i * 7, 4 + (i % 3) * 2, 8 + i * 5]), { seed: i });
        return qa.run(3);
      }, [[pe, SEAT - 0.45, pn], [ce, SEAT - 0.09, cn], BODY]);
    },
    camera: [{ t: 0, from: eye, look: view, fov }, { t: 5, from: closer, look: view, fov }],
  };
};

export const SHOTS = {
  jet: jet(),
  'heli-levent': {
    ...craft('helicopter-news', LEVENT, { e: 190, u: 268, n: -75, heading: 270, speed: 34, climb: 1, turn: 10, pitch: -0.12, bank: 0.32, bankRate: 0.08 }),
    time: 20.1, weather: 'few-clouds', seconds: 2.2, follow: 'vehicle', turn: false, preroll: 1,
    camera: [{ t: 0, from: [9, -1.5, -15], look: [0, 1.6, 0], fov: 46 }, { t: 2.2, from: [1, 0, -14], look: [0, 1.6, 0], fov: 46 }],
  },
  jump: jump(250),
  parachute: parachute(19.6, 2, [{ t: 0, from: [4.4, 2.2, -8.4], look: [-2.4, 2.8, 5], fov: 62 }, { t: 2.2, from: [1.8, 2.8, -7.6], look: [-2.4, 2.8, 5], fov: 62 }]),
  speedboat: {
    ...wet(craft('speedboat', STRAIT, { e: 60, u: 0.05, n: 40, heading: 38, speed: 30, pitch: 0.07, bank: 0.1, bob: 0.06, tail: 3.5, size: 0.7 })),
    time: 19.5, weather: 'few-clouds', seconds: 2.1, follow: 'vehicle', preroll: 1.5,
    camera: [{ t: 0, from: [3.6, 1.7, -7.5], look: [-0.5, 1.3, 7], fov: 62 }, { t: 2.1, from: [3, 1.5, -6.8], look: [-0.5, 1.3, 7], fov: 62 }],
  },
  carpet: {
    ...craft('flying-carpet', MOSQUE, { e: -31, u: 106, n: -17, heading: 355, speed: 14, climb: 0.4, bank: 0.1, bob: 0.12 }),
    time: 19.6, weather: 'few-clouds', seconds: 1.5, follow: 'vehicle', turn: false, preroll: 1,
    camera: [{ t: 0, from: [4, 1.6, -7], look: [0, 0.8, 0], fov: 50 }, { t: 1.5, from: [5.5, 1.4, -5], look: [0, 0.8, 0], fov: 50 }],
  },
  tea: tea(),
};
