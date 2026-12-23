import { describe, expect, it } from 'vitest';
import type { EntityKind, EntityRef } from '@contracts';
import { SeededRng } from '@core';
import { EntityRegistry } from './entity-registry.ts';

type Mover = EntityRef & { position: { x: number; y: number; z: number } };

const make = (kind: EntityKind, x: number, y: number, z: number): Mover =>
  ({ id: 0, kind, position: { x, y, z }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 1, alive: true, tags: new Set() });

const distance = (e: EntityRef, p: { x: number; y: number; z: number }): number => Math.hypot(e.position.x - p.x, e.position.y - p.y, e.position.z - p.z);

describe('EntityRegistry', () => {
  it('gives unique ids and forgets what was removed', () => {
    const r = new EntityRegistry(), a = r.add(make('npc', 0, 0, 0)), b = r.add(make('vehicle', 1, 0, 0));
    expect(a.id).not.toBe(b.id);
    expect(r.add(a).id).toBe(a.id);
    expect(r.count).toBe(2);
    expect(r.get(b.id)).toBe(b);
    r.remove(b);
    r.remove(b);
    expect(r.get(b.id)).toBeUndefined();
    expect(r.near({ x: 0, y: 0, z: 0 }, 10)).toEqual([a]);
    // An entity that comes back gets a new id, so old references do not find it by accident.
    const old = b.id;
    expect(r.add(b).id).not.toBe(old);
  });

  it('answers like brute force while everything moves', () => {
    const rng = new SeededRng('entities'), r = new EntityRegistry(), kinds: EntityKind[] = ['npc', 'vehicle', 'animal'];
    const all = Array.from({ length: 900 }, () => r.add(make(rng.pick(kinds), rng.range(-3000, 3000), rng.range(-40, 80), rng.range(-3000, 3000))));
    for (let step = 0; step < 40; step++) {
      for (const e of all) {
        e.position.x += rng.range(-60, 60);
        e.position.z += rng.range(-60, 60);
      }
      r.refresh();
      // Moves after the refresh stay correct up to 4 m.
      for (const e of all) e.position.x += rng.range(-3.9, 3.9);
      const p = { x: rng.range(-3000, 3000), y: rng.range(0, 40), z: rng.range(-3000, 3000) };
      for (const radius of [5, 60, 400, 2500]) {
        const truth = all.filter((e) => distance(e, p) <= radius);
        expect(new Set(r.near(p, radius))).toEqual(new Set(truth));
        expect(r.near(p, radius, ['vehicle', 'animal'])).toHaveLength(truth.filter((e) => e.kind !== 'npc').length);
        const cars = truth.filter((e) => e.kind === 'vehicle').sort((a, b) => distance(a, p) - distance(b, p));
        expect(r.nearest(p, radius, (e) => e.kind === 'vehicle')).toBe(cars[0] ?? null);
      }
    }
  });

  it('allows `nearest` inside the loop over an answer of `near`', () => {
    const r = new EntityRegistry(), people = Array.from({ length: 50 }, (_, i) => r.add(make('npc', i * 2, 0, 0)));
    const seen: EntityRef[] = [];
    for (const e of r.near({ x: 0, y: 0, z: 0 }, 1000)) {
      expect(r.nearest(e.position, 5, (o) => o !== e && r.nearest(o.position, 3, (n) => n !== o) !== null)).not.toBeNull();
      seen.push(e);
    }
    expect(new Set(seen)).toEqual(new Set(people));
  });

  it('is quick', () => {
    const rng = new SeededRng('speed'), r = new EntityRegistry();
    for (let i = 0; i < 2000; i++) r.add(make('npc', rng.range(-1500, 1500), 0, rng.range(-1500, 1500)));
    const p = { x: 0, y: 0, z: 0 };
    let t = performance.now(), found = 0;
    for (let i = 0; i < 20000; i++) {
      p.x = (i * 17) % 1000;
      found += r.near(p, 30).length;
    }
    const query = (performance.now() - t) / 20;
    t = performance.now();
    for (let i = 0; i < 100; i++) r.refresh();
    const refresh = (performance.now() - t) / 100;
    console.info(`2000 entities: ${query.toFixed(2)} µs per query of 30 m (${(found / 20000).toFixed(1)} found), refresh ${refresh.toFixed(3)} ms`);
    expect(query).toBeLessThan(200);
    expect(refresh).toBeLessThan(10);
  });
});
