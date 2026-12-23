import type { GameModule, Unsubscribe } from '@contracts';
import type { FareId } from '@contracts/ext/economy.ts';
import { PRICES, START_MONEY } from './prices.ts';
import { reasonText } from './reasons.ts';
import { Wallet } from './wallet.ts';

let wallet: Wallet | null = null;
let off: Unsubscribe | undefined;

export default {
  init(ctx) {
    const log = ctx.log('economy');
    const purse = new Wallet(START_MONEY, (m) => ctx.events.emit('economy:changed', { money: m.balance, delta: m.amount, reason: m.reason }), log.warn);
    const item = (id: string) => ctx.services.tryGet('inventory')?.items.get(id);
    ctx.services.provide('economy', Object.assign(purse, {
      price: (id: string) => PRICES[id as FareId] ?? item(id)?.price,
      reasonText: (reason: string) => reasonText(reason, (id) => item(id)?.name),
    }));
    ctx.debug.value('economy', 'money', () => purse.money);
    ctx.debug.action('economy', '+ 10 000 ₺', () => purse.earn(10_000, 'cheat:money'));
    ctx.debug.action('economy', '− 1 000 ₺', () => void purse.spend(1000, 'cheat:money'));
    wallet = purse;
  },
  start(ctx) {
    off = ctx.services.tryGet('save')?.section('money', {
      save: () => ({ money: wallet?.money, history: wallet?.history }),
      load: (data) => wallet?.restore((data as { money?: unknown } | null)?.money, (data as { history?: unknown } | null)?.history),
    });
  },
  dispose: () => off?.(),
} satisfies GameModule;
