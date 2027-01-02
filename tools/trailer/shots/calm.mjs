/**
 * The calm part: he sits at a tea table by the water, bites into a simit, strokes a cat. The furniture is the kit's own, set up by the shot,
 * and the second of each movement is given to the body before every step, so it does not matter how long the streets took to load.
 */

/** The walkway of the Salacak steps, seen in its own frame: metres along the quay (towards the north-west) and inland from its edge. */
const STEPS = [41.019726, 29.007939], WALK = 1.54;
const onSteps = (x, z) => [-0.688 * x + 0.725 * z, 0.725 * x + 0.688 * z];
const dir = (heading) => [Math.sin((heading * Math.PI) / 180), Math.cos((heading * Math.PI) / 180)];
/** [e, n] of a place `ahead` and `right` metres from `from`, seen with `heading`. */
const step = ([e, n], heading, ahead, right = 0) => {
  const [se, sn] = dir(heading);
  return [e + se * ahead + sn * right, n + sn * ahead - se * right];
};

const at3 = ([e, n], u) => [e, u, n];

/** Lives in the page: props of the kit standing where the shot says, [kind, e, up, n, heading]; a `saucer` is the kit's glass of tea without the glass. */
async function furnish(list) {
  const qa = window.__qa, models = qa.service('models'), scene = qa.service('render').scene, c = window.__calm;
  const kinds = [...new Set(list.map((p) => p[0].replace('saucer', 'tea-set')))];
  const shapes = await qa.wait(qa.service('jobs').run('street-props/shapes', kinds, { priority: 100 }));
  list.forEach(([kind, e, u, n, heading = 0]) => {
    const shape = shapes[kinds.indexOf(kind.replace('saucer', 'tea-set'))], source = shape.lods[0], meshes = {};
    for (const [cls, mesh] of Object.entries(source)) {
      if (kind !== 'saucer') {
        meshes[cls] = mesh;
        continue;
      }
      if (cls === 'glass') continue;
      const p = mesh.positions, low = (i) => p[i * 3 + 1] < 0.0155 || Math.hypot(p[i * 3], p[i * 3 + 2]) > 0.032;
      const indices = [];
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const t = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
        if (t.every(low)) indices.push(...t);
      }
      meshes[cls] = { ...mesh, indices: new Uint32Array(indices) };
    }
    const made = models.instantiate(`calm/${kind}`, { nodes: [{ name: 'root', parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes }], instances: [], colliders: [], lights: [], anchors: [], signs: [], bounds: { min: shape.min, max: shape.max } });
    made.root.position.set(c.x + e, u, c.z - n);
    made.root.rotation.y = (-heading * Math.PI) / 180;
    scene.add(made.root);
    c.made.push(made);
  });
}

/** A warm lamp of the shot's own, on the side of the camera: his face must be read against the evening sky. */
function fill([e, u, n], intensity) {
  const qa = window.__qa, c = window.__calm;
  c.lamps.push(qa.service('lights').add({ position: [c.x + e, u, c.z - n], color: '#ffc48a', intensity, range: 4, when: 'always' }));
}

/** Takes the lamps and the props of the shot before out of the world again. */
function tidy() {
  const c = window.__calm;
  if (!c) return;
  for (const lamp of c.lamps) lamp.remove();
  for (const made of c.made) {
    made.root.removeFromParent();
    made.dispose();
  }
  [c.lamps, c.made, c.ring] = [[], [], null];
}

/** The streets of the place, an empty stage and nobody near. */
async function arrive(g) {
  await g.go(STEPS, 228);
  await g.eval(`(${tidy})()`);
  await g.eval((at) => {
    const p = window.__qa.service('world').toLocal(at);
    window.__calm = { x: p.x, z: p.z, made: [], lamps: [] };
  }, STEPS);
}

