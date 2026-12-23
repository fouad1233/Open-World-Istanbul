import { expect, it } from 'vitest';
import { answer, open } from './haggle.ts';

const ASKED = 18000;

it('gets cheaper with patience, but never below his own price', () => {
  let b = open(ASKED);
  for (let i = 0; i < 12; i++) b = answer(b, 'fair', ASKED);
  expect(b.done).toBe(false);
  expect(b.price).toBe(8100);
});

it('ends when the customer is cheeky twice', () => {
  const once = answer(open(ASKED), 'low', ASKED), twice = answer(once, 'low', ASKED);
  expect(once.done).toBe(false);
  expect(once.price).toBeLessThan(answer(open(ASKED), 'fair', ASKED).price);
  expect(twice.done).toBe(true);
});

it('falls for the walk to the door once', () => {
  const back = answer(open(ASKED), 'walk', ASKED);
  expect(back).toMatchObject({ price: 12600, done: false });
  expect(answer(back, 'walk', ASKED)).toMatchObject({ price: 12600, done: true });
});
