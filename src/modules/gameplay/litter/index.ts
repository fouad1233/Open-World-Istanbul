import type { GameContext, GameModule } from '@contracts';
import '@contracts/ext/animals.ts';
import '@contracts/ext/world-items.ts';
import { Bins } from './bins.ts';
import { pocket } from './pockets.ts';
import { Cleaner } from './street/cleaner.ts';
import { EveningBags } from './street/evening-bags.ts';
import { Manners } from './street/manners.ts';
import { leaveRemains } from './street/remains.ts';
import { Thrower } from './throwing/thrower.ts';
import { ThrowButton } from './throwing/throw-button.ts';
import { WorldItems } from './world-items.ts';

let ctx: GameContext;
let items: WorldItems;
let bins: Bins;
let thrower: Thrower;
let button: ThrowButton | null = null;
let cleaner: Cleaner;
let manners: Manners;
let evening: EveningBags | null = null;
let choice: string | null = null;
let choiceAge = 0;
let offs: Array<() => void> = [];

export default {
  init(context) {
    ctx = context;
    const { services, events } = ctx, player = services.get('player'), rng = ctx.rng('remains');
    items = new WorldItems(ctx, (item) => pocket(ctx, item));
    bins = new Bins(ctx);
    thrower = new Thrower(ctx, player, items, bins);
    cleaner = new Cleaner(ctx, items);
    manners = new Manners(ctx);
    items.prepareThrow = (item) => thrower.prepare(item);
    services.provide('worldItems', items);

    const ui = services.tryGet('ui'), environment = services.tryGet('environment'), scene = services.tryGet('render')?.scene, world = services.tryGet('world');
    if (ui) button = new ThrowButton(ui, services.tryGet('input'));
    if (environment && scene && world) {
      evening = new EveningBags(environment, scene);
      offs.push(world.addLayer(evening.layer()));
    }
    const known = new Map<string, number>();
    offs.push(
      events.on('litter:thrown', ({ tidy, position }) => manners.thrown(tidy, position)),
      events.on('entity:died', ({ entity }) => leaveRemains(ctx, items, entity, () => rng.next())),
      events.on('inventory:changed', ({ item, count }) => {
        if (count > (known.get(item) ?? 0)) thrower.gained(item);
        known.set(item, count);
      }),
      ctx.debug.value('Interaction', 'lying around', () => `${items.all.size}, ${items.flying} flying, ${evening?.count ?? 0} rubbish bags`),
    );
  },

  update(dt) {
    items.update(dt);
    bins.update(dt);
    thrower.update(dt);
    cleaner.update(dt);
    manners.update(dt);
    evening?.update(dt, ctx.services.get('player').position);
    if (!button) return;
    const inventory = ctx.services.tryGet('inventory');
    if ((choiceAge += dt) > 0.25) {
      choiceAge = 0;
      choice = thrower.ready ? thrower.choice : null;
    }
    button.update(dt, choice, thrower, (id) => inventory?.items.get(id)?.name);
  },

  dispose() {
    for (const off of offs) off();
    offs = [];
    button?.dispose();
    thrower.dispose();
    cleaner.dispose();
    bins.dispose();
    evening?.dispose();
    items.dispose();
  },
} satisfies GameModule;
