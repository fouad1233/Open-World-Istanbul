import type { LocalText } from '@contracts';
import type { ActivityDef, ActivitySession } from '@contracts/ext/activities.ts';
import { drawProp } from '@kit/props/index.ts';
import { inside, layout, paintTable, ROW, SLOTS, slotBox, type Layout, type View } from './paint.ts';
import { chooseDiscard, deal, finished, isOkey, sorted, wants, type Deal, type Tile } from './rules.ts';

const STAKE = 100;
const NAMES: readonly LocalText[] = [{ tr: 'Sen', en: 'You' }, { tr: 'Şükrü', en: 'Şükrü' }, { tr: 'Berber Ali', en: 'Ali the barber' }, { tr: 'Kaptan', en: 'Captain' }];
const CHAT: readonly LocalText[] = [
  { tr: 'Taş taş değil ki, çakıl!', en: 'These are not tiles, they are gravel!' },
  { tr: 'Çabuk oyna, çay soğuyor.', en: 'Play faster, the tea is getting cold.' },
  { tr: 'Ben bu eli bitiririm, benden söylemesi.', en: 'I will finish this one. You have been warned.' },
  { tr: 'O taşı bekliyordum, attın mı şimdi?', en: 'I was waiting for that one, and now you throw it?' },
  { tr: 'Kaptan yine okey saklıyor, yüzünden belli.', en: 'The captain is hiding an okey again, look at his face.' },
];

class Hand {
  readonly #s: ActivitySession;
  readonly #deal: Deal;
  readonly #view: View & { rack: Array<Tile | null>; thrown: Array<Tile | null>; shown: Array<readonly Tile[] | null> };
  readonly #piles: Tile[][] = [[], [], [], []];
  #layout: Layout | null = null;

  constructor(s: ActivitySession, starter: number) {
    this.#s = s;
    this.#deal = deal(s.rng, starter);
    this.#view = { rack: Array<Tile | null>(SLOTS).fill(null), indicator: this.#deal.indicator, deck: this.#deal.deck.length, thrown: [null, null, null, null], turn: starter, names: NAMES, cursor: null, picked: null, phase: 'wait', drag: null, shown: [null, null, null, null] };
    this.#tidy();
    s.draw((f) => paintTable(f, (this.#layout = layout(f)), this.#view));
  }

  get #mine(): Tile[] {
    return this.#view.rack.filter((t): t is Tile => t !== null);
  }

  /** Groups side by side with a gap between them; without gaps when there is no room. */
  #tidy(): void {
    const groups = sorted(this.#mine.length ? this.#mine : this.#deal.hands[0]!, this.#deal.okey), rack = Array<Tile | null>(SLOTS).fill(null);
    let at = 0;
    for (const [i, group] of groups.entries()) {
      // What has no partner yet lies in the lower row.
      if ((i && i === groups.length - 1) || (at % ROW) + Math.min(group.length, 5) > ROW) at = Math.max(at, ROW);
      for (const t of group) if (at < SLOTS) rack[at++] = t;
      if (at % ROW) at++;
    }
    const flat = groups.flat();
    this.#view.rack = rack.filter((t) => t !== null).length === flat.length ? rack : [...flat, ...Array<Tile | null>(SLOTS - flat.length).fill(null)];
  }

  #throw(seat: number, tile: Tile): void {
    this.#piles[seat]!.push(tile);
    this.#view.thrown[seat] = tile;
    this.#s.sound('activity.tile', { rate: this.#s.rng.range(0.85, 1.1) });
  }

  #take(from: 'deck' | number): Tile {
    const { deck } = this.#deal, tile = from === 'deck' ? deck.pop()! : this.#piles[from]!.pop()!;
    if (from !== 'deck') this.#view.thrown[from] = this.#piles[from]!.at(-1) ?? null;
    this.#view.deck = deck.length;
    this.#s.sound('activity.tile', { rate: 1.25, volume: 0.6 });
    return tile;
  }

