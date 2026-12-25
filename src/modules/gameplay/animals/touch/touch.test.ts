/** The palm on the fur, over whole strokes, on real ground and from every side. Distances are taken from the triangles of the posed mesh. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@contracts';
import { COLS } from '@kit/animal/live/live-beast.ts';
import { ClipLibrary, REFERENCE_RIG } from '@kit/person/motion/index.ts';
import { Rehearsal, type Setup } from '../dev/rehearsal.ts';
import { GESTURES } from './gestures.ts';

const library = new ClipLibrary(REFERENCE_RIG);
const DT = 1 / 20;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Closest point of a triangle (Ericson). */
function closest(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap), at = (o: Vec3, d: Vec3, t: number): Vec3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(a, ab, d1 / (d1 - d3));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return at(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  const k = 1 / (va + vb + vc);
  return at(at(a, ab, vb * k), ac, vc * k);
}

/** Signed distance from the trunk: negative inside. */
function distance(p: Vec3, skin: Float32Array): number {
  let best = Infinity, sign = 1;
  const rows = skin.length / 3 / COLS, v = (i: number): Vec3 => [skin[i * 3]!, skin[i * 3 + 1]!, skin[i * 3 + 2]!];
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < COLS - 1; c++) {
    const a = v(r * COLS + c);
    if (Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) > Math.abs(best) + 0.12) continue;
    const b = v(r * COLS + c + 1), d = v((r + 1) * COLS + c), e = v((r + 1) * COLS + c + 1);
    for (const [x, y, z] of [[a, b, d], [b, e, d]] as const) {
      const q = closest(p, x, y, z), l = Math.hypot(...sub(p, q));
      if (l < best - 1e-9) {
        best = l;
        sign = dot(sub(p, q), cross(sub(y, x), sub(z, x))) >= 0 ? 1 : -1;
      }
    }
  }
  return best * sign;
}

interface Result { frames: number; far: number; deep: number; finger: number; where: string }

function run(setup: Setup, seconds = 16): Result {
  const r = new Rehearsal(REFERENCE_RIG, library, { ...setup }), out: Result = { frames: 0, far: 0, deep: 0, finger: 0, where: '' };
  for (let t = 0; t < seconds; t += DT) {
    r.session.goOn();
    r.step(DT);
    const { session: s } = r;
    if (!s.touching) continue;
    out.frames++;
    const palms = [[0.082, 0.026, 0], [0.06, 0.024, 0.02], [0.105, 0.024, -0.02]] as const, tips = s.stroker.right.tips;
    if (tips < 0.3) {
      const d = distance(r.hand('r'), s.live.skin);
      if (Math.abs(d) > out.far) {
        out.far = Math.abs(d);
        out.where = `${s.gesture!.id} ${s.posture} t=${t.toFixed(1)} ${d.toFixed(3)} miss ${s.stroker.miss.toFixed(3)} pushed ${s.stroker.pushed.toFixed(3)} s=${s.at.s.toFixed(1)}`;
      }
    }
    for (const p of palms) out.deep = Math.min(out.deep, distance(r.hand('r', ...p), s.live.skin));
    // Fingers lie around the body; when they scratch, one of them is on the fur.
    const fingers = Math.min(...([[0.03, 0.045], [0.058, 0.066], [0.02, 0.062]] as const).map(([a, d]) => distance(r.hand('r', a, d, 0, true), s.live.skin)));
    out.deep = Math.min(out.deep, fingers);
    if (tips >= 0.3) out.finger = Math.max(out.finger, fingers);
  }
  return out;
}

/** Metres. The palm may press the fur a little where the body is hollow; the skin lies at least two centimetres below it. */
const CLOSE = 0.015, PRESSED = -0.007;
const say = (setup: Setup, o: Result): string => `${JSON.stringify({ ...setup, ground: setup.ground ? 'slope' : 'flat' })}: ${o.where} deepest ${o.deep.toFixed(4)}`;

