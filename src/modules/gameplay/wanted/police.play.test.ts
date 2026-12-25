import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CharacterHandle, CombatService, EntityRef, GameContext, NpcService, Point3, WantedService } from '@contracts';
import '@contracts/ext/combat.ts';
import '@contracts/ext/npcs.ts';
import type { Wanted } from './system.ts';

/** The real map, people and walls without a picture; loaded by path, modules do not import each other. */
interface City { kernel: { context: GameContext; dispose(): void }; sky: { timeOfDay: number }; player: { position: Point3; velocity: Point3; [key: string]: unknown }; step(dt?: number): void }
const stage = import.meta.glob<{ openCity(lat: number, lon: number, modules: readonly string[]): Promise<City>; mapExists: boolean }>('/src/modules/gameplay/npcs/dev/city.ts');
const { openCity, mapExists } = await Object.values(stage)[0]!();

describe.skipIf(!mapExists)('police in the real streets', () => {
  let city: City, wanted: WantedService & Wanted, combat: CombatService, npcs: NpcService, me: EntityRef, harm = 0;
  const run = async (seconds: number, each?: (t: number) => boolean | void): Promise<number> => {
    for (let t = 0, n = 0; t < seconds; t += 1 / 30) {
      city.step();
      // Units arrive through promises.
      if (n++ % 4 === 0) await new Promise((r) => setTimeout(r));
      if (each?.(t)) return t;
    }
    return seconds;
  };
  const officers = (): EntityRef[] => [...npcs.all].filter((p) => p.tags.has('police') && p.alive && Math.hypot(p.position.x - me.position.x, p.position.z - me.position.z) < 90);

  beforeAll(async () => {
    city = await openCity(41.0335, 28.9775, ['world', 'roads', 'physics', 'entities', 'interaction', 'npcs', 'combat', 'wanted']);
    const { services } = city.kernel.context;
    city.sky.timeOfDay = 15;
    npcs = services.get('npcs');
    combat = services.get('combat');
    wanted = services.get('wanted') as never;
    const characters = services.get('characters');
    me = services.get('entities').add(Object.assign(city.player, {
      character: characters.create(characters.randomLook('local-man', 3)) as CharacterHandle, exitVehicle() {}, teleport: () => Promise.resolve(), damage: (i: { amount: number }) => void (harm += i.amount),
    }) as never);
    await run(10);
  }, 240_000);
  afterAll(() => {
    vi.stubGlobal('cancelAnimationFrame', () => {});
    city?.kernel.dispose();
    vi.unstubAllGlobals();
  });

  it('a blow in a crowd: somebody telephones, then the first star, then an officer, then the hand on the shoulder', async () => {
    const { events } = city.kernel.context, log: string[] = [], { x, y, z } = me.position, clock = city.kernel.context.time;
    const start = clock.elapsed, note = (text: string) => log.push(`${(clock.elapsed - start).toFixed(0)} s ${text}`);
    const offs = [events.on('wanted:reported', ({ kind, by }) => note(`${kind} by ${by?.tags.has('police') ? 'officer' : 'passer-by'}`)), events.on('wanted:changed', ({ level }) => note(`${level} stars`)), events.on('wanted:phase', ({ phase }) => note(phase)), events.on('player:arrested', ({ level }) => note(`arrested with ${level}`))];
    // The street has its own patrols by now; one of them would see the blow at once and nobody would have to telephone.
    for (const p of officers()) npcs.despawn(p as never);
    expect(npcs.witnesses!({ x, z }, 28).length).toBeGreaterThan(3);
    wanted.crime('assault', { x, y, z });
    wanted.crime('theft', { x, y, z });
    expect(wanted.level).toBe(0);
    await run(12, () => wanted.level > 0);
    expect(wanted.level).toBe(1);
    const busted = await run(75, () => wanted.arrest.busy);
    note(`${officers().length} officers`);
    await run(8);
    offs.forEach((o) => o());
    console.log(log.join('\n'));
    expect(busted).toBeLessThan(75);
    expect(wanted.level).toBe(0);
    expect(log.some((l) => l.includes('arrested'))).toBe(true);
  }, 120_000);

  it('three stars: officers shoot, and it hurts; a wall protects; it can be survived for a while', async () => {
    harm = 0;
    // Main thread of the two modules alone.
    const cost = { wanted: 0, combat: 0 }, frames = city.kernel.context.time.frame;
    for (const [name, service] of Object.entries({ wanted, combat }) as Array<['wanted' | 'combat', { update(dt: number): void }]>) {
      const update = service.update.bind(service);
      service.update = (dt) => {
        const t = performance.now();
        update(dt);
        cost[name] += performance.now() - t;
      };
    }
    wanted.set(3);
    const first = await run(60, () => harm > 0), before = harm;
    await run(6);
    console.log(`first hit after ${first.toFixed(0)} s, ${(harm - before).toFixed(0)} health in 6 s from ${officers().length} officers; ${wanted.stats}`);
    const n = city.kernel.context.time.frame - frames;
    console.log(`per frame: wanted ${(cost.wanted / n).toFixed(3)} ms, combat ${(cost.combat / n).toFixed(3)} ms`);
    expect(harm).toBeGreaterThan(5);
    expect(harm - before).toBeLessThan(110);
  }, 120_000);

  it('officers who are shot at do not run away, and killing one is a grave thing', async () => {
    const o = officers().find((p) => p.tags.has('fighter'))!, from = o.position, at: [number, number, number] = [from.x, from.y + 1.1, from.z], heat = wanted.file.heat;
    let killed = false;
    const off = city.kernel.context.events.on('combat:hit', (h) => (killed ||= h.killed && h.entity === o));
    combat.shoot!({ who: me, weapon: 'kirlangic', from: [from.x + 1.5, from.y + 1.1, from.z], at, spread: 0 });
    await run(0.3);
    expect((o as unknown as { task?: { id: string } }).task?.id).not.toBe('flee');
    for (let i = 0; i < 8 && o.alive; i++) combat.shoot!({ who: me, weapon: 'kirlangic', from: [o.position.x + 1.5, o.position.y + 1.1, o.position.z], at: [o.position.x, o.position.y + 1.1, o.position.z], spread: 0 });
    off();
    expect(o.alive).toBe(false);
    expect(killed).toBe(true);
    await run(0.1);
    expect(wanted.file.heat).toBeGreaterThan(heat + 30);
  });

  it('children cannot be hurt, and a clean record sends everybody home', async () => {
    const { x, y, z } = me.position, child = npcs.spawn({ archetype: 'child', position: [x + 3, y, z], persistent: true });
    combat.shoot!({ who: me, weapon: 'poyraz', from: [x, y + 0.8, z], at: [x + 3, y + 0.8, z], spread: 0 });
    combat.explode({ x: x + 3, y: y + 0.5, z }, 5, 400);
    expect(child.health).toBe(100);
    wanted.set(0);
    const t = performance.now();
    await run(4);
    console.log(`${((performance.now() - t) / 120).toFixed(2)} ms per frame, everything`);
    expect(wanted.phase).toBe('clean');
    expect([...npcs.all].filter((p) => p.tags.has('fighter')).length).toBe(0);
  });

  it('on a quiet day two drink tea, one directs the traffic, and somebody quarrels round the corner', async () => {
    await run(50);
    console.log(`patrols: ${wanted.patrols.count}`);
    expect(wanted.patrols.count).not.toBe('0 car, 0 on foot');
    const { gangs } = combat as unknown as { gangs: { begin(): boolean; count: number } };
    expect(gangs.begin()).toBe(true);
    const men = [...npcs.all].filter((p) => p.tags.has('gang'));
    expect(men.length).toBe(4);
    await run(28);
    console.log(`quarrel: health ${men.map((p) => p.health.toFixed(0)).join(' ')}`);
    expect(men.some((p) => p.health < 100)).toBe(true);
    // Nobody blames the player for it.
    expect(wanted.level).toBe(0);
  }, 120_000);
});
