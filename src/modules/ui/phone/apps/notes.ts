import '@contracts/ext/cheats.ts';
import { ICONS } from '../icons.ts';
import { el, row, say, text, type AppMaker } from '../kit.ts';

export default ((kit) => ({
  id: 'notes', order: 14, color: '#c98a1b', icon: ICONS.notes, title: text('Notlar', 'Notes'),
  open(host) {
    const { ui, ctx, rumours } = kit, cheats = ctx.services.tryGet('cheats');
    const paint = (): void => {
      const known = cheats?.all.filter((c) => rumours.known.includes(c.code)) ?? [];
      host.replaceChildren(
        el('div', 'pn-paper-note', say(ui, 'h3', '', text('Sokakta duyduklarım', 'Heard on the street')), say(ui, 'p', '', text('Bu kelimeleri oynarken yazınca tuhaf şeyler oluyor. Kimseye gösterme.', 'Strange things happen when you type these words while playing. Show nobody.')), el('b', 'ui-number', `${known.length} / ${rumours.total}`)),
        ...known.map((c) => {
          const on = cheats!.active?.has(c.code);
          return row(ui, { title: text(c.code, c.code), line: c.name, end: say(ui, 'span', on ? 'pn-pill on' : 'pn-pill', on ? text('Açık', 'On') : text('Dene', 'Try')), press: () => {
            cheats!.run(c.code);
            setTimeout(paint, 60);
          } });
        }),
      );
      if (!known.length) host.append(say(ui, 'p', 'pn-note', text('Daha hiçbir şey duymadın. İş bitir, nazar boncuğu bul, insanlarla takıl: laf kendiliğinden gelir.', 'You have not heard anything yet. Finish jobs, find beads, meet people: words will come.')));
    };
    paint();
  },
})) satisfies AppMaker;
