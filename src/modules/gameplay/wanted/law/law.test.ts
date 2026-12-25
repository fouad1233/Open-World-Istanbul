import { describe, expect, it } from 'vitest';
import { Case } from './case.ts';
import { Incidents } from './incidents.ts';
import { bribeFor, ESCAPE, fineFor, FORCE, STARS, starsFor } from './rules.ts';

const here = { x: 0, z: 0 }, at = { x: 0, y: 0, z: 0 };
const run = (c: Case, seconds: number, me = here): boolean => {
  for (let t = 0; t < seconds; t += 0.1) if (c.update(0.1, me)) return true;
  return false;
};

describe('the case', () => {
  it('starts with a search, and one scratch is forgiven', () => {
    const c = new Case();
    c.report('reckless', here);
    expect(c.level).toBe(0);
    c.report('reckless', here);
    expect([c.level, c.phase]).toEqual([1, 'search']);
    const d = new Case();
    d.report('reckless', here);
    run(d, 30);
    expect(d.heat).toBe(0);
  });

  it('a murder is two stars, a massacre five, but never more than two at once', () => {
    const c = new Case();
    c.report('murder', here);
    expect(c.level).toBe(2);
    c.report('explosion', here, 5);
    expect(c.level).toBe(4);
    for (let i = 0; i < 6; i++) c.report('murder', here);
    expect(c.level).toBe(5);
    expect(STARS.map(starsFor)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('goes from chase to search to nothing when nobody sees the player', () => {
    for (let level = 1; level <= 5; level++) {
      const c = new Case();
      c.set(level, here);
      expect(c.phase).toBe('chase');
      run(c, 3);
      expect(c.phase).toBe('search');
      expect(c.escape).toBeGreaterThan(0);
      let t = 3;
      while (!c.update(0.1, { x: 900, z: 0 })) t += 0.1;
      expect(c.level).toBe(0);
      expect(t).toBeGreaterThan(ESCAPE[level]! * 0.6);
      expect(t).toBeLessThan(ESCAPE[level]! + 5);
    }
  });

  it('a sighting starts it all over, other clothes shorten it', () => {
    const a = new Case(), b = new Case();
    a.set(2, here);
    expect(a.disguise()).toBe(false);
    run(a, 15);
    a.sighted({ x: 50, z: 0 });
    expect([a.phase, a.escape, a.last.x]).toEqual(['chase', 0, 50]);
    b.set(2, here);
    run(b, 4);
    expect(b.disguise()).toBe(true);
    const seconds = (c: Case): number => { let t = 0; while (!c.update(0.1, here)) t += 0.1; return t; };
    expect(seconds(b)).toBeLessThan(seconds(a) * 0.6);
  });
});

describe('incidents', () => {
  it('a brawl is one thing, two bodies are two', () => {
    const i = new Incidents();
    expect(i.add('assault', at, 0)).not.toBeNull();
    expect(i.add('assault', at, 3)).toBeNull();
    expect(i.add('assault', at, 20)).not.toBeNull();
    expect(i.add('murder', at, 21, 7)).not.toBeNull();
    expect(i.add('murder', at, 21, 8)).not.toBeNull();
    // The caller says assault, it was a murder.
    expect(i.match('assault', { x: 5, z: 5 }, 25)?.kind).toBe('murder');
    expect(i.match('theft', at, 25)).toBeNull();
  });

  it('a fire fight without a pause stays one', () => {
    const i = new Incidents();
    i.add('weapon', at, 0);
    for (let t = 1; t < 60; t += 5) expect(i.add('weapon', at, t)).toBeNull();
  });
});

it('money: nobody pays more than they have, and every star brings more police', () => {
  expect(fineFor(3, 1000)).toBe(1000);
  expect(fineFor(2, 1e6)).toBe(1500);
  expect(bribeFor(2)).toBeGreaterThan(bribeFor(1));
  const size = FORCE.map((f) => Object.values(f).reduce((a, b) => a + b, 0));
  for (let i = 1; i < size.length; i++) expect(size[i]).toBeGreaterThan(size[i - 1]!);
});
