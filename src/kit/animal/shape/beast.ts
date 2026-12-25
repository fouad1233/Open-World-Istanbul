import type { AnimalKind } from '@contracts/ext/animals.ts';
import type { Vec3 } from '@contracts';
import { BEAST, BEAST_BONES, type BeastBone } from '../rig/bones.ts';
import { vec } from '../rig/skeleton.ts';
import { CAT, DOG, DOLPHIN, HORSE, type BeastMeasures, type LegMeasures } from './beast-measures.ts';
import { chainWeight, sample, trunkNormal, trunkPoint, tubePoint } from './curve.ts';
import { Weave, type AnimalMesh, type Rect } from './weave.ts';

export const BEASTS: Partial<Record<AnimalKind, BeastMeasures>> = { cat: CAT, dog: DOG, horse: HORSE, dolphin: DOLPHIN };

const TAU = Math.PI * 2;
const B = BEAST;
/** Trunk row of every joint of the back, and where each bone has its centre. */
const JOINTS = { hips: 2.4, spine: 3.8, loin: 5.2, chest: 6.8, neck: 8.9, head: 11.2 } as const;
const CENTRES = [2.2, 4.5, 6, 7.9, 10, 12.2], TRUNK_BONES = [B.hips, B.spine, B.loin, B.chest, B.neck, B.head];

const RECTS: Record<string, Rect> = {
  body: [0, 0, 256, 164], 'leg.fl': [0, 166, 46, 72], 'leg.fr': [46, 166, 46, 72], 'leg.hl': [92, 166, 46, 72], 'leg.hr': [138, 166, 46, 72],
  tail: [184, 166, 40, 72], ear: [224, 166, 32, 36], jaw: [224, 202, 32, 36], 'eye.l': [0, 238, 48, 18], 'eye.r': [48, 238, 48, 18], tag: [96, 238, 16, 18],
};

/** Where every joint is while the animal stands. */
export function beastJoints(m: BeastMeasures): Vec3[] {
  const at = (s: number, up = 0.15): Vec3 => {
    const k = sample(m.trunk, s);
    return [0, k[1]! + k[3]! * up, k[0]!];
  };
  const leg = (l: LegMeasures, side: number): Vec3[] => [0, 1, 3, 4].map((i) => [l.path[i]![0]! * side, l.path[i]![1]!, l.path[i]![2]!]);
  const tail = (i: number): Vec3 => [0, m.tail[i]![0]!, m.tail[i]![1]!];
  const named: Record<BeastBone, Vec3> = {
    hips: at(JOINTS.hips), spine: at(JOINTS.spine), loin: at(JOINTS.loin), chest: at(JOINTS.chest), neck: at(JOINTS.neck), head: at(JOINTS.head, 0),
    jaw: [0, m.jaw.pivot[0], m.jaw.pivot[1]], 'tail.1': tail(0), 'tail.2': tail(1), 'tail.3': tail(2), 'tail.4': tail(3),
    ...(Object.fromEntries([['arm', 'forearm', 'pastern', 'toes'], ['thigh', 'shin', 'hock', 'hindtoes']].flatMap((names, hind) => [-1, 1].flatMap((side) => {
      const p = leg(hind ? m.hind : m.front, side);
      return names.map((n, i) => [`${n}.${side < 0 ? 'l' : 'r'}`, p[i]!]);
    }))) as Record<Exclude<BeastBone, 'hips' | 'spine' | 'loin' | 'chest' | 'neck' | 'head' | 'jaw' | `tail.${number}`>, Vec3>),
  } as Record<BeastBone, Vec3>;
  return BEAST_BONES.map(([n]) => named[n]);
}

/** More rings where the shape changes fast: the head. */
export const RINGS = [
  [0, 0.5, 1, 1.6, 2.3, 3, 4, 5, 6, 6.8, 7.5, 8.2, 9, 9.7, 10.4, 11, 11.6, 12.2, 12.8, 13.4, 13.9, 14.3, 14.7, 15.1, 15.6, 16.2, 16.7, 17],
  [0, 1, 2.3, 4.2, 6, 7.5, 8.8, 10.3, 12, 13.4, 15, 17],
];