/** Nobody walks between him and the lens, and no stray animal sits in the picture. */
const alone = () => {
  const qa = window.__qa, people = qa.service('npcs'), animals = qa.service('animals'), c = window.__calm, at = qa.player.position;
  for (const p of [...people.all]) if (Math.hypot(p.position.x - at.x, p.position.z - at.z) < 70) people.despawn(p);
  for (const a of [...animals.all]) if (a !== c.cat && a.species !== 'gull' && Math.hypot(a.position.x - at.x, a.position.z - at.z) < 10) animals.despawn(a);
};

/** Holds the body at second `at` of a clip. */
const pose = (clip, seconds, at) => window.__qa.player.character.live?.animator.play(clip, { from: (((at / seconds) % 1) + 1) % 1, fade: 0 });

/**
 * Puts the camera where the shot wants it, seen from a point of him: it looks along `bearing` from `far` metres, `high` above what it looks at,
 * and drifts 9 cm sideways. `right`, `up` move the look point away from that point of him.
 */
function aim(shot, point, { bearing, far, high, right = 0, up, fov }) {
  const [se, sn] = dir(bearing), c = [point[0] + sn * right, point[1] + up, point[2] - se * right];
  shot.camera.forEach((k, i) => {
    const s = (i - 0.5) * 0.09;
    k.from = [c[0] - se * far + sn * s, c[1] + high, c[2] - sn * far - se * s];
    k.look = [c[0] + sn * s * 0.6, c[1], c[2] - se * s * 0.6];
    k.fov = fov;
  });
  shot.sharp = Math.hypot(far, high);
}
/** [e, up, n] of a bone of the player, from the origin of the shot. */
const bone = (g, name) => g.eval((name) => {
  const p = window.__qa.player.character.bone(name, { x: 0, y: 0, z: 0 }), c = window.__calm;
  return [p.x - c.x, p.y, c.z - p.z];
}, name);

const blank = (seconds) => [0, seconds].map((t) => ({ t, from: [0, 0, 0], look: [0, 0, 0], fov: 30 }));
const common = (seconds) => ({ at: STEPS, time: 19.3, weather: 'few-clouds', seconds, samples: 24, focus: [0, 0], player: true, preroll: 1, camera: blank(seconds) });

/** Puts him on the walkway in a pose. */
async function place(g, [e, n], heading, animation, hold) {
  await g.eval(([e, u, n, yaw, animation, hold]) => {
    const qa = window.__qa, c = window.__calm;
    qa.player.beginActivity('calm', { position: [c.x + e, u, c.z - n], yaw, animation, hold });
  }, [e, WALK, n, (-heading * Math.PI) / 180, animation, hold]);
}

/** What he holds is there only when its model has been built. */
const inHand = (g) => g.run(20, () => !!window.__qa.player.character.models[0]);

/** A lamp three quarters of a metre from his head towards the camera, which looks along `bearing`, a little to its right. */
async function light(g, head, { bearing }, intensity) {
  const [e, n] = step([head[0], head[2]], bearing, -0.75, 0.35);
  await g.eval(`(${fill})(${JSON.stringify([e, head[1] + 0.2, n])}, ${intensity})`);
}

/* ---- at the tea table ---- */
/** Second of the film -> second of the clip `sit-tea`: lifted, at the lips from 1.1 to 1.9 s, then down again, held before him. */
const SIP = [[0, 0.95], [0.35, 1.3], [1.1, 2.15], [1.5, 2.25], [1.9, 2.4], [2.25, 4.1], [2.9, 4.6], [3.4, 4.8]];
const sipping = (keys, t) => {
  window.__alone();
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const [t0, a] = keys[i - 1], [t1, b] = keys[i], k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  window.__pose2('sit-tea', 9, a + (b - a) * k);
  // The glass sits a little lower in his fingers than in the game, so that its red shows; at his mouth the rim is taken the last
  // centimetres to the lips, which the clip leaves free.
  const him = window.__qa.player.character, model = him.models[0]?.root;
  if (!model) return;
  const head = him.bone('head', { x: 0, y: 0, z: 0 }), Vector = model.position.constructor;
  const lips = new Vector(head.x - Math.sin(him.yaw) * 0.125, head.y - 0.062, head.z - Math.cos(him.yaw) * 0.125).applyMatrix4(model.matrix.clone().invert());
  const w = Math.min(1, Math.max(0, Math.min((t - 0.7) / 0.4, (2.25 - t) / 0.35)));
  for (const part of model.children) {
    part.position.set(lips.x * w, -0.02 * (1 - w) + (lips.y - 0.03) * w, lips.z * w);
    part.updateMatrix();
  }
};
/** What `each` of a shot calls in the page. */
const withPage = async (g) => g.eval(`window.__alone = ${alone}; window.__pose2 = ${pose}`);

