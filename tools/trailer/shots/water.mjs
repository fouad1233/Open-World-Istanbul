/** Sky and sea: the first picture of the film, the last one, the mosque of Ortaköy (finished and as bare clay) and what is seen from the water. */

/** Lives in the page. Ships and gulls on fixed ways, another day of the year for another sunset, bare clay; everything is taken back when the camera is given back. */
async function stage({ at, date, ships = [], gulls = [], warm = 14, clay, grade, bias = 1 }) {
  const qa = window.__qa, D = window.__director, scene = qa.service('render').scene, water = qa.service('water'), environment = qa.service('environment');
  const o = qa.service('world').toLocal(at), undo = [];
  if (date) {
    const { year, month, day } = { ...environment.date };
    environment.setDate(year, ...date);
    undo.push(() => environment.setDate(year, month, day));
  }

  // heading 0 = north, clockwise; `from` is where the thing is at second 0.
  const fleet = [], drops = new Map();
  for (const s of ships) {
    const yaw = (-s.heading * Math.PI) / 180, v = await qa.wait(qa.service('vehicles').spawn(s.id ?? 'ferry-classic', { position: [o.x + s.from[0], 0, o.z - s.from[1]], yaw, mode: 'kinematic', tags: ['owned'] }));
    qa.cars.push(v);
    v.engineOn = true;
    if (s.lights) v.lights = 'low';
    fleet.push({ ...s, v, yaw });
  }
  const birds = gulls.map((g, i) => {
    const c = qa.service('animals').spawn('gull', [o.x + g.from[0], g.from[1], o.z - g.from[2]], { persistent: true, seed: 11 + i * 17 });
    undo.push(() => qa.service('animals').despawn(c));
    return { ...g, c, i };
  });

  const W = (window.__water = {
    move(t) {
      for (const { v, from, yaw, speed, foam } of fleet) {
        const dx = -Math.sin(yaw) * speed, dz = -Math.cos(yaw) * speed, x = o.x + from[0] + dx * t, z = o.z - from[1] + dz * t;
        v.place([x, 0.35 * water.heightAt(x, z), z], yaw, [dx, 0, dz]);
        if (!foam) continue;
        // The game throws spray only near the player, who stands somewhere else; `emitter` would take the deck above the bow for land.
        for (const [k, side] of [-1, 1].entries()) {
          const ahead = 0.42 * v.def.dimensions.length, px = x - Math.sin(yaw) * ahead + Math.cos(yaw) * side * 3.4, pz = z - Math.cos(yaw) * ahead - Math.sin(yaw) * side * 3.4, spot = { x: px, y: water.heightAt(px, pz) + 0.4, z: pz };
          if (!drops.has(v.id + k)) {
            const handle = qa.service('vfx').ambient('spray', spot, { rate: foam, scale: 3 });
            drops.set(v.id + k, handle);
            undo.push(() => handle.stop());
          }
          drops.get(v.id + k).move(spot);
        }
      }
      for (const { c, i, from, heading, speed, climb = 0 } of birds) {
        // A mode no brain knows: it holds still while it is led.
        c.leavePerch();
        Object.assign(c, { mode: 'led', perch: 0, think: 1e9, timer: 1e9 });
        const sway = Math.sin(t * 1.1 + i * 2.1), a = ((heading + 9 * sway) * Math.PI) / 180, h = (heading * Math.PI) / 180;
        c.position.x = o.x + from[0] + Math.sin(h) * speed * t + Math.cos(h) * sway * 1.6;
        c.position.z = o.z - from[2] - Math.cos(h) * speed * t + Math.sin(h) * sway * 1.6;
        c.position.y = from[1] + climb * Math.max(0, t) + Math.sin(t * 0.9 + i) * 0.7;
        c.yaw = -a;
        c.roll = -0.35 * Math.cos(t * 1.1 + i * 2.1);
        c.pitch = 0;
        c.play(Math.sin(t * 0.8 + i * 1.7) > -0.2 ? 'flap' : 'glide', 0.25, i % 3 ? 2.9 : 2.4);
      }
      clay?.();
    },
  });

  if (grade) {
    const style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `canvas { filter: ${grade} }` }));
    undo.push(() => style.remove());
  }
  if (clay) clay = bare();
  function bare() {
    const done = new Set(), ground = scene.background;
    undo.push(() => (scene.background = ground));
    const keep = (m, values) => {
      const before = {};
      for (const key of Object.keys(values)) before[key] = m[key];
      Object.assign(m, values);
      m.needsUpdate = true;
      undo.push(() => {
        Object.assign(m, before);
        m.needsUpdate = true;
      });
    };
    return () => scene.traverse((thing) => {
      for (const m of [thing.material].flat()) {
        if (!m || done.has(m)) continue;
        done.add(m);
        if (m.isMeshStandardNodeMaterial) {
          m.color && undo.push(((colour) => () => m.color.copy(colour))(m.color.clone()));
          keep(m, { colorNode: null, roughnessNode: null, metalnessNode: null, emissiveNode: null, map: null, vertexColors: false, roughness: 1, metalness: 0, ...(m.isMeshPhysicalNodeMaterial ? { clearcoatNode: null, clearcoat: 0 } : {}) });
          m.color.setRGB(0.5, 0.5, 0.5);
          scene.background ??= m.color.clone().setRGB(0.34, 0.34, 0.34);
        } else if (m.name === 'environment / sky' || m.name === 'environment / stars' || m.blending === 2) keep(m, { visible: false });
      }
    });
  }

  // Before the first picture the ships sail for a while, so that they have a wake, and the traffic on the bridges gets going.
  const { step, give } = D;
  let sailed = false;
  D.step = async (...args) => {
    if (!sailed) {
      sailed = true;
      for (let k = Math.round(warm * 30); k > 0; k--) {
        W.move(-k / 30);
        window.owi.step(1 / 30);
        if (k % 3 === 0) await new Promise((r) => setTimeout(r));
      }
      W.move(0);
      // Clay has other shaders: nothing may be missing when the film begins.
      for (let k = 0; k < (clay ? 12 : 1); k++) {
        W.move(0);
        await qa.draw(6);
      }
      // The eye gets used to the light before the first picture and then keeps its exposure: a film must not pump.
      const { meter } = qa.service('render');
      undo.push(() => Object.assign(meter, { automatic: true, bias: 1 }));
      meter.bias = bias;
      for (let k = 0; k < 8; k++) {
        await qa.draw(2);
        await new Promise((r) => setTimeout(r, 60));
        meter.update(0, environment.night, true);
      }
      await new Promise((r) => setTimeout(r, 100));
      meter.automatic = false;
      meter.update(0, environment.night, true);
    }
    return step(...args);
  };
  D.give = () => {
    Object.assign(D, { step, give });
    for (const back of undo.reverse()) back();
    delete window.__water;
    give();
  };
}

