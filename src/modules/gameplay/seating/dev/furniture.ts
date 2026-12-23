import type { Object3D } from 'three/webgpu';
import type { ModelBuilderApi, ModelService, PhysicsService, Vec3 } from '@contracts';
import type { SpotKind, SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import { buildModel } from '@kit/model/index.ts';

interface Piece {
  id: string;
  /** Middle of the piece on the ground, front to the south. */
  at: Vec3;
  draw(b: ModelBuilderApi): void;
  /** Boxes that stop the player: middle, size. */
  solid: ReadonlyArray<readonly [Vec3, Vec3]>;
  /** Relative to `at`; yaw 0 looks north. */
  spots: ReadonlyArray<{ kind: SpotKind; position: Vec3; yaw: number; pose?: 'sit' | 'lean'; tags?: string[] }>;
}

const S = Math.PI, legs = (b: ModelBuilderApi, w: number, d: number, h: number): void => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.04, h, 0.04, { x: (x * w) / 2, z: (z * d) / 2 });
};

/** The seat types of the city in the sizes they really have, drawn plainly. */
export const PIECES: readonly Piece[] = [
  {
    id: 'chair', at: [0, 0, 0], solid: [[[0, 0.23, 0], [0.42, 0.46, 0.42]], [[0, 0.65, -0.2], [0.42, 0.4, 0.05]]],
    draw: (b) => (b.mat('wood-dark'), legs(b, 0.38, 0.38, 0.44), b.box(0.42, 0.03, 0.42, { y: 0.43 }), b.box(0.42, 0.4, 0.03, { y: 0.5, z: -0.2 })),
    spots: [{ kind: 'seat', position: [0, 0.46, 0.02], yaw: S }],
  },
  {
    id: 'bench', at: [4, 0, 0], solid: [[[0, 0.21, 0], [1.6, 0.42, 0.5]], [[0, 0.65, -0.26], [1.6, 0.45, 0.06]]],
    draw: (b) => (b.mat('iron-black'), b.box(0.06, 0.4, 0.46, { x: -0.7 }), b.box(0.06, 0.4, 0.46, { x: 0.7 }), b.mat('wood-light').box(1.6, 0.03, 0.46, { y: 0.4 }), b.box(1.6, 0.34, 0.03, { y: 0.5, z: -0.25 })),
    spots: [{ kind: 'seat', position: [-0.4, 0.43, 0], yaw: S }, { kind: 'seat', position: [0.4, 0.43, 0], yaw: S }],
  },
  {
    // Tea house: low stools around a low table.
    id: 'tea', at: [8, 0, 0], solid: [[[0, 0.25, 0.62], [0.5, 0.5, 0.5]], [[0, 0.16, 0], [0.3, 0.33, 0.3]], [[0, 0.16, 1.24], [0.3, 0.33, 0.3]]],
    draw: (b) => {
      b.mat('wood-dark');
      b.at(0, 0, 0.62, (c) => (legs(c, 0.42, 0.42, 0.48), c.box(0.5, 0.03, 0.5, { y: 0.48 })));
      for (const z of [0, 1.24]) b.at(0, 0, z, (c) => (legs(c, 0.26, 0.26, 0.3), c.mat('kilim').box(0.3, 0.04, 0.3, { y: 0.3 }), c.mat('wood-dark')));
    },
    spots: [{ kind: 'seat', position: [0, 0.34, 0], yaw: S, tags: ['cafe', 'playground-tea'] }, { kind: 'seat', position: [0, 0.34, 1.24], yaw: 0, tags: ['cafe', 'playground-tea'] }],
  },
  {
    id: 'bar-stool', at: [12, 0, 0], solid: [[[0, 0.36, 0], [0.34, 0.72, 0.34]]],
    draw: (b) => (b.mat('steel').cylinder(0.2, 0.02).cylinder(0.03, 0.7), b.mat('leather', '#7a2f25').cylinder(0.18, 0.05, { y: 0.7 })),
    spots: [{ kind: 'seat', position: [0, 0.75, 0], yaw: S }],
  },
  {
    id: 'wall', at: [16, 0, 0], solid: [[[0, 0.3, 0], [3, 0.6, 0.35]]],
    draw: (b) => b.mat('limestone').box(3, 0.6, 0.35),
    spots: [{ kind: 'seat', position: [0, 0.6, 0], yaw: S, tags: ['edge', 'wall'] }],
  },
  {
    id: 'steps', at: [20, 0, -1], solid: [[[0, 0.08, 0.6], [4, 0.16, 0.3]], [[0, 0.16, 0.3], [4, 0.32, 0.3]], [[0, 0.24, 0], [4, 0.48, 0.3]], [[0, 0.32, -1.15], [4, 0.64, 2]]],
    draw: (b) => (b.mat('marble-grey'), b.box(4, 0.16, 0.3, { z: 0.6 }), b.box(4, 0.32, 0.3, { z: 0.3 }), b.box(4, 0.48, 0.3), b.box(4, 0.64, 2, { z: -1.15 })),
    spots: [{ kind: 'seat', position: [0, 0.48, 0.02], yaw: S, tags: ['edge', 'steps'] }],
  },
  {
    // The rim itself is the edge of the ground, see `ground` in the playground.
    id: 'quay', at: [24, 0, 11.2], solid: [], draw: (b) => b.mat('granite').box(4, 0.02, 0.5, { z: -0.25 }),
    spots: [{ kind: 'seat', position: [0, 0, -0.6], yaw: S, tags: ['edge', 'quay'] }],
  },
  {
    id: 'railing', at: [28, 0, 0], solid: [[[0, 0.5, 0.5], [3, 1, 0.06]]],
    draw: (b) => {
      b.mat('iron-black').box(3, 0.05, 0.06, { y: 0.98, z: 0.5 });
      for (let i = 0; i < 13; i++) b.box(0.025, 0.98, 0.025, { x: -1.44 + i * 0.24, z: 0.5 });
    },
    spots: [{ kind: 'lean', position: [0, 0, 0.08], yaw: S, pose: 'lean', tags: ['edge', 'rail'] }],
  },
  {
    id: 'bin', at: [4, 0, 6], solid: [[[0, 0.45, 0], [0.45, 0.9, 0.45]]],
    draw: (b) => (b.mat('metal-painted', '#2f6b46').cylinder(0.2, 0.82, { top: 0.24 }), b.mat('black').cylinder(0.2, 0.7)),
    // Where somebody stands who throws something in, looking at it.
    spots: [{ kind: 'bin', position: [0, 0, 0.55], yaw: 0 }],
  },
];

/** Puts everything into the world the way a district would. */
export function furnish(physics: PhysicsService, places: SpotService, picture?: { scene: Object3D; models: ModelService }): void {
  for (const { id, at, draw, solid, spots } of PIECES) {
    // Tests run without a picture.
    const root = picture?.models.instantiate(`playground/${id}`, () => buildModel(draw)).root;
    root?.position.set(...at);
    if (root) picture!.scene.add(root);
    if (solid.length) physics.addStatic(solid.map(([center, size]) => ({ shape: 'box' as const, center, halfExtents: [size[0] / 2, size[1] / 2, size[2] / 2] })), { position: at, yaw: 0 });
    const list: WorldSpot[] = spots.map((s) => ({ ...s, position: [at[0] + s.position[0], at[1] + s.position[1], at[2] + s.position[2]] }));
    places.add(list);
  }
}
