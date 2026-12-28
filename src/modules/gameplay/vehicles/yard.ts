/** A small world for tests in Node: the real kernel, physics, entities and cars, two test vehicles, a flat ground. */
import { PerspectiveCamera, Scene } from 'three/webgpu';
import type { ColliderShape, EntityRef, GameContext, GameModule, InputService, JobHandler, JobService, ModuleManifest, RenderService, VehicleDef, VehicleManifest } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import { Catalogue } from './catalogue.ts';
import { buildVehicle } from './model-parts.ts';
import { VehicleSystem } from './system.ts';
import { Stage } from './view/stage.ts';

const manifests = import.meta.glob<ModuleManifest>('/src/modules/{engine/physics,engine/models,gameplay/entities,gameplay/cars,gameplay/player}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{engine/physics,engine/models,gameplay/entities,gameplay/cars,gameplay/player}/index.ts');

const wheels = (front: number, rear: number, half: number, radius: number): VehicleDef['wheels'] => [front, rear].flatMap((z, axle) => (half ? [-half, half] : [0]).map((x) => ({
  node: `wheel.${'fr'[axle]}${x < 0 ? 'l' : 'r'}`, position: [x, radius, z] as [number, number, number], radius, width: 0.2, steer: axle === 0, drive: axle === 1, handbrake: axle === 1,
})));

const base = { make: 'Test', model: 'Test', description: { tr: '', en: '' }, price: 0, traffic: 0, colors: ['#884422', '#335577'] };

export const SEDAN: VehicleDef = {
  ...base, id: 'sedan', kind: 'car', class: 'sedan', dimensions: { length: 4.5, width: 1.8, height: 1.45 }, wheels: wheels(-1.35, 1.35, 0.76, 0.31),
  physics: {
    type: 'car', mass: 1350, power: 90, topSpeedKmh: 190, gears: [3.6, 2, 1.35, 1, 0.8], redlineRpm: 6300, brakeForce: 14000, maxSteerDeg: 35, grip: 0.95, drift: 0.3,
    suspension: { hz: 1.5, damping: 0.45, travel: 0.2 }, downforce: 0, centreOfMass: [0, 0.5, -0.1],
  },
  seats: [
    { id: 'driver', role: 'driver', position: [-0.38, 0.52, -0.1], entry: [-1.45, 0, -0.2], door: 'door.fl', pose: 'sit-drive' },
    { id: 'front', role: 'passenger', position: [0.38, 0.52, -0.1], entry: [1.45, 0, -0.2], door: 'door.fr', pose: 'sit-ride' },
  ],
  sound: { engine: 'i4', horn: 'car', siren: 'police' },
  build(b, { lod }) {
    b.mat('paint').box(1.8, 0.8, 4.5, { y: 0.3 }).mat('glass').box(1.5, 0.4, 2, { y: 1.1 });
    b.mat('headlight').mirrorX((c) => c.box(0.3, 0.12, 0.05, { x: 0.65, y: 0.6, z: -2.26 }));
    b.mat('taillight').mirrorX((c) => c.box(0.3, 0.12, 0.05, { x: 0.65, y: 0.7, z: 2.26 }));
    b.mat('indicator').mirrorX((c) => c.box(0.1, 0.1, 0.05, { x: 0.85, y: 0.6, z: -2.26 }));
    if (lod > 0) return;
    b.mirrorX((c, s) => c.node(`door.f${s > 0 ? 'r' : 'l'}`, [0.9, 0.3, -0.7], (d) => d.mat('paint').box(0.04, 0.6, 1.1, { z: 0.55 }).mat('glass').box(0.02, 0.4, 1, { y: 0.6, z: 0.55 })));
    b.node('bonnet', [0, 1.1, -1], (d) => d.mat('paint').box(1.5, 0.03, 1.1, { z: -0.6 }));
    for (const w of SEDAN.wheels) b.node(w.node, w.position, (n) => n.mat('rubber').box(0.2, 0.6, 0.6, { y: -0.3 }));
  },
};

