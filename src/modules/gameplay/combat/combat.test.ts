import { describe, expect, it } from 'vitest';
import type { WeaponDef } from '@contracts';
import { lookFrom, softLock } from './aim-assist.ts';
import { Arsenal } from './arsenal.ts';
import { blastShare } from './blast.ts';
import { chooseMove, pressure } from './fighters/tactics.ts';
import { Combo, FISTS } from './melee.ts';
import { damageAt, heatAfter, heatAfterShot, hitChance, kick, partOf, scatter, spreadOf, zoneOf } from './shots/ballistics.ts';
import { rayColumn } from './shots/bodies.ts';
import { ringPath, SLOTS, slotAt } from './wheel/sectors.ts';
import { SILHOUETTES } from './wheel/silhouettes.ts';

const DEFS = Object.values(import.meta.glob<WeaponDef[]>('/src/content/weapons/*.ts', { eager: true, import: 'default' })).flat();
const weapon = (id: string): WeaponDef => DEFS.find((d) => d.id === id)!;
const GUNS = DEFS.filter((d) => ['pistol', 'smg', 'shotgun', 'rifle'].includes(d.kind));
const aimed = { aiming: true, crouching: false, speed: 0, inVehicle: false };

/** Share of a burst that hits a torso (0.27 m wide, 0.6 m high) when the player corrects nothing but the climb. */
function accuracy(def: WeaponDef, metres: number, shots = 400): number {
  let hits = 0, heat = 0;
  const out = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < shots; i++) {
    if (i % 5 === 0) heat = 0;
    scatter({ x: 0, y: 0, z: -1 }, spreadOf(def, aimed, heat), ((i * 0.61803) % 1), ((i * 0.75487) % 1), out);
    if (Math.abs((out.x / -out.z) * metres) < 0.27 && Math.abs((out.y / -out.z) * metres) < 0.4) hits++;
    heat = heatAfterShot(heat);
  }
  return hits / shots;
}

describe('weapons', () => {
  it('are complete: unique, named twice, drawn in the wheel', () => {
    expect(new Set(DEFS.map((d) => d.id)).size).toBe(DEFS.length);
    for (const kind of ['melee', 'pistol', 'smg', 'shotgun', 'rifle', 'launcher', 'thrown']) expect(DEFS.some((d) => d.kind === kind), kind).toBe(true);
    for (const d of DEFS) {
      expect(d.name.tr && d.name.en && d.about?.tr && d.about.en, d.id).toBeTruthy();
      expect(SILHOUETTES[d.id], d.id).toBeTruthy();
      if (d.kind !== 'melee') expect(d.magazine).toBeGreaterThan(0);
    }
  });

  it('table: hits and seconds to stop somebody with 100 health', () => {
    const rows = GUNS.map((d) => {
      const row: Record<string, string> = {};
      for (const m of [5, 15, 40, 100]) {
        const one = damageAt(d, m) * (d.pellets ?? 1) * accuracy(d, m), shots = one > 0.5 ? 100 / one : Infinity;
        row[`${m} m`] = shots < 60 ? `${shots.toFixed(1)} shots ${(((shots - 1) * 60) / d.rate).toFixed(1)} s` : '-';
      }
      return [d.id, row] as const;
    });
    console.table(Object.fromEntries(rows));
    const seconds = (id: string, m: number): number => ((100 / (damageAt(weapon(id), m) * (weapon(id).pellets ?? 1) * accuracy(weapon(id), m)) - 1) * 60) / weapon(id).rate;
    expect(seconds('cifteli', 5)).toBeLessThan(seconds('kirlangic', 5));
    expect(seconds('cifteli', 40)).toBeGreaterThan(seconds('poyraz', 40) * 3);
    expect(seconds('poyraz', 40)).toBeLessThan(seconds('esekarisi', 40));
    expect(damageAt(weapon('sahin'), 250)).toBeGreaterThan(90);
    expect(damageAt(weapon('kirlangic'), 200)).toBe(0);
  });

  it('two or three officers are dangerous, one is not', () => {
    const table: Record<string, Record<string, number>> = {};
    const alive = (id: string, officers: number, aim: Partial<Parameters<typeof hitChance>[0]>): number => 100 / (officers * pressure(weapon(id), hitChance({ metres: 14, targetSpeed: 0, crouching: false, inVehicle: false, skill: 0.45, ...aim })));
    for (const [name, aim] of Object.entries({ standing: {}, running: { targetSpeed: 5.5 }, crouching: { crouching: true }, 'far away': { metres: 35 }, driving: { inVehicle: true, targetSpeed: 14 } })) table[name] = { 'one pistol': alive('kirlangic', 1, aim), three: alive('kirlangic', 3, aim), 'special unit, four': alive('esekarisi', 4, { skill: 0.5, ...aim }) };
    console.table(table);
    expect(table.standing!['one pistol']).toBeGreaterThan(12);
    expect(table.standing!.three).toBeGreaterThan(4);
    expect(table.standing!.three).toBeLessThan(11);
    expect(table.running!.three).toBeGreaterThan(table.standing!.three! * 1.5);
    expect(table.crouching!.three).toBeGreaterThan(table.standing!.three!);
  });
});

