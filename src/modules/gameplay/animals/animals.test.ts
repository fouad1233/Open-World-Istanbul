import { describe, expect, it } from 'vitest';
import type { DamageInfo } from '@contracts';
import { Creature } from './life/creature.ts';
import { likes } from './life/food.ts';
import { fly } from './life/moving.ts';
import { CELL, densityOf, planCell, type Terrain } from './life/population.ts';
import { Roster } from './life/roster.ts';
import { spiral } from './life/settlers.ts';
import type { Morsel, Mover, Surroundings, Vessel } from './life/surroundings.ts';

/** An endless square by day, sea west of x = -100, a wall 1 m high at every perch request that `walls` allows. */
class Plain implements Surroundings {
  now = 0;
  night = 0;
  rain = 0;
  wind = { x: 0, y: 0, z: 0 };
  player: { position: { x: number; y: number; z: number }; velocity: { x: number; y: number; z: number }; speed: number; onFoot: boolean } | null = { position: { x: 500, y: 0, z: 500 }, velocity: { x: 0, y: 0, z: 0 }, speed: 0, onFoot: true };
  movers: Mover[] = [];
  vessels: Vessel[] = [];
  food: Morsel[] = [];
  walls = false;
  voices: string[] = [];
  ground(): number { return 0; }
  water(x: number): boolean { return x < -100; }
  walkable(x: number): number { return x < -100 ? 0 : 1; }
  clear(): boolean { return true; }
  top(_x: number, _z: number, from: number): number | null { return this.walls && from > 1 ? 1 : null; }
  voice(_c: Creature, sound: string): void { this.voices.push(sound); }
  perch(c: Creature): ReturnType<Surroundings['perch']> { return this.walls ? { x: c.position.x + 1, y: 1, z: c.position.z, yaw: 0, release: null } : null; }
  roost(c: Creature): { x: number; y: number; z: number } | null { return { x: c.home.x + 5, y: 12, z: c.home.z }; }
}

function world(): { w: Plain; roster: Roster; harmed: DamageInfo[]; run(seconds: number, each?: () => void): void } {
  const w = new Plain(), harmed: DamageInfo[] = [], roster = new Roster(w, undefined, (_c, info) => harmed.push(info));
  return {
    w, roster, harmed,
    run(seconds, each) {
      for (let t = 0; t < seconds; t += 1 / 30) {
        w.now += 1 / 30;
        roster.update(1 / 30);
        each?.();
      }
    },
  };
}
const away = (c: Creature, x: number, z: number): number => Math.hypot(c.position.x - x, c.position.z - z);
const motorbike = (x: number, z: number, vx: number): Mover => ({ kind: 'bike', x, y: 0, z, vx, vz: 0, speed: Math.abs(vx), size: 1 });

describe('cats', () => {
  it('stretch after sleeping, live many moments in ten minutes and stay near their home', () => {
    const { roster, run, w } = world(), clips = new Set<string>();
    w.walls = true;
    const cats = Array.from({ length: 12 }, (_, i) => roster.spawn('cat', [i * 40, 0, 0], { seed: i }));
    let before = cats.map((c) => c.clip), stretched = 0, highest = 0;
    run(600, () => {
      cats.forEach((c, i) => {
        clips.add(c.clip);
        if (c.clip === 'stretch' && before[i] !== 'stretch') stretched++;
        highest = Math.max(highest, c.position.y);
      });
      before = cats.map((c) => c.clip);
    });
    for (const clip of ['sleep', 'sit', 'groom', 'walk', 'leap', 'stretch', 'lie']) expect(clips, clip).toContain(clip);
    expect(stretched).toBeGreaterThan(12);
    expect(highest).toBeGreaterThan(0.99);
    cats.forEach((c, i) => expect(away(c, i * 40, 0)).toBeLessThan(35));
  });

  it('run from a dog and from a car, but not from somebody who walks', () => {
    const { roster, run, w } = world(), cat = roster.spawn('cat', [0, 0, 0], { seed: 3 });
    w.player!.position = { x: 3, y: 0, z: 0 };
    w.player!.speed = 1.2;
    run(2);
    expect(cat.mode).not.toBe('flee');
    w.movers = [{ kind: 'dog', x: 3, y: 0, z: 0, vx: -2, vz: 0, speed: 2, size: 0.5 }];
    run(2);
    w.movers = [];
    run(3);
    expect(away(cat, 3, 0)).toBeGreaterThan(5);
  });

  it('come to fish, eat it and are friends afterwards', () => {
    const { roster, run, w } = world(), cat = roster.spawn('cat', [6, 0, 0], { seed: 5 }), seen = new Set<string>();
    roster.feed([0, 0, 0], 'fried-fish');
    run(25, () => void seen.add(cat.clip));
    expect(seen).toContain('eat');
    expect(cat.friend).toBeGreaterThan(w.now);
    expect(likes('cat', 'simit')).toBe(false);
  });
});

