import { SeededRng } from '@core';
import { describe, expect, it } from 'vitest';
import { arrange, chooseDiscard, deal, face, FALSE_OKEY, finished, okeyOf, pairs, wants, type Tile } from './rules.ts';

/** `r5` = red 5; colours r b k y; the second copy with a `'` behind it. */
const T = (names: string): Tile[] => names.split(' ').map((s) => (s === '*' ? FALSE_OKEY : 'rbky'.indexOf(s[0]!) * 13 + parseInt(s.slice(1), 10) - 1 + (s.endsWith("'") ? 52 : 0)));
const okey = { color: 0, n: 7 };

describe('okey', () => {
  it('reads tiles and the okey', () => {
    expect(face(T('y13')[0]!)).toEqual({ color: 3, n: 13 });
    expect(okeyOf(T('b13')[0]!)).toEqual({ color: 1, n: 1 });
  });
  it('knows a finished hand', () => {
    expect(finished(T('r1 r2 r3 b4 b5 b6 b7 k9 y9 b9 y11 y12 y13 y1'), okey)).toBe('groups');
    expect(finished(T('r1 r2 r3 b4 b5 b6 b7 k9 y9 b9 y11 y12 y13 y2'), okey)).toBe(null);
    // 13-1-2 is not a run.
    expect(finished(T('r1 r2 r3 b4 b5 b6 b7 k9 y9 b9 k13 k1 k2 k3'), okey)).toBe(null);
  });
  it('lets the okey stand for anything and the false okey for the okey', () => {
    expect(finished(T("r1 r7 r3 b4 b5 b6 b7 k9 y9 b9 y11 y12 y13 r7'"), okey)).toBe('groups');
    // * = red 7: red 5 6 7.
    expect(finished(T('r5 r6 * b4 b5 b6 b7 k9 y9 b9 y11 y12 y13 y1'), okey)).toBe('groups');
  });
  it('needs different colours in a set', () => {
    expect(arrange(T("k9 k9' b9"), okey).covered).toBe(0);
    expect(arrange(T('k9 r9 b9 y9'), okey).covered).toBe(4);
  });
  it('counts pairs', () => {
    expect(finished(T("r1 r1' b2 b2' k3 k3' y4 y4' r5 r5' b6 b6' k8 r7"), okey)).toBe('pairs');
    expect(pairs(T("r1 r1' b2 k2"), okey)).toBe(1);
  });
  it('takes what helps', () => {
    expect(wants(T('b4 b5 k9'), T('b6')[0]!, okey)).toBe(true);
    expect(wants(T('b4 b5 k9'), T('y2')[0]!, okey)).toBe(false);
  });
  it('plays whole hands: no tile gets lost and somebody finishes', () => {
    let ended = 0;
    for (let seed = 0; seed < 12; seed++) {
      const { hands, deck, okey: wild } = deal(new SeededRng(seed), 0);
      expect(new Set([...hands.flat(), ...deck]).size).toBe(105);
      let last: Tile | null = null;
      for (let turn = 0; deck.length; turn++) {
        const hand = hands[turn % 4]!;
        if (hand.length === 14) hand.push(last !== null && wants(hand, last, wild) ? last : deck.pop()!);
        const { tile, finish } = chooseDiscard(hand, wild);
        hand.splice(hand.indexOf(tile), 1);
        last = tile;
        if (!finish) continue;
        ended++;
        break;
      }
    }
    expect(ended).toBeGreaterThan(8);
  }, 30000);
});
