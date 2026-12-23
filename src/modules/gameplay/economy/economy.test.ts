import { describe, expect, it } from 'vitest';
import { PRICES } from './prices.ts';
import { reasonText } from './reasons.ts';
import { Wallet } from './wallet.ts';

const quiet = (start = 100): Wallet => new Wallet(start, () => {});

describe('wallet', () => {
  it('earns, spends and refuses what it cannot pay', () => {
    const w = quiet();
    w.earn(50, 'job:taxi');
    expect(w.spend(151, 'buy:simit')).toBe(false);
    expect(w.money).toBe(150);
    expect(w.spend(150, 'buy:simit')).toBe(true);
    expect(w.money).toBe(0);
    expect(w.history.map((m) => [m.amount, m.balance])).toEqual([[-150, 0], [50, 150]]);
  });

  it('never becomes negative, broken or NaN', () => {
    const w = quiet();
    let seed = 1;
    const odd = [NaN, Infinity, -Infinity, -5, 0, 0.4, 1e300, undefined as unknown as number, '7' as unknown as number];
    for (let i = 0; i < 5000; i++) {
      seed = (seed * 48271) % 2147483647;
      const amount = i % 3 ? seed % 400 : odd[seed % odd.length]!;
      if (seed % 2) w.earn(amount === 1e300 ? 1 : amount, 'x');
      else w.spend(amount, 'x');
      expect(Number.isSafeInteger(w.money) && w.money >= 0).toBe(true);
    }
    w.earn(1e300, 'x');
    w.earn(1e300, 'x');
    expect(w.money).toBe(1e12);
  });

  it('keeps the last 50 movements and skips empty ones', () => {
    const w = quiet();
    w.earn(0, 'nothing');
    for (let i = 1; i <= 60; i++) w.earn(i, `m:${i}`);
    expect(w.history).toHaveLength(50);
    expect(w.history[0]!.reason).toBe('m:60');
  });

  it('restores a save and ignores rubbish in it', () => {
    const w = quiet();
    w.restore(777, [{ amount: 1, balance: 2, at: 3, reason: 'a' }, { amount: NaN }, null, 'x']);
    expect(w.money).toBe(777);
    expect(w.history).toHaveLength(1);
    w.restore(NaN, 'broken');
    expect(w.money).toBe(777);
  });
});

describe('prices and reasons', () => {
  it('every price is a positive whole number', () => {
    for (const [id, price] of Object.entries(PRICES)) expect(Number.isInteger(price) && price > 0, id).toBe(true);
  });

  it('names a movement as well as it can', () => {
    const item = (id: string) => (id === 'simit' ? { tr: 'Simit', en: 'Simit' } : undefined);
    expect(reasonText('buy:simit', item).tr).toBe('Simit');
    expect(reasonText('fare:taxi', item).en).toBe('Taxi');
    expect(reasonText('mission:abc', item).tr).toBe('Görev');
    expect(reasonText('whatever', item).tr).toBe('Diğer');
  });
});