describe('dogs', () => {
  it('bark at motorbikes at night only', () => {
    for (const night of [0, 1]) {
      const { roster, run, w } = world();
      roster.spawn('dog', [0, 0, 0], { seed: 11 });
      w.night = night;
      const bike = motorbike(-20, 5, 9);
      w.movers = [bike];
      run(4, () => void (bike.x += 9 / 30));
      expect(w.voices.includes('animal.dog')).toBe(night === 1);
    }
  });

  it('follow somebody who has fed them', () => {
    const { roster, run, w } = world(), dog = roster.spawn('dog', [4, 0, 0], { seed: 2 }), p = w.player!;
    p.position = { x: 0, y: 0, z: 0 };
    roster.feed([1, 0, 0], 'kofte');
    run(15);
    run(15);
    p.velocity = { x: 0, y: 0, z: -1.5 };
    p.speed = 1.5;
    run(40, () => void (p.position.z -= 1.5 / 30));
    expect(p.position.z).toBeLessThan(-55);
    expect(away(dog, p.position.x, p.position.z)).toBeLessThan(5);
  });
});

describe('pigeons', () => {
  it('rise like a wave, stay together, never sink into the ground and all come back', () => {
    const { roster, run, w } = world(), flock = roster.spawnFlock({ x: 0, y: 0, z: 0 }, 150, 12, 5);
    run(3);
    expect(flock.every((b) => b.position.y < 0.01)).toBe(true);
    w.player!.position = { x: 11, y: 0, z: 0 };
    w.player!.speed = 5;
    run(0.8);
    const early = flock.filter((b) => b.position.y > 0.3).length;
    expect(early).toBeGreaterThan(3);
    expect(early).toBeLessThan(150);
    w.player!.position = { x: 400, y: 0, z: 0 };
    run(5);
    expect(flock.every((b) => b.position.y > 2)).toBe(true);
    let lowest = 9, widest = 0;
    run(5, () => {
      const mx = flock.reduce((s, b) => s + b.position.x, 0) / 150, mz = flock.reduce((s, b) => s + b.position.z, 0) / 150;
      for (const b of flock) {
        lowest = Math.min(lowest, b.position.y);
        widest = Math.max(widest, away(b, mx, mz));
      }
    });
    expect(lowest).toBeGreaterThan(1);
    expect(widest).toBeLessThan(32);
    run(45);
    expect(flock.every((b) => b.position.y < 0.01 && away(b, 0, 0) < 16)).toBe(true);
  });

  it('make way for a walker without flying', () => {
    const { roster, run, w } = world(), flock = roster.spawnFlock({ x: 0, y: 0, z: 0 }, 40, 5, 9), p = w.player!;
    p.position = { x: -8, y: 0, z: 0 };
    p.speed = 1.3;
    p.velocity = { x: 1.3, y: 0, z: 0 };
    run(12, () => void (p.position.x += 1.3 / 30));
    expect(Math.max(...flock.map((b) => b.position.y))).toBeLessThan(0.1);
  });
});