/** `x` along the quay; `face` = where he looks; the camera as in `aim`, from his head. */
const teaTable = ({ x, face, lamp, cam }) => {
  const shot = { ...common(3.4), lens: 0.018, each: sipping, arg: SIP };
  shot.setup = async (g) => {
    await arrive(g);
    await withPage(g);
    const man = onSteps(x, 1.35);
    await place(g, man, face, 'sit-tea', 'tea');
    await g.run(1.5);
    await g.eval(`(${alone})()`);
    // Where the glass rests: measured on him, with the clip at its beginning.
    await g.eval(`(${pose})('sit-tea', 9, 0)`);
    await g.run(0.1);
    await inHand(g);
    // The table stands as high as the foot of the glass in his resting fist asks for, and the saucer right under it.
    const glass = await g.eval(() => {
      const m = window.__qa.player.character.models[0].root.matrix.elements, c = window.__calm;
      return [m[12] - 0.08 * m[4] - c.x, m[13] - 0.08 * m[5], c.z - (m[14] - 0.08 * m[6])];
    });
    const table = step(man, face, 0.62), far = step(man, face, 1.24), top = glass[1] - 0.009;
    await g.eval(`(${furnish})(${JSON.stringify([
      ['chair-folding', man[0], WALK, man[1], face], ['table-wood', table[0], top - 0.75, table[1], face], ['chair-folding', far[0], WALK, far[1], face + 168],
      ['saucer', glass[0], top, glass[2], face + 40], ['sugar-bowl', ...at3(step(table, face, 0.02, 0.12), top), 0],
    ])})`);
    // Behind him, along the look of the camera: more of the tea garden, soft in the lens.
    // The strings of lamps hang far below their own height, so that they are in the picture.
    const at = (ahead, right, u = WALK) => at3(step(man, cam.bearing, ahead, right), u);
    await g.eval(`(${furnish})(${JSON.stringify([
      ['cafe-set-2', ...at(3.3, 1.5), cam.bearing + 70], ['cafe-set-umbrella', ...at(6, 2.4), cam.bearing + 40], ['cafe-set-2', ...at(6.5, -0.2), cam.bearing + 100],
      ['bulb-string', ...at(4.5, 1.2, WALK - 1.15), cam.bearing], ['bulb-string', ...at(8, 0.5, WALK - 0.8), cam.bearing + 8],
    ])})`);
    const head = await bone(g, 'head');
    aim(shot, head, cam);
    await light(g, head, cam, lamp);
  };
  shot.after = async (g) => g.eval(`(${tidy})()`);
  return shot;
};
/* ---- a bite into a simit, standing on the quay ---- */
/** The clip runs with the film, 0.05 s ahead: the simit is at his mouth from 1 to 1.6 s, and the bite is gone from 1.4 s on. */
const biting = (_, t) => {
  window.__alone();
  window.__pose2('stand-eat', 5, t + 0.05);
  const c = window.__calm, done = t > 1.4;
  if (c.ring) [c.ring[0].visible, c.ring[1].visible] = [!done, done];
};

/**
 * Lives in the page, with him at the height of the bite. The kit's ring hangs in one fist, beside the mouth; here it is set so that both
 * hands hold its sides and its far rim is between the teeth, and from then on it goes with the right hand. A second ring has the bite out of it.
 */
