/** What runs every frame: mixing, the animator, live corrections, the crowd table, and what it costs. */
import { describe, expect, it } from 'vitest';
import {
  Animator, aimTorso, B, bakeCrowd, blendPose, ClipLibrary, createPose, crowdRow, CROWD_WIDTH, Footing, Gaze, lean, mirrorPose, reachHand, readPose, Recoil,
  REFERENCE_RIG as RIG, ROOT, sampleClip, solveSkeleton, GRIP, type Foot, type Pose,
} from './index.ts';
import { checkLimits } from './limits.ts';
import { solePoints } from './measure.ts';
import { DEG, qAngle, qRotate } from './quat.ts';

const library = new ClipLibrary(RIG), P = new Float64Array(78), W = new Float64Array(104), v = new Float64Array(3), DT = 1 / 60;
const turnBetween = (a: Pose, b: Pose): number => {
  let worst = 0;
  for (let i = 0; i < ROOT; i += 4) worst = Math.max(worst, qAngle(a, i, b, i) / DEG);
  return worst;
};
const forward = (pose: Pose, bone: number): { yaw: number; pitch: number } => {
  solveSkeleton(pose, RIG, P, W);
  qRotate(v, 0, W, bone * 4, 0, 0, -1);
  return { yaw: Math.atan2(-v[0]!, -v[2]!) / DEG, pitch: Math.asin(v[1]!) / DEG };
};

describe('animator', () => {
  it('never jumps, whatever is played when', () => {
    const a = new Animator(library, RIG), last = createPose();
    const script: Array<() => void> = [
      () => a.play('talk'), () => a.play('wave'), () => a.playUpper('phone'), () => (a.stride.speed = 1.4), () => a.release(), () => a.playUpper('aim'),
      () => a.playUpper('shoot'), () => a.releaseUpper(), () => a.play('sit'), () => a.play('hit'), () => (a.stride.speed = 5), () => a.release(),
    ];
    last.set(a.pose);
    let worst = 0;
    for (let i = 0; i < 1200; i++) {
      if (i % 40 === 20) script[((i / 40) | 0) % script.length]!();
      a.update(DT);
      worst = Math.max(worst, turnBetween(a.pose, last));
      last.set(a.pose);
    }
    // A sprinting knee turns 13 degrees a frame, recoil and a soft change of 0.2 s add to that.
    expect(worst).toBeLessThan(26);
  });

  it('steps at the pace of the ground', () => {
    const a = new Animator(library, RIG), feet: Foot[] = [], walk = library.get('walk');
    a.stride.speed = walk.speed;
    a.onStep = (foot) => feet.push(foot);
    for (let i = 0; i < 600; i++) a.update(DT);
    expect(feet.length).toBeCloseTo((10 * walk.speed * 2) / walk.stride, -0.5);
    feet.forEach((foot, i) => i && expect(foot).not.toBe(feet[i - 1]));
  });

  it('returns to standing after a gesture and holds the last pose of a death', () => {
    const a = new Animator(library, RIG), marks: string[] = [];
    a.onMark = (name) => marks.push(name);
    a.play('punch');
    for (let i = 0; i < 60; i++) a.update(DT);
    expect(marks).toEqual(['strike']);
    expect(a.playing).toBe('guard');
    a.play('pickup');
    for (let i = 0; i < 150; i++) a.update(DT);
    expect(a.playing).toBeNull();
    a.play('die');
    for (let i = 0; i < 200; i++) a.update(DT);
    expect(a.playing).toBe('die');
    expect(a.finished).toBe(true);
  });

  it('leaves the legs alone when only the upper body plays', () => {
    const a = new Animator(library, RIG), b = new Animator(library, RIG);
    a.stride.speed = b.stride.speed = 1.3;
    a.playUpper('phone');
    for (let i = 0; i < 90; i++) a.update(DT), b.update(DT);
    for (let i = B['thigh.l'] * 4; i < ROOT; i++) expect(a.pose[i]).toBeCloseTo(b.pose[i]!, 6);
    expect(qAngle(a.pose, B['upperarm.r'] * 4, b.pose, B['upperarm.r'] * 4) / DEG).toBeGreaterThan(20);
  });
});

