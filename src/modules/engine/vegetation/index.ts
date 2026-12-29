import type { TileKey, GameModule, JobMap, PhysicsService, QualityPreset, RenderService, Unsubscribe, WorldService } from '@contracts';
import { FADE_SECONDS, surfaceArrays } from '@kit/render/index.ts';
import { Grass, TUFTS } from './grass.ts';
import { GroundWindow } from './ground-window.ts';
import { takePictures, type PictureAtlas } from './picture-atlas.ts';
import { PlantField } from './plant-field.ts';
import { PlantScene } from './plant-nodes.ts';
import { PlantPool } from './plant-pool.ts';
import { Planting } from './planting.ts';
import { fullWood } from './reach.ts';
import { Trunks } from './trunks.ts';
import { ViewCone } from './view-cone.ts';

let render: RenderService, world: WorldService;
let pool: PlantPool, planting: Planting, ground: GroundWindow;
let scene: PlantScene | null = null, field: PlantField | null = null, grass: Grass | null = null, atlas: PictureAtlas | null = null, trunks: Trunks | null = null;
/** Tiles whose own trees are on their way, and when they stand. */
const covers = new Map<TileKey, number>();
let off: Unsubscribe[] = [];
const cone = new ViewCone();
/** Shapes and the woods on the horizon; workers begin while the other modules still start. */
let drawings: Promise<[JobMap['vegetation/shapes']['out'], JobMap['vegetation/far']['out'], void]>;
let version = -1, farList = false, wait = 0, ms = 0;

function configure(q: QualityPreset): void {
  if (!scene || !grass) return;
  scene.full.value = fullWood(q.nearRadius);
  scene.shadowReach.value = q.shadowDistance * 1.05;
  scene.fullFar.value = q.midRadius * 1.2;
  scene.farEnd.value = Math.min(12000, q.farRadius * 0.24);
  grass.configure(20 + 22 * q.density, q.density);
  version = -1;
}

export default {
  runsWhilePaused: true,

  init({ services, events, debug }) {
    render = services.get('render');
    world = services.get('world');
    const jobs = services.get('jobs'), { quality } = render, high = quality.level === 'high' || quality.level === 'ultra';
    pool = new PlantPool(high ? 64 : 32);
    planting = new Planting(pool, jobs);
    drawings = Promise.all([
      jobs.run('vegetation/shapes', null, { priority: 150 }),
      jobs.run('vegetation/far', { ground: world.far.ground, heights: world.far.heights, spacing: high ? 28 : 40 }, { priority: 50 }),
      surfaceArrays().ready,
    ]);
    // `start` reports a failure.
    drawings.catch(() => undefined);
    const terrain = services.tryGet('terrain');
    ground = new GroundWindow((key) => world.tile(key), (key) => planting.paved.get(key), terrain?.meadow.bind(terrain));
    planting.onPaved = (key) => ground.refresh(key);
    off = [
      world.addLayer({ id: 'vegetation', levels: ['near', 'mid'], order: 40, build: (view) => planting.build(view, 0.4 + 0.6 * render.quality.density) }),
      events.on('world:tile', ({ key, level }) => {
        planting.setLevel(key, level);
        // The woods of the far city stay until the trees of the tile have come.
        covers.delete(key);
        if (level === 'far') field?.cover(key, false);
        else covers.set(key, performance.now() + FADE_SECONDS * 2000);
        ground.refresh(key);
        version = -1;
      }),
      events.on('render:quality', ({ quality: q }) => configure(q)),
      debug.value('Vegetation', 'plants', () => `${pool.plants} in ${pool.used} of ${pool.capacity} blocks${pool.lost ? `, no room for ${pool.lost}` : ''}`),
      debug.value('Vegetation', 'drawn (leaves / few / pictures)', () => field?.counts ?? '-'),
      debug.value('Vegetation', 'draw calls, triangles', () => (field ? `${field.drawCalls + (grass?.mesh.visible ? 1 : 0)}, ${Math.round((field.triangles + (grass?.patches ?? 0) * TUFTS * 2) / 1000)} K` : '-')),
      debug.value('Vegetation', 'list ms', () => ms.toFixed(2)),
      debug.value('Vegetation', 'trunk blocks', () => trunks?.blocks ?? 0),
    ];
    const physics: PhysicsService | undefined = services.tryGet('physics');
    if (physics) {
      trunks = new Trunks(physics, pool);
      planting.onRemove = (blocks) => trunks?.forget(blocks);
    }
  },

  async start() {
    const { quality } = render, high = quality.level === 'high' || quality.level === 'ultra', [shapes, far] = await drawings;
    scene = new PlantScene(shapes.vertices, shapes.sizes);
    atlas = takePictures(render.renderer, scene, high ? [64, 96] : [40, 60]);
    field = new PlantField(scene, pool, atlas, far);
    grass = new Grass(scene, ground.texture);
    field.root.add(grass.mesh);
    for (const key of Object.keys(world.index.tiles) as Array<keyof typeof world.index.tiles>) if (world.tileLevel(key) !== 'far') field.cover(key, true);
    configure(quality);
    render.scene.add(field.root);
  },

  lateUpdate(dt) {
    if (!field || !grass) return;
    const { camera } = render, { x, z } = camera.position;
    camera.updateMatrixWorld();
    ground.follow(x, z);
    const now = performance.now();
    scene!.coming.value = pool.arrive(now, FADE_SECONDS * 1000);
    for (const [key, at] of covers) if (at < now) {
      covers.delete(key);
      field.cover(key, true);
      farList = true;
    }
    if (version !== pool.version || cone.moved(camera)) {
      const t = performance.now();
      version = pool.version;
      cone.set(camera);
      field.list(cone, render.quality.shadowDistance);
      grass.list(cone, field.root.position.x, field.root.position.z, world.groundHeight(x, z));
      ms += (performance.now() - t - ms) * 0.2;
      farList = true;
    } else if (farList) {
      // The horizon may be one frame late.
      field.listFar(cone);
      farList = false;
    }
    field.look(camera, render.sceneSize?.[1] ?? render.size.height);
    if (trunks && (wait -= dt) < 0) {
      wait = 0.2;
      trunks.update(x, z);
    }
  },

  dispose() {
    for (const fn of off) fn();
    off = [];
    covers.clear();
    trunks?.dispose();
    grass?.dispose();
    field?.dispose();
    atlas?.dispose();
    scene?.vertices.dispose();
    ground.dispose();
    pool.dispose();
    scene = field = grass = atlas = trunks = null;
  },
} satisfies GameModule;
