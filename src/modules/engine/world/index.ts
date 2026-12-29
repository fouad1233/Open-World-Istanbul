import type { DistrictManifest, FarData, GameModule, Point3, WorldIndex, WorldPack } from '@contracts';
import { GeoFrame } from '@core';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { HttpFiles, type WorldFiles } from './world-files.ts';
import { WorldMap } from './world-map.ts';

const PACK = pack as unknown as WorldPack;
const DISTRICTS = import.meta.glob<DistrictManifest>('/src/content/districts/*/district.json', { eager: true, import: 'default' });
/** Rings without the render module: tools and tests. */
const DEFAULT_RINGS = { near: 450, mid: 2200 };

let world: WorldMap;
/** Ratio of the kernel's own progress bar; world loading only changes the text. */
let bar = 0;

export default {
  runsWhilePaused: true,
  async init(ctx) {
    const { events, services, params, debug } = ctx;
    const jobs = services.get('jobs'), log = ctx.log('world');
    events.on('kernel:progress', ({ ratio }) => (bar = ratio));
    const say = (tr: string, en: string): void => events.emit('kernel:progress', { label: { tr, en }, ratio: bar });

    let files: WorldFiles = new HttpFiles(new URL(`worlds/${PACK.id}/`, document.baseURI).href), index: WorldIndex;
    try {
      if (params.has('synthetic')) throw new Error('asked for the invented city');
      index = await files.index();
    } catch (error) {
      if (import.meta.env.PROD) throw error;
      // The compiled map is not in the repository; everybody can still work on an invented one.
      log.warn('no compiled map, using the invented city:', error instanceof Error ? error.message : error);
      const { SyntheticFiles } = await import('./synthetic/synthetic-files.ts');
      files = new SyntheticFiles(PACK, jobs);
      index = await files.index();
    }
    const list = files.gateways?.().catch(() => null);
    const bytes = await files.far((r) => say(`İstanbul indiriliyor: %${Math.round(r * 100)}`, `Downloading Istanbul: ${Math.round(r * 100)}%`));
    const far: FarData = await jobs.run('world/far', bytes, { transfer: [bytes] });

    const gateways = await list;
    if (gateways) {
      // Houses that make way for a street are missing in the distance as well.
      const out = new Set(Object.values(gateways.tiles).flatMap((t) => t.out));
      far.buildings.osm.forEach((id, i) => void (out.has(id) && (far.buildings.height[i] = 0)));
    } else log.warn('no list of gateways (tools/geo/gateways.ts): streets run through houses');
    const quality = services.tryGet('render')?.quality;
    // Screenshots name their place; nothing else has to load first.
    const asked = params.has('shot') ? params.get('at')?.split(',').map(Number) : undefined;
    const first = { ...new GeoFrame(PACK).toLocal(asked ? [asked[0], asked[1]] : PACK.spawn.at), y: 0 };
    const focus = (): Readonly<Point3> => {
      const player = asked ? undefined : services.tryGet('player')?.position;
      // Before the player is placed it stands at the exact origin.
      return player && (player.x !== 0 || player.z !== 0) ? player : first;
    };
    world = new WorldMap({
      ctx, pack: PACK, files, gateways, index, far, manifests: Object.values(DISTRICTS),
      rings: quality ? { near: quality.nearRadius, mid: quality.midRadius } : { ...DEFAULT_RINGS },
      focus,
    });
    services.provide('world', world);
    // The first tiles arrive while the other modules still start.
    world.streamer.building = false;
    world.focus.update(0);
    world.streamer.plan();
    events.on('render:quality', ({ quality: q }) => (world.streamer.rings = { near: q.nearRadius, mid: q.midRadius }));

    debug.value('World', 'tiles near / mid', () => `${world.streamer.counts.near} / ${world.streamer.counts.mid}`);
    debug.value('World', 'loading / building', () => `${world.streamer.counts.loading} / ${world.streamer.counts.building}`);
    debug.value('World', 'fading', () => world.streamer.fades.running);
    debug.value('World', 'position', () => world.toLatLon(world.focus.x, world.focus.z).map((v) => v.toFixed(5)).join(', '));
    debug.value('World', 'ground', () => world.groundAt(world.focus.x, world.focus.z).id);
    debug.value('World', 'district', () => world.districtAt(world.focus.x, world.focus.z)?.name.tr ?? '-');
  },

  async start({ events, services }) {
    world.streamer.building = true;
    const render = services.tryGet('render');
    if (render?.precompile) world.streamer.fades.precompile = (o) => render.precompile!(o);
    const { x, z } = world.focus, radius = 200;
    const timer = setInterval(() => {
      const percent = Math.round(world.streamer.readiness(x, z, radius) * 100);
      events.emit('kernel:progress', { label: { tr: `İstanbul kuruluyor: %${percent}`, en: `Building Istanbul: ${percent}%` }, ratio: bar });
    }, 200);
    // Some parts wait for modules that start later.
    await world.streamer.prepare(x, z, radius, 0).finally(() => clearInterval(timer));
  },

  update(dt) {
    world.update(dt);
  },

  dispose() {
    world.dispose();
  },
} satisfies GameModule;