async function ringInBothHands() {
  const qa = window.__qa, c = window.__calm, him = qa.player.character, model = him.models[0].root;
  const shapes = await qa.wait(qa.service('jobs').run('street-props/shapes', ['simit'], { priority: 100 })), shape = shapes[0];
  const Matrix = model.matrix.constructor, Vector = model.position.constructor;
  const head = him.bone('head', { x: 0, y: 0, z: 0 }), ahead = new Vector(-Math.sin(him.yaw), 0, -Math.cos(him.yaw)), right = new Vector(Math.cos(him.yaw), 0, -Math.sin(him.yaw));
  const tilt = 0.62, up = new Vector(0, Math.cos(tilt), 0).addScaledVector(ahead, -Math.sin(tilt));
  const mouth = new Vector(head.x, head.y - 0.066, head.z).addScaledVector(ahead, 0.102);
  const place = new Matrix().makeBasis(right, up, ahead.clone().negate()).setPosition(mouth.addScaledVector(up, -0.066 - 0.06));
  const local = model.matrix.clone().invert().multiply(place);
  const ring = (key, keep) => {
    const meshes = {};
    for (const [cls, mesh] of Object.entries(shape.lods[0])) {
      const p = mesh.positions, indices = [];
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const t = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
        if (t.every((k) => keep(p[k * 3], p[k * 3 + 1] - 0.06))) indices.push(...t);
      }
      // So close, in the light of the evening, the crust would be orange: baked darker, the sesame stays light.
      const baked = [0.58, 0.64, 0.9, 1], tint = mesh.colors;
      meshes[cls] = { ...mesh, indices: new Uint32Array(indices), colors: tint.map((v, i) => (tint[i - (i % 4)] - tint[i - (i % 4) + 2] > 50 ? v * baked[i % 4] : v)) };
    }
    const made = qa.service('models').instantiate(key, { nodes: [{ name: 'root', parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes }], instances: [], colliders: [], lights: [], anchors: [], signs: [], bounds: { min: shape.min, max: shape.max } });
    local.decompose(made.root.position, made.root.quaternion, made.root.scale);
    return made;
  };
  for (const child of [...model.children]) child.removeFromParent();
  const whole = ring('calm/simit', () => true), bitten = ring('calm/simit-bitten', (x, y) => Math.hypot(x - 0.018, y - 0.066) > 0.022);
  bitten.root.visible = false;
  model.add(whole.root, bitten.root);
  c.made.push(whole, bitten);
  c.ring = [whole.root, bitten.root];
}

const simitBite = ({ face, lamp, cam }) => {
  const shot = { ...common(3), lens: 0.018, each: biting };
  shot.setup = async (g) => {
    await arrive(g);
    await withPage(g);
    await place(g, onSteps(6, 1.2), face, 'stand-eat', 'simit');
    await g.run(1.5);
    await g.eval(`(${alone})()`);
    await g.eval(`(${pose})('stand-eat', 5, 1.2)`);
    await inHand(g);
    await g.run(0.05);
    await g.eval(`(${ringInBothHands})()`);
    const head = await bone(g, 'head');
    aim(shot, head, cam);
    await light(g, head, cam, lamp);
  };
  shot.after = async (g) => g.eval(`(${tidy})()`);
  return shot;
};

/* ---- a hand on a cat ---- */
/**
 * Lives in the page, on top of the pose of the stroking: the left hand rests on the left knee, the elbow outside. He bends so low for a cat
 * that the arm of the clip has no room and folds up through the jacket. Bones as in `@kit/person/skeleton.ts`: hips, spine, chest 0 to 2,
 * shoulder, upper arm, forearm, hand on the left 6 to 9, thigh and shin 18, 19.
 */
