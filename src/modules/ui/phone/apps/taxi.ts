import { ICONS, icon } from '../icons.ts';
import { button, el, every, metres, row, say, text, type AppMaker } from '../kit.ts';
import type { Goal } from '../cab.ts';

export default ((kit) => ({
  id: 'taxi', order: 3, color: '#e0ab1d', icon: ICONS.taxi, title: text('Taksi', 'Taxi'),
  open(host) {
    const { ui, cab, ctx } = kit, { services } = ctx;
    let why: ReturnType<typeof text> | null = null, stop: (() => void) | null = null;
    const live = (e: HTMLElement, read: () => string): HTMLElement => {
      const before = stop, mine = every(0.5, () => void (e.textContent = read()));
      stop = () => (before?.(), mine());
      return e;
    };
    const big = (value: () => string, label: ReturnType<typeof text>): HTMLElement => el('div', 'pn-big', live(el('b', 'ui-number'), value), say(ui, 'span', '', label));
    const road = (): HTMLElement => el('div', 'pn-road', icon('taxi'));

    /** Marked place, sights nearby, famous ones. */
    const goals = (): Goal[] => {
      const map = services.tryGet('map'), world = services.tryGet('world'), p = services.tryGet('player')?.position, out: Goal[] = [];
      if (map?.waypoint) out.push({ name: text('Haritadaki işaret', 'Your mark on the map'), ...map.waypoint });
      if (!world || !p) return out;
      const all = [...world.districts.values()].flatMap((d) => d.landmarks).map((l) => ({ name: l.name, ...world.toLocal(l.at), size: l.height + l.radius })).map((l) => ({ ...l, d: Math.hypot(l.x - p.x, l.z - p.z) })).filter((l) => l.d > 500);
      // Famous means large here; one from every kilometre so that the list is not one square.
      const taken: typeof all = [];
      for (const l of all.sort((a, b) => b.size / (b.d + 1500) - a.size / (a.d + 1500))) {
        if (taken.length >= 6) break;
        if (taken.every((t) => Math.hypot(t.x - l.x, t.z - l.z) > 700)) taken.push(l);
      }
      return [...out, ...taken.sort((a, b) => a.d - b.d)];
    };
    const pick = async (): Promise<void> => {
      const at = await kit.pickOnMap();
      if (at) cab.go({ name: text('Haritadaki işaret', 'Your mark on the map'), ...at });
      kit.phone.open('taxi');
    };
    const choose = (): void => {
      host.append(say(ui, 'h3', 'pn-title', text('Nereye gidiyoruz?', 'Where are we going?')), row(ui, { sign: el('span', 'pn-sign', icon('map')), title: text('Haritadan seç', 'Choose on the map'), line: text('İşaret koy, haritayı kapat', 'Set a mark, close the map'), press: () => void pick() }));
      for (const g of goals()) host.append(row(ui, { sign: el('span', 'pn-sign', icon('pin')), title: g.name, line: cab.describe(g), press: () => {
        if (!cab.go(g)) why = text('Oraya araba yolu yok, başka bir yer seç.', 'No road leads there, choose another place.');
        paint();
      } }));
      host.append(row(ui, { sign: el('span', 'pn-sign', icon('tour')), title: text('Gezdir beni', 'Show me around'), line: text('Taksimetre açık, rota şoförden', 'The meter runs, the driver decides'), press: () => cab.go(null) }));
    };
    const paint = (): void => {
      stop?.();
      stop = null;
      host.replaceChildren();
      if (why) host.append(say(ui, 'p', 'pn-warn', why));
      why = null;
      if (cab.state === 'none' || cab.state === 'calling') {
        const go = button(ui, 'main wide', cab.state === 'calling' ? text('Taksi aranıyor…', 'Looking for a taxi…') : text('Taksi çağır', 'Call a taxi'), () => void cab.call().then((no) => {
          why = no;
          if (host.isConnected) paint();
        }), 'taxi');
        go.disabled = cab.state === 'calling';
        const at = services.tryGet('player')?.position, street = at ? services.tryGet('roads')?.nearest(at.x, at.z, { mode: 'car', maxDistance: 160 })?.edge.name : '';
        host.append(road(), say(ui, 'p', 'pn-lead', street ? text(`Buluşma yeri: ${street}`, `Meeting point: ${street}`) : text('Buluşma yeri: en yakın cadde', 'Meeting point: the nearest street')), go, say(ui, 'p', 'pn-note', text('Açılış ve kilometre belediye tarifesidir. Yol uzarsa taksimetreye bak, şoföre değil.', 'City rates for start and distance. If the way gets long, watch the meter, not the driver.')));
      } else if (cab.state === 'coming' || cab.state === 'waiting') {
        const v = cab.vehicle, here = cab.state === 'waiting';
        host.append(road(), big(() => (here ? ui.t(text('Kapıda', 'Here')) : ui.t(text(`${Math.max(1, Math.round(cab.eta / 60))} dk`, `${Math.max(1, Math.round(cab.eta / 60))} min`))), here ? text('Sarı taksi seni bekliyor, arka kapıdan bin.', 'The yellow taxi is waiting, get in at the back.') : text('Taksi yolda', 'Your taxi is on its way')));
        if (v) host.append(row(ui, { sign: el('span', 'pn-face', 'H'), title: text('Hüseyin K.', 'Hüseyin K.'), line: text(`34 TKS ${100 + (v.id % 900)} · 4,8 puan`, `34 TKS ${100 + (v.id % 900)} · rated 4.8`) }));
        host.append(button(ui, 'wide', text('Vazgeç', 'Cancel'), () => cab.cancel()));
      } else if (cab.state === 'aboard') choose();
      else if (cab.state === 'riding') {
        host.append(road(), big(() => ui.money(cab.fare), text('Taksimetre', 'Meter')), el('div', 'pn-two', big(() => (Number.isFinite(cab.left) ? metres(cab.left) : '∞'), text('kaldı', 'to go')), big(() => metres(cab.driven), text('gidildi', 'driven'))));
        if (cab.goal) host.append(say(ui, 'p', 'pn-lead', cab.goal.name), button(ui, 'main wide', text('Yolu atla', 'Skip the ride'), () => {
          kit.phone.close();
          void cab.skip();
        }, 'skip'));
        host.append(button(ui, 'wide', text('Yolun tadını çıkar', 'Enjoy the ride'), () => kit.phone.close()), button(ui, 'wide', text('Başka yere gidelim', 'Go somewhere else'), () => {
          host.replaceChildren();
          stop?.();
          choose();
        }));
        if (!cab.goal) host.append(button(ui, 'wide', text('Burada ineyim', 'Let me out here'), () => cab.pay(0)));
      } else {
        host.append(road(), big(() => ui.money(cab.fare), text('Tutar', 'To pay')), say(ui, 'p', 'pn-lead', text('Bahşiş?', 'A tip?')), el('div', 'pn-row-of', ...([[0, 'Yok', 'None'], [0.1, '%10', '10%'], [0.2, '%20', '20%']] as const).map(([tip, tr, en]) => button(ui, tip === 0.1 ? 'main' : '', text(tr, en), () => {
          cab.pay(tip);
          kit.phone.close();
        }))));
      }
    };
    paint();
    const off = cab.onChange(paint);
    return () => {
      off();
      stop?.();
    };
  },
})) satisfies AppMaker;
