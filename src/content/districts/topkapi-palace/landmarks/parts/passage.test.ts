import type { GameContext, Interactable, LandmarkSite } from '@contracts';
import { expect, it } from 'vitest';
import { passage } from './passage.ts';

it('moves the player from one end of the gate to the other and cleans up', async () => {
  const items: Interactable[] = [], went: unknown[] = [];
  const services = { tryGet: (id: string) => (id === 'interaction' ? { add: (i: Interactable) => (items.push(i), () => items.splice(items.indexOf(i), 1)) } : { teleport: async (to: unknown, yaw: number) => void went.push([to, yaw]) }) };
  const ctx = { services } as unknown as GameContext, site = { id: 'gate', yaw: 1, toWorld: ([x, y, z]: number[]) => [x + 100, y + 5, z + 200] } as unknown as LandmarkSite;
  const text = { tr: 'a', en: 'a' }, live = passage(ctx, site, { outside: [0, 0, -8], inside: [0, 0, 8], enter: text, leave: text })!;
  expect(items.map((i) => i.position.z)).toEqual([192, 208]);
  for (const i of [...items]) await i.use(ctx);
  // In: looking on into the garden (+Z), out: looking at the street.
  expect(went).toEqual([[{ x: 100, z: 208 }, 1 + Math.PI], [{ x: 100, z: 192 }, 1]]);
  live.dispose();
  expect(items).toHaveLength(0);
});
