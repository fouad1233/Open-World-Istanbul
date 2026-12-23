import type { GameContext, GameModule, RenderService, RoadGraphService, TileKey, TileView, Unsubscribe, WorldService } from '@contracts';
import type { SignalService } from '@contracts/ext/roads.ts';
import type { AuthoredProp, CityStreets } from '@contracts/ext/street-props.ts';
import { hash2 } from '@core';
import { TILE_SIZE } from '@kit/world/index.ts';
import { streetsOf } from './jobs/city.ts';
import { CityLights } from './live/city-lights.ts';
import { announce, authoredProps, readSignals, TileLights } from './live/furnish.ts';
import { KnockOver } from './live/knock-over.ts';
import { NameSigns } from './live/name-signs.ts';
import { PropField, type LiveTile } from './live/prop-field.ts';

let game: GameContext, render: RenderService, world: WorldService;
let field: PropField, signs: NameSigns, lamps: TileLights;
let knock: KnockOver | null = null, lights: CityLights | null = null, roads: RoadGraphService | undefined, signals: SignalService | undefined;
/** Resolves to null when the world has no roads. */
let city: Promise<CityStreets | null>;
let authored: Map<TileKey, AuthoredProp[]> | null = null, municipalities: string[] = [];
let off: Unsubscribe[] = [];
let planMs = 0, wait = 0, alive = false;

async function loadCity(): Promise<CityStreets | null> {
  const log = game.log('street-props');
  try {
    const response = await fetch(new URL(`worlds/${world.pack.id}/roads.owc`, document.baseURI));
    if (!response.ok || response.headers.get('content-type')?.includes('html')) throw new Error(`roads.owc: ${response.status}`);
    const bytes = await response.arrayBuffer();
    return await game.services.get('jobs').run('street-props/city', bytes, { priority: 120, transfer: [bytes] });
  } catch (error) {
    log.warn('no roads, so no lamps and no furniture along them', error);
    return null;
  }
}

async function build(view: TileView): Promise<void> {
  const jobs = game.services.get('jobs'), { signal } = view, priority = view.priority ?? 0, streets = await city;
  if (signal.aborted) return;
  authored ??= authoredProps(world);
  const roadsHere = streetsOf(streets ?? NOTHING, streets?.tiles.indexOf(view.key) ?? -1);
  // The junctions of `roads` may be ready only now.
  roads ??= game.services.tryGet('roads');
  signals ??= game.services.tryGet('signals');
  const { x, z } = view.data, half = TILE_SIZE / 2;
  const posts = signals?.postsNear(x + half, z + half, half * 1.5).map((p) => ({ edge: p.edge, direction: p.direction, x: p.position[0], z: p.position[2], yaw: p.yaw, lanes: p.lanes })) ?? null;
  const props = await jobs.run('street-props/tile', { source: view.source, streets: roadsHere, authored: authored.get(view.key) ?? [], posts, municipalities, density: 0.35 + 0.65 * render.quality.density }, { priority, signal });
  await field.load(props.kinds, priority);
  if (signal.aborted) return;
  planMs = props.ms;
  let tile: LiveTile | null = null, forget: Unsubscribe | null = null;
  view.onDispose(() => {
    if (!tile) return;
    knock?.remove(tile);
    signs.remove(tile);
    lamps.remove(tile);
    forget?.();
    field.remove(tile);
    lights?.touch();
  });
  await jobs.main(() => {
    tile = field.add(view.key, props);
    readSignals(tile, roads, signals, game.time.elapsed);
    signs.add(tile);
    lights?.touch();
  }, { priority, signal });
  const spots = game.services.tryGet('spots'), service = game.services.tryGet('lights');
  if (spots) await jobs.main(() => (forget = announce(tile!, field, spots)), { priority, signal });
  if (service) for (let i = 0; i < props.count; i += 150) await jobs.main(() => lamps.add(tile!, field, service, i, i + 150), { priority, signal });
}

