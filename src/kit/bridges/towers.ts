import type { ModelBuilderApi, Vec2 } from '@contracts';
import { thread } from './thread.ts';
import { stack, type Ring } from './shapes.ts';

export interface SuspensionTowerOptions {
  /** Height from the foot of the legs to the cable saddles. */
  h: number;
  /** Half the distance of the leg centres at the foot and at the top; unequal values give slanted legs. */
  spread: Vec2;
  /** Leg size [across, along the bridge] at the foot and at the top. */
  foot: Vec2;
  head: Vec2;
  /** Cross beams: height of the middle above the foot, and depth. */
  beams: ReadonlyArray<{ y: number; h: number }>;
  /** Height of the road above the foot: doors and service platforms sit there. */
  road?: number;
  /** Concrete block below the legs. */
  pedestal?: number;
  color?: string;
  /** Length of the service gangways that follow the cables at the top. */
  gangway?: number;
  /** Fall of the cables behind and before the tower (rise over run), for the gangways. */
  fall?: Vec2;
}

/** Steel portal tower of a suspension bridge: two box legs, cross beams, saddles, gangways, warning lights. Foot at y = 0, the bridge runs along -Z. */
export function suspensionTower(b: ModelBuilderApi, o: SuspensionTowerOptions): void {
  const { h, spread, foot, head, beams, road = 0, pedestal = 0, color = '#c3c5c2', gangway = 18, fall = [0.4, 0.35] } = o;
  const legAt = (y: number): Ring => {
    const t = y / h;
    return { y, w: foot[0] + (head[0] - foot[0]) * t, d: foot[1] + (head[1] - foot[1]) * t };
  };
  const centre = (y: number): number => spread[0] + ((spread[1] - spread[0]) * y) / h;
  b.mirrorX(() => {
    b.mat('metal-painted', color);
    stack(b, [{ ...legAt(0), x: centre(0) }, { ...legAt(h), x: centre(h) }], { chamfer: 0.55 });
    b.collideBox(foot[0], h, foot[1], { x: centre(h * 0.2) });
    if (pedestal) {
      b.mat('concrete', '#b1ada3');
      stack(b, [{ y: -pedestal, x: centre(0), w: foot[0] + 5, d: foot[1] + 5 }, { y: 0, x: centre(0), w: foot[0] + 3, d: foot[1] + 3 }], { chamfer: 0.6 });
      b.collideBox(foot[0] + 4, pedestal, foot[1] + 4, { x: centre(0), y: -pedestal });
    }
    if (b.lod === 2) return;
    saddle(b, centre(h), h, head, gangway, fall);
    if (b.detail) legDetails(b, { h, road, legAt, centre, color });
  });
  for (const beam of beams) {
    const x = centre(beam.y), leg = legAt(beam.y), w = x * 2 - leg.w + 0.4;
    b.mat('metal-painted', color).box(w, beam.h, leg.d * 0.82, { y: beam.y - beam.h / 2, bevel: 0.25 });
    if (b.lod === 2) {
      thread(b, [[-w / 2, beam.y, 0], [w / 2, beam.y, 0]], beam.h / 2);
      continue;
    }
    // Haunches in the corners between beam and leg.
    b.mirrorX(() => {
      for (const up of [-1, 1]) {
        const y = beam.y + (up * beam.h) / 2, k = Math.min(1.8, beam.h * 0.4), e = w / 2 - 0.2;
        b.at({ rx: Math.PI / 2 }, () => b.extrude([[e, -y], [e, -y - up * k], [e - k, -y]], leg.d * 0.7, { y: -leg.d * 0.35 }));
      }
    });
    if (b.detail) {
      const deep = leg.d * 0.41 + 0.02;
      b.mat('metal-painted', '#a3a7a6');
      for (let i = 1; i < 6; i++) for (const k of [-1, 1]) b.box(0.14, beam.h - 0.5, 0.05, { x: (i / 6 - 0.5) * w, y: beam.y - beam.h / 2 + 0.25, z: k * deep });
    }
  }
  if (b.lod < 2) {
    b.mat('led-red');
    for (const k of [-1, 1]) for (const y of [h + 3.4, h * 0.55]) b.box(0.45, 0.45, 0.45, { x: k * (centre(y) + (y > h ? 0 : legAt(y).w / 2 + 0.2)), y });
  }
}

function legDetails(b: ModelBuilderApi, o: { h: number; road: number; legAt: (y: number) => Ring; centre: (y: number) => number; color: string }): void {
  const { h, road, legAt, centre } = o;
  // Welded joints of the sections, about 13 m apart.
  b.mat('metal-painted', '#a9acab');
  const n = Math.round(h / 13.1);
  for (let i = 1; i < n; i++) {
    const y = (h * i) / n, r = legAt(y);
    stack(b, [{ y: y - 0.12, x: centre(y), w: r.w + 0.07, d: r.d + 0.07 }, { y: y + 0.12, x: centre(y), w: r.w + 0.07, d: r.d + 0.07 }], { chamfer: 0.55 });
  }
  // Recess line down the middle of the broad faces.
  for (const k of [-1, 1]) stack(b, [{ y: 1, x: centre(1), z: k * (legAt(1).d / 2), w: 0.5, d: 0.1 }, { y: h - 1, x: centre(h - 1), z: k * (legAt(h - 1).d / 2), w: 0.5, d: 0.1 }], { caps: false });
  // Doors at the foot and at road level, on the inner side.
  for (const y of road > 6 ? [0.2, road] : [Math.max(0.2, road)]) {
    const r = legAt(y);
    b.at({ x: centre(y) - r.w / 2 - 0.02, y, ry: Math.PI / 2 }, () => {
      b.mat('metal-painted', '#5f6a70').box(1, 2.1, 0.08, { bevel: 0.02 }).mat('led-white').box(0.3, 0.1, 0.1, { y: 2.35 });
    });
  }
}

/** Housing of the cable saddle with its working platform and the gangways along the cable. */
function saddle(b: ModelBuilderApi, x: number, y: number, head: Vec2, gangway: number, fall: Vec2): void {
  const [w, d] = head;
  b.mat('metal-painted', '#aeb1af').box(w * 0.8, 2.6, d * 0.9, { x, y, taper: [0.8, 0.55], bevel: 0.15 });
  b.box(w + 1.6, 0.2, d + 1.8, { x, y: y - 0.2 });
  if (!b.detail) return;
  const px = w / 2 + 0.7, pz = d / 2 + 0.8;
  b.mat('metal-painted', '#c9ccca').balustrade([[x - px, y, -pz], [x + px, y, -pz], [x + px, y, pz], [x - px, y, pz]], { closed: true, h: 1.2, step: 1, post: 2 });
  if (gangway) for (const k of [-1, 1]) {
    b.at({ x, y: y - 0.3, z: k * pz, ry: k > 0 ? Math.PI : 0 }, () => b.at({ rx: -Math.atan(fall[k > 0 ? 1 : 0]) }, () => {
      b.mat('metal-plate', '#85898a').box(2.6, 0.12, gangway, { y: -1, z: -gangway / 2 });
      b.mat('metal-painted', '#c9ccca').mirrorX(() => {
        for (const h of [0.1, 0.6]) b.box(0.07, 0.07, gangway, { x: 1.3, y: h, z: -gangway / 2 });
        for (let i = 0; i <= 6; i++) b.box(0.07, 1.6, 0.07, { x: 1.3, y: -1, z: (-gangway * i) / 6 });
      });
    }));
  }
}
