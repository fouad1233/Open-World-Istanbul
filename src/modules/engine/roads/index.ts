import type { GameModule, RoadGraphService, RouteOptions, Vec2 } from '@contracts';
import type { RoadArrays } from '@contracts/ext/roads.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { buildGraph } from './graph/build.ts';
import { RoadGraph } from './graph/road-graph.ts';
import { Router } from './routing/router.ts';
import { SignalBox } from './signals/signal-box.ts';

/** A world without a road file (the invented city) has an empty network: every question is answered with nothing. */
export const NO_ROADS = (): RoadArrays => buildGraph({
  nodes: { count: 0, xz: new Float32Array(), flags: new Uint8Array() },
  edges: {
    count: 0, from: new Uint32Array(), to: new Uint32Array(), class: new Uint8Array(), lanesForward: new Uint8Array(), lanesBackward: new Uint8Array(),
    speed: new Uint8Array(), width: new Float32Array(), flags: new Uint8Array(), name: new Uint32Array(), osm: new Uint32Array(), start: new Uint32Array(1),
  },
  points: { count: 0, xz: new Float32Array(), y: new Float32Array() },
  names: [''],
});

/** The service of the contract on top of graph, router and lights. */
export class Roads extends RoadGraph implements RoadGraphService {
  readonly router = new Router(this);
  readonly signals: SignalBox;

  constructor(data: RoadArrays, now: () => number) {
    super(data);
    this.signals = new SignalBox(this, now);
  }

  route(from: Vec2, to: Vec2, opts?: RouteOptions): ReturnType<Router['route']> {
    return this.router.route(from, to, opts);
  }

  signal(edge: number, direction: 1 | -1): 'green' | 'yellow' | 'red' | 'none' {
    return this.signals.signal(edge, direction);
  }
}

let roads: Roads;
/** Seconds between the moment when all modules run and the tables of the route search: by then the start menu is open. */
const TABLES_AFTER = 12;
let timer: ReturnType<typeof setTimeout> | undefined;

export default {
  async init({ services, time, debug, log, params }) {
    const jobs = services.get('jobs'), print = log('roads');
    let data: RoadArrays;
    try {
      // Nothing here waits for the `world` module: the two largest files of the map arrive and are opened side by side.
      if (params.has('synthetic')) throw new Error('asked for the invented city');
      const answer = await fetch(new URL(`worlds/${pack.id}/roads.owc`, document.baseURI).href);
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      const bytes = await answer.arrayBuffer();
      data = await jobs.run('roads/open', bytes, { priority: 150, transfer: [bytes] });
    } catch (error) {
      print.warn('no road network:', error instanceof Error ? error.message : error);
      data = NO_ROADS();
    }
    roads = new Roads(data, () => time.elapsed);
    services.provide('roads', roads);
    services.provide('signals', roads.signals);
    debug.value('World', 'roads', () => `${roads.edgeCount} edges, ${roads.signals.junctions.length} junctions with lights`);
    debug.value('World', 'last route', () => `${roads.router.settled} steps, ${(roads.router.cost / 60).toFixed(1)} min`);
  },

  start({ services, events, log }) {
    if (!roads.edgeCount) return;
    // Some seconds of work for one worker, which the first tiles need more. The search works without these tables, only slower.
    events.once('kernel:ready', () => (timer = setTimeout(() => {
      const { nodes, edges, length, ends, touch, touchStart, reach } = roads.data;
      void services.get('jobs').run('roads/landmarks', { nodes, edges, length, ends, touch, touchStart, reach }, { priority: -10 })
        .then((tables) => (roads.router.tables = tables), (e: unknown) => log('roads').warn('no landmark tables:', e));
    }, TABLES_AFTER * 1000)));
  },

  dispose() {
    clearTimeout(timer);
  },
} satisfies GameModule;
