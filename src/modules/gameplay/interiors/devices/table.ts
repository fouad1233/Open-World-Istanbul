import '@contracts/ext/interiors.ts';
import type { AnimationId, ModelInstance, PlayerService, Vec3 } from '@contracts';
import { ModelBuilder } from '@kit/model/index.ts';
import { createModel } from '@kit/render/index.ts';
import type { Site } from '../room/site.ts';
import { DishProp } from './dish-prop.ts';
import type { Device } from './index.ts';
import { wait } from './motion.ts';

function setTable(b: ModelBuilder): void {
  b.node('glass', [0, 0, 0], (g) => {
    g.mat('white', '#fbf7ee').lathe([[0, 0], [0.028, 0.001], [0.05, 0.008], [0.048, 0.01], [0, 0.004]], { segments: 22 }).mat('plastic', '#b3261f').lathe([[0.043, 0.008], [0.047, 0.0095], [0.045, 0.01]], { segments: 22 });
    // Tulip glass with tea, the red of rabbit blood.
    g.mat('plastic', '#9c2a10').lathe([[0, 0.012], [0.02, 0.014], [0.0205, 0.03], [0.0165, 0.05], [0.0205, 0.072], [0, 0.072]], { segments: 18 }).mat('glass', '#e9e2d8').lathe([[0.022, 0.01], [0.0225, 0.03], [0.018, 0.05], [0.024, 0.083]], { segments: 18 });
    g.mat('steel').box(0.006, 0.002, 0.09, { x: 0.034, y: 0.011, ry: 0.5 }).mat('white').box(0.014, 0.011, 0.014, { x: -0.034, y: 0.01, z: 0.005, ry: 0.4 }).box(0.014, 0.011, 0.014, { x: -0.03, y: 0.01, z: -0.014, ry: 0.9 });
  });
  b.node('plate', [0, 0, 0], (g) => {
    g.mat('white', '#fbf8f0').lathe([[0, 0.002], [0.075, 0.003], [0.115, 0.016], [0.113, 0.019], [0.072, 0.008], [0, 0.007]], { segments: 30 }).mat('plastic', '#2c5f9e').lathe([[0.1, 0.0125], [0.106, 0.0155], [0.104, 0.0165], [0.099, 0.014]], { segments: 30 });
    g.mat('steel').box(0.014, 0.003, 0.17, { x: -0.145 }).box(0.022, 0.003, 0.05, { x: -0.145, z: -0.09 }).box(0.013, 0.003, 0.18, { x: 0.145 });
    g.mat('fabric', '#e9e2d2').box(0.05, 0.004, 0.12, { x: -0.19 });
  });
}

