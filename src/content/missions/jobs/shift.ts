import type { LatLon, LocalText, MissionContext } from '@contracts';
import { t } from './words.ts';

/** `Devam mı, paydos mu?` */
export const another = async (m: MissionContext, more: LocalText, enough: LocalText = t('Paydos, bu kadar yeter', 'That is enough for today')): Promise<boolean> =>
  (await m.choose(t('Devam mı?', 'Another one?'), [more, enough])) === 0;

export function here(m: MissionContext): LatLon {
  const p = m.game.services.tryGet('player')?.position, world = m.game.services.tryGet('world');
  return p && world ? world.toLatLon(p.x, p.z) : [41.0369, 28.9851];
}

/** Morning and evening rush: everybody wants to go at once. */
export function rush(m: MissionContext): boolean {
  const h = m.game.services.tryGet('environment')?.timeOfDay ?? 12;
  return (h >= 7 && h < 10) || (h >= 17 && h < 20);
}

export const price = (m: MissionContext, id: string, otherwise: number): number => m.game.services.tryGet('economy')?.price?.(id) ?? otherwise;

/** Good, fair or bad, from the comfort of the ride and the time left. */
export const mood = (comfort: number, late: boolean): 0 | 1 | 2 => (comfort > 0.75 && !late ? 2 : comfort > 0.4 ? 1 : 0);
