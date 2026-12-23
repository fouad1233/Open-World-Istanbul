/**
 * The water without the city: an invented strait with a quay, a beach, a bridge, boats and houses.
 *
 *   npm run -s shot -- page src/modules/engine/water/dev/index.html --query "view=quay&time=13&wind=4"
 *
 * view = quay | wall | beach | bridge | high | wake | boat | under | half | lake | horn; several with commas give a contact sheet,
 *   each may change the rest of the query: `quay@time=19.3@wind=12,bridge@pitch=-30`. at=x,y,z replaces a view.
 * time, weather: need the environment module; plain = leave it out. wind = m/s from the north-east (negative: lodos).
 * hide = names of objects to leave out, with spaces. run = seconds the boats have been under way. check = compares the waves on the graphics card with `heightAt`.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Vector3, type Node, type Scene } from 'three/webgpu';
import { attribute, color, floor, fract, mix, positionLocal, positionWorld, smoothstep, step, vec2 } from 'three/tsl';
import type { GameModule, ModuleManifest, TileLayer, TileView, WeatherId, WorldService } from '@contracts';
import { hash2, Kernel, type ModuleSource } from '@core';
import { globals } from '@kit/render/globals.ts';
import type { WaterSystem } from '../water-system.ts';
import { compareWaves } from './compare-waves.ts';
import { BRIDGE_PIERS, BRIDGE_Z, buildings, farHeights, groundHeight, inland, quayX, tileData, tileKey } from './strait.ts';

const params = new URLSearchParams(location.search);
const num = (name: string, fallback: number): number => Number(params.get(name) ?? fallback);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});

const manifests = import.meta.glob<ModuleManifest>('/src/modules/engine/{jobs,render,environment,water}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/engine/{jobs,render,environment,water}/index.ts');
const sources = Object.entries(manifests).filter(([p]) => !(params.has('plain') && p.includes('environment')))
  .map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));

/** Named once for code and manifest of the stub; the manifest of the water itself has nothing to do with it. */
const STUB = 'world';

/** Stands in for the `world` module: a few tiles around the origin, no streaming. */
const world: GameModule = {
  init(ctx) {
    const far = { heights: farHeights(), buildings: buildings() }, scene = ctx.services.get('render').scene;
    const service = {
      far,
      isWater: (x: number, z: number) => inland(x, z) < 0,
      groundHeight,
      addLayer(layer: TileLayer) {
        for (let tz = -4; tz < 3; tz++) for (let tx = -3; tx < 3; tx++) {
          const data = tileData(tx, tz);
          const group = new Group();
          group.position.set(data.x, 0, data.z);
          scene.add(group);
          void layer.build({ key: tileKey(tx, tz), level: 'near', data, group, onDispose: () => {} } as unknown as TileView);
        }
        return () => {};
      },
    };
    ctx.services.provide(STUB, service as unknown as WorldService);
  },
};
sources.push({ manifest: { id: 'strait', layer: 'engine', title: { tr: 'Boğaz', en: 'Strait' }, summary: 'test', provides: [STUB], requires: ['render'], order: 8 }, load: async () => ({ default: world }) });

function terrain(size: number, cells: number, hole: number, drop: number): Mesh {
  const g = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  const index: number[] = [], old = g.getIndex()!;
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)) - drop);
  for (let i = 0; i < old.count; i += 3) {
    const inside = [0, 1, 2].every((k) => Math.max(Math.abs(p.getX(old.getX(i + k))), Math.abs(p.getZ(old.getX(i + k)))) < hole);
    if (!inside) index.push(old.getX(i), old.getX(i + 1), old.getX(i + 2));
  }
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new MeshStandardNodeMaterial({ roughness: 0.95 });
  const h = positionWorld.y, sand = mix(color('#8d7c55'), color('#d3bf94'), smoothstep(-0.2, 0.7, h)), stone = color('#a6a298');
  const beach = step(0, positionWorld.x).mul(step(positionWorld.z.abs(), 350));
  const land = mix(mix(stone, sand, beach), color('#56693a'), smoothstep(2.2, 3.4, h));
  // Weed and mud below the waterline.
  m.colorNode = mix(mix(color('#2f3a2e'), sand, beach), land, smoothstep(-0.7, 0, h)) as unknown as Node<'color'>;
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

