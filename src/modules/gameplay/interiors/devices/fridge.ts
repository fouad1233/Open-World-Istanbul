import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';
import { Swing } from './motion.ts';

export function attachFridge(site: Site): Device {
  const { room } = site, { kitchen } = room, door = new Swing(site.part('door'), 'y', -1.9);
  const bulb = room.lights.add(site.point(0, 1.3, -0.5), { color: '#fff0d6', intensity: 1.1, range: 2 });
  bulb.set(0);
  const hum = site.play('home.fridge', 0.18, true);
  site.offer('open', [0, 1.1, -0.62], () => (kitchen.carried ? { tr: 'Saklama kabına koy, çantana al', en: 'Pack it into boxes for later' } : { tr: 'Buzdolabını aç', en: 'Open the fridge' }), () => {
    if (kitchen.carried) return kitchen.pack();
    door.set(true);
    bulb.set(1);
    site.play('home.door-open', 0.4);
    const shut = (): void => {
      door.set(false);
      bulb.set(0);
      site.play('home.door-close', 0.4);
    };
    if (!kitchen.panel.openFridge(shut)) shut();
  }, { enabled: () => !kitchen.panel.isOpen, radius: 1.3 });
  return { update: (dt) => door.update(dt), dispose: () => hum?.stop(0.2) };
}