export const MOTO: VehicleDef = {
  ...base, id: 'moto', kind: 'bike', class: 'motorcycle', dimensions: { length: 2.1, width: 0.75, height: 1.15 }, wheels: wheels(-0.72, 0.7, 0, 0.31),
  physics: {
    type: 'bike', mass: 265, power: 60, topSpeedKmh: 200, gears: [2.6, 1.9, 1.5, 1.25, 1.1, 1], redlineRpm: 11000, brakeForce: 3400, maxSteerDeg: 32, grip: 1.1, drift: 0.3,
    suspension: { hz: 2.1, damping: 0.55, travel: 0.15 }, downforce: 0, centreOfMass: [0, 0.6, 0],
  },
  seats: [{ id: 'driver', role: 'driver', position: [0, 0.8, 0.1], entry: [-0.8, 0, 0], pose: 'sit-drive' }],
  sound: { engine: 'moto', horn: 'car' },
  build: (b) => {
    b.mat('paint').box(0.4, 0.6, 2, { y: 0.3 });
    b.at({ y: 0.9, z: -0.6, rx: 0.4 }, (c) => c.node('steering', [0, 0, 0], (n) => n.mat('steel').box(0.7, 0.05, 0.05).mat('headlight').box(0.2, 0.2, 0.05, { y: -0.1, z: -0.2 })));
  },
};

const defs: Record<string, VehicleDef> = {
  sedan: SEDAN,
  moto: MOTO,
  nan: { ...SEDAN, id: 'nan', physics: { ...SEDAN.physics, mass: Number.NaN } as VehicleDef['physics'] },
  bad: { ...SEDAN, id: 'bad', build: () => { throw new Error('no idea how'); } },
};

// `Kernel.dispose` stops a frame loop that Node does not have.
globalThis.cancelAnimationFrame ??= () => {};

// By their names in constants: this module does not provide the real ones.
const INPUT = 'input', RENDER = 'render', JOBS = 'jobs';

/** The real `characters` module; a glob, because modules do not import each other. */
const people = import.meta.glob<unknown>('/src/modules/engine/characters/{manifest.json,index.ts}', { import: 'default' });
const peopleJobs = import.meta.glob<JobHandler<unknown, unknown>>('/src/modules/engine/characters/jobs/{body,clip,prop}.ts', { import: 'default' });

/** Held axes; `tap` presses an action for one frame. */
export class Keys {
  axes: Record<string, number> = {};
  readonly #tapped = new Set<string>();

  tap(action: string): void {
    this.#tapped.add(action);
  }

