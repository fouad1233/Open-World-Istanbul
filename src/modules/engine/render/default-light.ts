import { Color, DirectionalLight, Fog, Group, HemisphereLight, type Scene } from 'three/webgpu';

/** Midday light for runs without the environment module, so a picture is never black. */
export function addDefaultLight(scene: Scene): void {
  const group = new Group();
  group.name = 'default-light';
  const sun = new DirectionalLight('#fff1dc', 3.2);
  sun.position.set(0.45, 0.8, 0.35).multiplyScalar(1000);
  group.add(new HemisphereLight('#bcd3ea', '#77706a', 1.5), sun, sun.target);
  scene.add(group);
  scene.background ??= new Color('#a9c3d9');
  scene.fog ??= new Fog('#a9c3d9', 2000, 40000);
}