function build(scene: Scene): void {
  scene.add(terrain(2048, 220, 0, 0), terrain(14000, 140, 1000, 1.5));
  const solid = (c: string, roughness = 0.8): MeshStandardNodeMaterial => new MeshStandardNodeMaterial({ color: c, roughness });
  const add = (mesh: Mesh, x: number, y: number, z: number): Mesh => {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  // A quay wall with a crisp edge follows the western shore.
  const wall = new BufferGeometry(), points: number[] = [], faces: number[] = [];
  for (let k = 0; k <= 300; k++) {
    const z = -900 + k * 5, x = quayX(z);
    points.push(x - 5, 1.45, z, x, 1.45, z, x, -4, z);
    if (k) for (const [a, b] of [[0, 1], [1, 2]]) faces.push(k * 3 - 3 + a!, k * 3 + a!, k * 3 - 3 + b!, k * 3 - 3 + b!, k * 3 + a!, k * 3 + b!);
  }
  wall.setAttribute('position', new BufferAttribute(Float32Array.from(points), 3));
  wall.setIndex(faces);
  wall.computeVertexNormals();
  const masonry = solid('#9a968c');
  masonry.colorNode = mix(color('#363c2c'), color('#9a968c'), smoothstep(-0.15, 0.35, positionWorld.y)) as unknown as Node<'color'>;
  add(new Mesh(wall, masonry), 0, 0, 0);

  const b = buildings(), houses = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new MeshStandardNodeMaterial({ roughness: 0.9 }), b.count);
  const m = houses.material as MeshStandardNodeMaterial, matrix = new Matrix4(), turn = new Quaternion();
  const face = vec2(positionWorld.x.add(positionWorld.z), positionWorld.y).div(vec2(3.1, 3.2)), id = floor(face), pane = step(0.3, fract(face.x)).mul(step(0.35, fract(face.y)));
  const lit = step(0.62, fract(id.x.mul(12.9898).add(id.y.mul(78.233)).sin().mul(43758.5453)));
  m.emissiveNode = color('#ffc98a').mul(lit).mul(pane).mul(step(positionLocal.y, 0.98)).mul(globals.night).mul(0.35) as unknown as Node<'color'>;
  const walls = ['#d9cdb8', '#c9b79c', '#e4ddd0', '#b98f74', '#d6b98e', '#cfd2cf'].map((c) => new Color(c));
  for (let i = 0; i < b.count; i++) {
    houses.setMatrixAt(i, matrix.compose(new Vector3(b.xz[i * 2], b.y[i], b.xz[i * 2 + 1]), turn, new Vector3(b.width[i], b.height[i], b.depth[i])));
    houses.setColorAt(i, walls[Math.floor(hash2(i, 1) * walls.length)]!);
  }
  scene.add(houses);

  add(new Mesh(new BoxGeometry(1500, 3, 30), solid('#8f9499')), -40, 62.5, BRIDGE_Z);
  for (const [x, z] of BRIDGE_PIERS) add(new Mesh(new BoxGeometry(9, 170, 7), solid('#a9adb0')), x, 75, z);
  for (let i = 0; i < 9; i++) add(new Mesh(new CylinderGeometry(0.12, 0.16, 7), solid('#3a3d40')), quayX(120 - i * 32) - 3, 4.5, 120 - i * 32);
}

interface Boat { mesh: Mesh; radius: number; speed: number; width: number; x: number; z: number; heading: number; id: number }