  async #draw(): Promise<void> {
    const v = this.#view, { keys } = this.#s;
    v.phase = 'draw';
    v.cursor = 'deck';
    this.#s.line({ tr: 'Ortadan ya da soldan bir taş al', en: 'Take a tile from the middle or from the left' });
    this.#s.button({ tr: 'Al', en: 'Take' });
    for (;;) {
      await this.#s.frame();
      const p = keys.pointer, l = this.#layout, open = v.thrown[3] !== null;
      if ((keys.hit('left') || keys.hit('right')) && !p?.down) v.cursor = v.cursor === 'deck' && open ? 'left' : 'deck';
      let from: 'deck' | 'left' | null = keys.hit('main') ? (v.cursor as 'deck' | 'left') : null;
      if (p?.hit && l) from = inside(l.deck, p.x, p.y, 12) ? 'deck' : open && inside(l.left, p.x, p.y, 12) ? 'left' : null;
      if (!from) continue;
      const tile = this.#take(from === 'deck' ? 'deck' : 3), free = v.rack.lastIndexOf(null);
      v.rack[free] = tile;
      v.cursor = free;
      return;
    }
  }

  /** The tile the player gives away. */
  async #discard(): Promise<Tile> {
    const v = this.#view, { keys } = this.#s;
    v.phase = 'throw';
    if (typeof v.cursor !== 'number') v.cursor = v.rack.findIndex((t) => t !== null);
    this.#s.line({ tr: 'Bir taş at. Sürükleyerek diz, aşağı tuşu kendisi dizer.', en: 'Throw one tile. Drag to arrange; the down key sorts them.' });
    this.#s.button({ tr: 'At', en: 'Throw' });
    let from = -1, started = { x: 0, y: 0 };
    const leave = (i: number): Tile => {
      const tile = v.rack[i]!;
      v.rack[i] = null;
      v.picked = null;
      v.cursor = null;
      return tile;
    };
    for (;;) {
      await this.#s.frame();
      const p = keys.pointer, l = this.#layout;
      if (!p?.down && !p?.released) {
        const step = Number(keys.hit('right')) - Number(keys.hit('left'));
        if (step) {
          let i = v.cursor as number;
          do i = (i + step + SLOTS) % SLOTS; while (v.rack[i] === null);
          v.cursor = i;
        }
        if (keys.hit('down')) {
          this.#tidy();
          v.picked = null;
          v.cursor = v.rack.findIndex((t) => t !== null);
          this.#s.sound('activity.tile');
        }
      }
      if (p && l) {
        const under = Array.from({ length: SLOTS }, (_, i) => i).find((i) => inside(slotBox(l, i), p.x, p.y)) ?? -1;
        if (p.hit) {
          started = { x: p.x, y: p.y };
          from = under >= 0 && v.rack[under] !== null ? under : -1;
          if (from < 0 && v.picked !== null && inside(l.mine, p.x, p.y, 14)) return leave(v.picked);
        }
        if (p.down && from >= 0 && Math.hypot(p.x - started.x, p.y - started.y) > 9) v.drag = { tile: v.rack[from]!, x: p.x, y: p.y };
        if (p.released) {
          const dragged = !!v.drag;
          v.drag = null;
          if (from >= 0 && dragged) {
            if (inside(l.mine, p.x, p.y, 24)) return leave(from);
            if (under >= 0) [v.rack[under], v.rack[from]] = [v.rack[from]!, v.rack[under]!];
            v.picked = null;
          } else if (from >= 0) {
            // A second tap on the same tile throws it.
            if (v.picked === from) return leave(from);
            v.picked = v.cursor = from;
          }
          from = -1;
        }
      }
      if (keys.hit('main') && !p?.hit) return leave(v.picked ?? (v.cursor as number));
    }
  }

  /** Seat of the winner, -1 = the deck is empty. `double` = with pairs or by throwing an okey. */
  async play(): Promise<{ seat: number; double: boolean }> {
    const { hands, deck, okey } = this.#deal, v = this.#view, s = this.#s;
    for (let seat = v.turn; ; seat = (seat + 1) % 4) {
      v.turn = seat;
      const full = (seat ? hands[seat]!.length : this.#mine.length) === 15;
      if (!full && !deck.length) return { seat: -1, double: false };
      let tile: Tile, left: Tile[];
      if (seat === 0) {
        if (!full) await this.#draw();
        tile = await this.#discard();
        left = this.#mine;
      } else {
        v.phase = 'wait';
        s.button(null);
        s.line({ tr: `${NAMES[seat]!.tr} oynuyor`, en: `${NAMES[seat]!.en} is playing` });
        await s.wait(s.rng.range(0.5, 1));
        const hand = hands[seat]!, thrown = this.#piles[seat - 1]!.at(-1);
        if (!full) {
          hand.push(this.#take(thrown !== undefined && wants(hand, thrown, okey) ? seat - 1 : 'deck'));
          await s.wait(0.45);
        }
        ({ tile } = chooseDiscard(hand, okey));
        hand.splice(hand.indexOf(tile), 1);
        left = hand;
        if (s.rng.chance(0.07)) s.say(s.rng.pick(CHAT), 3, NAMES[seat]);
      }
      this.#throw(seat, tile);
      const how = finished(left, okey);
      if (!how) continue;
      v.shown[seat] = seat ? sorted(left, okey).flat() : null;
      return { seat, double: how === 'pairs' || isOkey(tile, okey) };
    }
  }
}

export default {
  id: 'okey',
  title: { tr: 'Okey', en: 'Okey' },
  prompt: { tr: 'Okeye dördüncü ol (100 ₺)', en: 'Be the fourth at okey (₺100)' },
  hint: { tr: 'Aynı renkten sıralı ya da aynı sayıdan farklı renkte en az üçlü yap. 14 taş dizilince son taşı at, bitti. Göstergenin bir üstü okey: her taşın yerine geçer.', en: 'Make groups of three or more: a run in one colour, or one number in different colours. With 14 tiles in groups, throw the last one. The tile after the indicator is wild.' },
  mode: 'board',
  places: [
    { at: [41.01625, 28.97174], headingDeg: 60, name: { tr: 'Okey masası, Eminönü', en: 'Okey table, Eminönü' } },
    { at: [41.04190, 29.00640], headingDeg: 200, name: { tr: 'Okey masası, Beşiktaş', en: 'Okey table, Beşiktaş' } },
    { at: [41.02560, 29.01530], headingDeg: 250, name: { tr: 'Okey masası, Üsküdar', en: 'Okey table, Üsküdar' } },
  ],
  setup(b) {
    drawProp(b, 'tea-table-okey', { z: -0.75 });
    for (const [x, z] of [[0, 0], [0.75, -0.75], [-0.75, -0.75], [0, -1.5]] as const) drawProp(b, 'tea-stool', { x, z });
  },
  host: { archetype: 'elder-man', at: [0, 0, -1.5], yaw: Math.PI, animation: 'sit' },
  async play(s) {
    s.pose('sit', { at: [0, -0.07, 0] });
    s.look({ from: [1.7, 1.9, 1.5], to: [0, 0.7, -0.8], fov: 46, cut: true });
    s.person('fisherman', [0.75, 0, -0.75], Math.PI / 2, 'sit');
    s.person('local-man', [-0.75, 0, -0.75], -Math.PI / 2, 'sit');
    for (;;) {
      if (!s.pay(STAKE, 'activity:okey')) return;
      const { seat, double } = await new Hand(s, s.rng.int(0, 3)).play(), won = seat === 0, prize = STAKE * (double ? 6 : 4);
      s.button(null);
      s.toast(won ? { tr: double ? 'Okey! Çifte kazanç!' : 'Bitirdin!', en: double ? 'Okey! Double win!' : 'You finished!' } : seat < 0 ? { tr: 'Taş bitti', en: 'No tiles left' } : { tr: `${NAMES[seat]!.tr} bitirdi`, en: `${NAMES[seat]!.en} finished` });
      await s.wait(2.6);
      if (won) {
        s.earn(prize, 'activity:okey');
        s.memory.wins = Number(s.memory.wins ?? 0) + 1;
        s.game.events.emit('activity:feat', { id: 'okey', feat: 'won', value: prize });
      } else if (seat < 0) s.earn(STAKE, 'activity:okey');
      if (!(await s.again(won ? { tr: `Masayı topladın: ${prize} ₺. ${String(s.memory.wins)} el senin.`, en: `The table is yours: ₺${prize}. ${String(s.memory.wins)} hands won.` } : { tr: 'Bir el daha döner mi?', en: 'One more hand?' }, won))) return;
    }
  },
} satisfies ActivityDef;
