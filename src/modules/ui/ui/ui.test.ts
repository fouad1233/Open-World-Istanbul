import { describe, expect, it } from 'vitest';
import { MenuStack } from './menu-stack.ts';
import { nextInDirection, type Box } from './spatial.ts';
import { formatMoney, parseText, pickText } from './text.ts';

describe('money', () => {
  it('follows the language', () => {
    expect(formatMoney(12500, 'tr')).toBe('12.500\u00a0₺');
    expect(formatMoney(12500, 'en')).toBe('₺12,500');
    expect(formatMoney(1234567.4, 'tr')).toBe('1.234.567\u00a0₺');
  });
  it('handles zero, small and negative amounts', () => {
    expect(formatMoney(0, 'tr')).toBe('0\u00a0₺');
    expect(formatMoney(-0.2, 'en')).toBe('₺0');
    expect(formatMoney(-250, 'tr')).toBe('−250\u00a0₺');
    expect(formatMoney(999, 'en')).toBe('₺999');
  });
});

describe('texts', () => {
  it('picks the language and falls back to the other one', () => {
    expect(pickText({ tr: 'Vapur', en: 'Ferry' }, 'tr')).toBe('Vapur');
    expect(pickText({ tr: 'Vapur', en: 'Ferry' }, 'en')).toBe('Ferry');
    expect(pickText({ tr: 'Vapur', en: '' }, 'en')).toBe('Vapur');
  });
  it('finds key names', () => {
    expect(parseText('{interact} tuşuna bas')).toEqual([{ action: 'interact' }, ' tuşuna bas']);
    expect(parseText('Press {enter-exit}, then {horn}')).toEqual(['Press ', { action: 'enter-exit' }, ', then ', { action: 'horn' }]);
    expect(parseText('%50 {} {Not} indirim')).toEqual(['%50 {} {Not} indirim']);
    expect(parseText('')).toEqual([]);
  });
});

describe('menu stack', () => {
  it('pauses while any pausing menu is open', () => {
    const seen: string[] = [];
    const stack = new MenuStack((s) => seen.push(`${s.top}/${s.pausing}`));
    const phone = stack.open('phone', false);
    const pause = stack.open('pause');
    phone();
    expect(stack.top).toBe('pause');
    pause();
    expect(seen).toEqual(['phone/false', 'pause/true', 'pause/true', 'null/false']);
  });
  it('ignores a second close', () => {
    const stack = new MenuStack(() => {});
    const a = stack.open('shop'), b = stack.open('shop');
    a();
    a();
    expect(stack.size).toBe(1);
    b();
    expect(stack.size).toBe(0);
  });
});

describe('focus movement', () => {
  const box = (left: number, top: number, w = 100, h = 20): Box => ({ left, top, right: left + w, bottom: top + h });
  const list = [box(0, 0), box(0, 30), box(0, 60), box(300, 0), box(300, 34)];
  it('walks a column', () => {
    expect(nextInDirection(list[0]!, list, 'down')).toBe(1);
    expect(nextInDirection(list[2]!, list, 'up')).toBe(1);
    expect(nextInDirection(list[2]!, list, 'down')).toBe(-1);
  });
  it('crosses to the control on the same height', () => {
    expect(nextInDirection(list[1]!, list, 'right')).toBe(4);
    expect(nextInDirection(list[3]!, list, 'left')).toBe(0);
  });
});
