/**
 * The film for a phone held upright, 1080 x 1920: shots of the other files with cameras of their own. What happens is theirs; here is only
 * where one looks from. The words stand between y 280 and 680, the hero of a shot below them, the buttons of the app below 1500.
 */
import { orbit } from '../path.mjs';
import { SHOTS as CALM } from './calm.mjs';
import { SHOTS as DRIVE } from './drive.mjs';
import { SHOTS as GALATA } from './galata.mjs';
import { SHOTS as SKY } from './sky.mjs';
import { SHOTS as STREETS } from './streets.mjs';
import { SHOTS as WATER } from './water.mjs';

const keys = (seconds, a, b) => [{ t: 0, from: a[0], look: a[1], fov: a[2] }, { t: seconds, from: b[0], look: b[1], fov: b[2] }];
/** A shot of another file, `seconds` long, seen from where `a` and `b` say: [from, look, fov]. */
export const turned = (base, seconds, a, b, more) => ({ ...base, seconds, camera: keys(seconds, a, b), ...more });

/** [e, u, n] of a camera `ahead` and `right` of something that drives towards `heading`. */
export const before = (heading, ahead, right, up) => {
  const a = (heading * Math.PI) / 180;
  return [Math.sin(a) * ahead + Math.cos(a) * right, up, Math.cos(a) * ahead - Math.sin(a) * right];
};

/* ---- the interface of the game, where the app leaves room for it ---- */
// Lower edge at y 1560 of 1920; the map at the left edge, the speed ends at x 930, the stars above it.
const HUD = [
  'body > :not(#game) .hud-radar { position: fixed !important; left: 50px !important; top: auto !important; bottom: 360px !important; width: 240px !important; }',
  'body > :not(#game) .hud-drive { position: fixed !important; right: 150px !important; left: auto !important; top: auto !important; bottom: 360px !important; }',
  'body > :not(#game) .hud-stars { position: fixed !important; right: 150px !important; left: auto !important; top: auto !important; bottom: 480px !important; }',
].join(' ');
export const hud = (shot, more = '') => ({
  ...shot,
  setup: async (g) => {
    await shot.setup(g);
    await g.eval((css) => document.head.appendChild(Object.assign(document.createElement('style'), { id: 'tall-hud', textContent: css })), HUD + more);
  },
  after: async (g) => {
    await g.eval(() => document.getElementById('tall-hud')?.remove());
    await shot.after?.(g);
  },
});

/* ---- the two calm shots: their stage, our camera ---- */
/** Lives in the page: `each` of the shot at a later second, then `then`. */
const later = ({ code, arg, by = 0, pace = 1, then }, t) => {
  if (code) (0, eval)(`(${code})`)(arg, t * pace + by);
  if (then) (0, eval)(`(${then})`)(t * pace + by);
};

/* ---- a lamp of our own that drives with the car: its front faces away from the evening ---- */
/** Lives in the page. `at` = [right, up, ahead] from the car. */
const carried = (at) => {
  const v = window.__qa.player.vehicle, lamp = window.__tallLamp;
  if (!v || !lamp) return;
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), [r, u, f] = at;
  lamp.position.set(v.position.x + c * r - s * f, v.position.y + u, v.position.z - s * r - c * f);
};
export const lit = (shot, at, intensity) => ({
  ...also(shot, { then: `() => (${carried})(${JSON.stringify(at)})` }),
  setup: async (g) => {
    await shot.setup(g);
    await g.eval((i) => (window.__tallLamp = window.__qa.service('lights').add({ position: [0, 0, 0], color: '#ffd2a0', intensity: i, range: 14, when: 'always' })), intensity);
    await g.eval(`(${carried})(${JSON.stringify(at)})`);
  },
  after: async (g) => {
    await g.eval(() => (window.__tallLamp?.remove(), (window.__tallLamp = null)));
    await shot.after?.(g);
  },
});

/** Nobody between him and the camera: a lane is cleared behind him and a little ahead. */
const lane = () => {
  const qa = window.__qa, him = qa.player, people = qa.service('npcs'), s = Math.sin(him.yaw), c = Math.cos(him.yaw);
  for (const who of [...people.all]) {
    const x = who.position.x - him.position.x, z = who.position.z - him.position.z, ahead = -s * x - c * z, right = c * x - s * z;
    if (ahead > -8 && ahead < 5 && Math.abs(right) < 1.5) people.despawn(who);
  }
};

