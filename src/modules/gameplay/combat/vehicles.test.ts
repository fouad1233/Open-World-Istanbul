import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CombatService, EntityRef, GameContext, GameModule, Vehicle, VehicleService } from '@contracts';
import '@contracts/ext/combat.ts';
import type { ModuleSource } from '@core';
import manifest from './manifest.json' with { type: 'json' };

/** Test world of the `vehicles` module, loaded by path: modules do not import each other. */
interface Yard { kernel: { dispose(): void }; ctx: GameContext; vehicles: VehicleService; run(seconds: number, each?: (t: number) => void): void }
const yards = import.meta.glob<{ openYard(o: { more: readonly ModuleSource[] }): Promise<Yard> }>('/src/modules/gameplay/vehicles/yard.ts');
const PLAYER = 'player';

describe('weapons against vehicles', () => {
  let yard: Yard, combat: CombatService, me: EntityRef & { harm: number };
  const car = (x: number, z = 0): Promise<Vehicle> => yard.vehicles.spawn('sedan', { position: [x, 0.1, z], yaw: 0, mode: 'dynamic', tags: ['owned'] });

  beforeAll(async () => {
    const stand: ModuleSource = {
      manifest: { id: 'stand', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['player'], requires: ['entities'] },
      load: async () => ({ default: { init(ctx) {
        const who = { id: 0, kind: 'player', position: { x: 0, y: 0, z: 40 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), vehicle: null, mode: 'foot', harm: 0, damage(i: { amount: number }) { this.harm += i.amount; }, character: { play() {}, hold() {}, lookAt() {} } };
        me = ctx.services.get('entities').add(who as never) as never;
        ctx.services.provide(PLAYER, who as never);
      } } satisfies GameModule }),
    };
    yard = await (await Object.values(yards)[0]!()).openYard({ more: [stand, { manifest: manifest as ModuleSource['manifest'], load: () => import('./index.ts') }] });
    combat = yard.ctx.services.get('combat');
    yard.run(0.2);
  });
  afterAll(() => yard?.kernel.dispose());

  it('four flat tyres make a fast car slow, a repair mends them', async () => {
    const well = await car(0), flat = await car(20);
    combat.puncture!(flat, undefined);
    const drive = (seconds: number): void => yard.run(seconds, () => {
      for (const v of [well, flat]) Object.assign(v.controls, { throttle: 1, steer: 0 }), (v.engineOn = true);
    });
    drive(14);
    console.log(`after 14 s: ${(well.speed * 3.6).toFixed(0)} km/h sound, ${(flat.speed * 3.6).toFixed(0)} km/h on the rims`);
    expect(well.speed).toBeGreaterThan(28);
    expect(flat.speed).toBeLessThan(well.speed * 0.6);
    expect(flat.speed).toBeGreaterThan(4);
    flat.repair();
    drive(10);
    expect(flat.speed).toBeGreaterThan(24);
    for (const v of [well, flat]) yard.vehicles.despawn(v);
  });

  it('a shot finds the tyre, one flat tyre pulls to its side', async () => {
    const v = await car(0);
    yard.run(0.5);
    const { x, z } = v.position, hits: string[] = [], off = yard.ctx.events.on('combat:hit', (h) => hits.push(h.weapon));
    combat.shoot!({ who: me, weapon: 'kirlangic', from: [x - 6, 0.35, z - 1.35], at: [x, 0.3, z - 1.35], spread: 0 });
    off();
    expect(hits).toEqual(['kirlangic']);
    v.mode = 'dynamic';
    yard.run(8, () => (Object.assign(v.controls, { throttle: 0.7, steer: 0 }), (v.engineOn = true)));
    console.log(`left front flat: ${(v.position.x - x).toFixed(1)} m to the side on ${(z - v.position.z).toFixed(0)} m`);
    expect(v.position.x - x).toBeLessThan(-1);
    yard.vehicles.despawn(v);
  });

  it('the Ramazan cannon turns a car into scrap, the neighbour is dented, far away nothing happens', async () => {
    const [near, side, far] = [await car(0), await car(4.5), await car(30)];
    yard.run(0.5);
    const { x, z } = near.position;
    combat.explode({ x: x - 1.2, y: 0.4, z }, 8, combat.weapons.get('ramazan-topu')!.damage, me);
    yard.run(0.5);
    console.log(`health: ${near.health.toFixed(0)}, ${side.health.toFixed(0)}, ${far.health.toFixed(0)}`);
    expect(near.health).toBeLessThan(150);
    expect(side.health).toBeLessThan(900);
    expect(far.health).toBe(1000);
    expect(me.harm).toBe(0);
    for (const v of [near, side, far]) yard.vehicles.despawn(v);
  });

  it('magazines: how many it takes until a car burns', async () => {
    const rows: Record<string, { body: number; engine: number }> = {};
    for (const id of ['kirlangic', 'komiser', 'esekarisi', 'cifteli', 'poyraz']) {
      const until = async (dz: number): Promise<number> => {
        const v = await car(0);
        yard.run(0.4);
        let n = 0;
        for (; v.health > 150 && n < 200; n++) combat.shoot!({ who: me, weapon: id, from: dz ? [v.position.x, 0.75, v.position.z - 8] : [v.position.x - 7, 0.75, v.position.z], at: [v.position.x, 0.7, v.position.z - (dz ? 2.2 : 0)], spread: 0 });
        if (n > 100) console.log(id, v.health, v.position, v.mode);
        yard.vehicles.despawn(v);
        return n;
      };
      rows[id] = { body: await until(0), engine: await until(1) };
    }
    console.table(rows);
    expect(rows.kirlangic!.engine).toBeLessThan(rows.kirlangic!.body);
    expect(rows.kirlangic!.body).toBeGreaterThan(10);
  });
});
