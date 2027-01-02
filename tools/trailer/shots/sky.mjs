/** Air, sea and the one quiet moment. Craft, carpet and parachute are moved by hand: places are functions of the second. */
import { MATERIALS } from '../../../src/kit/materials/table.ts';

/** Puts the player, unseen, at `at` and remembers where `at` lies in the world. */
async function base(g, at, heading = 0) {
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

const LEVENT = [41.0832, 29.01], GALATA = [41.02563, 28.97421], MOSQUE = [41.016069, 28.96403];
const STEPS = [41.019726, 29.007939], STRAIT = [41.0418, 29.0296], OVER = [41.0392, 29.0298];

/* ---- past the towers, over the water ---- */
const spray = (w, t) => {
  window.__drive(w, t);
  const s = window.__sky, p = s.v.position, h = (w.heading * Math.PI) / 180;
  window.__qa.service('vfx')?.burst('splash', { x: p.x - Math.sin(h) * w.tail, y: 0.2, z: p.z + Math.cos(h) * w.tail }, { scale: w.size });
};
/** A craft that throws water up behind it. */
const wet = (one) => ({ ...one, each: spray, setup: async (g) => (await g.eval(`window.__drive = ${drive}`), one.setup(g)) });
/** Lives in the page: the craft on its way, and its rotors at the angle of this second. */
const whirl = (w, t) => {
  window.__drive(w, t);
  for (const r of window.__rotors) r.to(t);
};
/**
 * The game turns the rotors of a craft that is flown, and holds those of ours still, which is moved by hand: `multiply`, its last word on
 * the place of a rotor, is ours here. Sampled finely enough they become a veil.
 */
const turning = (one) => ({
  ...one, samples: 24, each: whirl,
  setup: async (g) => {
    await g.eval(`window.__drive = ${drive}`);
    await one.setup(g);
    await g.eval(() => {
      // Axis and radians a second.
      window.__rotors = [['rotor.main', 'y', 41], ['rotor.tail', 'x', 190]].map(([name, axis, rate]) => {
        const node = window.__sky.v.model.node(name), q = node.quaternion, rest = q.clone(), turn = q.clone().identity();
        q.multiply = () => q.multiplyQuaternions(rest, turn);
        return { to(t) { turn.identity(); turn[axis] = Math.sin((rate * t) / 2); turn.w = Math.cos((rate * t) / 2); q.multiply(); node.updateMatrix(); } };
      });
    });
  },
});
/** A stunt plane tears past the Maiden's Tower, low over the water; the camera flies beside it and the tower sweeps through behind. */
const stunt = () => ({
  ...craft('aerobatic', [41.02106, 29.00409], { e: -68, n: 66, u: 12, heading: 180, speed: 78, bank: 0.25, bankRate: 0.35, climb: 2 }),
  time: 19.3, weather: 'few-clouds', seconds: 2, preroll: 0.5, follow: 'vehicle', turn: false,
  camera: [0, 2].map((t) => ({ t, from: [-9.5, 0.6 - t * 0.5, -5.5 + t * 1.2], look: [1.5, 0.9, 0.5], fov: 58 })),
});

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

/** The sparks that circle under the carpet are rows of paper slips with our shutter. */
const sparkless = (one) => ({ ...one, setup: async (g) => (await one.setup(g), g.eval(() => void window.__sky.v.model.node('rotor.main.blur').removeFromParent())) });

/* ---- tea ---- */
/** A body turned round y as a mesh of the game: `profile` [radius, height] in metres from foot to rim, one colour, one material. */
const turnedBody = (profile, material, [r, g, b], segments = 48) => {
  const mesh = { positions: [], normals: [], uvs: [], colors: [], materials: [], indices: [] }, row = segments + 1;
  profile.forEach(([radius, y], i) => {
    const [a, c] = [profile[Math.max(0, i - 1)], profile[Math.min(profile.length - 1, i + 1)]], long = Math.hypot(c[0] - a[0], c[1] - a[1]), out = (c[1] - a[1]) / long, up = (a[0] - c[0]) / long;
    for (let k = 0; k <= segments; k++) {
      const turn = (k / segments) * 2 * Math.PI, [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      mesh.positions.push(sin * radius, y, cos * radius);
      mesh.normals.push(sin * out, up, cos * out);
      mesh.uvs.push(turn * radius, y);
      mesh.colors.push(r, g, b, 255);
      mesh.materials.push(MATERIALS.findIndex((m) => m.id === material));
      if (i && k) { const q = i * row + k; mesh.indices.push(q - row - 1, q - row, q, q - row - 1, q, q - 1); }
    }
  });
  return mesh;
};
/** A slim-waisted glass, 9 cm: the tea in it glows a little, as tea does against the sun; above it the rim is clear. */
const WAIST = [[0.0205, 0], [0.0226, 0.003], [0.0238, 0.01], [0.024, 0.02], [0.0225, 0.03], [0.0195, 0.04], [0.0178, 0.048], [0.0182, 0.056], [0.0205, 0.066], [0.0235, 0.078], [0.0262, 0.09]];
const GLASS = {
  solid: turnedBody([[0, 0.005], ...WAIST.slice(2, 9).map(([r, y]) => [r - 0.0016, y]), [0.0205, 0.072], [0, 0.072]], 'led-red', [168, 42, 12]),
  glass: turnedBody(WAIST, 'glass', [236, 232, 224]),
};
/** The steps in metres east and north of their middle: x along the quay, z from its edge inland. */
const onSteps = (x, z) => [-0.688 * x + 0.725 * z, 0.725 * x + 0.688 * z];
/**
 * A tray with two glasses of tea on the edge of the quay, behind it the way of the sun on the water, the Maiden's Tower, the cat and he.
 * `x` of the tray along the steps, `far` metres from the camera, `high` the camera above the stone.
 */
const tea = ({ x = 3, far = 0.85, high = 0.14, aim = 298, pitch = -2.5, fov = 30, man = 3.2, cat = [1.36, -0.71], lens = 0.006, angle = 17 }) => {
  const EDGE = -0.62, STONE = 1.5, BODY = 320, turn = (angle * Math.PI) / 180, [te, tn] = onSteps(x, EDGE), [ce, cn] = onSteps(x - far * Math.cos(turn), EDGE + far * Math.sin(turn));
  const b = (aim * Math.PI) / 180, view = [ce + Math.sin(b) * 20, STONE + high + Math.tan((pitch * Math.PI) / 180) * 20, cn + Math.cos(b) * 20], [me, mn] = onSteps(x + man, EDGE), [ke, kn] = onSteps(x + cat[0], cat[1]);
  return {
    at: STEPS, time: 19.8, weather: 'few-clouds', seconds: 5, player: true, preroll: 2, lens, sharp: far, samples: 24, focus: [te, tn],
    setup: async (g) => {
      await base(g, STEPS, BODY);
      await g.eval(async ([me, place, heading, tx, tz, glass]) => {
        const qa = window.__qa, s = window.__sky, world = ([e, u, n]) => [s.x + e, u, s.z - n], animals = qa.service('animals');
        // The steps are one mesh: a tray of the lower row is carried up to the edge, and the cushions around it go out of the way.
        const scene = qa.service('render').scene, stands = [];
        scene.traverse((m) => {
          if (!m.isMesh || !/salacak-merdivenleri\/lod0/.test(`${m.name}${m.parent?.name}`) || m.geometry.attributes.position.count < 1000 || m.userData.served) return;
          const p = m.geometry.attributes.position, near = [];
          for (let i = 0; i < p.count; i++) if (p.getY(i) > -0.425 && p.getY(i) < -0.3 && Math.abs(p.getZ(i) + 1.1) < 0.2 && Math.abs(p.getX(i)) < 12) near.push(i);
          const first = near.find((i) => near.filter((k) => Math.hypot(p.getX(k) - p.getX(i), p.getZ(k) + 1.1) < 0.2).length > 120);
          // Board, saucers and glasses are each a connected part of the mesh: points that share a triangle or lie on each other.
          const parent = Array.from({ length: p.count }, (_, i) => i), root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i]))), join = (a, b) => (parent[root(a)] = root(b));
          const at = new Map(), index = m.geometry.index.array, parts = new Map();
          for (let i = 0; i < p.count; i++) {
            const key = `${Math.round(p.getX(i) * 1000)} ${Math.round(p.getY(i) * 1000)} ${Math.round(p.getZ(i) * 1000)}`;
            if (at.has(key)) join(i, at.get(key));
            else at.set(key, i);
          }
          for (let i = 0; i < index.length; i += 3) (join(index[i], index[i + 1]), join(index[i], index[i + 2]));
          for (let i = 0; i < p.count; i++) (parts.get(root(i)) ?? parts.set(root(i), []).get(root(i))).push(i);
          const box = (list, get) => { let low = Infinity, high = -Infinity; for (const i of list) [low, high] = [Math.min(low, get(i)), Math.max(high, get(i))]; return [low, high]; };
          // What is small, low on that step and close by: not a cushion (0.5 m) and not the stone.
          const small = [...parts.values()].map((list) => ({ list, x: box(list, (i) => p.getX(i)), y: box(list, (i) => p.getY(i)), z: box(list, (i) => p.getZ(i)) }))
            .filter((q) => q.y[0] > -0.44 && q.y[1] < -0.28 && q.x[1] - q.x[0] < 0.42 && Math.abs((q.z[0] + q.z[1]) / 2 + 1.1) < 0.25 && Math.abs((q.x[0] + q.x[1]) / 2 - p.getX(first)) < 0.4);
          const board = small.reduce((a, q) => (q.x[1] - q.x[0] > a.x[1] - a.x[0] ? q : a)), middle = (board.x[0] + board.x[1]) / 2;
          const tray = small.filter((q) => Math.abs((q.x[0] + q.x[1]) / 2 - middle) < 0.2).flatMap((q) => q.list);
          for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.003 && p.getY(i) < 0.15 && p.getZ(i) < 0.1 && p.getZ(i) > -1 && Math.abs(p.getX(i) - tx) < 2.2) p.setY(i, p.getY(i) - 4);
          for (const i of tray) p.setXYZ(i, p.getX(i) - middle + tx, p.getY(i) + 0.43, p.getZ(i) + 1.1 + tz);
          // Its two glasses are made to be seen from afar: ours take their place.
          for (const { list } of small.filter((q) => q.y[1] - q.y[0] > 0.06 && q.x[1] - q.x[0] < 0.08)) {
            const mid = (get) => box(list, get).reduce((a, b) => a + b) / 2, foot = box(list, (i) => p.getY(i))[0];
            stands.push(m.localToWorld(m.position.clone().set(mid((i) => p.getX(i)), foot, mid((i) => p.getZ(i)))));
            for (const i of list) p.setY(i, p.getY(i) - 4);
          }
          p.needsUpdate = true;
          m.userData.served = true;
        });
        if (stands.length) {
          const typed = ({ positions, normals, uvs, colors, materials, indices }) => ({
            positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs),
            colors: new Uint8Array(colors), materials: new Float32Array(materials), indices: new Uint32Array(indices),
          });
          const meshes = { solid: typed(glass.solid), glass: typed(glass.glass) };
          for (const at of stands) {
            const { root } = qa.service('models').instantiate('sky/tea', { nodes: [{ name: 'root', parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes }], instances: [], colliders: [], lights: [], anchors: [], signs: [], bounds: { min: [-0.03, 0, -0.03], max: [0.03, 0.09, 0.03] } });
            root.position.copy(at);
            scene.add(root);
          }
        }
        qa.player.beginActivity('tea', { position: world(me), yaw: (-heading * Math.PI) / 180, animation: 'sit-tea', hold: 'tea' });
        window.__cat && animals.despawn(window.__cat);
        const [x, y, z] = world(place), it = (window.__cat = animals.spawn('cat', [x, y, z], { seed: 3, persistent: true, house: true }));
        it.yaw = (-265 * Math.PI) / 180;
        it.play('sit', 0.9);
        it.shut = false;
        for (let i = 0; i < 7; i++) animals.spawn('gull', world([-30 - i * 7, 4 + (i % 3) * 2, 8 + i * 5]), { seed: i });
        return qa.run(3);
      }, [[me, 1.16, mn], [ke, 1.52, kn], BODY, x, EDGE, GLASS]);
    },
    camera: [0, 5].map((t) => ({ t, from: [ce + Math.sin(b) * 0.012 * t, STONE + high, cn + Math.cos(b) * 0.012 * t], look: view, fov })),
  };
};

export const SHOTS = {
  stunt: stunt(),
  'heli-levent': {
    ...turning(craft('helicopter-news', LEVENT, { e: 190, u: 268, n: -75, heading: 270, speed: 34, climb: 1, turn: 10, pitch: -0.12, bank: 0.32, bankRate: 0.08 })),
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
    ...sparkless(craft('flying-carpet', MOSQUE, { e: -31, u: 106, n: -17, heading: 355, speed: 14, climb: 0.4, bank: 0.1, bob: 0.12 })),
    time: 19.6, weather: 'few-clouds', seconds: 1.5, follow: 'vehicle', turn: false, preroll: 1,
    camera: [{ t: 0, from: [4, 1.6, -7], look: [0, 0.8, 0], fov: 50 }, { t: 1.5, from: [5.5, 1.4, -5], look: [0, 0.8, 0], fov: 50 }],
  },
  tea: tea({}),
};
