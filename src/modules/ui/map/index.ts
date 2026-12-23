import type { GameContext, GameModule, MapService, Unsubscribe } from '@contracts';
import '@contracts/ext/hud.ts';
import '@contracts/ext/menus.ts';
import './map.css';
import { Atlas } from './atlas.ts';
import { Discovery } from './discovery.ts';
import { Guide } from './guide.ts';
import { MapPage, type MapParts } from './page/map-page.ts';
import { Pins, type Category } from './pins.ts';
import { addPlaces } from './places.ts';
import { Radar } from './radar.ts';
import type { Theme } from './render/palette.ts';
import { Taxi } from './travel.ts';

export class MapModule {
  readonly #ctx: GameContext;
  readonly #pins: Pins;
  readonly #off: Unsubscribe[] = [];
  readonly #atlas: Atlas;
  readonly #guide: Guide;
  readonly #discovery: Discovery;
  readonly parts: MapParts;
  readonly #radar: Radar | null = null;
  #page: MapPage | null = null;
  #closeFull: Unsubscribe | null = null;
  #half = 0;

  constructor(ctx: GameContext, pins: Pins, discovery: Discovery) {
    this.#ctx = ctx;
    this.#pins = pins;
    this.#discovery = discovery;
    const { services, events } = ctx, world = services.get('world'), ui = services.get('ui'), log = ctx.log('map');
    this.#atlas = new Atlas(
      new Worker(new URL('./render/worker.ts', import.meta.url), { type: 'module' }), discovery.world,
      { base: new URL(`worlds/${world.pack.id}/`, document.baseURI).href, poiTypes: world.index.poiTypes, tiles: Object.keys(world.index.tiles) }, (message) => log.warn('no map picture:', message),
    );
    this.#guide = new Guide(this.#atlas, () => {
      const player = services.tryGet('player');
      return player ? { x: player.position.x, z: player.position.z, car: player.vehicle?.kind === 'vehicle' && player.vehicle.def.kind === 'car' } : null;
    });
    this.parts = {
      ctx, ui, atlas: this.#atlas, pins, guide: this.#guide, discovery, taxi: new Taxi(ctx, this.#atlas, discovery), waters: [], hidden: new Set<Category>(), last: null,
      districts: [...world.districts.values()].map((d) => ({ id: d.id, name: d.name, ...world.toLocal(d.center) })),
      theme: () => this.#theme(),
      where: () => {
        const player = services.tryGet('player');
        return player ? { x: player.position.x, z: player.position.z, heading: player.vehicle?.yaw ?? player.yaw } : null;
      },
    };
    void addPlaces(world, pins).then((waters) => (this.parts.waters = waters));
    const slot = services.tryGet('hud')?.radar;
    if (slot) {
      this.#radar = new Radar();
      slot.append(this.#radar.root);
      this.#radar.root.addEventListener('click', () => this.open());
      const letter = (): void => void (this.#radar!.northLetter = ctx.settings.get('language') === 'tr' ? 'K' : 'N');
      letter();
      this.#off.push(events.on('settings:changed', letter));
    }
    const menu = services.tryGet('menus')?.addPage({
      id: 'map', bleed: true, title: { tr: 'Harita', en: 'Map' },
      open: (host) => {
        const page = (this.#page = new MapPage(this.parts, () => services.tryGet('menus')?.close(), false));
        host.append(page.root);
        return () => {
          page.dispose();
          if (this.#page === page) this.#page = null;
        };
      },
    });
    if (menu) this.#off.push(menu);
    const kept = services.tryGet('save')?.section('map', {
      save: () => ({ ...(discovery.save() as object), waypoint: this.#guide.waypoint }),
      load: (data) => {
        discovery.load(data);
        this.#guide.set((data as { waypoint?: { x: number; z: number } | null } | null)?.waypoint ?? null);
      },
    });
    if (kept) this.#off.push(kept);
    this.#off.push(
      events.on('world:landmark', ({ id, near }) => {
        if (near && !discovery.landmarks.has(id)) {
          discovery.landmarks.add(id);
          discovery.version++;
        }
      }),
      ctx.debug.value('Map', 'radar ms / big map ms', () => `${this.#radar?.ms.toFixed(2) ?? '-'} / ${this.#page?.ms.toFixed(1) ?? '-'}`),
      ctx.debug.value('Map', 'tiles / ms per tile', () => `${this.#atlas.size} / ${this.#atlas.stats.ms.toFixed(0)}`),
      ctx.debug.value('Map', 'route', () => `${this.#guide.state} ${Math.round(this.#guide.left?.metres ?? 0)} m`),
      ctx.debug.action('Map', 'discover everything', () => discovery.neighbourhoods.forEach((n) => n && discovery.visit(n.x, n.z, 0))),
    );
  }

  get guide(): Guide {
    return this.#guide;
  }

  #theme(): Theme {
    return (this.#ctx.services.tryGet('environment')?.night ?? 0) > 0.5 ? 'night' : 'day';
  }

  /** Over the whole screen, without the list of the pause menu. */
  open(): MapPage {
    if (this.#closeFull && this.#page) return this.#page;
    const ui = this.#ctx.services.get('ui'), host = document.createElement('div');
    host.className = 'map-full ui-hit';
    const page = (this.#page = new MapPage(this.parts, () => this.#closeFull?.(), true));
    host.append(page.root);
    const off = [ui.mount('menu', host), ui.openMenu('map')];
    this.#closeFull = () => {
      this.#closeFull = null;
      page.dispose();
      if (this.#page === page) this.#page = null;
      for (const undo of off) undo();
      host.remove();
    };
    page.focus();
    return page;
  }

  update(dt: number): void {
    const { services, time } = this.#ctx, player = services.tryGet('player'), camera = services.tryGet('camera'), ui = services.get('ui');
    if (services.tryGet('input')?.pressed('map')) {
      if (this.#closeFull) this.#closeFull();
      else if (!ui.menuOpen) this.open();
    }
    this.#page?.update(dt);
    if (time.paused || !player) return;
    const { x, y, z } = player.position;
    if ((this.#half += dt) > 0.5) {
      // The exact origin means: not placed yet.
      if (x || z) this.#discovery.visit(x, z, this.#half);
      this.#half = 0;
      this.#guide.check();
    }
    if (!this.#radar || !ui.hudVisible) return;
    const vehicle = player.vehicle, speed = Math.hypot(player.velocity.x, player.velocity.z), high = vehicle?.def.kind === 'plane' || vehicle?.def.kind === 'helicopter' || player.mode === 'parachute';
    this.#radar.update(dt, { x, y, z, yaw: camera?.yaw ?? player.yaw, heading: vehicle?.yaw ?? player.yaw, speed, altitude: high ? y - Math.max(0, services.get('world').groundHeight(x, z)) : 0 }, this.#atlas, this.#pins, this.#guide, this.#theme(), services.tryGet('wanted')?.level ?? 0);
  }

  dispose(): void {
    this.#closeFull?.();
    this.#radar?.dispose();
    this.#atlas.dispose();
    for (const off of this.#off) off();
  }
}

let map: MapModule | null = null;
let start: () => void;

/** For `preview/`. */
export const mapForPreview = (): MapModule => map!;

export default {
  runsWhilePaused: true,
  init(ctx) {
    const pins = new Pins(), world = ctx.services.get('world');
    let early: { x: number; z: number } | null = null;
    ctx.services.provide('map', {
      addBlip: (blip) => pins.add(blip),
      blips: pins.blips,
      setWaypoint(at) {
        if (map) map.guide.set(at);
        else early = at;
      },
      get waypoint() {
        return map?.guide.waypoint ?? early;
      },
      get route() {
        return map?.guide.route ?? null;
      },
    });
    start = () => {
      map = new MapModule(ctx, pins, new Discovery(world.far.neighbourhood, world.index, world.districts.values()));
      if (early) map.guide.set(early);
    };
  },
  start: () => start(),
  update: (dt) => map?.update(dt),
  dispose() {
    map?.dispose();
    map = null;
  },
} satisfies GameModule;
