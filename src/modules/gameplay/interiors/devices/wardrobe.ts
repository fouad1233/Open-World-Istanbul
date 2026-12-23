import { WardrobePanel } from '../panels/wardrobe-panel.ts';
import type { Site } from '../room/site.ts';
import type { Device } from './index.ts';

/** Wardrobe or mirror. */
export function attachWardrobe(site: Site): Device {
  const { room } = site, panel = new WardrobePanel(room.ctx, (look) => room.dressed(look));
  site.offer('clothes', [0, 1.1, -0.6], site.name.kind === 'mirror' ? { tr: 'Aynaya bak, üstünü değiştir', en: 'Look in the mirror and change' } : { tr: 'Üstünü değiştir', en: 'Change your clothes' }, () => {
    site.play('body.cloth', 0.8);
    panel.open();
  }, { radius: 1.4, enabled: () => Boolean(room.ctx.services.tryGet('player')) });
  return { dispose: () => panel.dispose() };
}
