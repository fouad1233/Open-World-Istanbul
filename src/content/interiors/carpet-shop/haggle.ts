export type Offer = 'low' | 'fair' | 'walk';

export interface Bargain {
  /** What the merchant asks now. */
  price: number;
  round: number;
  /** 0 = offended, 1 = best friends. */
  mood: number;
  done: boolean;
}

const FLOOR = 0.45;
/** Below this mood he rolls the carpet up again. */
const PATIENCE = 0.15;

export const open = (price: number): Bargain => ({ price, round: 0, mood: 0.6, done: false });

/**
 * One move of the customer. A fair offer brings the price down a little and keeps the peace, a cheeky one brings it down
 * a lot and costs patience, walking to the door works once, and only while he still likes you. `asked` is the first price.
 */
export function answer(b: Bargain, offer: Offer, asked: number): Bargain {
  const cut = offer === 'low' ? 0.22 : offer === 'fair' ? 0.12 : b.mood > 0.4 ? 0.3 : 0, mood = b.mood + (offer === 'low' ? -0.25 : offer === 'fair' ? 0.05 : -0.35);
  const price = Math.max(Math.round((asked * FLOOR) / 50) * 50, Math.round((b.price * (1 - cut)) / 50) * 50);
  return { price, round: b.round + 1, mood, done: mood < PATIENCE };
}
