import type { Site } from '../room/site.ts';
import { wait } from './motion.ts';

export function attachSink(site: Site): void {
  const { room } = site, { home } = room;
  let busy = false;
  site.offer('wash-up', [0.18, 0.95, -0.4], () => (home.dirtyPlates ? { tr: `Bulaşıkları yıka (${home.dirtyPlates})`, en: `Wash the dishes (${home.dirtyPlates})` } : { tr: 'Su iç', en: 'Drink some water' }), async () => {
    busy = true;
    const tap = site.play('home.tap', 0.8, true), player = room.ctx.services.tryGet('player');
    const dishes = home.dirtyPlates > 0;
    const pose = dishes && player ? player.beginActivity('dishes', { position: [player.position.x, player.position.y, player.position.z], yaw: site.yaw + room.frame.yaw + Math.PI, animation: 'cook' }) : null;
    if (!dishes) player?.character.play('drink', { upperBody: true, once: true });
    await wait(dishes ? Math.min(6, 1.5 + home.dirtyPlates * 0.7) : 1.2);
    tap?.stop(0.2);
    pose?.end();
    if (dishes) {
      home.dirtyPlates = 0;
      room.toast('Mutfak pırıl pırıl', 'The kitchen sparkles');
    } else {
      site.play('home.drink');
      if (player) player.stamina = Math.min(1, player.stamina + 0.25);
    }
    busy = false;
  }, { enabled: () => !busy });
}
