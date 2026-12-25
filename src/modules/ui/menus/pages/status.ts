import type { GameContext, LocalText, WeatherId } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { el, say } from '../dom.ts';

const WEATHER: Record<WeatherId, LocalText> = {
  clear: { tr: 'Açık', en: 'Clear' }, 'few-clouds': { tr: 'Az bulutlu', en: 'Few clouds' }, overcast: { tr: 'Kapalı', en: 'Overcast' }, rain: { tr: 'Yağmurlu', en: 'Rain' },
  storm: { tr: 'Fırtına', en: 'Storm' }, fog: { tr: 'Sisli', en: 'Fog' }, snow: { tr: 'Karlı', en: 'Snow' }, lodos: { tr: 'Lodos', en: 'Lodos gale' },
};

export const clock = (hours: number): string => {
  const minutes = Math.floor(((hours % 24) + 24) % 24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

/** Where, when, how rich, what next: the page behind the pause menu while there is no map. */
export function statusPage(ctx: GameContext): MenuPage {
  const { services } = ctx;
  const ui = services.get('ui');
  return {
    id: 'status', title: { tr: 'Durum', en: 'Status' }, where: 'pause',
    open(host) {
      const world = services.tryGet('world'), player = services.tryGet('player'), environment = services.tryGet('environment'), economy = services.tryGet('economy');
      const mission = services.tryGet('missions')?.active;
      const big = (small: LocalText, text: LocalText): HTMLElement => el('div', 'menu-fact', say(ui, 'span', 'ui-caps', small), say(ui, 'span', 'ui-name', text));
      const same = (text: string): LocalText => ({ tr: text, en: text });
      const facts = el('div', 'menu-facts');
      const district = player && world?.districtAt(player.position.x, player.position.z);
      if (district) facts.append(big({ tr: 'Buradasın', en: 'You are in' }, district.name));
      // `day` counts full days since the start.
      if (environment) facts.append(big({ tr: `${environment.day + 1}. gün · ${WEATHER[environment.weather].tr}`, en: `Day ${environment.day + 1} · ${WEATHER[environment.weather].en}` }, same(clock(environment.timeOfDay))));
      if (economy) facts.append(big({ tr: 'Cebinde', en: 'In your pocket' }, same(ui.money(economy.money))));
      if (mission) facts.append(big({ tr: 'Şu anki iş', en: 'Current job' }, mission.name));
      host.append(facts);
    },
  };
}
