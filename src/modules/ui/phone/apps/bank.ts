import '@contracts/ext/economy.ts';
import { ICONS } from '../icons.ts';
import { el, every, row, say, text, type AppMaker } from '../kit.ts';

const OWN: Record<string, ReturnType<typeof text>> = { 'gift:mum': text('Annemden harçlık', 'Pocket money from mum'), 'buy:delivery': text('Eve servis', 'Food delivery'), 'buy:car': text('Oto Rıza', 'Rıza Motors'), 'refund:delivery': text('İade: yemek siparişi', 'Refund: food order'), photo: text('Fotoğraf koleksiyonu', 'Photo collection') };

export default ((kit) => ({
  id: 'bank', order: 12, color: '#2c5b4a', icon: ICONS.bank, title: text('Köprü Bank', 'Köprü Bank'),
  open(host) {
    const { ui, ctx } = kit, money = el('b', 'ui-number'), list = el('div'), moves = el('div', 'pn-flow');
    host.append(el('div', 'pn-card bank', say(ui, 'span', '', text('Vadesiz hesap', 'Current account')), money, el('small', 'ui-number', 'TR34 0061 •••• •••• 4807')), moves, say(ui, 'h3', 'pn-title', text('Son hareketler', 'Latest movements')), list);
    let shown = -1;
    return every(1, () => {
      const economy = ctx.services.tryGet('economy'), history = economy?.history ?? [];
      money.textContent = ui.money(economy?.money ?? 0);
      const key = history[0]?.at ?? 0;
      if (key === shown) return;
      shown = key;
      list.replaceChildren();
      const sum = (sign: 1 | -1): number => Math.abs(history.reduce((n, m) => n + (Math.sign(m.amount) === sign ? m.amount : 0), 0));
      moves.replaceChildren(el('div', 'in', say(ui, 'span', '', text('Gelen', 'In')), el('b', 'ui-number', ui.money(sum(1)))), el('div', 'out', say(ui, 'span', '', text('Giden', 'Out')), el('b', 'ui-number', ui.money(sum(-1)))));
      if (!history.length) list.append(say(ui, 'p', 'pn-note', text('Henüz hareket yok. Şehir parayı bekliyor.', 'Nothing yet. The city is waiting for your money.')));
      for (const m of history.slice(0, 20)) list.append(row(ui, { title: OWN[m.reason] ?? economy?.reasonText?.(m.reason) ?? text(m.reason, m.reason), end: el('b', `ui-number ${m.amount < 0 ? 'out' : 'in'}`, `${m.amount < 0 ? '−' : '+'}${ui.money(Math.abs(m.amount))}`) }));
    });
  },
})) satisfies AppMaker;
