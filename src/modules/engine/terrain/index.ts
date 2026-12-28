import type { DataTexture } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { GameModule, JobService, PhysicsService, QualityPreset, RenderService, TileView, Unsubscribe, WorldService } from '@contracts';
import { groundIndex, HEIGHT_ROW, innerHeights, TILE_SIZE } from '@kit/world/index.ts';
import { EdgeGround } from './edge-ground.ts';
import { FarGround } from './far-ground.ts';
import { lookTable } from './ground-shading.ts';
import { Meadow } from './meadow.ts';
import { NOISE_SIZE } from './noise-image.ts';
import { flatTexture, NOISE } from './textures.ts';
import { TileGround, type PoolSize } from './tile-ground.ts';

let render: RenderService, world: WorldService;
let tiles: TileGround, far: FarGround, edge: EdgeGround | null = null;
let shared: DataTexture[] = [];
let off: Unsubscribe[] = [];

/** Room for every tile the rings can hold at once: a disc of the mid ring, a stretched near ring, and tiles that are being swapped. */
function poolSize(q: QualityPreset): PoolSize {
  const mid = q.midRadius + 620, near = q.nearRadius + 460;
  return {
    tiles: Math.min(256, Math.ceil((Math.PI * mid * mid) / TILE_SIZE ** 2) + 28),
    near: Math.ceil((Math.PI * near * near + 2 * near * 600) / TILE_SIZE ** 2) + 12,
  };
}

async function collider(physics: PhysicsService, jobs: JobService, view: TileView): Promise<void> {
  const { signal, priority } = view, shore = view.data.ground.includes(groundIndex('sea')) ? await jobs.run('terrain/shore', view.source, { signal, priority }) : null;
  if (signal.aborted) return;
  const field = { shape: 'heightfield', cells: HEIGHT_ROW - 3, size: TILE_SIZE, heights: shore?.heights ?? innerHeights(view.data.heights) } as const;
  view.onDispose(physics.addStatic(
    shore ? [field, { shape: 'mesh', positions: shore.positions, indices: shore.indices }] : [field],
    { position: [view.data.x, 0, view.data.z], yaw: 0 }, 'terrain',
  ));
}

export default {
  runsWhilePaused: true,
  async init(ctx) {
    const { services, events, debug } = ctx;
    render = services.get('render');
    world = services.get('world');
    const jobs = services.get('jobs');
    const picture = await jobs.run('terrain/far', { heights: world.far.heights, ground: world.far.ground }, { priority: 200 });
    const noise = flatTexture(picture.noise, NOISE_SIZE, NOISE_SIZE, NOISE, 'noise'), table = lookTable();
    shared = [noise, table];
    far = new FarGround(picture, world.far, noise, table);
    const near = uniform(render.quality.nearRadius), mid = uniform(render.quality.midRadius);
    tiles = new TileGround(poolSize(render.quality), noise, table, { near, mid, far: far.picture });
    services.provide('terrain', new Meadow(picture.noise));
    render.scene.add(tiles.root, far.mesh);
    off = [
      world.addLayer({ id: 'terrain', levels: ['near', 'mid'], order: 0, required: true, build: (view) => tiles.add(view, jobs) }),
      events.on('world:tile', ({ key, level }) => far.cut(key, tiles.setLevel(key, level))),
      events.on('render:quality', ({ quality }) => {
        [near.value, mid.value] = [quality.nearRadius, quality.midRadius];
        tiles.reserve(poolSize(quality));
      }),
      debug.value('World', 'terrain pool', () => tiles.usage),
      debug.value('World', 'far patches', () => far.patches),
      debug.value('World', 'solid ground past the edge', () => edge?.count ?? 0),
    ];
    const physics = services.tryGet('physics');
    if (physics) edge = new EdgeGround(world, physics);
    if (physics) off.push(world.addLayer({ id: 'terrain-collider', levels: ['near'], order: 1, required: true, build: (view) => collider(physics, jobs, view) }));
  },

  lateUpdate() {
    const { camera, quality } = render, { x, y, z } = camera.position;
    camera.updateMatrixWorld();
    tiles.update(camera);
    edge?.update(x, z);
    // Seen from above, with room for hills and for turning: a wedge around the way the camera looks. Looking steeply down everything counts.
    const e = camera.matrixWorld.elements, flat = Math.hypot(e[8], e[10]), fx = -e[8] / (flat || 1), fz = -e[10] / (flat || 1), p = camera.projectionMatrix.elements;
    const wide = Math.atan(Math.hypot(1 / p[0], 1 / p[5])) + 0.15, cos = Math.cos(wide), sin = Math.sin(wide), all = flat < 0.8 || wide > 1.5;
    far.update(x, z, Math.max(0, y - Math.max(0, world.groundHeight(x, z))), quality.farRadius, (px, pz, half) => {
      if (all) return true;
      const dx = px - x, dz = pz - z, ahead = dx * fx + dz * fz, aside = Math.abs(dx * fz - dz * fx);
      return aside * cos - ahead * sin < half * Math.SQRT2;
    });
  },

  dispose() {
    for (const fn of off) fn();
    edge?.dispose();
    tiles.dispose();
    far.dispose();
    for (const t of shared) t.dispose();
  },
} satisfies GameModule;
