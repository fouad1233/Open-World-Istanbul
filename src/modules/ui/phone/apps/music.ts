import '@contracts/ext/radio.ts';
import { ICONS, icon } from '../icons.ts';
import { el, every, say, text, type AppMaker } from '../kit.ts';

export default ((kit) => ({
  id: 'music', order: 4, color: '#5b4fa0', icon: ICONS.music, title: text('Radyo', 'Radio'),
  open(host) {
    const { ui, ctx } = kit, radio = ctx.services.tryGet('radio');
    if (!radio) return void host.append(el('div', 'pn-empty', say(ui, 'p', '', text('Sinyal yok.', 'No signal.'))));
    const disc = el('div', 'pn-disc', el('i')), title = el('b'), artist = el('span'), line = el('i'), knob = (name: 'prev' | 'power' | 'skip', words: ReturnType<typeof text>, run: () => void): HTMLElement => {
      const b = el('button', `pn-knob ${name}`, icon(name));
      b.type = 'button';
      b.ariaLabel = ui.t(words);
      b.addEventListener('click', () => (run(), paint()));
      return b;
    };
    let last = radio.current ?? radio.stations[0]?.id ?? null;
    const list = el('div', 'pn-stations'), wheel = radio.wheel?.() ?? radio.stations.map((s) => ({ ...s, genre: text('', ''), dj: text('', '') }));
    const paint = (): void => {
      const now = wheel.find((s) => s.id === radio.current), song = radio.nowPlaying();
      if (now) last = now.id;
      host.style.setProperty('--station', now?.color ?? '#6b7280');
      disc.classList.toggle('on', now !== undefined);
      title.textContent = now ? song?.title || now.name : ui.t(text('Radyo kapalı', 'Radio off'));
      artist.textContent = now ? song?.artist || ui.t(now.genre) : ui.t(text('Bir istasyon seç', 'Choose a station'));
      line.style.scale = now ? '1 1' : '0 1';
      list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === radio.current)));
    };
    for (const s of wheel) {
      const name = el('span', 'pn-row-words', el('b', '', s.name), say(ui, 'small', '', s.genre)), b = el('button', 'pn-station', el('i', 'ui-number', s.frequency), name);
      b.type = 'button';
      b.dataset.id = s.id;
      b.style.setProperty('--station', s.color);
      b.addEventListener('click', () => {
        radio.tune(radio.current === s.id ? null : s.id);
        paint();
      });
      list.append(b);
    }
    host.append(el('div', 'pn-player', disc, el('div', 'pn-song', title, artist), el('div', 'pn-knobs', knob('prev', text('Önceki', 'Previous'), () => radio.next(-1)), knob('power', text('Aç kapat', 'On and off'), () => radio.tune(radio.current ? null : last)), knob('skip', text('Sonraki', 'Next'), () => radio.next(1)))), list);
    return every(1, paint);
  },
})) satisfies AppMaker;
