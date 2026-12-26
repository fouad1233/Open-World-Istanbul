import { Group, Mesh, Vector2, type Material } from 'three/webgpu';
import type { ModelService, RenderService, VehicleDef } from '@contracts';
import '@contracts/ext/models.ts';
import { classMaterial } from '@kit/render/index.ts';
import { VehicleModels } from '../models.ts';
import { carMaterial, type CarSurface } from './car-materials.ts';

/** Cars drive past from the first minute on: one has moving parts, the other copies of it stand at the kerb. */
const SAMPLE = 'taxi', PLACE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** The rest of the city must not push it out of the loading screen. */
const URGENT = 60;

/** Has the shaders of all surfaces of a vehicle written before the first one comes near, for models with moving parts and for stiff ones. */
export async function rehearse(render: RenderService, models: ModelService, vehicles: { load(id: string): Promise<VehicleDef>; readonly models: VehicleModels }): Promise<void> {
  const { data } = await vehicles.models.get(await vehicles.load(SAMPLE), 0, undefined, URGENT), key = VehicleModels.key(SAMPLE, 0), wear = new Vector2(0.3, 0.5);
  const prepared = await models.prepare?.(key, data, { priority: URGENT }), moving = models.instantiate(key, data), parked = models.instanced(key, data, PLACE, { colors: ['#ffffff'] });
  const surfaces = new Map<Material, readonly CarSurface[]>([[classMaterial('solid'), ['trim', 'trim']], [classMaterial('glass'), ['glass', 'glass']], [classMaterial('paint'), ['plain', 'fine']]]);
  try {
    await render.precompile(parked.root);
    for (const root of [moving.root, stiff(parked.root.children as Mesh[])]) for (const turn of [0, 1]) {
      const back: Array<() => void> = [];
      root.traverse((o) => {
        const mesh = o as Mesh, what = mesh.isMesh && surfaces.get(mesh.material as Material)?.[turn];
        if (!what) return;
        const { material } = mesh;
        back.push(() => (mesh.material = material));
        mesh.userData.wear = wear;
        mesh.material = carMaterial(what);
      });
      await render.precompile(root);
      for (const f of back) f();
    }
  } finally {
    moving.dispose();
    parked.dispose();
    prepared?.();
  }
}

/** The same parts once more, not as copies. */
function stiff(parts: readonly Mesh[]): Group {
  const root = new Group();
  for (const p of parts) {
    const mesh = new Mesh(p.geometry, p.material);
    mesh.castShadow = p.castShadow;
    mesh.receiveShadow = p.receiveShadow;
    root.add(mesh);
  }
  return root;
}