const sail = (_, t) => window.__water.move(t);
/** A shot with ships, gulls, a date. */
const shot = ({ with: cast = {}, ...rest }) => ({ weather: 'few-clouds', ...rest, setup: (g) => g.eval(stage, { at: rest.at, ...cast }), each: sail });

const BRIDGE = [41.04537, 29.03417], ORTAKOY = [41.047291, 29.026822], KIZ = [41.02106, 29.00409];
/** Metres from the middle of the bridge: `off` to the south-west of it, `along` towards Asia. */
const bridge = (off, along, up) => [-0.788 * off + 0.616 * along, up, -0.616 * off - 0.788 * along];

/** Gulls ahead of a camera that flies from one [e, u, n] to another and overtakes them, so that they come by one after the other. */
const flock = (from, to, seconds, count, { nearest = 9, every = 5.5, wide = 7, up = 1.5, pace = 0.88 }) => {
  const e = to[0] - from[0], n = to[2] - from[2], way = Math.hypot(e, n), speed = way / seconds;
  return Array.from({ length: count }, (_, i) => {
    const k = nearest + i * every, side = (((i * 0.618) % 1) * 2 - 1) * wide, x = side + Math.sign(side) * 1.5;
    return { from: [from[0] + (e * k + n * x) / way, from[1] + up + ((i * 0.381) % 1) * 5, from[2] + (n * k - e * x) / way], heading: (Math.atan2(e, n) * 180) / Math.PI, speed: speed * pace, climb: ((to[1] - from[1]) / seconds) * pace };
  });
};
/** Gulls that cross slowly, each [e, u, n]. */
const gliding = (heading, speed, ...places) => places.map((from) => ({ from, heading, speed }));

