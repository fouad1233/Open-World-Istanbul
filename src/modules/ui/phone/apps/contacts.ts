import type { LocalText } from '@contracts';
import { COOK, MENUS, MUM, RIZA, TOW } from '../errands.ts';
import { ICONS } from '../icons.ts';
import { button, el, row, say, text, type AppMaker } from '../kit.ts';
import { face } from './messages.ts';

export default ((kit) => ({
  id: 'contacts', order: 10, color: '#a3493c', icon: ICONS.contacts, title: text('Rehber', 'Contacts'),
  open(host) {
    const { ui, errands } = kit;
    let deep = false;
    const call = (name: LocalText, says: LocalText, ...more: HTMLElement[]): HTMLElement => {
      deep = true;
      const words = say(ui, 'p', 'pn-speech', says);
      host.replaceChildren(el('div', 'pn-call', face(ui.t(name)), say(ui, 'b', '', name), words), ...more);
      return words;
    };
    const list = (): void => {
      deep = false;
      const order = errands.order;
      host.replaceChildren(
        row(ui, { sign: face(ui.t(COOK)), title: COOK, line: order ? text(`${order.menu.name.tr} yolda, ${Math.max(1, Math.round(order.eta / 60))} dk`, `${order.menu.name.en} is on its way, ${Math.max(1, Math.round(order.eta / 60))} min`) : text('Bulunduğun yere sıcak servis', 'Hot food to where you stand'), press: () => {
          const words = call(COOK, text('Buyur, ne yolluyoruz?', 'Yes please, what can we send you?'), ...MENUS.map((m) => row(ui, { title: m.name, line: text('Servis dahil', 'Delivery included'), end: el('b', 'ui-number', ui.money(errands.price(m))), press: () => void errands.food(m).then((t) => ui.write(words, t)) })));
        } }),
        row(ui, { sign: face(ui.t(RIZA)), title: RIZA, line: text('Az kullanılmış, evrak sorma', 'Hardly used, do not ask for papers'), press: () => {
          const words = call(RIZA, text('Temiz araba arıyorsan doğru yerdesin. Bugün elimde bunlar var:', 'Looking for a clean car? This is what I have today:'), ...errands.offers().map((o) => {
            const color = el('span', 'pn-sign');
            color.style.background = o.color;
            return row(ui, { sign: color, title: text(o.name, o.name), line: text('Köşeye bırakırız', 'We leave it round the corner'), end: el('b', 'ui-number', ui.money(o.price)), press: () => void errands.car(o).then((t) => ui.write(words, t)) });
          }));
        } }),
        row(ui, { sign: face(ui.t(TOW)), title: TOW, line: text('Neredeysen orada tamir', 'Repairs wherever you are'), press: () => {
          const words = call(TOW, text('Arabanın başında mısın?', 'Are you next to the car?'), button(ui, 'main wide', text('Tamir et', 'Repair it'), () => ui.write(words, errands.repair())));
        } }),
        row(ui, { sign: face(ui.t(MUM)), title: MUM, line: text('Aramayalı çok oldu', 'You have not called for a while'), press: () => call(MUM, errands.mum()) }),
        row(ui, { sign: face('T'), title: text('Taksi durağı', 'Taxi rank'), line: text('Uygulamadan çağır', 'Opens the taxi app'), press: () => kit.phone.open('taxi') }),
      );
    };
    host.addEventListener('phone:back', (e) => {
      if (!deep) return;
      e.preventDefault();
      list();
    });
    list();
  },
})) satisfies AppMaker;
