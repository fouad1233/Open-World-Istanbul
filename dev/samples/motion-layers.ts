/**
 * Contact sheet of everything that happens on top of clips: stairs, slopes, looking, leaning, aiming, wheels, blows.
 *
 *   node --no-warnings dev/samples/motion-layers.ts [/tmp/layers.png]
 */
import {
  aimTorso, Animator, ClipLibrary, Footing, Gaze, lean, reachHand, readPose, Recoil, REFERENCE_RIG as RIG, type ClipId, type GroundAt, type Pose,
} from '../../src/kit/person/motion/index.ts';
import { Canvas3, type Stick } from './motion-figure.ts';
import { savePng } from './motion-png.ts';

const N = 10, ZOOM = 110, CW = 150, CH = 235, DT = 1 / 60;
const library = new ClipLibrary(RIG);

interface Row {
  turn: number;
  /** Seconds between two pictures. */
  every: number;
  setup(a: Animator): void;
  frame(a: Animator, pose: Pose, t: number): Stick[];
}

const grey = [120, 130, 110] as const, red = [200, 60, 50] as const;
const row = (turn: number, every: number, setup: Row['setup'], frame: Row['frame']): Row => ({ turn, every, setup, frame });

const stairs = (direction: 1 | -1): Row => {
  const rise = 0.16, run = 0.3, speed = 0.9, feet = new Footing();
  // Steps run past under the walker, whose origin rides on the slope of the stairs.
  const height = (z: number, t: number): number => {
    const s = speed * t - z;
    return direction * (Math.floor(s / run) + (direction > 0 ? 1 : 0)) * rise - (direction * speed * t * rise) / run - (direction > 0 ? rise / 2 : -rise / 2);
  };
  return row(90, 0.16, (a) => {
    a.stride.speed = speed;
  }, (_, pose, t) => {
    const ground: GroundAt = (_x, z, out) => (Object.assign(out, { y: height(z, t), nx: 0, ny: 1, nz: 0 }), true);
    feet.update(pose, RIG, DT, ground);
    const edges: Stick[] = [];
    for (let z = -0.6; z < 0.6; z += 0.02) edges.push([[-0.25, height(z, t), z], [-0.25, height(z + 0.02, t), z + 0.02], 0.006, grey]);
    return edges;
  });
};
const slope = (turn: number, nx: number, nz: number): Row => {
  const feet = new Footing(), ny = Math.sqrt(1 - nx * nx - nz * nz), y = (x: number, z: number): number => -(nx * x + nz * z) / ny;
  return row(turn, 0.3, () => {}, (_, pose) => {
    feet.update(pose, RIG, DT, (x, z, out) => (Object.assign(out, { y: y(x, z), nx, ny, nz }), true));
    return [[[-0.5, y(-0.5, 0), 0], [0.5, y(0.5, 0), 0], 0.006, grey], [[0, y(0, -0.5), -0.5], [0, y(0, 0.5), 0.5], 0.006, grey]];
  });
};
const look = (turn: number): Row => {
  const gaze = new Gaze();
  return row(turn, 0.35, (a) => a.play('sit'), (_, pose, t) => {
    const a = Math.sin(t * 1.8) * 1.6, p = { x: Math.sin(a) * 1.0, y: 1.3 + 0.6 * Math.sin(t * 1.1), z: -Math.cos(a) * 1.0 };
    gaze.target = p;
    gaze.update(pose, RIG, DT);
    return [[[p.x, p.y, p.z], [p.x, p.y + 0.01, p.z], 0.05, red]];
  });
};
const aiming = (clip: ClipId, legs: number): Row => row(90, 0.25, (a) => {
  a.stride.speed = legs;
  a.playUpper(clip);
}, (_, pose, t) => {
  aimTorso(pose, RIG, 0.5 * Math.sin(t * 1.3), 0.8 * Math.sin(t * 2.6));
  return [];
});
const busWheel = (turn: number): Row => row(turn, 0.25, (a) => a.play('sit-drive'), (_, pose, t) => {
  const steer = 0.9 * Math.sin(t * 2.4), radius = 0.23, c = [0, 0.74, -0.42] as const, tilt = 0.95;
  const rim = (a: number): [number, number, number] => [Math.cos(a) * radius, c[1] + Math.sin(a) * radius * Math.cos(tilt), c[2] - Math.sin(a) * radius * Math.sin(tilt)];
  readPose(pose, RIG);
  for (const [side, at] of [['r', 0.35], ['l', Math.PI - 0.35]] as const) {
    const a = at + steer * 0.6, p = rim(a), q = rim(a + (side === 'r' ? 0.1 : -0.1)), axis = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    reachHand(pose, RIG, side, p[0], p[1], p[2], 1, axis, [c[0] - p[0], c[1] - p[1] - 0.05, c[2] - p[2]]);
  }
  return Array.from({ length: 24 }, (_u, i): Stick => [rim((i / 12) * Math.PI), rim(((i + 1) / 12) * Math.PI), 0.012, grey]);
});
const blows = (turn: number): Row => {
  const recoil = new Recoil();
  let hits = 0;
  return row(turn, 0.09, (a) => a.play('guard'), (_, pose, t) => {
    if (hits === 0 && t > 0.36) recoil.hit(0, 1, 1), hits++;
    if (hits === 1 && t > 0.75) recoil.hit(1, 0.2, 1, 0.5), hits++;
    recoil.update(pose, DT);
    return [];
  });
};

const rows: Row[] = [
  stairs(1), stairs(-1), slope(90, 0, 0.3), slope(0, 0.3, 0), look(0), look(90),
  row(0, 0.12, (a) => void (a.stride.speed = 4.5), (_, pose) => (lean(pose, RIG, 0.2, 0.06), [])),
  aiming('aim', 1.2), aiming('aim.long', 0), busWheel(90), busWheel(30), blows(90), blows(0),
  // From standing to a sprint and back, a wave on the way.
  row(90, 0.42, (a) => a.playUpper('wave'), (a, _, t) => (a.stride.speed = 7 * Math.sin(Math.min(t, 4.2) * 0.75), [])),
];
const canvas = new Canvas3(CW * N, CH * rows.length);
canvas.clear();
rows.forEach((r, i) => {
  const a = new Animator(library, RIG);
  r.setup(a);
  let shot = 0, frame = 0;
  while (shot < N) {
    const t = frame++ * DT;
    a.update(DT);
    const things = r.frame(a, a.pose, t);
    if (t < shot * r.every + 0.3) continue;
    const view = { x: CW * (shot + 0.5), y: CH * (i + 1) - ZOOM * 0.25, zoom: ZOOM, turn: r.turn };
    for (const [p, q, radius, color] of things) canvas.stick(view, p, q, radius, radius, color ?? grey);
    canvas.figure(view, a.pose);
    shot++;
  }
});
savePng(process.argv[2] ?? 'shots/motion-layers.png', canvas);
