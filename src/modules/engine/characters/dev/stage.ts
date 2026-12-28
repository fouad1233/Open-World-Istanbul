/** Just enough game around the module: a renderer, a sun, a plane, and jobs that run right here. */
import * as THREE from 'three/webgpu';
import type { GameContext, JobHandler, JobService, QualityPreset, RenderService } from '@contracts';

const handlers = import.meta.glob<JobHandler<unknown, unknown>>('../jobs/*.ts', { import: 'default' });

export interface Stage {
  readonly ctx: GameContext;
  readonly renderer: THREE.WebGPURenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly waiting: () => number;
  service<T>(name: string): T;
  draw(): void;
}

export async function makeStage(webgl: boolean, evening: boolean, reach: number): Promise<Stage> {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: webgl }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 900);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);
  await renderer.init();
  scene.background = new THREE.Color(evening ? '#c9a48c' : '#a9c3dc');
  scene.fog = new THREE.Fog(evening ? '#c9a48c' : '#a9c3dc', 60, 320);
  scene.add(new THREE.HemisphereLight(evening ? '#8794b8' : '#bcd3ee', evening ? '#6b5a4c' : '#8f8878', evening ? 1.1 : 1.5));
  const sun = new THREE.DirectionalLight(evening ? '#ffb070' : '#fff0da', evening ? 3 : 3.4);
  sun.position.set(-26, evening ? 13 : 38, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 120 });
  // As in the cascades of the game: with less, every shirt carries wavy bands of its own shadow.
  sun.shadow.normalBias = ((reach * 2) / 2048) * 1.4 + 0.012;
  scene.add(sun, sun.target);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#9b958a', roughness: 0.95 }));
  plane.receiveShadow = true;
  scene.add(plane, new THREE.GridHelper(200, 100, '#857f75', '#8d877d'));

  let busy = 0;
  const jobs: JobService = {
    async run(name, input) {
      busy++;
      try {
        const load = handlers[`../jobs/${name.split('/')[1]}.ts`]!;
        // Workers get copies; whoever keeps a reference by mistake is found here.
        return (await (await load())(structuredClone(input))).output as never;
      } finally {
        busy--;
      }
    },
    main: async (task) => task(),
    get pending() { return { worker: busy, main: 0 }; },
  };
  const quality = { level: 'high', shadowDistance: 260 } as QualityPreset, render = { renderer, scene, camera, quality, backend: webgl ? 'webgl2' : 'webgpu' } as unknown as RenderService;
  const services = new Map<string, unknown>([['jobs', jobs], ['render', render]]), log = { debug() {}, info() {}, warn: console.warn, error: console.error };
  const ctx = {
    services: { get: (n: string) => services.get(n), tryGet: (n: string) => services.get(n), has: (n: string) => services.has(n), provide: (n: string, s: unknown) => services.set(n, s) },
    debug: { value: () => () => {}, action: () => () => {}, slider: () => () => {}, toggle: () => () => {}, items: [] }, log: () => log,
    time: { paused: false },
  } as unknown as GameContext;
  return {
    ctx, renderer, scene, camera, waiting: () => busy, service: (n) => services.get(n) as never,
    draw() {
      sun.target.position.set(camera.position.x, 0, camera.position.z).add(camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(18));
      sun.position.copy(sun.target.position).add(new THREE.Vector3(-26, evening ? 13 : 38, 22));
      renderer.render(scene, camera);
    },
  };
}
