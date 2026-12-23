/** What human joints can do. Tests hold every clip against this table; live IK uses the same numbers for head and chest. */
import { BONES, type BoneName } from '../skeleton.ts';
import type { Pose } from './pose.ts';
import { DEG, limbAngles, qBetween, qLocal, qRotate, trunkAngles, type Floats } from './quat.ts';

type Range = readonly [min: number, max: number];

/** Degrees. Signs as in `controls.ts`; `twist` is the half that a bone carries. */
export const LIMITS = {
  thigh: { raise: [-32, 138], out: [-38, 68], turn: [-48, 72] },
  shin: { knee: [-1, 158], off: [-2, 2] },
  foot: { raise: [-58, 45], tilt: [-32, 32], turn: [-38, 38] },
  toes: { raise: [-36, 74] },
  upperarm: { up: [0, 172], behind: [-1, 64], across: [-1, 62], twist: [-100, 105] },
  forearm: { elbow: [-1, 154], twist: [-50, 50] },
  hand: { twist: [-50, 50], cock: [-40, 32], bend: [-76, 84] },
  fingers: { curl: [-12, 100] },
  shoulder: { reach: [-26, 34], shrug: [-14, 46] },
  trunk: { turn: [-34, 34], bend: [-24, 48], side: [-25, 25] },
  head: { turn: [-48, 48], nod: [-38, 44], tilt: [-27, 27] },
  jaw: { open: [-1, 30] },
} as const satisfies Record<string, Record<string, Range>>;

// A degree inside the range, as frames are interpolated.
const TURN = (LIMITS.forearm.twist[1] + LIMITS.hand.twist[1] - 2) * DEG;
const COCK = [(LIMITS.hand.cock[0] + 1) * DEG, (LIMITS.hand.cock[1] - 1) * DEG] as const;
const BEND = [(LIMITS.hand.bend[0] + 1) * DEG, (LIMITS.hand.bend[1] - 1) * DEG] as const;
const clamp = (x: number, min: number, max: number): number => (x < min ? min : x > max ? max : x);

/** Turn the last `wristAngles` would have liked, for its next `before`. */
export const wrist = { turn: 0 };
const swing = new Float64Array(4);

/**
 * Splits the rotation of a hand seen from a forearm that only bends: out = turn about the forearm (shared half and half
 * by both bones), cock, bend in radians, held inside the range. False = the hand could not have the wanted rotation.
 * `before` = the turn wanted a moment ago: a palm that is turned past its limit stays at that limit instead of
 * flipping to the other one.
 *
 * First the turn, then the swing of the fingers away from the forearm, cut at an ellipse: angles taken one by one would
 * jump when the fingers point far beyond the range.
 */
export function wristAngles(out: Floats, q: Floats, qi: number, side: 1 | -1, before = 0): boolean {
  const x = q[qi]!, y = q[qi + 1]!, z = q[qi + 2]!, w = q[qi + 3]!, n = Math.hypot(y, w);
  let turn = n < 1e-6 ? before : 2 * Math.atan2(y, w);
  if (turn > Math.PI) turn -= 2 * Math.PI;
  else if (turn < -Math.PI) turn += 2 * Math.PI;
  if (Math.abs(turn) > 1 && Math.abs(turn - before) > Math.PI) turn += Math.sign(before) * 2 * Math.PI;
  wrist.turn = turn;
  // swing = inverse(turn) * q has no part about the forearm.
  const c = Math.cos(turn / 2), s = Math.sin(turn / 2), sign = c * w + s * y < 0 ? -1 : 1;
  const sx = sign * (c * x - s * z), sz = sign * (c * z + s * x), sine = Math.hypot(sx, sz), angle = 2 * Math.atan2(sine, Math.abs(c * w + s * y));
  const ax = sine ? (sx / sine) * angle : 0, az = sine ? (sz / sine) * angle : 0;
  const most = Math.hypot(ax / (ax > 0 ? COCK[1] : COCK[0]), az / (-side * az > 0 ? BEND[1] : BEND[0])), cut = most > 1 ? 1 / most : 1;
  const half = (angle * cut) / 2, k = sine ? Math.sin(half) / sine : 0;
  swing[0] = sx * k;
  swing[2] = sz * k;
  swing[3] = Math.cos(half);
  trunkAngles(out, swing, 0);
  const all = turn + out[0]!;
  out[0] = clamp(all, -TURN, TURN);
  out[1] = clamp(out[1]!, COCK[0], COCK[1]);
  return cut === 1 && all === out[0];
}

