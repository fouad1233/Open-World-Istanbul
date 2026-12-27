import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { EntityRef } from '@contracts';
import '@contracts/ext/dialog.ts';
import type { Person } from './body/person.ts';
import { mapExists, openCity, type City } from './dev/city.ts';
import { observe } from './dev/simulate.ts';
import type { Crowd } from './life/crowd.ts';
import { PathFinder } from './nav/path.ts';
import { start } from './mind/task.ts';
import { Wait } from './mind/tasks/walk.ts';

/** The real map of İstiklal Caddesi with everybody on it. */
describe.skipIf(!mapExists)('people on the real map', () => {
  let city: City, npcs: Crowd;
  const answers: number[] = [], asked: string[] = [];
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 1 / 30) city.step();
  };
  const near = (metres: number): Person[] => npcs.list.filter((p) => p.far(city.player.position.x, city.player.position.z) < metres && p.alive);
  const spawn = (dx: number, dz: number, archetype = 'local-man', activity?: string): Person => {
    const { x, z } = city.player.position, at = npcs.street.map.snap(x + dx, z + dz, 4)!;
    return npcs.spawn({ archetype, position: [at.x, city.player.position.y, at.z], persistent: true, activity });
  };

  beforeAll(async () => {
    city = await openCity(41.0335, 28.9775);
    city.sky.timeOfDay = 18;
    npcs = city.kernel.context.services.get('npcs') as unknown as Crowd;
    vi.spyOn(city.kernel.context.services.get('dialog'), 'ask').mockImplementation(({ text }) => (asked.push(text.tr), Promise.resolve(answers.shift() ?? -1)));
    run(12);
  }, 240000);
  afterAll(() => {
    vi.stubGlobal('cancelAnimationFrame', () => {});
    city?.kernel.dispose();
    vi.unstubAllGlobals();
  });

  it('fill the street, walk, and keep out of walls and off the road', () => {
    const f = observe(city, 40);
    expect(f.people).toBeGreaterThan(110);
    expect(f.inWalls, f.examples.join('\n')).toBeLessThan(0.002);
    expect(f.onRoadWithoutCrossing).toBeLessThan(0.02);
    expect(f.stuck).toBeLessThan(0.02);
    expect(f.moving).toBeGreaterThan(0.45);
    expect(Object.keys(f.kinds).length).toBeGreaterThan(7);
  }, 120000);

  it('go where they are told, follow, play a movement, and are free again', () => {
    const p = spawn(4, 2), q = spawn(-3, 2), { map, routes, rng } = npcs.street, finder = new PathFinder(map);
    let to = { x: 0, z: 0 };
    for (let k = 0, found = false; k < 30 && !found; k++) {
      const course = routes.join(p.position.x, p.position.z, rng)!;
      to = routes.ahead(course, 24, rng) ?? to;
      found = finder.find(p.position.x, p.position.z, to.x, to.z) !== null;
    }
    p.command({ type: 'goto', to: [to.x, 0, to.z] });
    q.command({ type: 'follow', target: p, distance: 2 });
    run(35);
    expect(p.far(to.x, to.z)).toBeLessThan(2.6);
    expect(q.far(p.position.x, p.position.z)).toBeLessThan(6);
    q.release();
    p.command({ type: 'animate', animation: 'dance', seconds: 2 });
    run(1);
    expect((p.handle as { animation: string }).animation).toBe('dance');
    run(2.5);
    expect(p.task?.id).not.toBe('ordered');
    npcs.despawn(p);
    npcs.despawn(q);
    expect(npcs.all.has(p)).toBe(false);
  }, 60000);

  it('fall when a car hits them, get up again, and some do not', () => {
    const p = spawn(5, 0), q = spawn(-5, 0), events: string[] = [], off = city.kernel.context.events.on('entity:died', ({ entity }) => events.push(`died ${entity.id}`)), id = q.id, x = p.position.x;
    p.damage({ amount: 30, type: 'collision', impulse: [500, 100, 0] });
    q.damage({ amount: 150, type: 'collision', impulse: [-600, 100, 0] });
    run(0.3);
    expect([p.task?.id, q.task?.id]).toEqual(['down', 'down']);
    run(2);
    expect(p.far(x, p.position.z)).toBeGreaterThan(0.4);
    run(9);
    expect(p.task?.id).not.toBe('down');
    expect([q.alive, q.task?.id, events]).toEqual([false, 'down', [`died ${id}`]]);
    off();
    npcs.despawn(p);
    npcs.despawn(q);
  }, 60000);

  it('run from a shot, call the police, and calm down', () => {
    run(20);
    const calls: string[] = [], off = city.kernel.context.events.on('npc:called-police', ({ about }) => calls.push(about)), here = near(18), before = here.map((p) => p.far(city.player.position.x, city.player.position.z)), { x, y, z } = city.player.position;
    npcs.panic({ x, y, z }, 30, city.player as unknown as EntityRef);
    run(1.5);
    expect(here.filter((p) => p.task?.id === 'flee' || p.task?.id === 'call').length).toBeGreaterThan(here.length * 0.7);
    run(6);
    const alive = here.filter((p) => npcs.all.has(p)), farther = alive.filter((p) => p.far(x, z) > before[here.indexOf(p)]! + 6).length;
    expect(farther).toBeGreaterThan(alive.length * 0.5);
    expect(calls.length).toBeGreaterThan(0);
    run(45);
    expect(npcs.list.filter((p) => p.task?.id === 'flee').length).toBeLessThan(npcs.list.length * 0.1);
    off();
  }, 120000);

  it('raise their hands when a gun points at them, others run', () => {
    const { services } = city.kernel.context, combat = { current: { def: { kind: 'pistol' } } as unknown }, camera = { mode: 'aim', yaw: 0 }, me = city.player, p = spawn(0, -5, 'local-man', 'stand'), others = [-6.5, -8, -9.5].map((d) => spawn(0, d, 'tourist', 'stand'));
    services.provide('combat', combat as never);
    services.provide('camera', camera as never);
    const did = new Set<string>();
    for (let k = 0; k < 16; k++) {
      // At one of the three closest who still have their hands down: the first may look the other way.
      const q = near(14).filter((o) => (o.task?.rank ?? 0) < 4 && !o.tags.has('police')).sort((a, b) => a.far(me.position.x, me.position.z) - b.far(me.position.x, me.position.z)).slice(0, 3)[k % 3];
      if (q) me.yaw = Math.atan2(me.position.x - q.position.x, me.position.z - q.position.z);
      run(0.5);
      for (const q of near(20)) did.add(q.task?.id ?? '');
    }
    expect([...did]).toEqual(expect.arrayContaining(['flee']));
    expect(did.has('freeze') || did.has('fight')).toBe(true);
    combat.current = null;
    run(30);
    expect(near(20).some((q) => q.task?.id === 'freeze')).toBe(false);
    for (const q of [p, ...others]) npcs.despawn(q);
  }, 60000);

  it('open umbrellas when it starts to rain', () => {
    city.sky.rain = 0.8;
    run(12);
    const out = npcs.list.filter((p) => p.task?.id === 'stroll'), roofs = out.filter((p) => (p.handle as unknown as { held: string | null }).held === 'umbrella').length;
    expect(roofs).toBeGreaterThan(out.length * 0.3);
    city.sky.rain = 0;
    run(12);
    expect(npcs.list.filter((p) => p.umbrella).length).toBeLessThan(roofs * 0.3);
  }, 60000);

  it('board the bus that stops in front of them', () => {
    const { x, y, z } = city.player.position, p = spawn(6, 0), place = { x: p.position.x, z: p.position.z, yaw: 0 };
    start(p, npcs.street, new Wait(place, 'stand', 0.5));
    run(3);
    expect(npcs.all.has(p)).toBe(true);
    const bus = { position: { x: x + 9, y, z }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, def: { kind: 'car', class: 'bus', dimensions: { length: 12, width: 2.5, height: 3 } } };
    city.kernel.context.services.provide('vehicles', { all: new Set([bus]) } as never);
    run(14);
    expect(npcs.all.has(p)).toBe(false);
  }, 60000);

  it('talk: directions lead somewhere, a joke is not told twice, a tea makes a friend', async () => {
    const p = spawn(1.5, 0.5);
    answers.push(0, 0, 2, 1, -1);
    const crowd = npcs as unknown as { list: Person[] }, conversation = city.kernel.context.services.get('interaction');
    run(1);
    expect(crowd.list).toContain(p);
    const item = conversation as unknown as { current: unknown };
    expect(item).toBeDefined();
    const { Conversation } = await import('./talk/conversation.ts'), { LineBook } = await import('./talk/line-book.ts'), talk = new Conversation(city.kernel.context, npcs.street as never, npcs, new LineBook());
    expect([p.task?.id, p.fear, p.fixed, npcs.all.has(p)]).toEqual(['stroll', 0, false, true]);
    await talk.talk(p);
    talk.dispose();
    expect(asked.length).toBeGreaterThanOrEqual(4);
    expect(new Set(asked).size).toBe(asked.length);
    expect(asked.join('\n')).toMatch(/Haritana da işaretledim|yok öyle bir yer/);
    expect(p.task?.id).not.toBe('chat');
    npcs.despawn(p);
  }, 60000);

  it('give way to a passer-by who runs into them, and lose patience in the end', () => {
    const p = spawn(3, 3, 'local-man', 'stand'), me = city.player;
    start(p, npcs.street, p.task!);
    const home = { ...me.position }, said: string[] = [], bubble = npcs.bubble;
    npcs.bubble = (who, text) => void (who === p && said.push(text.tr));
    for (let k = 0; k < 6; k++) {
      Object.assign(me.position, { x: p.position.x + 0.4, y: p.position.y, z: p.position.z });
      Object.assign(me.velocity, { x: 3, z: 0 });
      run(1.5);
    }
    Object.assign(me.velocity, { x: 0, z: 0 });
    Object.assign(me.position, home);
    npcs.bubble = bubble;
    expect(said.length).toBeGreaterThan(1);
    expect(p.anger).toBeGreaterThan(0.5);
    npcs.despawn(p);
  }, 60000);

  it.each([['Taksim', 41.0367, 28.9852], ['Eminönü', 41.0175, 28.9712], ['Sultanahmet', 41.0072, 28.9772], ['Istiklal', 41.03385, 28.97815]])('fill %s in the afternoon', async (_name, lat, lon) => {
    await city.go(lat, lon);
    city.sky.timeOfDay = 15;
    city.sky.rain = 0;
    const f = observe(city, 35);
    expect(near(80).length).toBeGreaterThan(120);
    expect(near(40).length).toBeGreaterThan(26);
    expect(f.inWalls).toBeLessThan(0.01);
    expect(f.stuck).toBeLessThan(0.02);
  }, 60000);

  it('stop in the middle of a walk to play a movement', () => {
    const p = spawn(4, 2), { routes, rng } = npcs.street, to = routes.ahead(routes.join(p.position.x, p.position.z, rng)!, 40, rng)!;
    p.command({ type: 'goto', to: [to.x, 0, to.z] });
    run(3);
    expect(p.moving).toBe(true);
    p.command({ type: 'animate', animation: 'dance', seconds: 3 });
    run(1.5);
    expect((p.handle as { animation: string }).animation).toBe('dance');
    npcs.despawn(p);
  });
});
