import '@contracts/ext/buildings.ts';
import type { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import type { DistrictStyle, EnvironmentService, GameModule, JobService, PhysicsService, RenderService, TileKey, TileView, Unsubscribe, WorldService } from '@contracts';
import { defaultDistrictStyle, styleBook } from '@kit/facade/index.ts';
import { classMaterial } from '@kit/render/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { facadeMaterial } from './facade-material.ts';
import { facadeTextures, type FacadeTextures } from './facade-textures.ts';
import { facadeUniforms, litShares } from './facade-uniforms.ts';
import { FarCity } from './far/city.ts';
import { solidMesh, wallMesh } from './meshes.ts';
import { railMaterial } from './rail-material.ts';
import { ReliefRing } from './relief-ring.ts';

let render: RenderService, world: WorldService, jobs: JobService;
let physics: PhysicsService | undefined, environment: EnvironmentService | undefined;
let textures: FacadeTextures | null = null, walls: MeshPhysicalNodeMaterial, rails: MeshStandardNodeMaterial, relief: ReliefRing, far: FarCity | null = null;
let off: Unsubscribe[] = [];
let pieces = 0;
const loaded = new Set<TileKey>();

async function build(view: TileView): Promise<void> {
  if (!view.data.buildings.count) return;
  const { priority, signal, source, level } = view, styles = styleBook(view.data.buildings, source.districts, world.index.neighbourhoods);
  const shell = await jobs.run('buildings/shell', { source, styles, level }, { priority, signal });
  await jobs.main(() => {
    const area = [0, TILE_SIZE, 0, TILE_SIZE] as const, wall = wallMesh(shell.walls, shell.low, shell.high, walls), roof = solidMesh(shell.roofs, area, shell.low, shell.high, classMaterial('solid'), 'roofs');
    pieces += wall.geometry.instanceCount;
    // Shadows of the mid ring fall outside the shadow map.
    if (level === 'mid') wall.castShadow = roof.castShadow = false;
    view.group.add(wall, roof);
    view.onDispose(() => {
      pieces -= wall.geometry.instanceCount;
      for (const m of [wall, roof]) {
        m.removeFromParent();
        m.geometry.dispose();
      }
    });
  }, { priority, signal });
  if (level !== 'near') return;
  relief.add(view, styles);
  if (!physics) return;
  const { addStatic } = physics, at = { position: [view.data.x, 0, view.data.z] as const, yaw: 0 };
  for (const c of shell.colliders) if (c) await jobs.main(() => view.onDispose(addStatic.call(physics, [{ shape: 'mesh', ...c }], at, 'static')), { priority, signal });
}

/** District style of every neighbourhood of the city, for the far boxes. */
async function loadFar(): Promise<void> {
  const districts = new Map([...world.districts.values()].flatMap((d) => d.neighbourhoods.map((n) => [n, d.style] as const))), styles: Record<number, DistrictStyle> = {};
  world.index.neighbourhoods.forEach(({ municipality, name }, i) => (styles[i] = districts.get(`${municipality}/${name}`) ?? defaultDistrictStyle(municipality, name)));
  const data = await jobs.run('buildings/far', { buildings: world.far.buildings, styles }, { priority: 120 });
  far = new FarCity(data, world.far);
  for (const key of loaded) far.cut(key, true);
  render.scene.add(far.root);
}

export default {
  runsWhilePaused: true,
  async init(ctx) {
    const { services, events, debug } = ctx;
    render = services.get('render');
    world = services.get('world');
    jobs = services.get('jobs');
    physics = services.tryGet('physics');
    environment = services.tryGet('environment');
    textures = facadeTextures(await jobs.run('buildings/bays', null, { priority: 150 }));
    walls = facadeMaterial(textures);
    rails = railMaterial();
    relief = new ReliefRing(jobs, rails);
    facadeUniforms.relief.value = ReliefRing.reach;
    void loadFar().catch((e) => ctx.log('buildings').error('The far city could not be built.', e));
    off = [
      events.on('world:tile', ({ key, level }) => {
        if (level === 'far') loaded.delete(key);
        else loaded.add(key);
        far?.cut(key, level !== 'far');
      }),
      world.addLayer({ id: 'buildings', levels: ['near', 'mid'], order: 20, required: true, build }),
      debug.value('Buildings', 'wall pieces', () => pieces),
      debug.value('Buildings', 'relief', () => `${relief.cells} cells, ${Math.round(relief.triangles / 1000)} K triangles, ${relief.waiting} waiting`),
      debug.value('Buildings', 'far boxes', () => far?.drawn ?? 0),
      debug.toggle('Buildings', 'relief', { get: () => facadeUniforms.relief.value > 0, set: (on) => (facadeUniforms.relief.value = on ? ReliefRing.reach : 0) }),
    ];
  },

  lateUpdate() {
    const { x, y, z } = render.camera.position;
    relief.update(x, y, z);
    far?.update(render.camera, render.quality.farRadius);
    if (!environment) return;
    const lit = litShares(environment.timeOfDay);
    facadeUniforms.homes.value = lit.homes;
    facadeUniforms.offices.value = lit.offices;
    facadeUniforms.shops.value = lit.shops;
    // An evening lasts until the next noon.
    facadeUniforms.evening.value = Math.floor(environment.day + environment.timeOfDay / 24 - 0.5) % 97;
  },

  dispose() {
    for (const fn of off) fn();
    far?.dispose();
    far = null;
    loaded.clear();
    textures?.dispose();
    walls.dispose();
    rails.dispose();
  },
} satisfies GameModule;
