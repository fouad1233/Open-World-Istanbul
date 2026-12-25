import type { LocalText } from '@contracts';
import { ICONS } from '../icons.ts';
import { button, clock, el, row, say, text, type AppMaker } from '../kit.ts';

const COLORS = ['#c2456f', '#2f7f8f', '#b5762a', '#5b5fa8', '#3f8056', '#a3493c'];
export const face = (name: string): HTMLElement => {
  const e = el('span', 'pn-face', [...name][0] ?? '?');
  e.style.background = COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length]!;
  return e;
};

export default ((kit) => ({
  id: 'messages', order: 2, color: '#3f8056', icon: ICONS.messages, title: text('Mesajlar', 'Messages'),
  badge: () => kit.inbox.unread,
  open(host) {
    const { ui, inbox } = kit;
    let talk: LocalText | null = null;
    const paint = (): void => {
      host.replaceChildren();
      if (talk) return conversation(talk);
      const last = new Map(inbox.list.map((m) => [m.from.tr, m]));
      if (!last.size) return void host.append(el('div', 'pn-empty', say(ui, 'p', '', text('Kimse yazmamış. Belli olmaz, birazdan yazarlar.', 'Nobody has written yet. Give them a minute.'))));
      for (const m of [...last.values()].reverse()) {
        const fresh = inbox.list.filter((x) => !x.read && x.from.tr === m.from.tr).length;
        host.append(row(ui, { sign: face(ui.t(m.from)), title: m.from, line: m.text, end: fresh ? el('b', 'pn-badge ui-number', String(fresh)) : clock(m.hour), press: () => {
          talk = m.from;
          inbox.read(m.from);
          paint();
        } }));
      }
    };
    const conversation = (from: LocalText): void => {
      const box = el('div', 'pn-talk');
      host.append(el('div', 'pn-talk-name', face(ui.t(from)), say(ui, 'b', '', from)), box);
      for (const m of inbox.list.filter((x) => x.from.tr === from.tr)) {
        const bubble = el('div', `pn-bubble${m.mine ? ' mine' : ''}`, say(ui, 'p', '', m.text), el('small', 'ui-number', clock(m.hour)));
        box.append(bubble);
        const actions = inbox.actions(m.id);
        if (actions.length) box.append(el('div', 'pn-row-of', ...actions.map((a, i) => button(ui, i ? '' : 'main', a.label, () => {
          inbox.answered(m.id);
          a.run();
          inbox.read(from);
        }))));
      }
      host.scrollTop = host.scrollHeight;
    };
    host.addEventListener('phone:back', (e) => {
      if (!talk) return;
      e.preventDefault();
      talk = null;
      paint();
    });
    paint();
    return inbox.onChange(paint);
  },
})) satisfies AppMaker;