/** Cats know where the rubbish is. */
function cats(tile: LiveTile, prop: number): void {
  const animals = game.services.tryGet('animals'), { place, kind, kinds } = tile.props, x = place[prop * 5]!, y = place[prop * 5 + 1]!, z = place[prop * 5 + 2]!, name = kinds[kind[prop]!]!;
  if (!animals || !/^(waste-container|cat-house|food-bowls|feeding)/.test(name) || hash2(Math.round(x), Math.round(z), 11) < 0.35) return;
  const key = `${Math.round(x)} ${Math.round(z)}`;
  if (visited.has(key)) return;
  visited.add(key);
  const yaw = place[prop * 5 + 3]!, count = 1 + Math.floor(hash2(Math.round(x), Math.round(z), 12) * 2.6);
  for (let i = 0; i < count; i++) {
    const u = (i - 0.5) * 1.1, v = -1.1 - i * 0.25;
    animals.spawn('cat', [x + u * Math.cos(yaw) + v * Math.sin(yaw), y, z - u * Math.sin(yaw) + v * Math.cos(yaw)], { seed: Math.round(x * 7 + z * 3 + i) });
  }
}
const visited = new Set<string>();

const EMPTY = new Uint32Array(0), BYTES = new Uint8Array(0), FLOATS = new Float32Array(0);
const NOTHING: Pick<CityStreets, 'streets' | 'edges' | 'edgeStart'> = {
  edges: EMPTY, edgeStart: new Uint32Array(1),
  streets: { id: EMPTY, from: EMPTY, to: EMPTY, class: BYTES, lanesForward: BYTES, lanesBackward: BYTES, width: FLOATS, flags: BYTES, signals: BYTES, names: [], start: new Uint32Array(1), xz: FLOATS, y: FLOATS },
};

export default {
  init(ctx) {
    const { services, events, debug } = ctx;
    game = ctx;
    alive = true;
    render = services.get('render');
    world = services.get('world');
    field = new PropField(services.get('jobs'));
    signs = new NameSigns(field, services.get('jobs'));
    lamps = new TileLights();
    municipalities = world.index.neighbourhoods.map((n) => n.municipality);
    render.scene.add(field.root);
    city = loadCity();
    void city.then((c) => {
      if (!c || !alive) return;
      lights = new CityLights(c, services.tryGet('environment'));
      render.scene.add(lights.mesh);
    });
    const stretch = (): void => void (field.stretch = 0.65 + 0.35 * render.quality.density);
    stretch();
    off = [
      world.addLayer({ id: 'street-props', levels: ['near'], order: 50, build }),
      events.on('render:quality', () => {
        stretch();
        field.touch();
      }),
      events.on('vehicle:exploded', ({ vehicle: { position: p } }) => knock?.blast(p.x, p.y, p.z, 9)),
      debug.value('Street props', 'drawn', () => field.stats),
      debug.value('Street props', 'list, ms', () => field.ms.toFixed(2)),
      debug.value('Street props', 'last tile in the worker, ms', () => planMs.toFixed(0)),
      debug.value('Street props', 'bodies', () => knock?.counts ?? '-'),
      debug.value('Street props', 'distant lamps', () => lights?.count ?? 0),
    ];
  },

  start({ services }) {
    const physics = services.tryGet('physics');
    if (!physics) return;
    knock = new KnockOver(field, signs, { physics, scene: render.scene, vehicles: () => services.tryGet('vehicles'), vfx: () => services.tryGet('vfx'), audio: () => services.tryGet('audio') });
    knock.onLoose = (tile, prop, loose) => lamps.switch(tile, prop, !loose);
    knock.onNear = cats;
  },

  fixedUpdate(dt) {
    knock?.fixedUpdate(dt);
  },

  update(dt) {
    if ((wait -= dt) > 0) return void knock?.update(dt, render.camera.position);
    wait = 0.25;
    let changed = false;
    for (const tile of field.tiles.values()) changed = readSignals(tile, roads, signals, game.time.elapsed) || changed;
    if (changed) field.touch();
    signs.update(render.camera.position);
    knock?.update(dt, render.camera.position);
  },

  lateUpdate() {
    field.update(render.camera);
    lights?.update(render.camera.position, (key) => field.tiles.has(key));
  },

  dispose() {
    alive = false;
    for (const fn of off) fn();
    off = [];
    knock?.dispose();
    signs.dispose();
    for (const tile of field.tiles.values()) lamps.remove(tile);
    field.dispose();
    lights?.dispose();
    knock = lights = authored = null;
    roads = signals = undefined;
    visited.clear();
  },
} satisfies GameModule;