function armOnKnee(pose, rig) {
  const { rest } = rig, at = (i) => [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]], local = (i) => [pose[i * 4], pose[i * 4 + 1], pose[i * 4 + 2], pose[i * 4 + 3]];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => add([0, 0, 0], a, 1 / Math.hypot(...a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const times = ([x, y, z, w], [a, b, c, d]) => [w * a + x * d + y * c - z * b, w * b - x * c + y * d + z * a, w * c + x * b - y * a + z * d, w * d - x * a - y * b - z * c];
  const back = ([x, y, z, w]) => [-x, -y, -z, w], turn = (q, v) => times(times(q, [...v, 0]), back(q)).slice(0, 3);
  const write = (i, q) => q.forEach((v, k) => (pose[i * 4 + k] = v));
  /** The turn that takes the axes of a bone to `x`, `y` and what is square to both. */
  const axes = (x, y) => {
    const z = cross(x, y), [m00, m10, m20] = x, [m01, m11, m21] = y, [m02, m12, m22] = z, sum = m00 + m11 + m22;
    if (sum > 0) { const k = 2 * Math.sqrt(sum + 1); return [(m21 - m12) / k, (m02 - m20) / k, (m10 - m01) / k, k / 4]; }
    if (m00 > m11 && m00 > m22) { const k = 2 * Math.sqrt(1 + m00 - m11 - m22); return [k / 4, (m01 + m10) / k, (m02 + m20) / k, (m21 - m12) / k]; }
    if (m11 > m22) { const k = 2 * Math.sqrt(1 + m11 - m00 - m22); return [(m01 + m10) / k, k / 4, (m12 + m21) / k, (m02 - m20) / k]; }
    const k = 2 * Math.sqrt(1 + m22 - m00 - m11);
    return [(m02 + m20) / k, (m12 + m21) / k, k / 4, (m10 - m01) / k];
  };
  const child = (from, i, q) => ({ p: add(from.p, turn(from.q, at(i))), q: q ?? times(from.q, local(i)) });
  const hips = { p: add(at(0), [pose[104], pose[105], pose[106]]), q: local(0) }, chest = child(child(hips, 1), 2), knee = child(child(hips, 18), 19);
  const clavicle = child(chest, 6, chest.q), shoulder = child(clavicle, 7).p, upper = Math.hypot(...at(8)), fore = Math.hypot(...at(9));
  // The wrist lies a hand's breadth behind the knee and on top of it.
  const goal = add(knee.p, [0.01, 0.1, 0.05]), way = add(goal, shoulder, -1), reach = Math.min(upper + fore - 0.004, Math.max(0.12, Math.hypot(...way))), n = unit(way);
  const along = (upper * upper - fore * fore + reach * reach) / (2 * reach), pole = [-1, -0.25, 0.15], out = unit(add(pole, n, -dot(pole, n)));
  const elbow = add(add(shoulder, n, along), out, Math.sqrt(Math.max(0, upper * upper - along * along)));
  const first = unit(add(elbow, shoulder, -1)), second = unit(add(add(shoulder, n, reach), elbow, -1)), hinge = unit(cross(first, second));
  const arm = axes(hinge, add([0, 0, 0], first, -1)), bend = Math.acos(Math.max(-1, Math.min(1, dot(first, second)))), elbowTurn = times(arm, [Math.sin(bend / 2), 0, 0, Math.cos(bend / 2)]);
  const fingers = unit([0.3, -0.45, -0.85]), down = [0, -1, 0], palm = unit(add(down, fingers, -dot(down, fingers))), hand = axes(palm, add([0, 0, 0], fingers, -1));
  // Half of the turn of the wrist is the forearm's.
  const left = times(back(elbowTurn), hand), half = Math.atan2(left[1], left[3]) * 0.5, forearm = times(elbowTurn, [0, Math.sin(half), 0, Math.cos(half)]);
  write(6, [0, 0, 0, 1]);
  write(7, times(back(chest.q), arm));
  write(8, times(back(arm), forearm));
  write(9, times(back(forearm), hand));
}
const stroking = () => window.__alone();
/**
 * The game's own stroking: he goes down beside the cat and its hand lies on the fur. `face` = where he looks, the cat stands across;
 * the camera looks at the middle of the cat's back. The first picture is 3 s after the key, when the hand has begun to stroke.
 */
const strokeCat = ({ x, face, lamp, cam }) => {
  const shot = { ...common(3.4), lens: 0.015, each: stroking, preroll: 0.5 };
  shot.setup = async (g) => {
    await arrive(g);
    await withPage(g);
    await g.eval(`window.__arm = ${armOnKnee}`);
    const man = onSteps(x, 1.2), cat = step(man, face, 0.55);
    await g.eval(([me, it, heading, u]) => {
      const qa = window.__qa, c = window.__calm, animals = qa.service('animals');
      for (const a of [...animals.all]) if (a.species !== 'gull') animals.despawn(a);
      // The paving of the steps lies a hand's breadth above the ground the map knows, and the stroking kneels on the map's.
      const world = qa.service('world'), ground = world.surfaceHeight.bind(world);
      c.ground ??= world.surfaceHeight;
      world.surfaceHeight = (x, z, from) => {
        const y = ground(x, z, from);
        return y < u && Math.hypot(x - c.x - it[0], z - c.z + it[1]) < 3 ? u : y;
      };
      // Whatever the game lays on his pose, his left arm is laid on top of it.
      const him = qa.player.character, adjust = Object.getPrototypeOf(him).adjust.bind(him);
      him.adjust = (layer) => adjust(layer && ((pose, rig, frame) => (layer(pose, rig, frame), window.__arm(pose, rig))));
      // The game brings its own camera to a stroke only while it has the camera.
      qa.service('camera').mode = 'scripted';
      // An activity that ends steps 0.6 m forward.
      const back = (heading * Math.PI) / 180;
      qa.player.beginActivity('calm', { position: [c.x + me[0] - Math.sin(back) * 0.6, u, c.z - me[1] + Math.cos(back) * 0.6], yaw: -back, animation: 'idle' }).end();
      const made = (c.cat = animals.spawn('cat', [c.x + it[0], u, c.z - it[1]], { seed: 7, persistent: true, house: true }));
      // Across, with its head on the right of the man.
      made.yaw = (-(heading + 90) * Math.PI) / 180;
      made.play('stand', 0);
      [made.timer, made.shut] = [1000, false];
    }, [man, cat, face, WALK]);
    await g.run(0.6);
    await g.eval(`(${alone})()`);
    // In a fresh game the coats of the animals are still being painted, and until then there is nothing to stroke.
    for (let i = 0; i < 120 && !(await g.run(0.25, () => window.__qa.service('interaction').current?.id === 'animals-pet')); i++) await g.tab.waitForTimeout(250);
    const used = await g.eval((u) => {
      const now = window.__qa.service('interaction').current;
      window.__qa.player.position.y = u;
      if (now?.id === 'animals-pet') now.use();
      return now?.id ?? null;
    }, WALK);
    if (used !== 'animals-pet') throw new Error(`no cat to stroke, but ${used}`);
    await g.run(3);
    const where = await g.eval(() => {
      const c = window.__calm, p = c.cat.position;
      return [p.x - c.x, p.y, c.z - p.z];
    });
    aim(shot, [where[0], where[1] + 0.3, where[2]], cam);
    await light(g, await bone(g, 'head'), cam, lamp);
  };
  shot.after = async (g) => {
    await g.eval(() => {
      window.__calm.cat && window.__qa.service('animals').despawn(window.__calm.cat);
      window.__calm.cat = null;
      delete window.__qa.player.character.adjust;
      const world = window.__qa.service('world');
      if (window.__calm.ground) [world.surfaceHeight, window.__calm.ground] = [window.__calm.ground, null];
    });
    await g.run(0.5);
  };
  return shot;
};

export const SHOTS = {
  'tea-table': teaTable({ x: 3, face: 166, lamp: 3.5, cam: { bearing: 292, far: 2, high: 0.2, up: -0.18, right: -0.38, fov: 32 } }),
  'simit-bite': simitBite({ face: 142, lamp: 3.5, cam: { bearing: 300, far: 1.4, high: 0.05, right: -0.15, up: -0.17, fov: 32 } }),
  'stroke-cat': strokeCat({ x: 2, face: 320, lamp: 2.5, cam: { bearing: 178, far: 1.5, high: 0.2, up: 0.08, fov: 33 } }),
};
