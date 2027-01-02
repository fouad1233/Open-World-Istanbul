/**
 * Four upright shots: a jam on the Bosphorus Bridge, the motorbike between its lanes, the flight under the canopy and the bite into a simit.
 * The words stand between y 280 and 680, the hero of a shot below them.
 */
import { SHOTS as CALM } from './calm.mjs';
import { people, play, TO_ASIA, TO_EUROPE } from './drive.mjs';
import { SHOTS as SKY } from './sky.mjs';
import { also, close, dimmed, headOf, hud, lit, nobody, turned } from './tall.mjs';

const move = (seconds, a, b) => [{ t: 0, from: a[0], look: a[1], fov: a[2] }, { t: seconds, from: b[0], look: b[1], fov: b[2] }];

/* ---- the jam towards the European tower ---- */
/** Metres along `TO_EUROPE`; its European tower stands at about 1115. */
const SAMPLE = 'egeli-sedan taxi clia-hatch dolmus taxi focal-hatch kompakt-suv merkur-s panel-van atmaca-wagon transit-van haci-124'.split(' ');
const LENGTH = { taxi: 4.53, dolmus: 5.65, 'minibus-blue': 6.9, 'city-bus': 12, 'semi-truck': 16.4, 'dump-truck': 8.2, 'panel-van': 4.16, 'transit-van': 5.53, 'egeli-sedan': 4.53, 'clia-hatch': 4.06, 'focal-hatch': 4.36, 'atmaca-wagon': 4.26, 'merkur-s': 5.29, 'kompakt-suv': 4.34, 'haci-124': 4.03 };
/** The wide ones stay in the far lane, away from the camera and the motorbike. */
const HEAVY = { 1: 'city-bus', 4: 'semi-truck', 7: 'minibus-blue', 10: 'dump-truck' };
/** One lane at `u` metres right of the line, bumper to bumper from `from` on, `v` metres a second. */
const queue = (u, from, n, v, first) => {
  let s = from;
  return Array.from({ length: n }, (_, i) => {
    const id = (u < 0 && HEAVY[i]) || SAMPLE[(i * 5 + first) % SAMPLE.length];
    s += (LENGTH[id] ?? 4.5) / 2;
    const car = { id, line: 'a', s, v, u, brake: [[0, (i + first) % 3 ? 1 : 0], [0.9 + (i % 4) * 0.4, 1]] };
    s += (LENGTH[id] ?? 4.5) / 2 + 1.5 + ((i * 7 + first) % 10) / 10;
    return car;
  });
};
const jam = (s0) => [...queue(0, s0 - 8, 16, 0.9, 0), ...queue(-3.6, s0 - 14, 12, 0.6, 3), ...queue(3.6, s0 - 3, 15, 0.7, 7)];
/** The other way runs freely; its metres count from the European end. */
const oncoming = (s0) => people('b', 9, 815 - s0, 27, 17, [0, 3.3, -3.3], 2);
const road = (cars, extra, seconds, camera) => {
  const shot = play({ lines: { a: TO_EUROPE, b: TO_ASIA }, cars: [...cars, ...extra] });
  return { ...also(shot, { then: nobody.toString() }), at: [41.0462, 29.0335], time: 20, weather: 'few-clouds', seconds, camera, follow: 'vehicle' };
};
/** The player sits unseen in the first car of the middle lane; the camera glides over the gap to its right. */
const traffic = (s0, from, to, look, fov) => {
  const cars = jam(s0), own = cars.findIndex((c) => c.s >= s0);
  cars.unshift(...cars.splice(own, 1));
  return dimmed({ ...road(cars, oncoming(s0), 3.2, move(3.2, [from, look, fov], [to, look, fov])), hud: false, player: false }, 1.65);
};
const weave = (s0, from, to, fov) => {
  const bike = { id: 'superbike', line: 'a', s: s0, v: 20, u: [[0, 1.8], [0.9, 1.7], [1.8, 1.85]], lean: 0.6, color: '#c4161c' };
  const camera = move(1.8, [from, [0, 0.95, 8], fov], [to, [0, 0.95, 8], fov]);
  const shot = hud({ ...road([bike, ...jam(s0)], oncoming(s0), 1.8, camera), hud: true, lag: 0.2, preroll: 0.5 });
  // His back is against the evening sky, so a lamp drives with him; it hangs behind the camera, else its own glow stands in the sky.
  return dimmed(lit(shot, [-0.4, 2.7, -4.6], 60), 0.95);
};

/* ---- under the canopy ---- */
/** Lives in the page, after the glide: `high` metres higher and `on` metres nearer to the bridge, which lies at bearing 28. */
const nearer = ([high, on]) => {
  const p = window.__qa.player.position;
  p.x += on * 0.47;
  p.y += high;
  p.z -= on * 0.88;
};
const canopy = (place, a, b) => dimmed(also(turned(SKY.parachute, 1.9, a, b), { then: `() => (${nearer})(${JSON.stringify(place)})` }), 1.7);

/* ---- the bite ---- */
/** The camera of `close` with a push towards him over the shot. */
const simit = (cam, time, bias) => {
  const shot = close(CALM['simit-bite'], 2.2, headOf, cam, { by: 0.3 }), setup = shot.setup;
  shot.setup = async (g) => {
    await setup(g);
    const [a, b] = shot.camera;
    b.from = b.from.map((v, i) => v + (b.look[i] - v) * 0.12);
    a.from = a.from.map((v, i) => v - (a.look[i] - v) * 0.03);
  };
  // The evening water is behind him: a late hour and a darker meter keep it from glaring.
  return dimmed({ ...shot, time }, bias);
};

export const SHOTS = {
  'tall-jam': traffic(780, [1.8, 5.2, 2], [1.8, 4.6, 17], [0.4, 1.6, 60], 58),
  'tall-weave': weave(775, [0.15, 1.55, -3.5], [0.1, 1.45, -3], 70),
  'tall-parachute': canopy([60, 330], [[1.4, 5.6, -14], [0.5, 0.9, 4], 68], [[0.3, 4.2, -10.5], [0.2, 0.5, 4], 68]),
  'tall-simit': simit({ bearing: 297, far: 1.45, high: 0.12, up: -0.07, fov: 46 }, 20.2, 0.75),
};
