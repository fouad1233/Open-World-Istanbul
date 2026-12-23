/** What human joints can do. Tests hold every clip against this table; live IK uses the same numbers for head and chest. */
import { BONES, type BoneName } from '../skeleton.ts';
import type { Pose } from './pose.ts';
import { DEG, limbAngles, qBetween, qLocal, qRotate, trunkAngles } from './quat.ts';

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
