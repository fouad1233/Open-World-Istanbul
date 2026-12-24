import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CombatService, EntityRef, GameContext, GameModule, Vehicle, VehicleService } from '@contracts';
import '@contracts/ext/combat.ts';
import type { ModuleSource } from '@core';
import manifest from './manifest.json' with { type: 'json' };

/** A player with keys and a camera in the test world of the `vehicles` module. */
interface Yard { kernel: { dispose(): void }; ctx: GameContext; vehicles: VehicleService; run(seconds: number, each?: (t: number) => void): void }
const yards = import.meta.glob<{ openYard(o: { more: readonly ModuleSource[] }): Promise<Yard> }>('/src/modules/gameplay/vehicles/yard.ts');

describe('the player with a weapon', () => {
  let yard: Yard, combat: CombatService, gone: string[] = [];
  const keys = new Set<string>(), before = new Set<string>(), played: string[] = [];
  const view = { yaw: 0, pitch: 0 }, me = {
    id: 0, kind: 'player', position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), vehicle: null as Vehicle | null, mode: 'foot', damage() {}, held: null as string | null, faces: false, faceCamera(on: boolean) { this.faces = on; },
    character: { play: (a: string) => void played.push(a), hold: (p: string | null) => void (me.held = p), lookAt() {}, bone: (_: string, out: object) => Object.assign(out, { x: 0.25, y: 1.4, z: -0.4 }) },
  };
  const tap = (id: string): void => { keys.add(id); yard.run(1 / 60); keys.delete(id); yard.run(1 / 60); };
  interface Dummy extends EntityRef { health: number; harm: string[]; alive: boolean; position: { x: number; y: number; z: number } }
  const target = (z: number): Dummy => yard.ctx.services.get('entities').add({
    id: 0, kind: 'npc', position: { x: 0, y: 0, z }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set<string>(), health: 100, harm: [] as string[], handle: { look: { height: 1.75 } }, say() {},
    damage(this: Dummy, i: { amount: number; type: string }) { this.health -= i.amount; this.harm.push(i.type); this.alive = this.health > 0; },
  } as never) as never;

  beforeAll(async () => {
    const stand: ModuleSource = {
      manifest: { id: 'stand', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['player', 'input', 'camera'], requires: ['entities'] },
      load: async () => ({ default: { init(ctx) {
        ctx.services.get('entities').add(me as never);
        const services = {
          player: me, input: { axis: () => 0, down: (id: string) => keys.has(id), pressed: (id: string) => keys.has(id) && !before.has(id), released: (id: string) => !keys.has(id) && before.has(id), device: 'keyboard', label: (id: string) => id, look: { x: 0, y: 0 } },
          camera: { mode: 'follow', get yaw() { return view.yaw; }, get pitch() { return view.pitch; }, lookTo: (y: number, p: number) => void Object.assign(view, { yaw: y, pitch: p }), shake() {}, aimRay: () => ({ origin: { x: me.position.x, y: 1.6, z: me.position.z + 2 }, direction: { x: -Math.sin(view.yaw) * Math.cos(view.pitch), y: Math.sin(view.pitch), z: -Math.cos(view.yaw) * Math.cos(view.pitch) } }) },
        };
        for (const [name, service] of Object.entries(services)) ctx.services.provide(name as 'player', service as never);
      }, render() { before.clear(); for (const k of keys) before.add(k); } } satisfies GameModule }),
    };
    yard = await (await Object.values(yards)[0]!()).openYard({ more: [stand, { manifest: manifest as ModuleSource['manifest'], load: () => import('./index.ts') }] });
    combat = yard.ctx.services.get('combat');
    yard.ctx.events.on('combat:hit', ({ weapon }) => gone.push(weapon));
    yard.run(0.1);
  });
  beforeEach(() => { gone = []; Object.assign(view, { yaw: 0, pitch: -0.02 }); keys.clear(); });
  afterAll(() => yard?.kernel.dispose());

  it('draws with the holster key, fires a burst, the muzzle climbs, the magazine empties and is changed', () => {
    combat.give('esekarisi', 64);
    expect(combat.current).toBeNull();
    tap('holster');
    expect([combat.current?.def.id, me.held]).toEqual(['esekarisi', 'smg']);
    const man = target(-12);
    keys.add('aim');
    yard.run(0.3);
    expect(me.faces).toBe(true);
    keys.add('attack');
    yard.run(0.35);
    console.log(`0.35 s: ${32 - combat.current!.magazine} rounds, ${gone.length} hits, health ${man.health.toFixed(0)}, climb ${((view.pitch + 0.02) * 57.3).toFixed(1)} degrees`);
    expect(gone.length).toBeGreaterThan(1);
    expect(view.pitch).toBeGreaterThan(0.01);
    yard.run(3);
    expect(combat.current!.magazine).toBe(0);
    yard.run(2.2);
    keys.clear();
    expect(played).toContain('reload');
    expect(combat.current!.ammo).toBeLessThan(64);
    tap('holster');
    expect([combat.current, me.held, me.faces]).toEqual([null, null, false]);
    if (man.alive) yard.ctx.services.get('entities').remove(man);
  });

  it('fists: three blows, nobody dies of them', () => {
    const man = target(-1.1);
    for (let i = 0; i < 24; i++) {
      keys.add('attack');
      yard.run(0.3);
      keys.delete('attack');
      yard.run(0.35);
    }
    console.log(`fists: ${gone.length} blows landed, health ${man.health.toFixed(0)}`);
    expect(gone.length).toBeGreaterThan(5);
    expect(man.alive).toBe(true);
    expect(man.health).toBeLessThan(20);
    yard.ctx.services.get('entities').remove(man);
  });

  it('a molotov flies, breaks and burns whoever stands there', () => {
    combat.give('molotov', 1);
    combat.select!('molotov');
    view.pitch = 0;
    const man = target(-14);
    tap('attack');
    yard.run(6);
    console.log(`molotov: health ${man.health.toFixed(0)} after 6 s`);
    expect(man.harm).toContain('fire');
    expect(combat.current).toBeNull();
    if (man.alive) yard.ctx.services.get('entities').remove(man);
  });

  it('shoots out of the car window with one hand, never through the own door', async () => {
    const car = await yard.vehicles.spawn('sedan', { position: [0, 0.1, 40], yaw: 0, mode: 'dynamic', tags: ['owned'] });
    yard.run(0.5);
    Object.assign(me.position, { x: car.position.x, y: car.position.y, z: car.position.z });
    Object.assign(me, { vehicle: car, mode: 'vehicle' });
    const man = target(car.position.z - 9);
    man.position.x = car.position.x - 6;
    combat.give('kirlangic', 13);
    view.yaw = Math.atan2(6, 11);
    keys.add('aim');
    yard.run(0.1);
    expect(combat.current?.def.oneHanded).toBe(true);
    for (let i = 0; i < 10; i++) {
      keys.add('attack');
      yard.run(0.1);
      keys.delete('attack');
      yard.run(0.15);
    }
    console.log(`from the car: ${gone.length} of 10 hit, own car ${car.health.toFixed(0)}`);
    expect(gone.length).toBeGreaterThan(1);
    expect(car.health).toBe(1000);
  });
});