describe('live corrections', () => {
  const idle = createPose();
  sampleClip(idle, library.get('idle'), 0);

  it('looks at a target and gives up behind the back', () => {
    for (const [x, y, z, yaw] of [[-1, 1.63, -1, 45], [1, 1.63, -0.3, -73], [0.4, 2.2, -1, -21.8]] as const) {
      const gaze = new Gaze(), pose = createPose();
      gaze.target = { x, y, z };
      for (let i = 0; i < 240; i++) pose.set(idle), gaze.update(pose, RIG, DT);
      expect(Math.abs(forward(pose, B.head).yaw - yaw)).toBeLessThan(5);
      expect(checkLimits(pose)).toBe(0);
    }
    const gaze = new Gaze(), pose = createPose();
    gaze.target = { x: 0.1, y: 1.6, z: 2 };
    for (let i = 0; i < 240; i++) pose.set(idle), gaze.update(pose, RIG, DT);
    expect(turnBetween(pose, idle)).toBeLessThan(0.01);
  });

  it('aims up and to the side with the whole upper body', () => {
    const pose = createPose();
    sampleClip(pose, library.get('aim'), 0);
    // The barrel lies along the fingers.
    const barrel = (): { yaw: number; pitch: number } => {
      solveSkeleton(pose, RIG, P, W);
      qRotate(v, 0, W, B['hand.r'] * 4, 0, -1, 0);
      return { yaw: Math.atan2(-v[0]!, -v[2]!) / DEG, pitch: Math.asin(v[1]!) / DEG };
    };
    const before = barrel();
    aimTorso(pose, RIG, 0.4, 0.5);
    const after = barrel();
    expect(Math.abs(after.pitch - before.pitch - 0.5 / DEG)).toBeLessThan(2.5);
    expect(Math.abs(after.yaw - before.yaw - 0.4 / DEG)).toBeLessThan(6);
  });

  it('puts both soles on stairs and slopes', () => {
    const grounds = [(x: number) => (x > 0 ? 0.16 : 0), (x: number) => 0.25 * x] as const, points = new Float64Array(9);
    grounds.forEach((height, n) => {
      const feet = new Footing(), pose = createPose(), nx = n ? -0.25 / Math.hypot(1, 0.25) : 0;
      for (let i = 0; i < 180; i++) {
        pose.set(idle);
        feet.update(pose, RIG, DT, (x, _z, out) => (Object.assign(out, { y: height(x), nx, ny: Math.sqrt(1 - nx * nx), nz: 0 }), true));
      }
      for (const side of ['l', 'r'] as const) {
        solePoints(points, pose, RIG, side);
        for (let p = 0; p < 9; p += 3) expect(Math.abs(points[p + 1]! - height(points[p]!)), `${side} ${p}`).toBeLessThan(0.012);
      }
    });
  });

  it('brings a hand to a wheel within the range of the wrist', () => {
    const pose = createPose();
    sampleClip(pose, library.get('sit-drive'), 0);
    readPose(pose, RIG);
    const goal = [0.2, 0.78, -0.42] as const;
    expect(reachHand(pose, RIG, 'r', ...goal)).toBeLessThan(0.001);
    solveSkeleton(pose, RIG, P, W);
    const h = B['hand.r'];
    qRotate(v, 0, W, h * 4, -GRIP.palm, -GRIP.along, -GRIP.thumb);
    for (let i = 0; i < 3; i++) expect(P[h * 3 + i]! + v[i]!).toBeCloseTo(goal[i]!, 2);
    expect(checkLimits(pose)).toBeLessThan(0.5);
  });

  it('leans with flat soles and swings back after a blow', () => {
    const pose = createPose(), foot = B['foot.l'];
    pose.set(idle);
    const before = forward(pose, foot);
    lean(pose, RIG, 0.15, 0.05);
    expect(forward(pose, foot).pitch).toBeCloseTo(before.pitch, 3);
    const recoil = new Recoil();
    recoil.hit(0, 1, 1);
    let most = 0;
    for (let i = 0; i < 90; i++) {
      pose.set(idle);
      recoil.update(pose, DT);
      most = Math.max(most, turnBetween(pose, idle));
    }
    expect(most).toBeGreaterThan(6);
    expect(turnBetween(pose, idle)).toBeLessThan(0.3);
  });

  it('mirrors left and right', () => {
    const once = createPose(), twice = createPose();
    mirrorPose(once, idle);
    mirrorPose(twice, once);
    for (let i = 0; i < idle.length; i++) expect(twice[i]).toBeCloseTo(idle[i]!, 6);
  });
});

describe('crowd table', () => {
  it('holds the same matrices as the skeleton', () => {
    const inverseBind = new Float32Array(26 * 16);
    for (let b = 0; b < 26; b++) for (let i = 0; i < 4; i++) {
      inverseBind[b * 16 + i * 5] = 1;
      if (i < 3) inverseBind[b * 16 + 12 + i] = -RIG.joints[b * 3 + i]!;
    }
    const walk = library.get('walk'), table = bakeCrowd([library.get('idle'), walk], RIG, inverseBind, 16), entry = table.clips.walk!;
    expect(table.data.length).toBe(table.rows * CROWD_WIDTH * 4);
    expect(crowdRow(entry, walk.seconds * 1.5)).toBeCloseTo(entry.row + entry.frames / 2, 5);
    const pose = createPose(), row = 5;
    sampleClip(pose, walk, row / entry.frames);
    solveSkeleton(pose, RIG, P, W);
    // A point of the standing body near the left hand, carried by the matrix and by the bone.
    const bone = B['hand.l'], j = bone * 3, x = RIG.joints[j]! + 0.02, y = RIG.joints[j + 1]! - 0.05, z = RIG.joints[j + 2]!;
    qRotate(v, 0, W, bone * 4, 0.02, -0.05, 0);
    for (let r = 0; r < 3; r++) {
      const i = ((entry.row + row) * CROWD_WIDTH + bone * 3 + r) * 4, m = table.data;
      expect(m[i]! * x + m[i + 1]! * y + m[i + 2]! * z + m[i + 3]!).toBeCloseTo(P[j + r]! + v[r]!, 5);
    }
  });
});

it('samples and mixes 100 poses in under 0.3 ms', () => {
  const walk = library.get('walk'), run = library.get('run'), a = createPose(), b = createPose();
  let best = Infinity;
  for (let round = 0; round < 400; round++) {
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      sampleClip(a, walk, i * 0.013 + round * 0.1);
      sampleClip(b, run, i * 0.013 + round * 0.1);
      blendPose(a, b, 0.4);
    }
    best = Math.min(best, performance.now() - start);
  }
  expect(best).toBeLessThan(0.3);
});
