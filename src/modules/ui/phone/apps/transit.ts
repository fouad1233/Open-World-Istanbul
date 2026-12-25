import '@contracts/ext/transit.ts';
import type { TransitStop } from '@contracts/ext/transit.ts';
import { ICONS, icon } from '../icons.ts';
import { el, every, metres, row, say, text, type AppMaker } from '../kit.ts';

const KIND: Record<string, readonly [tr: string, en: string, color: string]> = {
  ferry: ['Vapur', 'Ferry', '#2f7f8f'], tram: ['Tramvay', 'Tram', '#b03a48'], metro: ['Metro', 'Metro', '#4a68a8'], rail: ['Marmaray', 'Railway', '#5a6472'], funicular: ['Füniküler', 'Funicular', '#8a6a2c'], 'cable-car': ['Teleferik', 'Cable car', '#6a7f3a'], bus: ['Otobüs', 'Bus', '#a3493c'],
};

/** The nearest stops, each name and kind once. */
export function nearest(stops: readonly TransitStop[], x: number, z: number, count: number): Array<TransitStop & { distance: number }> {
  const out: Array<TransitStop & { distance: number }> = [], seen = new Set<string>();
  for (const s of stops.map((t) => ({ ...t, distance: Math.hypot(t.position[0] - x, t.position[2] - z) })).sort((a, b) => a.distance - b.distance)) {
    const key = `${s.kind}/${s.name.tr}/${s.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (out.push(s) >= count) break;
  }
  return out;
}

export default ((kit) => ({
  id: 'transit', order: 11, color: '#2f7f8f', icon: ICONS.transit, title: text('Şehir Kartım', 'My city card'),
  open(host) {
    const { ui, ctx } = kit, { services } = ctx, fare = services.tryGet('economy')?.price?.('fare.city-card') ?? 42;
    const balance = el('b', 'ui-number'), card = el('div', 'pn-card transit', say(ui, 'span', '', text('Şehir Kart', 'City Card')), balance, say(ui, 'small', '', text(`Hesabına bağlı · biniş ${fare} ₺`, `Linked to your account · ${fare} ₺ a ride`))), list = el('div');
    host.append(card, say(ui, 'h3', 'pn-title', text('Yakındaki duraklar', 'Stops nearby')), list);
    return every(1, () => {
      const transit = services.tryGet('transit'), p = services.tryGet('player')?.position;
      balance.textContent = ui.money(services.tryGet('economy')?.money ?? 0);
      list.replaceChildren();
      if (!transit || !p || !transit.stops.length) return void list.append(say(ui, 'p', 'pn-note', text('Tarife şu an alınamıyor.', 'The timetable cannot be loaded right now.')));
      for (const s of nearest(transit.stops, p.x, p.z, 7)) {
        const [tr, en, color] = KIND[s.kind] ?? [s.line, s.line, '#5a6472'], sign = el('span', 'pn-sign', icon('transit')), next = transit.arrivals(s.id, 2)[0];
        sign.style.background = color;
        const minutes = next ? Math.max(0, Math.round(next.in / 60)) : null;
        list.append(row(ui, {
          sign, title: s.name, line: next ? text(`${tr} · ${next.destination.tr} yönü`, `${en} · towards ${next.destination.en}`) : text(`${tr} · ${metres(s.distance)}`, `${en} · ${metres(s.distance)}`),
          end: el('span', 'pn-in', el('b', 'ui-number', minutes === null ? '–' : minutes === 0 ? ui.t(text('şimdi', 'now')) : `${minutes} ${ui.t(text('dk', 'min'))}`), el('small', '', metres(s.distance))),
          press: () => {
            services.tryGet('map')?.setWaypoint({ x: s.position[0], z: s.position[2] });
            ctx.events.emit('ui:toast', { text: text(`Rota çizildi: ${s.name.tr}`, `Route set: ${s.name.en}`), icon: 'pin' });
          },
        }));
      }
    });
  },
})) satisfies AppMaker;
