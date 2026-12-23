import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { archDoor, cross, roseWindow } from '@kit/church/index.ts';
import { archFrame, face, pediment, type Surface } from '@kit/church/shapes.ts';
import { bayPlaces, windows } from './parts/elevation.ts';

/**
 * Crimea Memorial Church (Christ Church), G. E. Street 1858-68: a narrow, very high Gothic nave with buttresses, a bell turret and an apse.
 * Origin: middle of the footprint of the map, -Z looks north-west to the gate and the garden. The hill falls 7 m along the nave: the door stands
 * at y = FLOOR, the apse on a crypt. Length and width from OpenStreetMap, heights estimated from the proportion of the west front.
 */
const W = 11.2, D = 27.5, FLOOR = 7.3, EAVES = FLOOR + 10.2, RIDGE = EAVES + 8.2, FRONT = -16.1;
const STONE: Surface = ['ashlar-rough', '#c2b8a2'], PALE: Surface = ['limestone', '#ddd2ba'], ROOF: Surface = ['roof-tile-old', '#9c5a41'];
const use = (b: ModelBuilderApi, s: Surface): ModelBuilderApi => b.mat(s[0], s[1]);
const MID = FRONT + D / 2;

function nave(b: ModelBuilderApi): void {
  use(b, STONE).box(W, EAVES, D, { z: MID, skip: 'b' });
  use(b, ROOF).roof('gable', D, W, RIDGE - EAVES, { y: EAVES, z: MID, ry: Math.PI / 2, overhang: 0.18 });
  const bays = 6, right: [Vec2, Vec2] = [[W / 2, FRONT + D], [W / 2, FRONT]], left: [Vec2, Vec2] = [[-W / 2, FRONT], [-W / 2, FRONT + D]];
  for (const [a, c] of [right, left]) {
    windows(b, { w: 1.35, h: 5.4, head: 'pointed', trim: PALE, glass: 'stained-glass', joinery: '#6d6455' }, bayPlaces(a, c, bays, [FLOOR + 3.6]));
    windows(b, { w: 0.8, h: 1.7, head: 'pointed', trim: PALE, joinery: '#4b463d' }, bayPlaces(a, c, bays, [2.6], (_, _y, z) => z > 0));
  }
  if (b.lod === 2) return;
  for (const s of [-1, 1]) for (let i = 0; i <= bays; i++) {
    const z = FRONT + 0.5 + ((D - 1) * i) / bays;
    use(b, STONE).box(1.5, FLOOR + 4.6, 0.85, { x: s * (W / 2 + 0.6), z, skip: 'b' }).box(0.95, 4, 0.8, { x: s * (W / 2 + 0.35), y: FLOOR + 4.6, z, skip: 'b' });
    if (b.detail) use(b, PALE).box(1.62, 0.18, 0.98, { x: s * (W / 2 + 0.6), y: FLOOR + 4.55, z }).box(1.05, 0.2, 0.92, { x: s * (W / 2 + 0.35), y: FLOOR + 8.55, z });
  }
  if (!b.detail) return;
  use(b, PALE);
  for (const s of [-1, 1]) for (const y of [FLOOR + 3.2, EAVES - 0.3]) b.box(0.18, 0.26, D, { x: s * (W / 2 + 0.06), y, z: MID });
}

function westFront(b: ModelBuilderApi): void {
  b.at(0, 0, FRONT, () => {
    use(b, STONE);
    face(b, [[-W / 2, 0], [-W / 2, EAVES], [W / 2, EAVES], [W / 2, 0]], 0, 0, -0.03);
    pediment(b, W, RIDGE - EAVES + 0.35, 0, EAVES, -0.24);
    if (b.lod < 2) {
      const slope = Math.atan2(RIDGE - EAVES, W / 2), side = Math.hypot(RIDGE - EAVES, W / 2) + 0.4;
      use(b, PALE);
      for (const s of [-1, 1]) b.at({ x: (s * W) / 4, y: (EAVES + RIDGE) / 2 + 0.25, z: -0.05, rz: -s * slope }, () => b.box(side, 0.35, 0.7, { y: -0.1 }));
      // Three stepped lancets under one arch, a round light in the gable.
      const lancet = { w: 1.15, h: 4.3, head: 'pointed', trim: PALE, glass: 'stained-glass', joinery: '#6d6455' } as const;
      windows(b, lancet, [{ x: -1.9, y: FLOOR + 5.1, z: -0.04, ry: 0 }, { x: 1.9, y: FLOOR + 5.1, z: -0.04, ry: 0 }]);
      windows(b, { ...lancet, h: 4.9 }, [{ x: 0, y: FLOOR + 5.1, z: -0.04, ry: 0 }]);
      use(b, PALE);
            windows(b, { w: 0.6, h: 1.9, head: 'pointed', trim: PALE }, [{ x: 0, y: EAVES + 4.9, z: -0.25, ry: 0 }]);
      // Wheel window in the gable, over the lancets.
      b.at(0, EAVES + 2.3, -0.25, () => roseWindow(b, 1.35, { trim: PALE, spokes: 8 }));
      use(b, PALE);
      for (const y of [FLOOR + 4.7, EAVES]) b.box(W + 0.1, 0.24, 0.34, { y, z: -0.12, skip: 'k' });
    }
    for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) use(b, STONE).box(1.3, FLOOR + 9, 1.5, { x, z: -0.5, skip: 'b' });
    b.at(0, RIDGE + 0.2, 0, () => cross(b, 1.6, { material: PALE }));
    porch(b);
  });
}

