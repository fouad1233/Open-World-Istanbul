import type { AnimalKind } from '@contracts/ext/animals.ts';
import type { Vec3 } from '@contracts';
import { BIRD, BIRD_BONES, type BirdBone } from '../rig/bones.ts';
import { vec } from '../rig/skeleton.ts';
import { CROW, GULL, PIGEON, type BirdMeasures } from './bird-measures.ts';
import { chainWeight, sample, trunkNormal, trunkPoint, tubePoint } from './curve.ts';
import { Weave, type AnimalMesh, type Rect } from './weave.ts';

export const BIRDS: Partial<Record<AnimalKind, BirdMeasures>> = { gull: GULL, pigeon: PIGEON, crow: CROW };

const TAU = Math.PI * 2;
const B = BIRD;

const RECTS: Record<string, Rect> = {
  body: [0, 0, 158, 158], wing: [160, 0, 96, 158], folded: [0, 160, 96, 96], tail: [98, 160, 62, 94], leg: [162, 160, 22, 60], foot: [186, 160, 36, 60],
  'eye.l': [162, 222, 44, 16], 'eye.r': [162, 239, 44, 16], jaw: [224, 160, 30, 60],
};

export function birdJoints(m: BirdMeasures): Vec3[] {
  const at = (s: number, up: number): Vec3 => {
    const k = sample(m.trunk, s);
    return [0, k[1]! + k[3]! * up, k[0]!];
  };
  const wing = (row: number, side: number): Vec3 => [m.wing[row]![0]! * side, m.wing[row]![1]!, m.wing[row]![2]! + m.wing[row]![3]! * 0.25];
  const both = (side: -1 | 1, n: 'l' | 'r'): Partial<Record<BirdBone, Vec3>> => ({
    [`wing.${n}.1`]: wing(0, side), [`wing.${n}.2`]: wing(2, side), [`wing.${n}.3`]: wing(4, side),
    [`folded.${n}`]: [m.folded[0]![0]! * side, m.folded[0]![1]!, m.folded[0]![2]!],
    [`leg.${n}`]: [m.leg.hip[0] * side, m.leg.hip[1], m.leg.hip[2]], [`foot.${n}`]: [m.leg.foot[0] * side, m.leg.foot[1], m.leg.hip[2]],
  });
  const named = { body: at(4, 0), neck: at(6.7, 0), head: at(10, 0), bill: [0, m.bill.pivot[0], m.bill.pivot[1]], tail: [0, m.tail[0]![1]!, m.tail[0]![0]!], ...both(-1, 'l'), ...both(1, 'r') } as Record<BirdBone, Vec3>;
  return BIRD_BONES.map(([n]) => named[n]);
}

const RINGS = [[0, 0.6, 1.3, 2, 3, 4, 5, 5.8, 6.5, 7.2, 8, 9, 9.8, 10.5, 11.2, 11.8, 12.4, 12.8, 13.2, 14, 15, 15.6, 16], [0, 1.5, 4, 6, 7.5, 9.5, 11.2, 12.6, 13.6, 16]];

