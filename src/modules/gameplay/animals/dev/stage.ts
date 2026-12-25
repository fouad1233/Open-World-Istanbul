/** Renderer, light, floor and a 1.75 m figure for the pages of this folder. */
import * as THREE from 'three/webgpu';
import { AnimalHerd, coatTexture } from '@kit/animal/index.ts';
import { bakeFamily, type FamilyBake } from '@kit/animal/bake.ts';
import { paintCoats } from '@kit/animal/coat/paint.ts';
import { globals } from '@kit/render/index.ts';

export const query = new URLSearchParams(location.search);
export const shot: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});
export const night = query.has('night');

export interface Stage { renderer: THREE.WebGPURenderer; scene: THREE.Scene; herds: { beast: AnimalHerd; bird: AnimalHerd }; live: { bake: FamilyBake; coats: THREE.DataArrayTexture }; triangles: [number, number]; bakeMs: number; paintMs: number; settled(): Promise<void> }

export async function stage(capacity: number, reach: number): Promise<Stage> {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: query.has('webgl') });
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = night ? 0.9 : 1.15;
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);
  await renderer.init();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night ? '#0b1020' : '#9fb9cf');
  scene.add(new THREE.HemisphereLight(night ? '#26345c' : '#bcd3ea', night ? '#141210' : '#8a8172', night ? 0.8 : 1.7));
  globals.night.value = night ? 1 : 0;
  const sun = new THREE.DirectionalLight(night ? '#9fb4e6' : '#fff0d8', night ? 0.35 : 3);
  sun.position.set(-3, 5.2, 4).multiplyScalar(reach / 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: reach * 4 });
  sun.shadow.normalBias = 0.002 * reach;
  scene.add(sun);

  const started = performance.now(), beast = bakeFamily('beast'), bird = bakeFamily('bird'), shaped = performance.now(), coats = coatTexture(paintCoats().data), painted = performance.now();
  const herds = { beast: new AnimalHerd('beast', beast, coats, capacity), bird: new AnimalHerd('bird', bird, coats, capacity) };
  return {
    renderer, scene, herds, live: { bake: beast, coats }, triangles: [beast.lods[0]!.indices.length / 3, beast.lods[1]!.indices.length / 3], bakeMs: Math.round(shaped - started), paintMs: Math.round(painted - shaped),
    settled: async () => void (await (renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone()),
  };
}

export function floor(radius: number, color: string, y = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color, roughness: 0.95 }));
  mesh.receiveShadow = true;
  mesh.position.y = y;
  return mesh;
}

/** Head, trunk, legs and arms of somebody 1.75 m tall. */
export function figure(): THREE.Object3D {
  const g = new THREE.Group(), m = new THREE.MeshStandardNodeMaterial({ color: '#b0764a', roughness: 0.8 });
  const part = (geometry: THREE.BufferGeometry, x: number, y: number): void => {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.position.set(x, y, 0);
    mesh.castShadow = true;
    g.add(mesh);
  };
  part(new THREE.SphereGeometry(0.115, 20, 16), 0, 1.635);
  part(new THREE.CapsuleGeometry(0.16, 0.36, 6, 16), 0, 1.18);
  for (const s of [-1, 1]) {
    part(new THREE.CapsuleGeometry(0.075, 0.72, 5, 12), s * 0.1, 0.45);
    part(new THREE.CapsuleGeometry(0.048, 0.56, 5, 12), s * 0.235, 1.1);
  }
  return g;
}