/** Nobody on foot on the motorway of the bridge. */
export const nobody = () => {
  const people = window.__qa.service('npcs');
  for (const who of [...people.all]) people.despawn(who);
};

/** The camera meters darker, so that the sky stands back behind the words; given back after the shot. */
export const dimmed = (shot, bias) => ({
  ...shot,
  setup: async (g) => {
    await shot.setup(g);
    await g.eval((b) => (window.__qa.service('render').meter.bias = b), bias);
  },
  after: async (g) => {
    await g.eval(() => (window.__qa.service('render').meter.bias = 1));
    await shot.after?.(g);
  },
});
/** `each` of `base`, played at `pace` and `by` seconds later, and `then` after it. */
export const also = (base, more) => ({ ...base, each: later, arg: { code: base.each?.toString(), arg: base.arg ?? null, ...more } });

/**
 * At his mouth the glass is moved only until the near side of its rim reaches the lips, so that it stays in the fingers; the shot below
 * takes its middle there, which shows as a gap from close by.
 */
const held = (t) => {
  const him = window.__qa.player.character, model = him.models[0]?.root;
  if (!model) return;
  const head = him.bone('head', { x: 0, y: 0, z: 0 }), Vector = model.position.constructor;
  const lips = new Vector(head.x - Math.sin(him.yaw) * 0.105, head.y - 0.062, head.z - Math.cos(him.yaw) * 0.105).applyMatrix4(model.matrix.clone().invert());
  const w = Math.min(1, Math.max(0, Math.min((t - 0.7) / 0.4, (2.25 - t) / 0.35))), flat = Math.hypot(lips.x, lips.z), pull = (w * Math.max(0, flat - 0.028)) / flat;
  for (const part of model.children) {
    part.position.set(lips.x * pull, -0.02 + w * (Math.min(0, Math.max(-0.045, lips.y - 0.03)) + 0.02), lips.z * pull);
    part.updateMatrix();
  }
};
/** `point(g)` = [e, u, n] the camera is set from: it looks along `bearing` from `far`, `high` above the place `right`, `up` of that point. */
export const close = (base, seconds, point, { bearing, far, high, right = 0, up = 0, fov }, each = {}) => {
  // The keys are written into, not replaced: whoever copies the shot for a wish of their own shares them.
  const shot = { ...also(base, each), seconds, camera: [0, seconds].map((t) => ({ t })) };
  shot.setup = async (g) => {
    await base.setup(g);
    const p = await point(g), a = (bearing * Math.PI) / 180, se = Math.sin(a), sn = Math.cos(a), c = [p[0] + sn * right, p[1] + up, p[2] - se * right];
    shot.camera.forEach((k, i) => {
      const s = (i - 0.5) * 0.08;
      Object.assign(k, { from: [c[0] - se * far + sn * s, c[1] + high, c[2] - sn * far - se * s], look: [c[0] + sn * s * 0.6, c[1], c[2] - se * s * 0.6], fov });
    });
  };
  return shot;
};
export const headOf = (g) => g.eval(() => {
  const p = window.__qa.player.character.bone('head', { x: 0, y: 0, z: 0 }), c = window.__calm;
  return [p.x - c.x, p.y, c.z - p.z];
});
const catOf = (g) => g.eval(() => {
  const p = window.__calm.cat.position, c = window.__calm;
  return [p.x - c.x, p.y, c.z - p.z];
});
const table = (cam, time, bias) => dimmed({ ...close(CALM['tea-table'], 2.4, headOf, cam, { by: 0.4, then: held.toString() }), time }, bias);
const stroke = (cam) => close(CALM['stroke-cat'], 2.2, catOf, cam);

/* ---- the quiet tea: the same place of the camera, a look of its own ---- */
const tea = (bearing, pitch, fov) => {
  const base = SKY.tea;
  const camera = base.camera.map((k) => {
    const a = (bearing * Math.PI) / 180, [e, u, n] = k.from;
    return { t: k.t, from: k.from, look: [e + Math.sin(a) * 20, u + Math.tan((pitch * Math.PI) / 180) * 20, n + Math.cos(a) * 20], fov };
  });
  return { ...base, seconds: 2.4, camera };
};

/* ---- Galata Tower ---- */
const galata = (radius, from, to, up, lookUp, fov) => ({
  ...GALATA['galata-golden'], seconds: 2, camera: orbit({ radius, up: [up, up - 5], lookUp, from, to, seconds: 2, fov }),
});
const mosque = (from, to, look, fov) => [
  turned(WATER['ortakoy-grey'], 2, [from, look, fov], [to, look, fov]),
  turned(WATER['ortakoy-finished'], 2, [from, look, fov], [to, look, fov]),
];
const [grey, done] = mosque([-82, 4.5, -118], [-75, 4.7, -108], [6, 27, 6], 48);