describe('the hand on the fur', () => {
  for (const [kind, scale] of [['cat', 0.9], ['cat', 1.12], ['dog', 0.85], ['dog', 1.1]] as const) {
    it(`strokes a ${kind} of size ${scale} from head to tail from eight sides`, () => {
      for (let i = 0; i < 8; i++) {
        const setup: Setup = { kind, scale, only: 'long', yaw: (i * Math.PI) / 4, from: { x: 1.3, z: 0.2 }, seed: i + 1 }, o = run(setup, 6);
        expect(o.frames, say(setup, o)).toBeGreaterThan(30);
        expect(o.far, say(setup, o)).toBeLessThan(CLOSE);
        expect(o.deep, say(setup, o)).toBeGreaterThan(PRESSED);
      }
    }, 60_000);

    it(`strokes a ${kind} of size ${scale} on a street that climbs 15 degrees`, () => {
      for (let i = 0; i < 4; i++) {
        const setup: Setup = { kind, scale, only: 'long', yaw: (i * Math.PI) / 2 + 0.3, from: { x: -1.2, z: 0.6 }, seed: i + 5, ground: (_x, z) => z * Math.tan(0.26) }, o = run(setup, 6);
        expect(o.frames, say(setup, o)).toBeGreaterThan(30);
        expect(o.far, say(setup, o)).toBeLessThan(CLOSE);
        expect(o.deep, say(setup, o)).toBeGreaterThan(PRESSED);
      }
    }, 60_000);
  }

  for (const g of GESTURES.filter((x) => !x.at && x.id !== 'long')) {
    it(`touches with "${g.id}" of the ${g.who}`, () => {
      for (const x of [1.3, -1.3]) {
        const setup: Setup = { kind: g.who, only: g.id, posture: g.postures[0], from: { x, z: 0.2 } }, o = run(setup, 6);
        expect(o.frames, say(setup, o)).toBeGreaterThan(20);
        expect(o.far, say(setup, o)).toBeLessThan(0.02);
        expect(o.finger, `${say(setup, o)} fingertips ${o.finger}`).toBeLessThan(0.012);
        expect(o.deep, say(setup, o)).toBeGreaterThan(PRESSED);
      }
    }, 30_000);
  }
});

describe('a meeting', () => {
  it('goes on with the key, ends softly and leaves both standing where they were', () => {
    const r = new Rehearsal(REFERENCE_RIG, library, { kind: 'cat', trust: 0.9, seed: 4 }), phases: string[] = [], { session: s } = r;
    let last = { ...s.person }, fastest = 0, wrist = r.hand('r'), snatch = 0;
    for (let t = 0; t < 60 && s.phase !== 'done'; t += DT) {
      if (t < 12) s.goOn();
      r.step(DT);
      if (phases.at(-1) !== s.phase) phases.push(s.phase);
      fastest = Math.max(fastest, Math.hypot(s.person.x - last.x, s.person.z - last.z) / DT);
      last = { ...s.person };
      const now = r.hand('r');
      snatch = Math.max(snatch, Math.hypot(...sub(now, wrist)) / DT);
      wrist = now;
    }
    expect(phases).toEqual(['down', 'sniff', 'love', 'up', 'done']);
    expect(fastest, 'the person does not jump').toBeLessThan(1.6);
    expect(snatch, 'fastest movement of the hand, m/s').toBeLessThan(4.5);
    expect(s.weight, 'the animal is back in its own clips').toBe(0);
    expect(s.stroker.weight).toBe(0);
  });

  it('kneels beside the animal, not in front of its nose', () => {
    for (const [x, z] of [[0, -1.4], [0.2, 1.4], [1.3, 0], [-0.9, -0.9]] as const) {
      const r = new Rehearsal(REFERENCE_RIG, library, { kind: 'dog', clip: 'sit', from: { x, z } });
      while (r.session.phase === 'meet') r.step(DT);
      expect(Math.abs(r.session.person.x), `from ${x}, ${z}`).toBeGreaterThan(0.45);
    }
  });

  it('stands before a wall with a cat on it and bends only as far as it must', () => {
    const r = new Rehearsal(REFERENCE_RIG, library, { kind: 'cat', clip: 'sit', perch: 0.95, from: { x: 1, z: 0 }, only: 'long' });
    let seen = 0;
    for (let t = 0; t < 6; t += DT) {
      r.session.goOn();
      r.step(DT);
      if (!r.session.touching) continue;
      seen++;
      expect(Math.abs(distance(r.hand('r'), r.session.live.skin))).toBeLessThan(0.03);
    }
    expect(r.session.clip).toBe('pet.bend');
    expect(seen).toBeGreaterThan(20);
  });
});
