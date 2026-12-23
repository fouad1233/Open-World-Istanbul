import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';

export function attachBin(site: Site): Device {
  const { room } = site, { home } = room, bag = site.part('bag');
  let shown = -1;
  site.offer('bag', [0, 0.4, -0.18], () => (home.rubbish >= 1 ? { tr: 'Çöp doldu, poşeti bağla ve al', en: 'The bin is full: tie the bag and take it' } : { tr: 'Çöp poşetini bağla ve al', en: 'Tie the rubbish bag and take it' }), () => {
    const inventory = room.ctx.services.tryGet('inventory');
    home.rubbish = 0;
    inventory?.add('garbage-bag');
    site.play('home.garbage-bag');
    room.ctx.events.emit('ui:help', { text: { tr: 'Çöpü sokaktaki konteynere at. Balkondan aşağı atmak yok!', en: 'Take the rubbish down to the container in the street. No throwing it off the balcony!' }, seconds: 6 });
  }, { enabled: () => home.rubbish > 0.35 });
  return {
    update() {
      if (!bag || shown === home.rubbish) return;
      shown = home.rubbish;
      bag.visible = shown > 0.05;
      bag.scale.set(0.95 + shown * 0.08, 0.25 + shown * 0.85, 0.95 + shown * 0.08);
    },
  };
}