const sunrise = WATER['hook-sunrise'], jump = SKY.jump;
/** The camera falls with him, above and a little behind, and looks steeply down past him at the roofs. Where he is: `leap` of sky.mjs. */
const leap = () => {
  const { bearing, y, push, up, fall, lead } = jump.arg, b = (bearing * Math.PI) / 180;
  const out = (r, u) => [Math.sin(b) * r, u, Math.cos(b) * r];
  const camera = [0, 0.5, 1, 1.5, 2].map((t) => {
    const k = t + lead, r = 9.4 + push * k, h = y + up * k - fall * k * k;
    return { t, from: out(r - 2.1, h + 5.2), look: out(0.5, 0.2), fov: 62 };
  });
  return { ...jump, seconds: 2, camera };
};
const ride = DRIVE['ride-laptop'], tower = WATER['maidens-tower'];

export const SHOTS = {
  'tall-galata': galata(112, 235, 268, 100, 73, 62),
  'tall-ortakoy-grey': grey,
  'tall-ortakoy': done,
  'tall-sunrise': turned(sunrise, 2, [[-720, 4, -70], [-190, 100, 345], 62], [[-668, 6, -26], [-190, 100, 345], 64]),
  'tall-run': hud(also(turned(STREETS.run, 2, [[0.35, 2.4, -3.4], [0.05, 0.75, 4], 70], [[0.25, 2.3, -3.1], [0.05, 0.75, 4], 70]), { then: lane.toString() })),
  'tall-drift': hud(lit(turned(DRIVE.drift, 2, [before(29, 9.6, 2, 2.2), [0, 0.9, 0], 50], [before(29, 7.8, 1.2, 1.9), [0, 0.9, 0], 50], { follow: 'vehicle', watch: null, turn: false }), [1.5, 2.6, 5], 90)),
  'tall-rush': hud(turned(DRIVE.rush, 2, [[-1.5, 0.8, 6.3], [0.1, 0.55, -5], 62], [[-1.1, 0.7, 5.5], [0.1, 0.55, -5], 62])),
  'tall-chase': hud(lit(turned(DRIVE.chase, 2, [[-3, 2.9, 8.2], [1.1, 0, -3], 52], [[-2.5, 2.6, 7.2], [0.95, 0, -3], 52]), [-2.2, 3, 3.5], 140)),
  'tall-chase-air': hud(also(turned(DRIVE['chase-air'], 2, [[-1.5, 12, -22], [0, -4, 22], 56], [[-0.5, 10, -19], [0, -4, 22], 56]), { then: nobody.toString() })),
  'tall-heli': turned(SKY['heli-levent'], 2, [[15, -3, -13], [0, 5, 0], 57], [[10, -2, -16], [0, 5, 0], 57]),
  'tall-stunt': turned(SKY.stunt, 2, [[-7, 4, -10], [1, 0.5, 1], 66], [[-7, 3, -8], [1, 0.5, 1], 66]),
  'tall-jump': leap(),
  'tall-carpet': turned(SKY.carpet, 2, [[3, 1.4, -8], [0, 1.9, 0], 58], [[4.5, 1.2, -6.5], [0, 1.7, 0], 58]),
  // A later hour and a darker meter: the words must stand out against the sky.
  'tall-table': table({ bearing: 262, far: 1.95, high: 0.4, up: -0.1, right: -0.06, fov: 44 }, 20, 0.65),
  'tall-stroke': stroke({ bearing: 178, far: 2.2, high: 0.55, up: 0.55, fov: 42 }),
  // Looking a little up: his head stays under the words.
  'tall-tea': tea(301, 4.5, 56),
  'tall-ride': hud(also({ ...turned(ride, 5.8, [[0.4, 2.6, -6.6], [0, -0.6, 6], 60], [[0, 2.7, -6.8], [0, -0.6, 6], 60]), lag: 0.15 }, { pace: 0.86 }),
    // A kiss of two cars in the traffic lights one star of five: on this quiet drive it says nothing.
    ' body > :not(#game) .hud-stars { display: none !important; }'),
  'tall-tower': turned(tower, 7.4, [[160, 3, 30], [-20, 45, 0], 56], [[153, 3.1, 50], [-20, 45, 0], 56]),
};
