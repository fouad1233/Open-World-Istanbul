import type { LocalText } from '@contracts';
import type { ActivityDef, ActivitySession } from '@contracts/ext/activities.ts';
import { drawProp } from '@kit/props/index.ts';
import { think, type Level } from './opponent.ts';
import { fit, OFF_POINT, paintBoard, picturePoint, pieceAt, pointUnder, type Fit, type Scene } from './paint.ts';
import { BAR, copy, diceOf, legalSteps, newTable, OFF, play, points, type Side, type Step } from './rules.ts';
import { GOOD_THROW, HIT_ME, HIT_YOU, LOST, MY_STUCK, STUCK, throwName, WON } from './words.ts';

const STAKE = [50, 100, 250];
const LEVELS: ReadonlyArray<{ text: LocalText; speaker: LocalText }> = [
  { text: { tr: 'Çırak Emre (50 ₺)', en: 'Emre the apprentice (₺50)' }, speaker: { tr: 'Emre', en: 'Emre' } },
  { text: { tr: 'Kalfa Nuri (100 ₺)', en: 'Nuri the journeyman (₺100)' }, speaker: { tr: 'Nuri', en: 'Nuri' } },
  { text: { tr: 'Zarcı Hikmet Usta (250 ₺)', en: 'Hikmet, master of the dice (₺250)' }, speaker: { tr: 'Hikmet Usta', en: 'Master Hikmet' } },
];
const ROUNDS = 3;

/** One sitting: the first to three points takes the stake. */
class Match {
  readonly #s: ActivitySession;
  readonly #level: Level;
  readonly #name: LocalText;
  readonly score = { 1: 0, [-1]: 0 };
  readonly scene: Scene = { table: newTable(), open: [], cursor: null, picked: null, dice: [], roll: 0, moving: null };
  #board: Fit = { x: 0, y: 0, w: 1, h: 1, u: 1 };

