import '@contracts/ext/interiors.ts';
import type { LocalText } from '@contracts';
import { fade } from '../panels/fade.ts';
import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';
import { wait } from './motion.ts';

/** Water runs, steam rises, the picture closes for a moment, and the player is clean. */
function wash(site: Site, prompt: LocalText, stand: readonly [number, number, number], seconds: number): Device {
  const { room } = site, { services, events } = room.ctx;
  let busy = false;
  site.offer('wash', [0, 1, -0.45], prompt, async () => {
    const player = services.tryGet('player');
    busy = true;
    const unlock = player?.lock('shower'), water = site.play('home.shower', 0.9, true);
    const [x, y, z] = room.toWorld(site.point(...stand)), steam = services.tryGet('vfx')?.emitter('steam', { x, y: y + 0.9, z }, { rate: 9, scale: 0.7 });
    try {
      await wait(0.6);
      await fade(room.ctx, true, 0.6);
      await wait(seconds);
      if (player) {
        player.heal(12);
        player.stamina = 1;
      }
      events.emit('home:washed', { interior: room.id });
    } finally {
      water?.stop(1.2);
      steam?.stop();
      await fade(room.ctx, false, 0.8);
      unlock?.();
      busy = false;
    }
    room.toast('Sıhhatler olsun! Tertemiz oldun.', 'Fresh and clean.', 'home');
  }, { enabled: () => !busy, radius: 1.2 });
  return {};
}

export const attachShower = (site: Site): Device => wash(site, { tr: 'Duş al', en: 'Take a shower' }, [0, 0.1, -0.45], 1.6);
export const attachTub = (site: Site): Device => wash(site, { tr: 'Küvete gir', en: 'Take a bath' }, [0, 0.3, -0.5], 2.2);

export function attachBasin(site: Site): void {
  const { room } = site;
  let next = 0;
  site.offer('face', [0, 1, -0.4], { tr: 'Elini yüzünü yıka', en: 'Wash your hands and face' }, async () => {
    const tap = site.play('home.tap', 0.8, true);
    next = room.ctx.time.elapsed + 3;
    await wait(2);
    tap?.stop(0.2);
    const player = room.ctx.services.tryGet('player');
    if (player) player.stamina = Math.min(1, player.stamina + 0.3);
  }, { enabled: () => room.ctx.time.elapsed >= next });
}

export function attachToilet(site: Site): void {
  const { room } = site;
  let next = 0;
  site.offer('flush', [0, 0.8, -0.4], { tr: 'Sifonu çek', en: 'Flush' }, async () => {
    next = room.ctx.time.elapsed + 6;
    const water = site.play('home.shower', 0.6, true);
    await wait(1.4);
    water?.stop(2.2);
  }, { enabled: () => room.ctx.time.elapsed >= next });
}