/** Gabled porch with a deep pointed door, four steps above the garden. */
function porch(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.at(0, FLOOR, 0, () => {
    use(b, STONE).arch(2.6, 3.7, 3.8, { shape: 'pointed', pier: 0.65, top: 0.25, z: -1.9 });
    use(b, ROOF).roof('gable', 4, 4.1, 2.3, { y: 3.95, z: -1.85, overhang: 0.15 });
    use(b, STONE);
    pediment(b, 4, 2.45, 0, 3.9, -4.12);
    b.at(0, 0, -3.84, () => { use(b, PALE); archFrame(b, 2.6, 3.7, 'pointed', 0.35, 0.2); });
    b.at(0, 0, -0.1, () => archDoor(b, 2, 3.4, { head: 'pointed', trim: PALE }));
    b.at(0, 6.3, -4, () => cross(b, 0.8, { material: PALE }));
    use(b, PALE).box(4.4, 0.6, 4.2, { y: -0.6, z: -2.1 });
    b.solid(() => b.at({ z: -5.5 }, () => b.stairs(3.6, 0.15, 0.32, 4, { y: -0.6 })));
  });
}

/** Five sides of a decagon with tall lancets and a steep tiled roof. */
function apse(b: ModelBuilderApi): void {
  const r = 4.4, h = EAVES - 1.2, z = FRONT + D, plan = Array.from({ length: 6 }, (_, i): Vec2 => [r * Math.cos((i * Math.PI) / 5), z + r * Math.sin((i * Math.PI) / 5)]).reverse();
  use(b, STONE).extrude(plan, h);
  use(b, ROOF).cone(r + 0.25, 5.6, { y: h, z, segments: b.lod === 2 ? 40 : 10, flat: true });
  for (let i = 0; i < 5; i++) {
    windows(b, { w: 1.05, h: 5, head: 'pointed', trim: PALE, glass: 'stained-glass', joinery: '#6d6455' }, bayPlaces(plan[i]!, plan[i + 1]!, 1, [FLOOR + 3]));
    windows(b, { w: 0.7, h: 1.6, head: 'pointed', trim: PALE }, bayPlaces(plan[i]!, plan[i + 1]!, 1, [2.8]));
  }
  if (b.detail) for (const [x, zz] of plan.slice(1, 5)) use(b, STONE).box(0.8, h - 1.5, 0.8, { x: x * 1.06, z: z + (zz - z) * 1.06, ry: Math.atan2(x, zz - z), skip: 'b' });
}

/** Slender round stair turret with an open bell storey and a stone spire. */
function turret(b: ModelBuilderApi): void {
  const r = 1.35, belfry = EAVES + 3.4, sides = 8;
  b.at({ x: W / 2 + 0.75, z: FRONT + 1.4 }, () => {
    use(b, STONE).cylinder(r, belfry, { segments: b.lod === 2 ? 16 : sides, flat: true, caps: false });
    if (b.lod < 2) {
      use(b, PALE).cylinder(r + 0.18, 0.3, { y: belfry, segments: sides, flat: true }).cylinder(r + 0.12, 0.25, { y: EAVES - 1.5, segments: sides, flat: true });
      use(b, PALE).ring(sides, r - 0.12, () => b.box(0.24, 2.7, 0.24, { y: belfry + 0.3 }));
      b.mat('brass', '#8a7440').lathe([[0.42, 0], [0.36, 0.12], [0.22, 0.5], [0.05, 0.62]], { y: belfry + 1.6, segments: 12 }).cylinder(0.04, 1.2, { y: belfry + 2.1, segments: 6 });
      use(b, PALE).cylinder(r + 0.14, 0.35, { y: belfry + 3, segments: sides, flat: true });
      if (b.detail) use(b, PALE).ring(4, r, () => archFrame(b, 0.3, 1.5, 'pointed', 0.12, 0.08, 0, FLOOR + 5, -0.02));
    } else use(b, PALE).cylinder(r - 0.1, 3, { y: belfry, segments: 16 });
    use(b, PALE).cone(r + 0.2, 6.2, { y: belfry + 3.35, segments: b.lod === 2 ? 16 : sides, flat: true });
    b.at(0, belfry + 9.4, 0, () => cross(b, 1.1));
  });
}

export default {
  build(b) {
    nave(b);
    westFront(b);
    turret(b);
    b.at({ z: FRONT + D, ry: Math.PI }, () => {
      use(b, STONE);
      face(b, [[-W / 2, 0], [-W / 2, EAVES], [W / 2, EAVES], [W / 2, 0]], 0, 0, -0.02);
      pediment(b, W, RIDGE - EAVES + 0.2, 0, EAVES, -0.02);
    });
    apse(b);
    b.collideBox(W, RIDGE - 3, D, { z: MID }).collideCylinder(4.2, EAVES, { z: FRONT + D }).collideCylinder(1.5, EAVES + 6, { x: W / 2 + 0.75, z: FRONT + 1.4 });
    for (const x of [-1.65, 1.65]) b.collideBox(0.7, 4, 3.8, { x, y: FLOOR, z: FRONT - 1.9 });
    b.collideBox(4.4, 0.6, 4.2, { y: FLOOR - 0.6, z: FRONT - 2.1 });
    b.light([0, FLOOR + 3.2, FRONT - 1.5], { color: '#ffd9a0', intensity: 30, range: 9, when: 'night' });
    b.anchor('door.main', [0, FLOOR, FRONT - 3.4]).anchor('photo.1', [-6, FLOOR - 0.6, FRONT - 15], Math.PI);
  },
} satisfies LandmarkBuilder;
