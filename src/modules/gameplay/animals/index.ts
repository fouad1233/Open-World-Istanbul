import type { GameContext, GameModule, Point3 } from '@contracts';
import '@contracts/ext/animals.ts';
import { outrage } from './life/outrage.ts';
import { Petting } from './life/petting.ts';
import { Picture } from './life/picture.ts';
import { Roster } from './life/roster.ts';
import { Senses } from './life/senses.ts';
import { Settlers } from './life/settlers.ts';

/** Most animals at one time for each quality level. */
const LIMITS = { low: 110, medium: 180, high: 250, ultra: 320 } as const;
const CAPACITY = 640;

let ctx: GameContext;
let senses: Senses;
let roster: Roster;
let picture: Picture | null = null;
let settlers: Settlers | null = null;
let petting: Petting | null = null;
let offs: Array<() => void> = [];
let milliseconds = 0;
let disposed = false;

/** The player; the camera when it is somewhere else (free flight, cutscene, screenshot). */
function focus(): Readonly<Point3> {
  const player = ctx.services.tryGet('player')?.position, eye = ctx.services.get('render').camera.position;
  return player && Math.hypot(player.x - eye.x, player.z - eye.z) < 150 ? player : eye;
}

export default {
  init(context) {
    ctx = context;
    disposed = false;
    const { services, events, debug } = ctx;
    senses = new Senses(ctx);
    roster = new Roster(senses, services.tryGet('entities'), (c, info) => {
      settlers?.forget(c);
      outrage(ctx, c, info);
    });
    services.provide('animals', roster);
    offs = [
      events.on('vehicle:crash', ({ impulse, point }) => {
        if (impulse > 2000) roster.scare(point, 26);
      }),
      events.on('vehicle:exploded', ({ vehicle }) => roster.startle(vehicle.position, 120)),
      events.on('render:quality', ({ quality }) => {
        if (settlers) settlers.limit = LIMITS[quality.level];
      }),
      debug.value('Animals', 'alive', () => `${roster.all.size} in ${settlers?.homes ?? 0} cells, ${roster.flocks.size} flocks`),
      debug.value('Animals', 'drawn', () => picture?.counts ?? 'loading'),
      debug.value('Animals', 'time', () => `${milliseconds.toFixed(2)} ms`),
      debug.action('Animals', 'Cat here', () => put('cat')),
      debug.action('Animals', 'Dog here', () => put('dog')),
      debug.value('Animals', 'hand', () => { const p = petting?.session; return p ? `${p.phase} ${p.gesture?.id ?? ''} ${p.posture}, off by ${(p.stroker.miss * 100).toFixed(1)} cm` : 'free'; }),
      debug.action('Animals', 'Dolphins', () => void settlers?.dolphins(focus())),
      debug.action('Animals', 'Fish at my feet', () => {
        const p = focus();
        roster.feed([p.x, p.y, p.z], 'fried-fish');
      }),
      debug.action('Animals', 'Scare everybody', () => roster.startle(focus(), 80)),
    ];
  },

  async start() {
    petting = new Petting(ctx, roster.all, senses, () => picture);
    // Not awaited: the game may begin before the last coat is painted.
    const loaded = Picture.load(ctx, CAPACITY).then((p) => {
      if (disposed) return p.dispose();
      picture = p;
      settlers = new Settlers(ctx, roster, p);
      settlers.limit = LIMITS[ctx.services.get('render').quality.level];
    });
    loaded.catch((error: unknown) => ctx.log('animals').error('no pictures of animals', error));
  },

  update(dt) {
    const t = performance.now();
    senses.update(dt, roster.all, focus());
    settlers?.update(dt, focus());
    roster.update(Math.min(dt, 0.1));
    petting?.update(dt);
    milliseconds += (performance.now() - t - milliseconds) * 0.05;
  },

  /** After the camera has moved. */
  lateUpdate(dt) {
    const t = performance.now();
    petting?.lateUpdate(dt);
    picture?.draw(roster.list, ctx.services.get('render').camera);
    milliseconds += (performance.now() - t) * 0.05;
  },

  dispose() {
    disposed = true;
    for (const off of offs) off();
    offs = [];
    petting?.dispose();
    roster.clear();
    picture?.dispose();
    petting = picture = settlers = null;
  },
} satisfies GameModule;

function put(species: 'cat' | 'dog'): void {
  const p = focus(), yaw = ctx.services.tryGet('camera')?.yaw ?? 0;
  roster.spawn(species, [p.x - Math.sin(yaw) * 2, p.y, p.z - Math.cos(yaw) * 2], { persistent: true });
}