describe('a shot', () => {
  it('knows head, body and legs', () => {
    expect(zoneOf(0.95)).toBe('head');
    expect(damageAt(weapon('kirlangic'), 5, 'head')).toBeGreaterThan(50);
    expect(damageAt(weapon('kirlangic'), 5, 'legs')).toBeLessThan(damageAt(weapon('kirlangic'), 5));
  });

  it('stays inside its cone and keeps its length', () => {
    const d = { x: 0.6, y: -0.2, z: 0.77 }, l = Math.hypot(d.x, d.y, d.z), out = { x: 0, y: 0, z: 0 };
    d.x /= l, d.y /= l, d.z /= l;
    for (let i = 0; i < 200; i++) {
      scatter(d, 3, i / 200, (i * 0.37) % 1, out);
      expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(1, 6);
      expect((Math.acos(Math.min(1, out.x * d.x + out.y * d.y + out.z * d.z)) * 180) / Math.PI).toBeLessThan(3.01);
    }
  });

  it('climbs the same way every time, and calms down', () => {
    const path = [0, 1, 2, 3, 8].map((n) => kick(weapon('poyraz'), n));
    expect(path).toEqual([0, 1, 2, 3, 8].map((n) => kick(weapon('poyraz'), n)));
    expect(path[0]!.pitch).toBeGreaterThan(path[4]!.pitch);
    let heat = 0;
    for (let i = 0; i < 20; i++) heat = heatAfterShot(heat);
    expect(heat).toBe(1);
    expect(heatAfter(heat, 1)).toBe(0);
    expect(spreadOf(weapon('poyraz'), aimed, 0)).toBeLessThan(spreadOf(weapon('poyraz'), { ...aimed, aiming: false, speed: 5 }, 0) / 3);
  });

  it('meets a body where it stands', () => {
    const foot = { x: 0, y: 0, z: -10 }, d = { x: 0, y: 0, z: -1 };
    expect(rayColumn({ x: 0, y: 1.2, z: 0 }, d, foot, 1.75)).toBeCloseTo(9.73, 2);
    expect(rayColumn({ x: 0.4, y: 1.2, z: 0 }, d, foot, 1.75)).toBe(-1);
    // Beside the ear.
    expect(rayColumn({ x: 0.22, y: 1.68, z: 0 }, d, foot, 1.75)).toBe(-1);
    expect(rayColumn({ x: 0, y: 1.68, z: 0 }, d, foot, 1.75)).toBeGreaterThan(9.8);
    expect(rayColumn({ x: 0, y: 1.2, z: -12 }, d, foot, 1.75)).toBe(-1);
  });

  it('finds tyres, engine, tank and windows of a car', () => {
    const car = { kind: 'car', dimensions: { length: 4.6, width: 1.8, height: 1.45 }, wheels: [[-0.75, 0.32, -1.4], [0.75, 0.32, -1.4], [-0.75, 0.32, 1.4], [0.75, 0.32, 1.4]].map((position) => ({ position: position as [number, number, number], radius: 0.32 })) };
    expect(partOf(car, 0.9, 0.3, 1.45)).toEqual({ kind: 'tyre', wheel: 3 });
    expect(partOf(car, -0.9, 0.3, -1.3)).toEqual({ kind: 'tyre', wheel: 0 });
    expect(partOf(car, 0, 0.7, -2.3).kind).toBe('engine');
    expect(partOf(car, 0.9, 0.8, 1.4).kind).toBe('tank');
    expect(partOf(car, 0.8, 1.2, 0).kind).toBe('window');
    expect(partOf(car, 0.9, 0.6, 0).kind).toBe('body');
  });

  it('a blast ends at its radius', () => {
    expect(blastShare(0, 8)).toBe(1);
    expect(blastShare(8, 8)).toBe(0);
    expect(420 * blastShare(4, 8) ** 2).toBeGreaterThan(100);
    expect(420 * blastShare(5.5, 8) ** 2).toBeLessThan(50);
  });
});