function fleet(scene: Scene): Boat[] {
  const paint = (c: string): MeshStandardNodeMaterial => new MeshStandardNodeMaterial({ color: c, roughness: 0.5 });
  const boat = (id: number, length: number, width: number, height: number, c: string, x: number, z: number, heading: number, speed: number, radius = Infinity): Boat => {
    const mesh = new Mesh(new BoxGeometry(width, height, length * 0.8).translate(0, height * 0.32, length * 0.1), paint(c));
    const bow = new Mesh(new ConeGeometry(width * 0.7, length * 0.22, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1, height / width, 1).translate(0, height * 0.32, -length * 0.4), mesh.material);
    const cabin = new Mesh(new BoxGeometry(width * 0.75, height * 0.7, length * 0.5).translate(0, height * 1.1, length * 0.08), paint('#f2efe6'));
    mesh.add(bow, cabin);
    for (const part of [mesh, bow, cabin]) part.castShadow = true;
    scene.add(mesh);
    return { mesh, radius, speed, width, x, z, heading, id };
  };
  return [
    boat(1, 58, 12, 5, '#e9e4d6', -120, -160, 170, 6.5), boat(2, 11, 3, 1.8, '#c8452f', -330, 40, 20, 12, 130), boat(3, 30, 7, 3.4, '#2e5f8a', 210, 260, -12, 5),
    boat(4, 7, 2.2, 1.2, '#f3f3f0', -40, 120, -70, 15, 90), boat(5, 58, 12, 5, '#efeadd', 60, -1300, 8, 7), boat(6, 150, 23, 12, '#7c2f28', 90, -520, 184, 5),
    boat(7, 5, 1.8, 1, '#3f7a55', quayX(20) + 5, 20, 10, 0),
  ];
}

function sail(boats: readonly Boat[], water: WaterSystem, dt: number): void {
  for (const b of boats) {
    b.heading += (b.speed / b.radius) * dt * (180 / Math.PI);
    const a = (b.heading * Math.PI) / 180;
    b.x += Math.sin(a) * b.speed * dt;
    b.z -= Math.cos(a) * b.speed * dt;
    const y = water.heightAt(b.x, b.z), n = water.normalAt(b.x, b.z);
    b.mesh.position.set(b.x, y * Math.min(1, 6 / b.width), b.z);
    b.mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(n.x, n.y * (1 + b.width * 0.3), n.z).normalize()).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -a));
    water.addWake(b.id, b.mesh.position, -a, b.speed, b.width);
  }
}

/** x, y, z, heading, pitch */
const VIEWS: Record<string, readonly number[]> = {
  quay: [quayX(40) - 1.5, 3.1, 40, 62, -3], wall: [quayX(60) - 0.8, 3, 60, 14, -20], beach: [606, 2.9, 60, -52, -7], bridge: [-60, 66, BRIDGE_Z + 16, 176, -12], high: [-350, 1000, 1500, 12, -32],
  wake: [-150, 14, -130, 168, -14], boat: [-60, 3, 60, 150, -4], under: [quayX(30) + 14, -2.2, 30, -20, 8], half: [quayX(30) + 14, 0.02, 30, 20, 2], lake: [-690, 60, -190, 268, -22], horn: [-700, 9, 990, 262, -8],
};

