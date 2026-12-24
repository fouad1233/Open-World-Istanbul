import type { WeatherId } from '@contracts';
import '@contracts/ext/environment.ts';
import { ICONS, icon, type IconName } from '../icons.ts';
import { el, every, say, text, type AppMaker } from '../kit.ts';

const SKY: Record<WeatherId, readonly [sign: IconName, name: ReturnType<typeof text>, warmth: number, advice: ReturnType<typeof text>]> = {
  clear: ['clear', text('Açık', 'Clear'), 3, text('Sahile inmek için güzel gün.', 'A good day for the shore.')],
  'few-clouds': ['weather', text('Parçalı bulutlu', 'Some clouds'), 1, text('Mont lazım mı değil mi, yine belli değil.', 'Jacket or no jacket, nobody knows.')],
  overcast: ['cloud', text('Kapalı', 'Overcast'), -1, text('Gri ama sakin. Çay havası.', 'Grey but calm. Weather for tea.')],
  rain: ['rain', text('Yağmurlu', 'Rain'), -3, text('Trafik kilit, metroya bin.', 'The roads are jammed, take the metro.')],
  storm: ['storm', text('Fırtına', 'Storm'), -4, text('Vapura binmeden önce iki kere düşün.', 'Think twice before you take the ferry.')],
  fog: ['fog', text('Sisli', 'Fog'), -2, text('Boğaz\'da göz gözü görmüyor.', 'You cannot see your hand on the Bosphorus.')],
  snow: ['snow', text('Karlı', 'Snow'), -11, text('Yokuşlarda kayak serbest.', 'The hills are open for skiing.')],
  lodos: ['wind', text('Lodos', 'Lodos gale'), 5, text('Baş ağrısı lodostandır, dalgaya da dikkat.', 'Blame the headache on the lodos, and mind the waves.')],
};
/** Mean temperatures of Istanbul, January first. */
const MONTHS = [6.5, 6.8, 8.7, 12.8, 17.4, 22.2, 24.7, 24.9, 21.4, 16.8, 12.4, 8.6];

export function temperature(month: number, hour: number, weather: WeatherId): number {
  return Math.round(MONTHS[(month - 1 + 12) % 12]! + 3.6 * Math.cos(((hour - 15) / 24) * Math.PI * 2) + SKY[weather][2]);
}

export default ((kit) => ({
  id: 'weather', order: 13, color: '#3a83b5', icon: ICONS.weather, title: text('Hava', 'Weather'),
  open(host) {
    const { ui, ctx } = kit;
    return every(3, () => {
      const e = ctx.services.tryGet('environment');
      if (!e) return host.replaceChildren(say(ui, 'p', 'pn-note', text('Camdan dışarı bak.', 'Look out of the window.')));
      const month = e.date?.month ?? 5, [sign, name, , advice] = SKY[e.weather], next = e.forecast, wind = Math.round(Math.hypot(e.wind.x, e.wind.z) * 3.6), p = ctx.services.tryGet('player')?.position, place = p ? ctx.services.tryGet('world')?.districtAt(p.x, p.z)?.name : null;
      const fact = (label: ReturnType<typeof text>, value: string): HTMLElement => el('div', '', say(ui, 'span', '', label), el('b', 'ui-number', value));
      host.replaceChildren(
        el('div', 'pn-now', icon(sign), el('b', 'ui-number', `${temperature(month, e.timeOfDay, e.weather)}°`), say(ui, 'span', '', name), say(ui, 'small', '', place ?? text('İstanbul', 'Istanbul'))),
        say(ui, 'p', 'pn-lead', advice),
        el('div', 'pn-hours', ...[0, 3, 6, 9, 12].map((h) => {
          const later = next && h >= next.hours ? next.weather : e.weather, at = (e.timeOfDay + h) % 24;
          return el('div', '', el('span', 'ui-number', h ? `${String(Math.floor(at)).padStart(2, '0')}` : ui.t(text('Şimdi', 'Now'))), icon(SKY[later][0]), el('b', 'ui-number', `${temperature(month, at, later)}°`));
        })),
        el('div', 'pn-facts', fact(text('Rüzgâr', 'Wind'), `${wind} km/h`), fact(text('Görüş', 'Visibility'), `${Math.min(40, Math.max(0.1, Math.round((e.visibility ?? 40000) / 100) / 10)).toString().replace('.', ',')} km`), fact(text('Deniz', 'Sea'), `${Math.round(MONTHS[(month + 10) % 12]! * 0.72 + 5)}°`)),
      );
    });
  },
})) satisfies AppMaker;