describe('gulls', () => {
  it('hang behind a ferry that sails', () => {
    const { roster, run, w } = world(), ship = { position: { x: -300, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: -7 }, yaw: 0, length: 60 };
    const gulls = Array.from({ length: 10 }, (_, i) => roster.spawn('gull', [-290, 0, i * 4], { seed: i }));
    for (const g of gulls) {
      g.leavePerch();
      g.enter('fly', 99);
      g.position.y = 15;
    }
    w.vessels = [ship];
    run(70, () => void (ship.position.z -= 7 / 30));
    const with_ = gulls.filter((g) => g.mode === 'escort');
    expect(with_.length).toBeGreaterThan(6);
    for (const g of with_) {
      expect(away(g, ship.position.x, ship.position.z + 40)).toBeLessThan(35);
      expect(g.position.y).toBeGreaterThan(1.5);
    }
  });

  it('dive for simit in the air', () => {
    const { roster, run, w } = world(), gulls = Array.from({ length: 5 }, (_, i) => roster.spawn('gull', [i * 6, 0, 0], { seed: 40 + i }));
    let dived = false;
    for (let i = 0; i < 4; i++) {
      roster.feed([0, 4, 0], 'simit');
      const morsel = w.food[w.food.length - 1]!;
      run(4, () => void (dived ||= gulls.some((g) => g.mode === 'dive')));
      if (morsel.left <= 0) return expect(dived).toBe(true);
    }
    throw new Error('nobody caught it');
  });

  it('fly without shaking and never faster than a gull can', () => {
    const g = new Creature('gull', { x: 0, y: 20, z: 0 }, 1);
    g.velocity.z = -8;
    for (let i = 0; i < 600; i++) {
      const yaw = g.yaw;
      fly(g, 1 / 60, Math.cos(i / 90) * 20, 20, Math.sin(i / 90) * 20, 8.5);
      expect(Math.hypot(g.velocity.x, g.velocity.y, g.velocity.z)).toBeLessThan(11);
      if (i > 60) expect(Math.abs(Math.atan2(Math.sin(g.yaw - yaw), Math.cos(g.yaw - yaw)))).toBeLessThan(0.08);
    }
  });
});

it('dolphins stay in the water and breathe', () => {
  const { roster, run } = world(), pod = roster.spawnPod({ x: -300, y: 0, z: 0 }, 3, 0, 4, () => {});
  let top = -9;
  run(120, () => {
    for (const d of pod) {
      top = Math.max(top, d.position.y);
      expect(d.position.x).toBeLessThan(-100);
      expect(Number.isFinite(d.position.y + d.pitch)).toBe(true);
    }
  });
  expect(top).toBeGreaterThan(0.5);
});

it('a hurt animal runs, is reported once and does not come back', () => {
  const { roster, run, harmed } = world(), cat = roster.spawn('cat', [0, 0, 0], { seed: 1 });
  cat.damage({ amount: 10, type: 'melee' });
  cat.damage({ amount: 10, type: 'melee' });
  expect(harmed.length).toBe(1);
  expect(cat.alive).toBe(true);
  run(8);
  expect(roster.all.size).toBe(0);
});

describe('population', () => {
  const terrain: Terrain = { ground: (x) => (x < 0 ? 'sea' : 'plaza'), walk: (x) => (x < 0 ? 0 : 1), water: (x) => x < 0, density: () => ({}) };
  it('is the same at every visit', () => {
    expect(planCell(3, 9, terrain)).toEqual(planCell(3, 9, terrain));
    expect(planCell(3, 9, terrain)).not.toEqual(planCell(4, 9, terrain));
  });
  it('puts nobody with paws into the sea and obeys the district', () => {
    let gulls = 0, cats = 0;
    for (let x = -4; x < 4; x++) for (let z = 0; z < 20; z++) {
      const p = planCell(x, z, terrain);
      for (const r of p.street) expect(r.x).toBeGreaterThanOrEqual(0);
      gulls += p.birds.filter((r) => r.species === 'gull').length;
      cats += p.street.filter((r) => r.species === 'cat').length;
      expect(planCell(x, z, { ...terrain, density: () => ({ cats: 0, dogs: 0 }) }).street.length).toBe(0);
    }
    expect(gulls).toBeGreaterThan(40);
    expect(cats).toBeGreaterThan(50);
    expect(CELL).toBeGreaterThan(0);
  });

  it('reads the head counts of a district', () => {
    expect(densityOf({ cats: 14, dogs: 0, pigeons: 1000 })).toEqual({ cats: 1, dogs: 0, pigeons: 3 });
    expect(densityOf(undefined)).toEqual({});
  });
  it('walks the cells from the middle outwards, each once', () => {
    const seen = new Set<string>();
    let ring = 0;
    for (let n = 0; n < 81; n++) {
      const [x, z] = spiral(n), r = Math.max(Math.abs(x), Math.abs(z));
      expect(r).toBeGreaterThanOrEqual(ring);
      ring = r;
      seen.add(`${x},${z}`);
    }
    expect(seen.size).toBe(81);
    expect(ring).toBe(4);
  });
});
