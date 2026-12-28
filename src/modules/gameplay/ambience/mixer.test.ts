import { describe, expect, it } from 'vitest';
import { adhanDue } from './adhan.ts';
import { MOST_BEDS, MOST_SHOTS, Mixer, type VoiceSink } from './mixer.ts';
import { between, daily, emptyPlace } from './place.ts';
import { RULES, type Rule } from './rules.ts';

function sink(): VoiceSink & { live: Set<string>; calls: string[] } {
  const live = new Set<string>(), calls: string[] = [];
  return { live, calls, start(id) {
    calls.push(id);
    const key = `${id}#${calls.length}`;
    live.add(key);
    return { setVolume: () => {}, stop: () => void live.delete(key) };
  } };
}
const run = (m: Mixer, place = emptyPlace(), seconds = 30): void => { for (let t = 0; t < seconds; t += 0.1) m.update(0.1, place); };
let n = 0;
const random = (): number => ((n = (n * 9301 + 49297) % 233280) / 233280);

describe('mixer', () => {
  it('fades a bed in and out and lets the voice go', () => {
    const s = sink(), m = new Mixer(RULES, s, random), place = { ...emptyPlace(), traffic: 1, hour: 8 };
    run(m, place);
    expect(m.playing().find((v) => v.id === 'ambience.traffic')!.level).toBeGreaterThan(0.95);
    run(m, emptyPlace());
    expect(m.playing().some((v) => v.id === 'ambience.traffic')).toBe(false);
  });

  it('keeps the budget and prefers what matters', () => {
    const rules: Rule[] = Array.from({ length: 40 }, (_, i) => ({ kind: 'bed', id: `b${i}`, source: 'head', priority: i, gain: 1, level: () => 1 }));
    const s = sink(), m = new Mixer(rules, s, random);
    run(m);
    expect(m.voices).toBe(MOST_BEDS);
    expect(s.calls.length, 'beds must not take turns').toBeLessThan(MOST_BEDS * 14);
    expect(m.playing().some((v) => v.id === 'b39')).toBe(true);
    expect(m.playing().some((v) => v.id === 'b0')).toBe(false);
  });

  it('calls one after the other, never on top of each other', () => {
    const at: number[] = [], rules: Rule[] = Array.from({ length: 12 }, (_, i) => ({ kind: 'shot', id: `s${i}`, source: 'far', priority: 1, gain: 1, every: 2, seconds: 3, level: () => 1 }));
    let t = 0, most = 0;
    const m = new Mixer(rules, { start: () => (at.push(t), { setVolume() {}, stop() {} }) }, random);
    for (; t < 60; t += 0.033) m.update(0.033, emptyPlace()), (most = Math.max(most, m.voices));
    expect(at.length).toBeGreaterThan(10);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(1.4);
    expect(most).toBe(MOST_SHOTS);
  });

  it('is nearly silent on an empty night hillside and stops everything on dispose', () => {
    const s = sink(), m = new Mixer(RULES, s, random);
    run(m, { ...emptyPlace(), hour: 3, season: 'winter' }, 120);
    expect(m.playing()).toEqual([]);
    run(m, { ...emptyPlace(), market: 1, shops: 1, people: 1, water: 1 });
    expect(s.calls).toContain('ambience.market-cry');
    expect(s.calls).toContain('animal.gull');
    m.dispose();
    expect(m.voices).toBe(0);
  });
});

describe('time', () => {
  it('interpolates over midnight', () => {
    expect(daily([[6, 0], [18, 1]], 12)).toBeCloseTo(0.5);
    expect(daily([[6, 0], [18, 1]], 0)).toBeCloseTo(0.5);
    expect(between(1, 20, 5)).toBe(1);
    expect(between(12, 20, 5)).toBe(0);
  });
  it('notices a prayer time once and ignores a jump of the clock', () => {
    expect(adhanDue(13.09, 13.11)).toBe(true);
    expect(adhanDue(13.11, 13.13)).toBe(false);
    expect(adhanDue(12, 14)).toBe(false);
  });
});
