import { describe, expect, it } from 'vitest';
import { cheatBanner, foundLine, missionBanner } from './messages.ts';
import { TimedQueue, type Timed } from './queue.ts';

interface Note extends Timed { text: string }
const note = (text: string, seconds = 1): Note => ({ key: text, text, seconds });

describe('queue', () => {
  const make = (slots: number, limit = 5) => {
    const log: string[] = [];
    return { log, queue: new TimedQueue<Note>(slots, limit, (s) => log.push(`+${s.item.text}${s.times > 1 ? `x${s.times}` : ''}`), (s) => log.push(`-${s.item.text}`)) };
  };
  it('shows a few and keeps the rest waiting', () => {
    const { queue, log } = make(2);
    ['a', 'b', 'c'].forEach((t) => queue.add(note(t)));
    expect(log).toEqual(['+a', '+b']);
    queue.update(1.1);
    expect(log).toEqual(['+a', '+b', '-a', '-b', '+c']);
  });
  it('counts repeated messages instead of stacking them', () => {
    const { queue, log } = make(2);
    queue.add(note('a'));
    queue.update(0.9);
    queue.add(note('a'));
    queue.update(0.5);
    expect(log).toEqual(['+a', '+ax2']);
    expect(queue.shown[0]!.left).toBeCloseTo(0.5);
  });
  it('drops the oldest waiting entries', () => {
    const { queue } = make(1, 2);
    ['a', 'b', 'c', 'd'].forEach((t) => queue.add(note(t)));
    expect(queue.waiting).toBe(2);
    queue.update(2);
    expect(queue.shown[0]!.item.text).toBe('c');
  });
});

describe('messages', () => {
  const mission = { name: { tr: 'İlk Yolcu', en: 'First Fare' }, kind: 'job' } as const;
  it('names the mission and the reward', () => {
    const b = missionBanner(mission, 'done', { tr: '850 ₺', en: '₺850' })!;
    expect(b.style).toBe('success');
    expect(b.subtitle).toEqual({ tr: 'İlk Yolcu  ·  850 ₺', en: 'First Fare  ·  ₺850' });
    expect(missionBanner(mission, 'failed', { tr: '850 ₺', en: '₺850' })!.subtitle!.en).toBe('First Fare');
    expect(missionBanner(mission, 'skipped')).toBeNull();
    expect(missionBanner(undefined, 'done')!.subtitle).toBeUndefined();
  });
  it('tells switches from single-use cheats', () => {
    const name = { tr: 'Lodos', en: 'Gale' };
    expect(cheatBanner({ name, toggle: true }, 'LODOS', false).text.en).toBe('Cheat off');
    expect(cheatBanner({ name }, 'PARA', true).text.tr).toBe('Hile tuttu');
    expect(cheatBanner(undefined, 'XYZ', true).subtitle!.tr).toBe('XYZ');
  });
  it('counts finds', () => {
    expect(foundLine('bead', 12, 50).tr).toBe('Nazar boncuğu bulundu: 12 / 50');
  });
});
