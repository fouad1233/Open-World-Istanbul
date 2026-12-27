import type { GameContext, GameModule, Point3, RoadGraphService, TileData } from '@contracts';
import '@contracts/ext/landmarks.ts';
import '@contracts/ext/npcs.ts';
import type { FootWay } from '@contracts/ext/npcs.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { Shells } from './body/shells.ts';
import { Balls } from './life/balls.ts';
import { Ball } from './life/ball.ts';
import { Cast } from './life/cast.ts';
import { City } from './life/city.ts';
import { Crowd } from './life/crowd.ts';
import { Population } from './life/population.ts';
import { Scenes } from './life/scenes.ts';
import { Stations } from './life/stations.ts';
import { Bubbles } from './talk/bubbles.ts';
import { Conversation } from './talk/conversation.ts';
import { LineBook } from './talk/line-book.ts';

/** Most people at one time for each quality level. */
const LIMITS = { low: 130, medium: 220, high: 320, ultra: 420 } as const;

let ctx: GameContext;
let city: City, crowd: Crowd, population: Population, scenes: Scenes, stations: Stations, talk: Conversation;
let shells: Shells | null = null, bubbles: Bubbles | null = null, balls: Balls | null = null;
let offs: Array<() => void> = [];
let milliseconds = 0;

/** The player; the camera when it is somewhere else (free flight, cutscene, screenshot). */
function focus(): Readonly<Point3> {
  const player = ctx.services.tryGet('player')?.position, eye = ctx.services.tryGet('render')?.camera.position;
  return player && (!eye || Math.hypot(player.x - eye.x, player.z - eye.z) < 60) ? player : (eye ?? { x: 0, y: 0, z: 0 });
}

function bridges(roads: RoadGraphService | undefined, { x, z, decks }: TileData): FootWay[] {
  if (!roads || !decks.length) return [];
  const half = TILE_SIZE / 2;
  return roads.edgesNear(x + half, z + half, TILE_SIZE * 0.75).map((id) => roads.edge(id)).filter((e) => e.bridge).map((e) => ({
    xz: Float32Array.from(e.points.flatMap(([px, , pz]) => [px, pz])), width: e.width,
    use: e.class === 'motorway' || e.class === 'trunk' ? 'none' : e.class === 'footway' || e.class === 'pedestrian' || e.class === 'steps' ? 'foot' : 'road',
  }));
}

export default {
  init(context) {
    ctx = context;
    const { services, events, debug } = ctx, world = services.get('world'), jobs = services.get('jobs'), book = new LineBook(), cast = new Cast(services.get('characters'));
    crowd = new Crowd(ctx, cast);
    city = new City(ctx, crowd.hash, book);
    city.vanish = (p) => crowd.vanish(p);
    crowd.street = city;
    city.map.floors = services.tryGet('floors') ?? null;
    population = new Population(ctx, city, crowd, cast);
    city.giveUp = (p) => population.hidden(p.position.x, p.position.y, p.position.z) && crowd.vanish(p);
    scenes = new Scenes(ctx, city, crowd, cast, population);
    stations = new Stations(ctx, city, crowd, population);
    talk = new Conversation(ctx, city, crowd, book);
    crowd.onGone = (p) => {
      scenes.forget(p);
      stations.forget(p);
      shells?.remove(p);
      bubbles?.hush(p);
    };
    services.provide('npcs', crowd);
    const limit = (): void => {
      population.limit = LIMITS[services.tryGet('render')?.quality.level ?? 'high'];
      population.density = ctx.settings.get('pedestrianDensity') ?? 1;
    };
    limit();
    offs = [
      world.addLayer({
        id: 'npcs-ground', levels: ['near'], order: 60,
        async build(tile) {
          const grid = await jobs.run('npcs/grid', { source: tile.source, ways: bridges(services.tryGet('roads'), tile.data) }, { priority: (tile.priority ?? 0) - 1, signal: tile.signal });
          if (tile.signal.aborted) return;
          const { tx, tz } = tile.data;
          city.map.add(tx, tz, grid);
          tile.onDispose(() => {
            city.map.remove(tx, tz);
            population.forget(tx, tz);
          });
        },
      }),
      events.on('landmarks:floor', ({ x0, z0, x1, z1 }) => {
        const inside = (x: number, z: number): boolean => x >= x0 && x < x1 && z >= z0 && z < z1;
        city.map.relay(x0, z0, x1, z1);
        crowd.settle(inside);
        stations.replace(inside);
      }),
      events.on('vehicle:crash', ({ vehicle, impulse, point }) => {
        if (impulse > 5000) crowd.panic({ x: point[0], y: point[1], z: point[2] }, 9, vehicle);
      }),
      events.on('vehicle:exploded', ({ vehicle }) => crowd.panic(vehicle.position, 70, vehicle)),
      events.on('render:quality', limit),
      events.on('settings:changed', limit),
      debug.value('People in the street', 'people', () => `${crowd.list.length} of ${population.wanted.toFixed(0)} wanted, ${scenes.running.size} scenes, ${stations.here} stations`),
      debug.value('People in the street', 'time', () => `${milliseconds.toFixed(2)} ms, ${shells?.count ?? 0} shells`),
      debug.value('People in the street', 'nearest', () => (talk.near ? `${talk.near.archetype}: ${talk.near.task?.id ?? '-'}` : '-')),
      debug.action('People in the street', 'Panic here', () => crowd.panic(focus(), 35)),
      debug.action('People in the street', 'Send everybody home', () => crowd.clear()),
    ];
  },

  start() {
    const { services } = ctx, physics = services.tryGet('physics'), scene = services.tryGet('render')?.scene;
    if (physics) shells = new Shells(physics);
    if (scene) balls = new Balls(scene);
    if (services.has('ui') && services.has('render')) {
      bubbles = new Bubbles(ctx);
      crowd.bubble = (who, text, seconds) => bubbles?.say(who, text, seconds);
    }
  },

  fixedUpdate(dt) {
    shells?.update(dt, crowd.list);
  },

  update(dt) {
    const t = performance.now(), at = focus();
    city.update(dt, at);
    population.update(dt, at);
    scenes.update(dt, at);
    stations.update(dt, at);
    crowd.update(dt, at);
    talk.update(dt);
    const ground = (x: number, z: number, from: number): number => city.ground(x, z, from);
    if (balls) balls.update(dt, ground);
    else for (const b of Ball.all) b.update(dt, ground);
    milliseconds += (performance.now() - t - milliseconds) * 0.05;
  },

  lateUpdate(dt) {
    bubbles?.update(dt);
  },

  dispose() {
    for (const off of offs) off();
    offs = [];
    talk.dispose();
    scenes.dispose();
    crowd.clear();
    shells?.dispose();
    bubbles?.dispose();
    balls?.dispose();
    shells = bubbles = balls = null;
  },
} satisfies GameModule;