const a = new Float64Array(3), v = new Float64Array(3), q = new Float64Array(8);

/** Calls `report` for every joint outside its range and returns the largest excess in degrees. */
export function checkLimits(pose: Pose, report?: (bone: BoneName, what: string, degrees: number, excess: number) => void): number {
  let worst = 0;
  BONES.forEach(([name], bone) => {
    const i = bone * 4, base = name.replace(/\.[lr]$/, ''), s = name.endsWith('.l') ? -1 : 1;
    const test = (what: string, degrees: number, [min, max]: Range): void => {
      const excess = Math.max(min - degrees, degrees - max);
      // Room for the rounding of baked 32-bit numbers.
      if (excess <= 0.01) return;
      worst = Math.max(worst, excess);
      report?.(name, what, degrees, excess);
    };
    const limbs = (): void => {
      limbAngles(a, pose, i);
      for (let k = 0; k < 3; k++) a[k] = a[k]! / DEG;
    };
    const trunk = (): void => {
      trunkAngles(a, pose, i);
      for (let k = 0; k < 3; k++) a[k] = a[k]! / DEG;
    };
    switch (base) {
      case 'thigh':
        limbs();
        test('raise', a[0]!, LIMITS.thigh.raise);
        test('out', s * a[1]!, LIMITS.thigh.out);
        test('turn', -s * a[2]!, LIMITS.thigh.turn);
        break;
      case 'shin':
        limbs();
        test('knee', -a[0]!, LIMITS.shin.knee);
        test('off', Math.max(Math.abs(a[1]!), Math.abs(a[2]!)), LIMITS.shin.off);
        break;
      case 'foot':
        limbs();
        test('raise', a[0]!, LIMITS.foot.raise);
        test('tilt', s * a[1]!, LIMITS.foot.tilt);
        test('turn', -s * a[2]!, LIMITS.foot.turn);
        break;
      case 'toes':
        limbs();
        test('raise', a[0]!, LIMITS.toes.raise);
        break;
      case 'upperarm': {
        qRotate(v, 0, pose, i, 0, -1, 0);
        test('up', Math.acos(Math.max(-1, Math.min(1, -v[1]!))) / DEG, LIMITS.upperarm.up);
        test('behind', Math.max(0, Math.asin(Math.min(1, v[2]!)) / DEG), LIMITS.upperarm.behind);
        test('across', Math.max(0, Math.asin(Math.min(1, -s * v[0]!)) / DEG), LIMITS.upperarm.across);
        // Turn that is left after the straight way to this direction.
        qBetween(q, 0, 0, -1, 0, v[0]!, v[1]!, v[2]!);
        qLocal(q, 4, q, 0, pose, i);
        let twist = (2 * Math.atan2(q[5]!, q[7]!)) / DEG;
        if (twist > 180) twist -= 360;
        if (twist < -180) twist += 360;
        test('twist', s * twist, LIMITS.upperarm.twist);
        break;
      }
      case 'forearm':
        limbs();
        test('elbow', a[0]!, LIMITS.forearm.elbow);
        test('twist', a[2]!, LIMITS.forearm.twist);
        break;
      case 'hand':
        trunk();
        test('twist', a[0]!, LIMITS.hand.twist);
        test('cock', a[1]!, LIMITS.hand.cock);
        test('bend', -s * a[2]!, LIMITS.hand.bend);
        break;
      case 'fingers':
        limbs();
        test('curl', -s * a[1]!, LIMITS.fingers.curl);
        break;
      case 'shoulder':
        trunk();
        test('reach', s * a[0]!, LIMITS.shoulder.reach);
        test('shrug', s * a[2]!, LIMITS.shoulder.shrug);
        break;
      case 'spine':
      case 'chest':
        trunk();
        test('turn', a[0]!, LIMITS.trunk.turn);
        test('bend', -a[1]!, LIMITS.trunk.bend);
        test('side', a[2]!, LIMITS.trunk.side);
        break;
      case 'neck':
      case 'head':
        trunk();
        test('turn', a[0]!, LIMITS.head.turn);
        test('nod', -a[1]!, LIMITS.head.nod);
        test('tilt', a[2]!, LIMITS.head.tilt);
        break;
      case 'jaw':
        trunk();
        test('open', -a[1]!, LIMITS.jaw.open);
    }
  });
  return worst;
}
