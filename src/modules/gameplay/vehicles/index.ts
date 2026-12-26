import type { GameModule, VehicleManifest } from '@contracts';
import { bring } from './bring.ts';
import { Catalogue, type CodeLoader } from './catalogue.ts';
import { VehicleSystem } from './system.ts';
import { rehearse } from './view/samples.ts';
import { Stage } from './view/stage.ts';

const manifests = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const code = import.meta.glob('/src/content/vehicles/*/index.ts') as Record<string, CodeLoader>;

let system: VehicleSystem;

export default {
  init(ctx) {
    const log = ctx.log('vehicles');
    system = new VehicleSystem(ctx, new Catalogue(manifests, code, (text) => log.warn(text)));
    ctx.services.provide('vehicles', system);
    const render = ctx.services.tryGet('render'), { debug } = ctx;
    const stage = render ? new Stage(ctx, render, ctx.services.get('physics'), system.models) : null;
    system.stage = stage;

    debug.value('Vehicles', 'all / physics / led / parked', () => {
      const n = { dynamic: 0, kinematic: 0, parked: 0 };
      for (const v of system.all) n[v.mode]++;
      return `${system.all.size} / ${n.dynamic} / ${n.kinematic} / ${n.parked}`;
    });
    debug.value('Vehicles', 'ms: steps + picture', () => `${system.cost.step.toFixed(2)} + ${system.cost.frame.toFixed(2)}`);
    if (stage) debug.value('Vehicles', 'near / middle / far / hidden', () => stage.counts.join(' / '));
    debug.value('Vehicles', 'out of order', () => [...system.broken.keys()].join(', ') || '-');
    const mine = () => {
      const p = ctx.services.tryGet('player');
      return p ? (p.vehicle ?? system.nearest(p.position.x, p.position.z, 30)) : null;
    };
    debug.action('Vehicles', 'repair the nearest', () => mine()?.repair());
    debug.action('Vehicles', 'set the nearest on fire', () => {
      const v = mine();
      if (v) v.health = 149;
    });
    debug.action('Vehicles', 'blow up the nearest', () => mine()?.explode());
    for (const v of system.catalogue.values()) {
      if (v.kind !== 'rail') debug.action('Vehicles', `bring: ${v.id}`, () => void bring(ctx, system, v).then((ok) => ok || log.warn(`no place for ${v.id} near the player`)));
    }
  },

  start(ctx) {
    const render = ctx.services.tryGet('render'), models = ctx.services.tryGet('models');
    // Not awaited, and not for test pictures: they build what they show.
    if (render && models && !ctx.params.has('shot')) void rehearse(render, models, system).catch((error: unknown) => ctx.log('vehicles').warn('no rehearsal', error));
  },

  fixedUpdate: (dt) => system.fixedUpdate(dt),
  postFixedUpdate: (dt) => system.postFixedUpdate(dt),
  update: (dt) => system.update(dt),
  lateUpdate: (dt) => system.lateUpdate(dt),
  dispose: () => system.dispose(),
} satisfies GameModule;
