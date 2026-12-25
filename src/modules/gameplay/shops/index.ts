import type { GameContext, GameModule } from '@contracts';
import '@contracts/ext/shops.ts';
import { SHOP_TYPES } from './catalogue.ts';
import { Shops, type ShopsSave } from './shops.ts';
import { Waiter } from './street/waiter.ts';
import { TableOrder } from './table-order.ts';
import { burn, tankOf } from './tank.ts';

/** Seconds between two looks at the stalls. */
const PACE = 0.4;

let ctx: GameContext;
let shops: Shops;
let waiter: Waiter;
let tables: TableOrder;
let wait = 0;
let round = 0;
let day = -1;
let warned = -1;
let undress = false;
let offs: Array<() => void> = [];

/** The tank of the vehicle the player drives. */
function drink(dt: number): void {
  const player = ctx.services.tryGet('player'), v = player?.vehicle;
  if (!v || !v.engineOn || v.driver !== player) return;
  const tank = tankOf(v);
  if (!tank) return;
  const left = burn(tank, v.speed, v.def.dimensions.length, dt);
  if (left <= 0) v.engineOn = false;
  if (left < tank.capacity * 0.1 && warned !== v.id) {
    warned = v.id;
    ctx.events.emit('ui:toast', { text: { tr: 'Depo boşalıyor, bir benzinci bul.', en: 'The tank is nearly empty, find a petrol station.' } });
  }
}

export default {
  init(context) {
    ctx = context;
    const { services, events } = ctx, inventory = services.tryGet('inventory'), world = services.tryGet('world');
    for (const type of SHOP_TYPES.values()) for (const item of type.goods ?? []) inventory?.registerItem(item);
    shops = new Shops(ctx, SHOP_TYPES);
    services.provide('shops', shops);
    waiter = new Waiter(ctx);
    tables = new TableOrder(ctx, waiter, (at) => shops.tableAt(at), (site, _, order) => shops.menu(site, order));
    if (world) offs.push(world.addLayer(shops.street.layer(world)));
    const save = services.tryGet('save')?.section('shops', {
      save: (): ShopsSave => ({ ...shops.saved, look: shops.saved.look && (services.tryGet('player')?.character.look ?? null) }),
      load(data) {
        const d = data as Partial<ShopsSave> | null;
        shops.saved = { savings: { amount: Math.max(0, Number(d?.savings?.amount) || 0), day: Number(d?.savings?.day) || 0 }, look: d?.look?.top?.style ? d.look : null };
      },
    });
    if (save) offs.push(save);
    offs.push(
      // After every other section, so that the look bought last is the one that stays.
      events.on('save:loaded', () => (undress = true)),
      ctx.debug.value('Shops', 'shops, stalls', () => `${[...shops.street.sites.values()].reduce((n, l) => n + l.length, 0)}, ${shops.street.stalls.size}`),
      ctx.debug.action('Shops', 'open the nearest', () => {
        const at = services.tryGet('player')?.position, site = at && shops.nearest(at, 300);
        if (site) shops.open(site);
      }),
    );
  },

  update(dt) {
    waiter.update(dt);
    tables.update(dt);
    drink(dt);
    if ((wait -= dt) > 0) return;
    wait = PACE;
    const { services } = ctx, player = services.tryGet('player'), at = player?.position ?? services.tryGet('render')?.camera.position, today = services.tryGet('environment')?.day ?? 0;
    if (at && (round = (round + 1) % 5) === 0) shops.street.adopt(at);
    if (at) for (const stall of shops.street.stalls) stall.update(at, shops.isOpen(stall.site.type));
    if (undress && player && shops.saved.look) player.character.setLook(shops.saved.look);
    undress = false;
    if (today !== day) {
      day = today;
      shops.newDay();
    }
  },

  dispose() {
    for (const off of offs) off();
    offs = [];
    tables.dispose();
    waiter.dispose();
    shops.dispose();
  },
} satisfies GameModule;