export function birdMesh(m: BirdMeasures, lod: 0 | 1): AnimalMesh {
  const w = new Weave(), rings = RINGS[lod]!, around = lod ? 6 : 14;
  w.net('body', RECTS.body!, rings.length + 1, around, (_, a, r, c) => {
    const s = rings[Math.min(Math.max(r - 1, 0), rings.length - 1)]!, angle = (c === around ? 0 : a) * TAU + Math.PI;
    let p = trunkPoint(m.trunk, s, angle);
    if (r === 0 || r === rings.length + 1) {
      const k = sample(m.trunk, s);
      p = [0, k[1]!, k[0]! + (r === 0 ? 1 : -1) * k[2]! * 0.4];
    }
    const under = 0.5 - 0.5 * Math.cos(angle);
    return { p, ...chainWeight([4.8, 8.4, 11], [B.body, B.neck, B.head], s), head: Math.min(Math.max((s - 7.5) / 3, 0), 1), ao: 1 - 0.25 * under * under };
  });

  const bill = m.bill, billCols = lod ? 3 : 6;
  w.net('jaw', RECTS.jaw!, lod ? 1 : 3, billCols, (a, b, _r, c) => {
    const t = (c === billCols ? 0 : b) * TAU, size = a > 0.99 ? 0.3 : 1 - 0.3 * a;
    return { p: [Math.cos(t) * bill.width * size, bill.pivot[0] + (bill.tip[0] - bill.pivot[0]) * a + Math.sin(t) * bill.thick * (Math.sin(t) > 0 ? 0.3 : 0.8) * size, bill.pivot[1] + (bill.tip[1] - bill.pivot[1]) * a], b0: B.bill, head: 1 };
  }, true);

  const tailRows = lod ? 1 : 4, tailCols = lod ? 4 : 10;
  w.net('tail', RECTS.tail!, tailRows, tailCols, (a, b, _r, c) => {
    const k = sample(m.tail, a * 3), t = (c === tailCols ? 0 : b) * TAU;
    // A flat ellipse whose end is slightly rounded.
    return { p: [Math.cos(t) * k[2]!, k[1]! + Math.sin(t) * k[3]!, k[0]! - Math.cos(t) ** 2 * k[2]! * 0.22 * a], b0: B.tail, ao: Math.sin(t) < 0 ? 0.8 : 1 };
  });

  for (const side of [-1, 1] as const) {
    const flip = side < 0, wing = side < 0 ? B['wing.l.1'] : B['wing.r.1'];
    if (!lod) {
      const place = trunkPoint(m.trunk, m.eye.s, m.eye.angle), n = trunkNormal(m.trunk, m.eye.s, m.eye.angle), across = vec.unit(vec.cross([0, 1, 0], n)), up = vec.cross(n, across), r = m.eye.radius;
      const centre = vec.add(place, n, -r * 0.62), part = side < 0 ? 'eye.l' : 'eye.r';
      w.net(part, RECTS[part]!, 2, 8, (a, b, _r, c) => {
        const t = (c === 8 ? 0 : b) * TAU, q = a * 1.4, o = Math.sin(q) * r, p = vec.add(vec.add(vec.add(centre, n, Math.cos(q) * r), across, Math.cos(t) * o), up, Math.sin(t) * o);
        return { p: [p[0] * side, p[1], p[2]], b0: B.head, head: 1, eye: r };
      }, !flip);
    }

    // Wing profile: columns 0..half run over the top from the leading to the trailing edge, then back below.
    const rows = lod ? 4 : 14, cols = lod ? 4 : 8, half = cols / 2;
    w.net('wing', RECTS.wing!, rows, cols, (a, _b, _r, c) => {
      const s = a * 7, k = sample(m.wing, s), over = c <= half, q = over ? c / half : (cols - c) / half;
      const camber = Math.sin(Math.PI * Math.min(1, q * 1.15) ** 0.7) * k[4]!, flex = Math.sin(q * Math.PI) * k[3]! * 0.05;
      const e = 0.45, t = s < 3 ? Math.min(Math.max((s - 2 + e) / (2 * e), 0), 1) : Math.min(Math.max((s - 4 + e) / (2 * e), 0), 1);
      return { p: [k[0]! * side, k[1]! + flex + (over ? camber : -camber * 0.5), k[2]! + k[3]! * q], b0: s < 3 ? wing : wing + 1, b1: s < 3 ? wing + 1 : wing + 2, w: t, ao: over ? 1 : 0.8 };
    }, flip);

    const fr = lod ? 3 : 8, fc = lod ? 4 : 8;
    w.net('folded', RECTS.folded!, fr, fc, (a, b, _r, c) => {
      const p = tubePoint(m.folded, a * 7, (c === fc ? 0 : b) * TAU, [-0.35, 1, 0]);
      return { p: [p[0] * side, p[1], p[2]], b0: side < 0 ? B['folded.l'] : B['folded.r'], ao: 0.95 };
    }, flip);

    const leg = side < 0 ? B['leg.l'] : B['leg.r'], l = m.leg, lr = lod ? 1 : 4, lc = lod ? 3 : 5;
    w.net('leg', RECTS.leg!, lr, lc, (a, b, _r, c) => {
      const t = (c === lc ? 0 : b) * TAU, thick = l.radius * (a < 0.35 ? 1 + (0.35 - a) * 8 : 1);
      return { p: [(l.hip[0] + (l.foot[0] - l.hip[0]) * a + Math.cos(t) * thick) * side, l.hip[1] + (l.foot[1] - l.hip[1]) * a, l.hip[2] + Math.sin(t) * thick], b0: leg };
    }, flip);
    const footRows = lod ? 1 : 3;
    w.net('foot', RECTS.foot!, footRows, 4, (a, b, _r, c) => {
      const t = (c === 4 ? 0 : b) * TAU, wide = l.radius + (l.web - l.radius) * a, thin = l.foot[1] * (0.62 - 0.4 * a);
      return { p: [(l.foot[0] + Math.cos(t) * wide) * side, l.foot[1] * 0.45 * (1 - a * 0.5) + Math.sin(t) * thin, l.hip[2] + l.toes * (0.22 - a)], b0: leg + 1 };
    }, !flip);
  }
  return w.finish();
}