const mosque = { at: ORTAKOY, stand: [-120, 30], time: 18, seconds: 7.4, camera: [{ t: 0, from: [-68, 4.2, -156], look: [60, 21, 40], fov: 32 }, { t: 7.4, from: [-40, 5.5, -114], look: [72, 22, 60], fov: 32 }] };
const evening = { date: [10, 10], gulls: gliding(68, 7, [-60, 13, -118], [-85, 19, -100], [-30, 26, -70], [-20, 22, -95], [-110, 24, -80]) };
const HOOK = [[-720, 4, -70], [-572, 9, 54], [-418, 33, 182]];
const hook = {
  at: BRIDGE, stand: [-700, 300], seconds: 5.4, samples: 16, focus: [-420, 260],
  with: { ships: [{ from: [-649, -37], heading: 235, speed: 8, foam: 1 }, { id: 'gulet', from: [-547, 108], heading: 226, speed: 4 }], gulls: flock(HOOK[0], HOOK[2], 5.4, 12, {}) },
  camera: [{ t: 0, from: HOOK[0], look: [-190, 88, 345], fov: 50 }, { t: 2.7, from: HOOK[1], look: [-200, 92, 345], fov: 55 }, { t: 5.4, from: HOOK[2], look: [-205, 96, 345], fov: 63 }],
};
const call = {
  at: KIZ, stand: [900, 1200], seconds: 15.2, focus: [-2100, -900],
  // The tower stands between the last line of the addresses and the way of the sun on the water.
  camera: [{ t: 0, from: [425, 76, 114], look: [-2699, -68, -1159], fov: 19 }, { t: 15.2, from: [340, 60, 89], look: [-2699, -78, -1159], fov: 19 }],
};
const sea = { date: [10, 10], ships: [{ from: [-520, -190], heading: 5, speed: 7.5 }, { from: [-1500, -150], heading: 95, speed: 7 }, { id: 'passenger-motor', from: [-60, -210], heading: 300, speed: 6 }] };

const ferry = {
  at: [41.0205, 28.9825], stand: [-800, -250], seconds: 2.4, samples: 16, focus: [-800, -300],
  camera: [{ t: 0, from: [0, 1.9, 2], look: [-60, 11, -17], fov: 44 }, { t: 2.4, from: [-9, 2.5, 9], look: [-60, 12, -24], fov: 48 }],
};
const bow = { ships: [{ from: [-80, -21], heading: 84, speed: 13, foam: 2 }], gulls: gliding(84, 13, [-34, 7, -10], [-50, 12, -4], [-28, 9, -4], [-62, 16, -12], [-44, 15, 4], [-70, 10, 6], [-24, 6, 4]) };

export const SHOTS = {
  'hook-sunrise': shot({ ...hook, time: 6.05, with: { ...hook.with, bias: 0.9, grade: 'contrast(1.1) saturate(1.06)' } }),
  'call-sunset': shot({ ...call, time: 18.25, with: { ...sea, bias: 0.62, grade: 'contrast(1.1)' } }),
  'ortakoy-finished': shot({ ...mosque, with: evening }),
  'ortakoy-grey': shot({ ...mosque, with: { ...evening, clay: true, grade: 'grayscale(1) brightness(.86) contrast(1.06)' } }),
  'maidens-tower': shot({
    at: KIZ, stand: [480, -140], time: 17.7, seconds: 2.6, samples: 16, focus: [0, 0],
    with: { date: [10, 25], gulls: gliding(165, 9, [140, 11, 62], [122, 9, 50], [95, 20, 50], [70, 12, 66], [135, 8, 72], [110, 16, 34]), bias: 0.8, grade: 'contrast(1.12)' },
    camera: [{ t: 0, from: [160, 3, 30], look: [-20, 18.5, 0], fov: 28 }, { t: 2.6, from: [140, 3.4, 82], look: [-20, 18.5, 0], fov: 28 }],
  }),
  'bridge-night': shot({
    at: BRIDGE, stand: [-620, 190], time: 21.05, seconds: 2.2, focus: [0, 0], with: { warm: 20, bias: 0.9, grade: 'contrast(1.08) saturate(1.1)' },
    camera: [{ t: 0, from: bridge(-24, 130, 82), look: bridge(-24, 560, 98), fov: 58 }, { t: 2.2, from: bridge(-24, 265, 88), look: bridge(-24, 560, 108), fov: 58 }],
  }),
  'suleymaniye': shot({
    at: [41.01607, 28.96403], stand: [640, 60], time: 20.65, seconds: 2.6, focus: [500, 250], with: { bias: 0.75, grade: 'contrast(1.1) saturate(1.08)' },
    camera: [{ t: 0, from: [1080, 9, 420], look: [0, 74, 0], fov: 13 }, { t: 2.6, from: [1030, 11, 530], look: [0, 74, 0], fov: 13 }],
  }),
  ferry: shot({ ...ferry, time: 19.75, weather: 'lodos', with: bow }),
};
