import type { LocalText, UiService } from '@contracts';
import { roundPrice, type Haggle, type Reply } from '../haggle.ts';
import { button, el, picture, say } from './dom.ts';
import type { Offer } from '../desks/types.ts';

const WORDS: Readonly<Record<Reply | 'start', readonly LocalText[]>> = {
  start: [{ tr: 'Buna mı göz koydun? Zevkin yerinde. Sen bir fiyat söyle.', en: 'You have an eye for that one? Good taste. Name your price.' }, { tr: 'Etikete bakma, konuşuruz. Ne verirsin?', en: 'Never mind the tag, we can talk. What will you give?' }],
  deal: [{ tr: 'Tamam, el sıkışalım. Hayrını gör!', en: 'All right, let us shake hands. Enjoy it!' }, { tr: 'Senin güzel hatırın için… anlaştık!', en: 'For your sake… deal!' }],
  lower: [{ tr: 'Olmaz ki abi, gelişi o. Şuna ne dersin?', en: 'Impossible, that is what I paid. How about this?' }, { tr: 'Siftah yapmadım daha. Bak bu son.', en: 'You are my first customer today. Look, this is my last word.' }, { tr: 'Çoluk çocuk ekmek bekliyor. Biraz çık.', en: 'I have mouths to feed. Come up a little.' }],
  insulted: [{ tr: 'Bu parayı ipliğine vermem ben! Ayıp ettin.', en: 'That would not pay for the thread! Shame on you.' }, { tr: 'Şaka yapıyorsun, değil mi? Gülmedim.', en: 'You are joking, right? I am not laughing.' }],
  tea: [{ tr: 'Hah, şimdi oldu. İki çay! Senin için biraz ineyim.', en: 'Now we are talking. Two teas! I will come down a bit for you.' }],
  'called-back': [{ tr: 'Dur, dur, gitme! Gel, son fiyat bu, zararına!', en: 'Wait, wait, do not go! Come back, final price, I am losing money!' }],
  'let-go': [{ tr: 'Yolun açık olsun. Aynısını bulursan bana da al.', en: 'Safe journey. If you find another like it, buy me one too.' }],
  angry: [{ tr: 'Yok, seninle olmayacak. Etiket fiyatı, başka lafım yok.', en: 'No, this is going nowhere. The price is on the tag.' }],
};

/** The table with two glasses of tea at which the price is made. */
export class HaggleView {
  readonly root = el('section', 'shop-haggle');
  readonly #ui: UiService;
  readonly #offer: Offer;
  readonly #haggle: Haggle;
  readonly #seller: string;
  readonly #end: (price: number | null) => void;
  readonly #sound: (id: string) => void;
  #bid: number;
  #turn = 0;
  readonly #slider = el('input', 'shop-bid');