export function beastMesh(m: BeastMeasures, lod: 0 | 1): AnimalMesh {
  const w = new Weave(), rings = RINGS[lod]!, around = lod ? 8 : 16;
  const head = (s: number): number => Math.min(Math.max((s - 9.2) / 2.6, 0), 1);

  // The first and the last ring close to a point.
  w.net('body', RECTS.body!, rings.length + 1, around, (_, a, r, c) => {
    const end = r === 0 || r === rings.length + 1, s = rings[Math.min(Math.max(r - 1, 0), rings.length - 1)]!;
    const angle = (c === around ? 0 : a) * TAU + Math.PI;
    let p = trunkPoint(m.trunk, s, angle, 0.94);
    if (end) {
      const k = sample(m.trunk, s);
      p = [0, k[1]!, k[0]! + (r === 0 ? 1 : -1) * k[2]! * 0.35];
    }
    const under = 0.5 - 0.5 * Math.cos(angle);
    return { p, ...chainWeight(CENTRES, TRUNK_BONES, s), head: head(s), ao: 1 - 0.38 * under * under * (s < 11 ? 1 : 0.6) };
  });

  const jaw = m.jaw;
  w.net('jaw', RECTS.jaw!, lod ? 1 : 3, lod ? 4 : 6, (a, b, _r, c) => {
    const angle = (c === (lod ? 4 : 6) ? 0 : b) * TAU, tip = a > 0.99 ? 0.6 : 1;
    const half = (jaw.width[0] + (jaw.width[1] - jaw.width[0]) * a) * tip;
    return {
      p: [Math.cos(angle) * half, jaw.pivot[0] + (jaw.tip[0] - jaw.pivot[0]) * a + Math.sin(angle) * jaw.thick * (Math.sin(angle) > 0 ? 0.25 : 1) * tip, jaw.pivot[1] + (jaw.tip[1] - jaw.pivot[1]) * a],
      b0: B.jaw, head: 1, ao: 0.8,
    };
  }, true);

  for (const side of [-1, 1]) {
    const mirror = (p: Vec3): Vec3 => [p[0] * side, p[1], p[2]];
    const cols = lod ? 3 : 6;
    w.net('ear', RECTS.ear!, lod ? 1 : 4, cols, (a, b, _r, c) => ({
      p: mirror(tubePoint(m.ear.path, a * 3, (c === cols ? 0 : b) * TAU, m.ear.axis)), b0: m === DOLPHIN ? B.loin : B.head, head: m === DOLPHIN ? 0 : 1, ao: 0.75 + 0.25 * a,
    }), side < 0);
    if (!lod) {
      const place = trunkPoint(m.trunk, m.eye.s, m.eye.angle, 0.94), flat = trunkNormal(m.trunk, m.eye.s, m.eye.angle);
      const n = vec.unit(vec.add(flat, [0, 0, -1], m.eye.forward)), across = vec.unit(vec.cross([0, 1, 0], n)), up = vec.cross(n, across), r = m.eye.radius;
      const centre = vec.add(place, n, -r * 0.42);
      w.net(side < 0 ? 'eye.l' : 'eye.r', RECTS[side < 0 ? 'eye.l' : 'eye.r']!, 3, 10, (a, b, _r, c) => {
        // Rows run from the pupil to the rim.
        const t = (c === 10 ? 0 : b) * TAU, q = a * 1.35, o = Math.sin(q) * r;
        const p = vec.add(vec.add(vec.add(centre, n, Math.cos(q) * r), across, Math.cos(t) * o), up, Math.sin(t) * o);
        return { p: mirror(p), b0: B.head, head: 1, eye: r };
      }, side > 0);
    }
  }

  if (!lod) {
    const t = m.tag;
    w.net('tag', RECTS.tag!, 2, 6, (a, b, _r, c) => {
      const q = (c === 6 ? 0 : b) * TAU, r = t ? t.size * Math.sin(Math.min(a * 2, 1) * 1.57) : 0;
      return { p: t ? [t.at[0] - (a > 0.6 ? 0 : 0.004), t.at[1] + Math.sin(q) * r, t.at[2] + Math.cos(q) * r * 0.8] : [0, m.trunk[12]![1]!, m.trunk[12]![0]!], b0: B.head, head: 1 };
    }, true);
  }

  const tailRows = lod ? 4 : 9, tailCols = lod ? 3 : 7;
  const path = m.tail.map((k) => [0, k[0]!, k[1]!, k[2]!, k[2]!]);
  w.net('tail', RECTS.tail!, tailRows, tailCols, (a, b, r, c) => {
    const s = a * 4, k = chainWeight([-0.6, 0.5, 1.5, 2.5, 3.5], [B.hips, B['tail.1'], B['tail.2'], B['tail.3'], B['tail.4']], s);
    const p = r === tailRows ? ([0, path[4]![1]!, path[4]![2]! + path[4]![3]!] as Vec3) : tubePoint(path, s, (c === tailCols ? 0 : b) * TAU, [1, 0, 0]);
    return { p, ...k, ao: 0.85 };
  });

  const legRows = lod ? [0.3, 1, 3, 4, 6] : [0, 0.3, 0.6, 1, 1.5, 2, 2.6, 3.05, 3.6, 4, 4.7, 5.4, 6], legCols = lod ? 4 : 8;
  for (const [part, measure, side, upper] of [
    ['leg.fl', m.front, -1, B['arm.l']], ['leg.fr', m.front, 1, B['arm.r']], ['leg.hl', m.hind, -1, B['thigh.l']], ['leg.hr', m.hind, 1, B['thigh.r']],
  ] as const) {
    const top = measure.path[0]!;
    // The rows of the leg get a round, closed shoulder that disappears in the trunk.
    w.net(part, RECTS[part]!, legRows.length + 1, legCols, (_, b, r, c) => {
      const s = legRows[Math.min(Math.max(r - 1, 0), legRows.length - 1)]!, angle = (c === legCols ? 0 : b) * TAU + Math.PI / 2;
      const k = sample(measure.path, s), t = s < 2 ? Math.min(Math.max((s - 0.7) / 0.6, 0), 1) : s < 3.5 ? Math.min(Math.max((s - 2.7) / 0.6, 0), 1) : Math.min(Math.max((s - 3.8) / 0.5, 0), 1);
      const b0 = s < 2 ? upper : s < 3.5 ? upper + 1 : upper + 2;
      let p = tubePoint(measure.path, s, angle, measure.fin ? [0, 1, 0] : [1, 0, 0]);
      if (r === 0) p = measure.fin ? [top[0]! - 0.02, top[1]!, top[2]!] : [top[0]! * 0.4, top[1]! + top[4]! * 0.5, top[2]!];
      else if (s < 1 && !measure.fin) {
        // Towards its root the leg sinks into the trunk, so shoulder and haunch swell out of it without an edge.
        const sink = (1 - s) ** 2, q = 1 - 0.3 * sink;
        p = [k[0]! * (1 - 0.2 * sink) + (p[0] - k[0]!) * q, k[1]! + (p[1] - k[1]!) * q, k[2]! + (p[2] - k[2]!) * q];
      }
      if (r === legRows.length + 1) p = [k[0]!, k[1]! * (measure.fin ? 1 : 0.8), k[2]! - (measure.fin ? 0 : k[4]! * 0.5)];
      const soft = Math.max(0, 1 - s) * 1.5;
      return { p: [p[0] * side, p[1], p[2]], b0, b1: b0 + 1, w: t, ao: measure.fin ? 1 : 0.68 + 0.32 * Math.min(1, s / 2), ...(soft > 0 && !measure.fin ? { hint: [side * soft, soft * 0.35, 0] as Vec3 } : {}) };
    }, side < 0);
  }
  return w.finish();
}