describe('what the player owns', () => {
  it('fires, reloads, runs dry, keeps thrown things as pieces', () => {
    const a = new Arsenal(DEFS);
    expect(a.give('nonsense')).toBe(false);
    a.give('kirlangic', 20);
    expect(a.def).toBeNull();
    a.select('kirlangic');
    for (let i = 0; i < 13; i++) expect(a.spend()).toBe(true);
    expect(a.spend()).toBe(false);
    a.reload();
    expect(a.rounds).toEqual({ magazine: 13, ammo: 7 });
    a.give('tomato', 2);
    a.select('tomato');
    expect(a.spend()).toBe(true);
    expect(a.rounds).toEqual({ magazine: 1, ammo: 0 });
    a.spend();
    expect(a.def).toBeNull();
    expect(a.owned.has('tomato')).toBe(false);
  });

  it('leafs through everything with empty hands in between, and survives a save', () => {
    const a = new Arsenal(DEFS), b = new Arsenal(DEFS);
    for (const id of ['poyraz', 'bat', 'komiser']) a.give(id);
    expect([a.cycle(1), a.cycle(1), a.cycle(1), a.cycle(1)]).toEqual(['bat', 'komiser', 'poyraz', null]);
    b.load(JSON.parse(JSON.stringify(a.save())));
    expect([...b.owned]).toEqual([...a.owned]);
    b.load({ owned: [['poyraz', 'x', -4], ['gone', 1, 1], 7] });
    expect([...b.owned]).toEqual([['poyraz', { magazine: 0, ammo: 0 }]]);
    expect(a.confiscate()).toBe(3);
  });

  it('punch, punch, kick, and from the start after a pause', () => {
    const c = new Combo(), row = [0, 0.6, 1.2, 1.8, 6].map((t) => c.next(FISTS, t).animation);
    expect(row).toEqual(['punch', 'punch', 'kick', 'punch', 'punch']);
  });
});

describe('aiming help, tactics, wheel', () => {
  it('takes the target nearest to the line, not the nearest one', () => {
    const o = { x: 0, y: 1.5, z: 0 }, d = { x: 0, y: 0, z: -1 };
    expect(softLock(o, d, [{ x: 4, y: 1.5, z: -5 }, { x: 0.6, y: 1.5, z: -20 }], 0.24, 60)).toBe(1);
    expect(softLock(o, d, [{ x: 0, y: 1.5, z: 9 }], 0.24, 60)).toBe(-1);
    expect(lookFrom(o, { x: -5, y: 1.5, z: 0 }).yaw).toBeCloseTo(Math.PI / 2, 5);
  });

  it('a fighter closes in, keeps its distance, reloads, falls back when hurt', () => {
    const s = { metres: 14, sees: true, blind: 0, magazine: 5, health: 1, stood: 1, distance: 14 };
    expect(chooseMove(s)).toBe('hold');
    expect(chooseMove({ ...s, metres: 40 })).toBe('close-in');
    expect(chooseMove({ ...s, sees: false, blind: 2 })).toBe('close-in');
    expect(chooseMove({ ...s, magazine: 0 })).toBe('reload');
    expect(chooseMove({ ...s, health: 0.2, metres: 9 })).toBe('back-off');
    expect(chooseMove({ ...s, stood: 9 })).toBe('sidestep');
  });

  it('points to eight sectors, clockwise from the top', () => {
    expect(slotAt(0, 1)).toBe(0);
    expect(SLOTS[slotAt(1, 0)]).toBe('pistol');
    expect(slotAt(-0.7, 0.7)).toBe(7);
    expect(slotAt(0.1, 0.1)).toBe(-1);
    expect(ringPath(0, 58, 128)).toMatch(/^M-?[\d.]+ -[\d.]+A128/);
  });
});
