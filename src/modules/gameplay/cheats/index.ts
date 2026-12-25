import type { CheatDef, GameModule, Unsubscribe } from '@contracts';
import { Bringer } from './bring/bringer.ts';
import { Cheats } from './cheats.ts';
import { ConsoleDoor } from './console/door.ts';
import { BodyPowers } from './powers/body.ts';
import { CarPowers } from './powers/cars.ts';
import { Legs } from './powers/legs.ts';
import { Disco } from './show/disco.ts';
import { Rain } from './show/rain.ts';
import { Typing } from './typing.ts';

const packs = import.meta.glob<{ default: readonly CheatDef[] }>('/src/content/cheats/*/index.ts');

let cheats: Cheats, legs: Legs, cars: CarPowers, body: BodyPowers, rain: Rain, disco: Disco, door: ConsoleDoor, typing: Typing;
const off: Unsubscribe[] = [];

export default {
  async init(ctx) {
    const bringer = new Bringer(ctx);
    rain = new Rain(ctx);
    disco = new Disco(ctx);
    cheats = new Cheats(ctx, { bring: (w) => bringer.bring(w), rain: (t) => rain.set(t), disco: (on) => disco.set(on) });
    ctx.services.provide('cheats', cheats);
    for (const pack of await Promise.all(Object.values(packs).map((load) => load()))) for (const cheat of pack.default) cheats.register(cheat);

    legs = new Legs(ctx, cheats.powers);
    cars = new CarPowers(ctx, cheats.powers);
    body = new BodyPowers(ctx, cheats.powers, legs);
    door = new ConsoleDoor(ctx, cheats);
    typing = new Typing(ctx, cheats.matcher, (code) => cheats.run(code));
    const save = ctx.services.tryGet('save')?.section('cheats', {
      save: () => ({ used: cheats.usedCount }),
      load: (data) => {
        cheats.stopAll();
        cheats.usedCount = Number((data as { used?: number } | null)?.used) || 0;
      },
    });
    if (save) off.push(save);

    ctx.debug.value('Cheats', 'codes / used', () => `${cheats.all.length} / ${cheats.usedCount}`);
    ctx.debug.value('Cheats', 'switched on', () => [...cheats.active].join(', ') || '-');
    ctx.debug.action('Cheats', 'everything off', () => cheats.stopAll());
    ctx.debug.toggle('Cheats', 'list in the pause menu', { get: () => door.open, set: (v) => ctx.settings.set('cheatConsole', v) });
    for (const c of cheats.all) ctx.debug.action('Cheats', `${c.code}: ${c.name.en}`, () => cheats.run(c.code));
  },

  fixedUpdate(dt) {
    legs.fixedUpdate(dt);
    cars.fixedUpdate(dt);
  },
  postFixedUpdate: () => legs.postFixedUpdate(),
  update(dt) {
    legs.update(dt);
    cheats.update(dt);
    body.update();
    cars.update();
    door.update();
  },
  lateUpdate(dt) {
    rain.update(dt);
    disco.update(dt);
  },
  dispose() {
    cheats.stopAll();
    for (const f of off.splice(0)) f();
    for (const part of [typing, door, legs, cars, body, rain, disco]) part.dispose();
  },
} satisfies GameModule;