/** Middle of the table top. Food is put down here, and eaten from the nearest seat of the room. */
export function attachTable(site: Site): Device {
  const { room, at } = site, { home, kitchen } = room, { services, events } = room.ctx;
  kitchen.table = at;
  const food = new DishProp(), b = new ModelBuilder({ seed: 'table' });
  setTable(b);
  const things: ModelInstance = createModel(b.finish()), glass = things.node('glass')!, plate = things.node('plate')!;
  food.root.position.set(...at);
  food.root.rotation.y = site.yaw;
  room.root.add(food.root, things.root);

  /** Nearest seat, and the place in front of it on the table. */
  const seat = (): { sit: Vec3; yaw: number } => {
    const p = services.tryGet('player')?.position, from = p ? room.frame.toLocal([p.x, p.y, p.z]) : at;
    const near = room.seats.filter((s) => Math.hypot(s.at[0] - at[0], s.at[2] - at[2]) < 1.5).sort((a, c) => Math.hypot(a.at[0] - from[0], a.at[2] - from[2]) - Math.hypot(c.at[0] - from[0], c.at[2] - from[2]))[0];
    return near ? { sit: near.at, yaw: near.yaw } : { sit: [from[0], at[1] - 0.3, from[2]], yaw: Math.atan2(-(at[0] - from[0]), -(at[2] - from[2])) };
  };
  const lay = (): void => {
    const { sit, yaw } = seat(), side = room.seats.length ? 1 : 0;
    const x = sit[0] - Math.sin(yaw) * 0.52 * side, z = sit[2] - Math.cos(yaw) * 0.52 * side;
    for (const [node, right] of [[plate, 0], [glass, 0.21]] as const) {
      node.position.set(x + Math.cos(yaw) * right, at[1], z - Math.sin(yaw) * right);
      node.rotation.y = yaw;
    }
  };
  lay();

  let busy = false;
  /** Sits down for `seconds`; the loop calls `each` once in every one of them. */
  const meal = async (animation: AnimationId, seconds: number, sound: string, done: (player: PlayerService | undefined) => void): Promise<void> => {
    if (busy) return;
    busy = true;
    lay();
    const player = services.tryGet('player'), { sit, yaw } = seat(), pose = player?.beginActivity('meal', { position: room.toWorld(sit), yaw: yaw + room.frame.yaw, animation });
    try {
      for (let s = 0; s < seconds; s += 1.2) {
        site.play(sound, 0.7);
        await wait(1.2);
      }
      done(player);
    } finally {
      pose?.end();
      busy = false;
    }
  };

  site.offer('serve', [0, 0.1, 0], { tr: 'Sofraya koy', en: 'Put it on the table' }, () => {
    lay();
    kitchen.serve();
    site.play('home.tea-spoon', 0.7);
  }, { enabled: () => Boolean(kitchen.carried), facing: false, radius: 1.7, priority: 3 });
  site.offer('eat', [0, 0.1, 0], () => {
    const dish = kitchen.dishes.get(home.served?.dish ?? '');
    return { tr: `Sofraya otur: ${dish?.name.tr ?? ''} (${home.served?.servings ?? 0} porsiyon)`, en: `Sit down and eat: ${dish?.name.en ?? ''} (${home.served?.servings ?? 0} portions)` };
  }, () => meal('sit-eat', 5, 'home.eat', (player) => {
    const served = home.served, dish = served && kitchen.dishes.get(served.dish);
    if (!served || !dish) return;
    const { hunger = -0.4, health = 15, stamina = 0.2 } = services.tryGet('inventory')?.items.get(dish.makes)?.effect ?? {}, good = 0.4 + 0.6 * served.quality;
    if (player) {
      player.hunger = Math.max(0, player.hunger + hunger * good);
      player.stamina = Math.min(1, player.stamina + stamina);
      player.heal(health * good);
    }
    events.emit('home:ate', { dish: dish.makes, quality: served.quality });
    home.dirtyPlates++;
    kitchen.rubbish(0.05);
    if (--served.servings <= 0) home.served = null;
    if (served.quality > 0.88) room.toast('Afiyet olsun! Tarifini isterler.', 'Delicious. They will ask for the recipe.');
  }), { enabled: () => !busy && !kitchen.carried && Boolean(home.served), facing: false, radius: 1.7, priority: 1 });
  site.offer('tea', [0, 0.1, 0], { tr: 'Otur, çayını iç', en: 'Sit down and drink your tea' }, () => meal('sit-tea', 4, 'home.drink', (player) => {
    home.glass = false;
    home.dirtyPlates++;
    if (player) {
      player.stamina = 1;
      player.heal(4);
    }
  }), { enabled: () => !busy && !kitchen.carried && home.glass, facing: false, radius: 1.7, priority: 2 });

  return {
    update() {
      const s = home.served, dish = s ? (kitchen.dishes.get(s.dish) ?? null) : null;
      food.show(dish, s && s.quality < 0.6 ? 'over' : 'ready', s && dish ? s.servings / Math.max(1, dish.servings) : 1);
      plate.visible = Boolean(dish);
      glass.visible = home.glass;
    },
    dispose() {
      food.dispose();
      things.root.removeFromParent();
      things.dispose();
    },
  };
}