  constructor(ui: UiService, seller: string, offer: Offer, haggle: Haggle, sound: (id: string) => void, end: (price: number | null) => void) {
    this.#ui = ui;
    this.#seller = seller;
    this.#offer = offer;
    this.#haggle = haggle;
    this.#sound = sound;
    this.#end = end;
    this.#bid = roundPrice(haggle.list * 0.6);
    this.#slider.type = 'range';
    this.#slider.min = '30';
    this.#slider.max = '100';
    this.#slider.addEventListener('input', () => {
      this.#bid = Math.min(this.#haggle.ask, roundPrice((haggle.list * Number(this.#slider.value)) / 100));
      this.#numbers();
    });
    this.#draw('start');
  }

  #draw(reply: Reply | 'start'): void {
    const ui = this.#ui, h = this.#haggle, lines = WORDS[reply], open = h.result === 'open', money = (n: number): string => ui.money(n);
    const glasses = el('span', 'shop-glasses', ...Array.from({ length: 6 }, (_, i) => el('i', i < h.patience ? 'full' : '')));
    glasses.title = ui.t({ tr: 'Sabrı', en: 'His patience' });
    this.#slider.value = String((this.#bid / h.list) * 100);
    this.#slider.disabled = !open;
    const actions = el('div', 'shop-actions');
    if (open) {
      const bid = button(ui, 'shop-main', '↵', { tr: '', en: '' }, () => this.#say(h.offer(this.#bid)));
      bid.dataset.bid = '';
      const tea = button(ui, '', '1', { tr: 'Çayını iç', en: 'Drink his tea' }, () => this.#say(h.tea())), walk = button(ui, '', '2', { tr: 'Kalk, gidiyormuş gibi yap', en: 'Get up as if to leave' }, () => this.#say(h.walk()));
      tea.disabled = !h.mayTea;
      walk.disabled = !h.mayWalk;
      actions.append(bid, tea, walk, button(ui, '', '3', { tr: `${money(h.ask)}: tamam, alıyorum`, en: `${money(h.ask)}: fine, I take it` }, () => this.#end(h.ask)));
    } else if (h.result === 'deal') actions.append(button(ui, 'shop-main', '↵', { tr: `Parayı say: ${money(h.ask)}`, en: `Count out ${money(h.ask)}` }, () => this.#end(h.ask)));
    else actions.append(button(ui, 'shop-main', '↵', { tr: 'Peki, öyle olsun', en: 'So be it' }, () => this.#end(null)));
    const words = say(ui, 'p', 'shop-speech', lines[this.#turn++ % lines.length]!);
    words.dataset.mood = reply;
    this.root.dataset.result = h.result;
    this.root.replaceChildren(
      picture('shop-haggle-thing', this.#offer.svg), el('div', 'shop-haggle-talk', el('header', '', el('b', 'ui-name', this.#seller), glasses), words),
      el('div', 'shop-scale', el('div', 'shop-side', say(ui, 'span', 'ui-caps', { tr: 'Senin fiyatın', en: 'Your price' }), el('output', 'shop-yours ui-number')),
        el('div', 'shop-side shop-his', say(ui, 'span', 'ui-caps', { tr: 'Onun fiyatı', en: 'His price' }), el('b', 'ui-number', money(h.ask)), h.ask < h.list ? el('s', 'ui-number', money(h.list)) : ''), this.#slider), actions);
    this.#numbers();
    queueMicrotask(() => this.root.querySelector<HTMLElement>('.shop-main')?.focus({ preventScroll: true }));
  }

  #numbers(): void {
    const text = this.#ui.money(this.#bid), bid = this.root.querySelector<HTMLElement>('[data-bid] span');
    this.root.querySelector('.shop-yours')!.textContent = text;
    this.root.style.setProperty('--ask', String((this.#haggle.ask / this.#haggle.list - 0.3) / 0.7));
    if (bid) this.#ui.write(bid, { tr: `${text} ver`, en: `Offer ${text}` });
  }

  #say(reply: Reply): void {
    this.#sound(reply === 'tea' ? 'home.tea-spoon' : reply === 'deal' ? 'ui.notify' : reply === 'insulted' || reply === 'angry' ? 'ui.error' : 'ui.click');
    this.#bid = Math.min(this.#bid, this.#haggle.ask);
    this.#draw(reply);
  }

  key(code: string): boolean {
    const step = code === 'KeyA' || code === 'ArrowLeft' ? -1 : code === 'KeyD' || code === 'ArrowRight' ? 1 : 0;
    if (step && this.#haggle.result === 'open') {
      this.#slider.value = String(Number(this.#slider.value) + step * 2);
      this.#slider.dispatchEvent(new Event('input'));
      return true;
    }
    const n = /^Digit([1-3])$/.exec(code)?.[1], b = n && [...this.root.querySelectorAll<HTMLButtonElement>('.shop-actions button')][Number(n)];
    if (b && !b.disabled) b.click();
    return Boolean(n);
  }
}