async function main(): Promise<void> {
  const views = (params.get('view') ?? 'quay').split(','), columns = Math.ceil(Math.sqrt(views.length));
  const width = Math.floor(innerWidth / columns), height = Math.floor(innerHeight / Math.ceil(views.length / columns));
  Object.assign(document.getElementById('game')!.style, { width: `${width}px`, height: `${height}px` });
  const kernel = new Kernel(sources, { params, logLevel: 'warn' });
  Object.assign(window, { owi: kernel });
  await kernel.boot();
  const { services } = kernel.context, { scene, camera, stats, backend } = services.get('render'), water = services.get('water') as unknown as WaterSystem, environment = services.tryGet('environment');
  build(scene);
  const boats = fleet(scene);
  const started = performance.now(), seconds = num('run', 24);
  for (let t = 0; t < seconds; t += 1 / 30) {
    water.update(1 / 30);
    sail(boats, water, 1 / 30);
  }
  const simulated = Math.round(performance.now() - started);
  const arrange = (view: string): void => {
    const [name = 'quay', ...changes] = view.split('@'), q = new URLSearchParams(params);
    for (const change of changes) q.set(...(change.split('=') as [string, string]));
    const value = (key: string, fallback: number): number => Number(q.get(key) ?? fallback), wind = value('wind', NaN), time = value('time', 13);
    water.windOverride = Number.isFinite(wind) ? { x: -wind * 0.55, z: wind * 0.835 } : null;
    if (environment) {
      environment.timeScale = 0;
      environment.setWeather((q.get('weather') ?? 'few-clouds') as WeatherId, 0);
      environment.setTime(time);
    } else {
      const a = ((time - 6) / 12) * Math.PI;
      globals.sunDirection.value.set(Math.cos(a), Math.sin(a), 0.5).normalize();
      globals.night.value = Math.sin(a) < 0 ? 1 : 0;
    }
    for (const o of scene.children) if (['sea', 'sky'].includes(o.name)) o.visible = !q.get('hide')?.split(' ').includes(o.name);
    const at = q.get('at')?.split(',').map(Number) ?? VIEWS[name]!;
    camera.position.set(at[0]!, at[1]!, at[2]!);
    camera.rotation.set((value('pitch', at[4] ?? 0) * Math.PI) / 180, (-value('heading', at[3] ?? 0) * Math.PI) / 180, 0, 'YXZ');
    camera.fov = value('fov', 60);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  arrange(views[0]!);
  if (!params.has('shot')) {
    let last = performance.now();
    const loop = (): void => {
      const now = performance.now();
      sail(boats, water, Math.min(0.1, (now - last) / 1000));
      last = now;
      requestAnimationFrame(loop);
    };
    loop();
    kernel.run();
    return;
  }
  const report: Record<string, unknown> = {};
  if (params.has('check')) Object.assign(report, await compareWaves(services.get('render').renderer, water));
  const { renderer } = services.get('render'), device = (renderer.backend as unknown as { device?: GPUDevice }).device;
  const sheet = document.createElement('canvas'), frameMs: number[] = [], pen = sheet.getContext('2d')!;
  sheet.width = innerWidth;
  sheet.height = innerHeight;
  for (const [k, view] of views.entries()) {
    arrange(view);
    kernel.step(1 / 30);
    // The near shore map comes from a worker.
    for (let i = 0; i < 200 && !water.shared.shore.ready; i++) {
      water.follow();
      await new Promise((done) => setTimeout(done, 50));
    }
    // The first view also waits until sky and exposure have settled.
    const frames = num('frames', 2) + (k ? 0 : 3), start = performance.now();
    for (let i = 0; i < frames; i++) {
      kernel.step(1 / 30);
      if (i === frames - 1) pen.drawImage(renderer.domElement, (k % columns) * width, Math.floor(k / columns) * height, width, height);
      // Software rendering is slow: without waiting, the screenshot would run into its time limit.
      await device?.queue.onSubmittedWorkDone();
    }
    frameMs.push(Math.round((performance.now() - start) / frames));
  }
  const water3d = scene.children.filter((o) => ['sea', 'wakes', 'underwater'].includes(o.name) && o.visible).map((o) => o.name);
  sheet.style.cssText = 'position:fixed;inset:0;background:#000';
  document.body.append(sheet);
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) {
    water.update(0);
    water.follow();
  }
  Object.assign(report, { updateMs: +((performance.now() - t0) / 100).toFixed(3) });
  state.done = { backend, drawCalls: stats.drawCalls, triangles: stats.triangles, water: water3d, frameMs, simulated, wakes: water.stats.wakes, waveHeight: +water.waveHeightAt(camera.position.x, camera.position.z).toFixed(3), ...report,
    failed: [...kernel.reports.values()].filter((r) => r.state !== 'running').map((r) => `${r.id}: ${r.reason}`) };
}

main().catch((e: unknown) => (state.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