  constructor(s: ActivitySession, level: Level) {
    this.#s = s;
    this.#level = level;
    this.#name = LEVELS[level]!.speaker;
    s.draw((f) => paintBoard(f, (this.#board = fit(f)), this.scene));
  }

  #say(lines: readonly LocalText[]): void {
    this.#s.say(this.#s.rng.pick(lines), 3.5, this.#name);
  }

  #tell(who: LocalText): void {
    const { 1: you, [-1]: he } = this.score;
    this.#s.line({ tr: `Sen ${you} : ${he} ${this.#name.tr}  ·  ${who.tr}`, en: `You ${you} : ${he} ${this.#name.en}  ·  ${who.en}` });
  }

  async #roll(side: Side, values: readonly number[]): Promise<void> {
    const { scene } = this;
    scene.dice = values.map((value) => ({ value, used: false, side }));
    this.#s.sound('activity.dice');
    for (scene.roll = 1; scene.roll > 0;) scene.roll = Math.max(0, scene.roll - (await this.#s.frame()) * 1.9);
  }

  async #move(side: Side, step: Step): Promise<void> {
    const { scene } = this, b = this.#board, from = picturePoint(side, step.from), to = picturePoint(side, step.to), t = scene.table;
    const top = (p: number, extra: number): number => (p < 24 ? Math.abs(t.points[p]!) : p < 26 ? t.bar[side] : t.off[side]) - 1 + extra;
    const start = pieceAt(b, from, Math.max(0, top(from, 0))), blocked = to < 24 && t.points[to] === -side, end = pieceAt(b, to, blocked ? 0 : top(to, 1));
    const after = copy(t), hit = play(after, side, step), lifted = copy(t);
    if (step.from === BAR) lifted.bar[side]--;
    else lifted.points[from]! -= side;
    scene.table = lifted;
    scene.moving = { side, from: start, to: end, k: 0 };
    while (scene.moving.k < 1) scene.moving.k = Math.min(1, scene.moving.k + (await this.#s.frame()) * 4.2);
    scene.moving = null;
    scene.table = after;
    const used = scene.dice.findIndex((d) => !d.used && d.value === step.die);
    scene.dice = scene.dice.map((d, i) => (i === used ? { ...d, used: true } : d));
    this.#s.sound('activity.clack', { rate: this.#s.rng.range(0.92, 1.08) });
    if (!hit) return;
    this.#s.sound('activity.clack', { rate: 0.7 });
    this.#say(side === 1 ? HIT_ME : HIT_YOU);
  }

  /** Lets the player choose one of these points of the picture. */
  async #choose(open: readonly number[], back: boolean): Promise<number | null> {
    const { scene } = this, { keys } = this.#s, order = [...open].sort((a, b) => pieceAt(this.#board, a, 0).x - pieceAt(this.#board, b, 0).x || a - b);
    scene.open = open;
    let i = Math.max(0, order.indexOf(scene.cursor ?? -1));
    for (;;) {
      scene.cursor = keys.pointer && !keys.pointer.down && this.#s.game.services.tryGet('input')?.device !== 'gamepad' ? scene.cursor : order[i]!;
      await this.#s.frame();
      if (keys.hit('left')) i = (i + order.length - 1) % order.length;
      if (keys.hit('right')) i = (i + 1) % order.length;
      if (keys.hit('left') || keys.hit('right')) scene.cursor = order[i]!;
      const p = keys.pointer, under = p ? pointUnder(this.#board, p.x, p.y) : null;
      if (under !== null && order.includes(under)) i = order.indexOf((scene.cursor = under));
      if (p?.hit) {
        if (under !== null && order.includes(under)) return under;
        if (back) return null;
      } else if (keys.hit('main')) return order[i]!;
      else if (back && keys.hit('down')) return null;
    }
  }

  async #mine(values: number[]): Promise<void> {
    const { scene } = this;
    let dice = values;
    while (dice.length) {
      const steps = legalSteps(scene.table, 1, dice);
      if (!steps.length) {
        this.#say(STUCK);
        await this.#s.wait(1.2);
        return;
      }
      const place = (i: number): number => (i === OFF ? OFF_POINT : i);
      const from = await this.#choose([...new Set(steps.map((x) => x.from))], false);
      const ways = steps.filter((x) => x.from === from);
      let step: Step | undefined = ways[0];
      if (new Set(ways.map((w) => w.to)).size > 1) {
        scene.picked = from;
        const to = await this.#choose([...new Set(ways.map((w) => place(w.to)))], true);
        step = ways.find((w) => place(w.to) === to);
      }
      scene.picked = null;
      scene.open = [];
      if (!step) continue;
      const { die } = step, i = dice.indexOf(die);
      await this.#move(1, step);
      dice = dice.filter((_, k) => k !== i);
      if (points(scene.table, 1)) return;
    }
  }

  async #his(dice: number[]): Promise<void> {
    const work = think(this.scene.table, -1, dice, this.#level, this.#s.rng);
    let step = work.next();
    while (!step.done) {
      await this.#s.frame();
      step = work.next();
    }
    if (!step.value.steps.length) {
      this.#say(MY_STUCK);
      await this.#s.wait(1.2);
    }
    for (const x of step.value.steps) {
      await this.#s.wait(0.22);
      await this.#move(-1, x);
    }
  }

  /** Points of the winner: 2 for a mars. */
  async round(): Promise<{ side: Side; points: number }> {
    const { scene } = this, s = this.#s, die = (): number => s.rng.int(1, 6);
    scene.table = newTable();
    let side: Side = 1, throwNow: number[] = [];
    // One die each decides who begins, and with what.
    for (;;) {
      const a = die(), b = die();
      this.#tell({ tr: 'Kim başlayacak?', en: 'Who begins?' });
      scene.dice = [{ value: a, used: false, side: 1 }, { value: b, used: false, side: -1 }];
      s.sound('activity.dice');
      for (scene.roll = 1; scene.roll > 0;) scene.roll = Math.max(0, scene.roll - (await s.frame()) * 1.9);
      await s.wait(0.8);
      if (a === b) continue;
      side = a > b ? 1 : -1;
      throwNow = [a, b];
      break;
    }
    for (;;) {
      this.#tell(side === 1 ? { tr: 'Sıra sende', en: 'Your turn' } : { tr: 'Düşünüyor…', en: 'Thinking…' });
      if (!throwNow.length) {
        if (side === 1) {
          s.button({ tr: 'Zar at', en: 'Roll' });
          scene.dice = [];
          while (!s.keys.hit('main') && !s.keys.pointer?.hit) await s.frame();
          s.button({ tr: 'Seç', en: 'Choose' });
        }
        throwNow = [die(), die()];
      } else if (side === 1) s.button({ tr: 'Seç', en: 'Choose' });
      const [a, b] = throwNow as [number, number], dice = diceOf(a, b);
      await this.#roll(side, dice);
      const name = throwName(a, b);
      s.toast({ tr: `${name}!`, en: `${name}!` });
      if (side === -1 && (a === b || a + b >= 11) && s.rng.chance(0.5)) this.#say(GOOD_THROW);
      await (side === 1 ? this.#mine(dice) : this.#his(dice));
      const won = points(scene.table, side);
      if (won) {
        this.score[side] += won;
        return { side, points: won };
      }
      await s.wait(0.35);
      side = -side as Side;
      throwNow = [];
    }
  }

  farewell(won: boolean): void {
    this.#say(won ? LOST : WON);
  }
}

export default {
  id: 'tavla',
  title: { tr: 'Tavla', en: 'Backgammon' },
  prompt: { tr: 'Tavlaya otur', en: 'Sit down for backgammon' },
  hint: { tr: 'Pullarını sağ alt köşeye topla, sonra dışarı al. Tek kalan pul kırılır. Oklarla ya da dokunarak seç.', en: 'Bring your light pieces home to the lower right, then take them off. A piece on its own can be hit. Choose with arrows or a tap.' },
  mode: 'board',
  places: [
    { at: [41.01702, 28.97337], headingDeg: 200, name: { tr: 'Tavla masası, Eminönü', en: 'Backgammon table, Eminönü' } },
    { at: [41.02529, 28.97452], headingDeg: 300, name: { tr: 'Tavla masası, Galata', en: 'Backgammon table, Galata' } },
    { at: [41.04748, 29.02652], headingDeg: 190, name: { tr: 'Tavla masası, Ortaköy', en: 'Backgammon table, Ortaköy' } },
    { at: [40.98085, 29.02525], headingDeg: 250, name: { tr: 'Tavla masası, Moda', en: 'Backgammon table, Moda' } },
  ],
  setup(b) {
    drawProp(b, 'tea-table-backgammon', { z: -0.75 });
    drawProp(b, 'tea-stool', { z: 0 });
    drawProp(b, 'tea-stool', { z: -1.5 });
  },
  host: { archetype: 'elder-man', at: [0, 0, -1.5], yaw: Math.PI, animation: 'sit' },
  async play(s) {
    s.pose('sit', { at: [0, -0.07, 0] });
    s.look({ from: [1.9, 1.7, 1.1], to: [0, 0.8, -0.8], fov: 46, cut: true });
    for (;;) {
      const level = await s.ask({ text: { tr: `Kiminle oynayalım? ${ROUNDS} puana ulaşan parayı alır, mars iki sayılır.`, en: `Who will you play? The first to ${ROUNDS} points takes the money; a gammon counts two.` }, options: LEVELS.map(({ text }) => ({ text })) });
      if (level < 0) return;
      const stake = STAKE[level]!;
      if (!s.pay(stake, 'activity:tavla')) return;
      const match = new Match(s, level as Level);
      while (match.score[1] < ROUNDS && match.score[-1] < ROUNDS) {
        const { side, points: won } = await match.round(), mars = won === 2;
        s.toast(side === 1 ? { tr: mars ? 'Mars ettin!' : 'Eli aldın!', en: mars ? 'A gammon!' : 'You win the round!' } : { tr: mars ? 'Mars oldun…' : 'El onun', en: mars ? 'Gammoned…' : 'He takes the round' });
        await s.wait(2);
      }
      const won = match.score[1] >= ROUNDS;
      match.farewell(won);
      const wins = ((s.memory.wins as number[] | undefined) ?? [0, 0, 0]).map((n, i) => n + Number(won && i === level));
      s.memory.wins = wins;
      if (won) {
        s.earn(stake * 2, 'activity:tavla');
        s.game.events.emit('activity:feat', { id: 'tavla', feat: 'won', value: level });
      }
      const total = wins.reduce((a, b) => a + b, 0);
      if (!(await s.again(won ? { tr: `Kazandın: ${stake * 2} ₺. Toplam ${total} galibiyet.`, en: `You won ₺${stake * 2}. ${total} matches won so far.` } : { tr: 'Bu sefer olmadı. Rövanş ister misin?', en: 'Not this time. Want a rematch?' }, won))) return;
    }
  },
} satisfies ActivityDef;
