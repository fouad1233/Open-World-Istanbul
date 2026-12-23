import type { GameModule } from '@contracts';
import type { FareId } from '@contracts/ext/economy.ts';
import { PRICES, START_MONEY } from './prices.ts';
import { reasonText } from './reasons.ts';
import { Wallet } from './wallet.ts';

export default {
  init(ctx) {
    const log = ctx.log('economy');
    const wallet = new Wallet(START_MONEY, (m) => ctx.events.emit('economy:changed', { money: m.balance, delta: m.amount, reason: m.reason }), log.warn);
    const item = (id: string) => ctx.services.tryGet('inventory')?.items.get(id);
    ctx.services.provide('economy', Object.assign(wallet, {
      price: (id: string) => PRICES[id as FareId] ?? item(id)?.price,
      reasonText: (reason: string) => reasonText(reason, (id) => item(id)?.name),
    }));
    ctx.debug.value('economy', 'money', () => wallet.money);
    ctx.debug.action('economy', '+ 10 000 ₺', () => wallet.earn(10_000, 'cheat:money'));
    ctx.debug.action('economy', '− 1 000 ₺', () => void wallet.spend(1000, 'cheat:money'));
  },
} satisfies GameModule;