  get module(): ModuleSource {
    const pressed = (id: string): boolean => this.#tapped.has(id);
    const service = {
      axis: (id: string) => this.axes[id] ?? 0, down: pressed, pressed, released: () => false, context: 'foot', push: () => () => {}, device: 'keyboard', label: (id: string) => id, look: { x: 0, y: 0 },
    } as unknown as InputService;
    return {
      manifest: { id: 'input', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['input'], order: 1 },
      load: async () => ({ default: { init: (ctx) => ctx.services.provide(INPUT, service), render: () => this.#tapped.clear() } satisfies GameModule }),
    };
  }
}

export interface TestYard {
  kernel: Kernel;
  ctx: GameContext;
  vehicles: VehicleSystem;
  /** Only with `pictures`: scene graph and camera, nothing is drawn. */
  scene: Scene;
  camera: PerspectiveCamera;
  stage: Stage | null;
  run(seconds: number, each?: (t: number) => void, fps?: number): void;
  person(kind: 'player' | 'npc', at?: [number, number, number]): EntityRef & { harm: number };
}

interface YardOptions {
  ground?: readonly ColliderShape[];
  /** With models and a scene graph. */
  pictures?: boolean;
  /** With the real player; needs an `input` module among `more`. */
  player?: boolean;
  more?: readonly ModuleSource[];
  /** With the real people: `pictures`, and their bodies and movements as the graphics card gets them. The file of the bodies comes through `fetch`. */
  people?: boolean;
  /** Another collection than the test vehicles. */
  catalogue?: Catalogue;
}

const FLAT: readonly ColliderShape[] = [{ shape: 'box', center: [0, -1, 0], halfExtents: [3000, 1, 3000] }];

export async function openYard({ ground = FLAT, people: crowd = false, pictures = crowd, player = false, more = [], catalogue }: YardOptions = {}): Promise<TestYard> {
  let vehicles!: VehicleSystem, stage: Stage | null = null;
  const scene = new Scene(), camera = new PerspectiveCamera(55), render = { scene, camera, quality: { level: 'high', shadowDistance: 200, farRadius: 5000 } } as unknown as RenderService;
  const mine: ModuleSource = {
    manifest: { id: 'vehicles', layer: 'gameplay', title: { tr: '', en: '' }, summary: '', provides: ['vehicles'], requires: ['physics', 'entities'], optional: ['models'], order: 40 },
    load: async () => ({
      default: {
        init(ctx) {
          const list = Object.fromEntries(Object.keys(defs).map((id) => [`/v/${id}/vehicle.json`, defs[id] as VehicleManifest]));
          vehicles = new VehicleSystem(ctx, catalogue ?? new Catalogue(list, Object.fromEntries(Object.keys(defs).map((id) => [`/v/${id}/index.ts`, async () => ({ default: defs[id]! })])), () => {}));
          ctx.services.provide('vehicles', vehicles);
          if (pictures) vehicles.stage = stage = new Stage(ctx, render, ctx.services.get('physics'), vehicles.models);
          ctx.services.get('physics').addStatic(ground, { position: [0, 0, 0], yaw: 0 });
        },
        fixedUpdate: (dt) => vehicles.fixedUpdate(dt),
        postFixedUpdate: (dt) => vehicles.postFixedUpdate(dt),
        update: (dt) => vehicles.update(dt),
        lateUpdate: (dt) => vehicles.lateUpdate(dt),
        dispose: () => vehicles.dispose(),
      } satisfies GameModule,
    }),
  };
  if (crowd) more = [...more, ...await crowded(render, () => vehicles)];
  const wanted = Object.entries(manifests).filter(([path]) => (pictures || !path.includes('/models/')) && (player || !path.includes('/player/')));
  const kernel = new Kernel([mine, ...more, ...wanted.map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')]! }))], { logLevel: 'error' });
  await kernel.boot();
  const ctx = kernel.context;
  return {
    kernel, ctx, vehicles, scene, camera, stage,
    run(seconds, each, fps = 60) {
      for (let i = 0; i < Math.round(seconds * fps); i++) {
        each?.(i / fps);
        kernel.step(1 / fps);
      }
    },
    person(kind, at = [0, 0, 0]) {
      const who = {
        id: 0, kind, position: { x: at[0], y: at[1], z: at[2] }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set<string>(), harm: 0,
        damage(info: { amount: number }) { this.harm += info.amount; },
      };
      return ctx.services.get('entities').add(who);
    },
  };
}

/** People need a scene and workers: here the jobs run at once; pictures of skin and cloth and the fine body never come. */
async function crowded(render: RenderService, vehicles: () => VehicleSystem): Promise<ModuleSource[]> {
  const text = { tr: '', en: '' }, jobs = {
    run: async (name: string, input: { id: string; lod: 0 | 1 | 2; livery?: string }): Promise<unknown> => {
      if (name === 'vehicles/model') return buildVehicle(await vehicles().load(input.id), input.lod, input.livery);
      const load = peopleJobs[`/src/modules/engine/${name.replace('/', '/jobs/')}.ts`];
      return load ? (await (await load())(structuredClone(input))).output : new Promise(() => {});
    },
    main: async (task: () => unknown) => task(),
  };
  const manifest = await people['/src/modules/engine/characters/manifest.json']!() as ModuleManifest;
  return [
    { manifest: { id: 'jobs', layer: 'engine', title: text, summary: '', provides: [JOBS], order: 0 }, load: async () => ({ default: { init: (ctx) => ctx.services.provide(JOBS, jobs as unknown as JobService) } }) },
    // First in its phase, like the real one: whatever moves later is not in this picture.
    { manifest: { id: 'render', layer: 'engine', title: text, summary: '', provides: [RENDER], order: 1 }, load: async () => ({ default: { init: (ctx) => ctx.services.provide(RENDER, render), render: () => render.scene.updateMatrixWorld() } }) },
    { manifest, load: async () => ({ default: await people['/src/modules/engine/characters/index.ts']!() as GameModule }) },
  ];
}
