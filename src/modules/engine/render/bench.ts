import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, PlaneGeometry, PointLight, SphereGeometry, type BufferGeometry, type Scene } from 'three/webgpu';
import { float, floor, fract, hash, mix, positionWorld, step, vec3 } from 'three/tsl';
import type { GameContext } from '@contracts';
import { globals } from '@kit/render/globals.ts';

/**
 * Test scene without any other module: `?only=render&bench=1000&time=22`. A street with that many separate meshes, thin railings,
 * lamps, chrome, a far skyline at 2 to 50 km and a ball that crosses the view. It judges exposure, every effect and the CPU cost per draw call.
 */
export function buildBench(scene: Scene, ctx: GameContext): void {
  const count = Number(ctx.params.get('bench')) || 1000;
  const time = Number(ctx.params.get('time') ?? 11);
  const night = time < 6 || time > 20 ? 1 : 0;
  const rng = ctx.rng('bench');
  globals.night.value = night;

  const root = new Group();
  root.name = 'bench';
  scene.add(root);
  scene.background = new Color(night ? '#060a14' : '#9dbfe0');
  scene.fog = new Fog(night ? '#0a1020' : '#b4cbe0', 1500, 45000);
  const sun = new DirectionalLight(night ? '#9db4e0' : '#fff0da', night ? 0.12 : 3.4);
  sun.position.set(90, 130, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
  root.add(sun, sun.target, new HemisphereLight(night ? '#1d2a4a' : '#b8d4f2', night ? '#0c0d10' : '#6f675c', night ? 0.35 : 1.3));

  const add = (geometry: BufferGeometry, material: MeshStandardNodeMaterial, x: number, y: number, z: number, parent: Group = root): Mesh => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    parent.add(m);
    return m;
  };
  const ground = new Mesh(new PlaneGeometry(4000, 4000, 80, 80).rotateX(-Math.PI / 2), new MeshStandardNodeMaterial({ color: '#8a8880', roughness: 0.95 }));
  // Off the round numbers: a vertex exactly in the plane of the camera breaks the software renderer.
  ground.position.set(7, 0, 7);
  ground.receiveShadow = true;
  root.add(ground);
  const road = new Mesh(new PlaneGeometry(12, 1200, 1, 60).rotateX(-Math.PI / 2), new MeshStandardNodeMaterial({ color: '#4c4c4d', roughness: 0.85 }));
  road.position.set(0, 0.02, 7);
  road.receiveShadow = true;
  root.add(road);

  // Facades with windows that light up at night.
  const facade = new MeshStandardNodeMaterial({ roughness: 0.9 });
  const cell = floor(positionWorld.mul(vec3(0.4, 0.33, 0.4))), inside = fract(positionWorld.mul(vec3(0.4, 0.33, 0.4)));
  const along = step(0.3, inside.x.add(inside.z).mod(1)).mul(step(0.35, inside.y)).mul(step(inside.y, 0.8));
  const wall = mix(vec3(0.72, 0.55, 0.4), vec3(0.8, 0.77, 0.7), hash(floor(positionWorld.z.div(14)).add(floor(positionWorld.x.div(20)).mul(31)).add(5000)));
  facade.colorNode = mix(wall, vec3(0.05, 0.07, 0.09), along);
  facade.emissiveNode = vec3(1, 0.7, 0.38).mul(along).mul(step(0.62, hash(cell.x.add(cell.y.mul(57)).add(cell.z.mul(131)).add(50000)))).mul(float(night * 1.1));

  const buildings = Math.round(count * 0.3);
  for (let i = 0; i < buildings; i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) % 40, depth = Math.floor(i / 80);
    const h = rng.range(9, 24);
    add(new BoxGeometry(12, h, 13.4), facade, side * (15 + depth * 20), h / 2, 20 - row * 14);
  }
  // Street furniture, cars and people as single meshes.
  const dark = new MeshStandardNodeMaterial({ color: '#2b3035', roughness: 0.5, metalness: 0.6 });
  const lamp = new MeshStandardNodeMaterial({ color: '#fff4dd', emissive: '#ffd9a0', emissiveIntensity: night * 14 });
  const pole = new CylinderGeometry(0.06, 0.09, 6, 8), bulb = new SphereGeometry(0.22, 12, 8), rail = new BoxGeometry(0.03, 0.9, 0.03), bar = new BoxGeometry(0.04, 0.05, 14);
  for (let i = 0; i < 24; i++) {
    const z = 10 - i * 14;
    for (const s of [-1, 1]) {
      add(pole, dark, s * 6.6, 3, z);
      add(bulb, lamp, s * 6.6, 6.1, z);
      add(bar, dark, s * 6.3, 0.95, z);
    }
    if (night && i < 6) {
      const p = new PointLight('#ffce92', 60, 22);
      p.position.set(i % 2 ? 6 : -6, 5.8, z);
      root.add(p);
    }
  }
  const paints = ['#b3261e', '#e8e4da', '#1f3f66', '#f2b705', '#30343a'].map((color) => new MeshStandardNodeMaterial({ color, roughness: 0.25, metalness: 0.3 }));
  const body = new BoxGeometry(1.8, 0.75, 4.3).translate(0, 0.65, 0), cabin = new BoxGeometry(1.55, 0.6, 2.2).translate(0, 1.3, 0.1), wheel = new CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(Math.PI / 2);
  for (let i = root.children.length, n = 0; i < count; n++) {
    const side = n % 2 ? 1 : -1, x = side * (4.7 + Math.floor(n / 120) * 22), z = 6 - (Math.floor(n / 2) % 60) * 6.2;
    if (n % 3 === 2) {
      i += 1;
      add(rail, dark, side * 6.3, 0.5, 9 - n * 0.35);
      continue;
    }
    add(body, paints[n % 5]!, x, 0, z);
    add(cabin, dark, x, 0, z);
    for (const [dx, dz] of [[-0.85, -1.35], [0.85, -1.35], [-0.85, 1.35], [0.85, 1.35]] as const) add(wheel, dark, x + dx, 0.33, z + dz);
    i += 6;
  }
  add(new SphereGeometry(0.9, 48, 32), new MeshStandardNodeMaterial({ color: '#ffffff', roughness: 0.08, metalness: 1 }), 2.2, 0.9, -7);
  add(new SphereGeometry(0.9, 48, 32), new MeshStandardNodeMaterial({ color: '#f4f2ec', roughness: 0.9 }), -1.6, 0.9, -7);

  // The far skyline: does it survive the depth buffer and the far plane?
  const far = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new MeshStandardNodeMaterial({ color: '#c9c2b4' }), 900);
  const spires = new InstancedMesh(new ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0), new MeshStandardNodeMaterial({ color: '#8d9296' }), 60);
  const m = new Matrix4();
  for (let i = 0; i < far.count; i++) {
    const a = rng.range(-1.2, 1.2), d = 2000 * 25 ** rng.next(), h = rng.range(0.004, 0.02) * d;
    far.setMatrixAt(i, m.makeScale(d * 0.012, h, d * 0.012).setPosition(Math.sin(a) * d, 0, -Math.cos(a) * d));
    if (i < spires.count) spires.setMatrixAt(i, m.makeScale(d * 0.003, h * 2.6, d * 0.003).setPosition(Math.sin(a) * d * 0.98, 0, -Math.cos(a) * d * 0.98));
  }
  far.frustumCulled = spires.frustumCulled = false;
  root.add(far, spires);

  const ball = new Mesh(new SphereGeometry(0.5, 24, 16), paints[0]);
  ball.name = 'moving';
  ball.castShadow = true;
  ball.onBeforeRender = () => void ball.position.set(Math.sin(performance.now() / 600) * 5, 1.6, -11);
  root.add(ball);
}
