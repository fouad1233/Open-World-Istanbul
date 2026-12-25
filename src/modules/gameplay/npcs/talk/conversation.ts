import type { GameContext, Interactable, LocalText } from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/npcs.ts';
import type { Person } from '../body/person.ts';
import type { City } from '../life/city.ts';
import type { Crowd } from '../life/crowd.ts';
import { finish, RANK, start } from '../mind/task.ts';
import { carryOn } from '../mind/tasks/walk.ts';
import { Chat } from '../mind/tasks/ordered.ts';
import { describe, findGoal, GOALS } from './directions.ts';
import { Favours } from './favours.ts';
import { JOKES, STORIES, THANKS } from './jokes.ts';
import type { LineBook } from './line-book.ts';

const REACH = 2.1, TIP = 50;
type Topic = 'way' | 'news' | 'joke' | 'help' | 'tip' | 'where' | 'bye';
const T: Record<Topic, readonly LocalText[]> = {
  way: [{ tr: 'Bir yer soracaktım.', en: 'Can you tell me the way?' }],
  news: [{ tr: 'Ne var ne yok?', en: 'What’s new?' }, { tr: 'Nasıl gidiyor?', en: 'How’s it going?' }, { tr: 'Keyifler nasıl?', en: 'How are things?' }],
  joke: [{ tr: 'Bir fıkra patlatsana.', en: 'Tell me a joke.' }, { tr: 'Güldür bizi biraz.', en: 'Make me laugh.' }],
  help: [{ tr: 'Yardım lazım mı?', en: 'Need a hand?' }, { tr: 'Yapabileceğim bir şey var mı?', en: 'Anything I can do?' }],
  tip: [{ tr: `Al, bir çay iç benden. (${TIP} ₺)`, en: `Here, have a tea on me. (₺${TIP})` }],
  where: [{ tr: 'Burası neresi?', en: 'Where are we?' }],
  bye: [{ tr: 'Hadi eyvallah.', en: 'See you.' }, { tr: 'Kolay gelsin.', en: 'Take it easy.' }],
};
const NOTHING: readonly LocalText[] = [
  { tr: 'Yok, sağ olasın. Sorman yeter.', en: 'No, thank you. Asking is enough.' }, { tr: 'Şimdilik iyiyiz, Allah’a şükür.', en: 'We’re fine for now, thank God.' }, { tr: 'Senin gibiler kaldı mı ya? Yok, eksik olma.', en: 'Are there still people like you? No, but bless you.' },
];
const LOST: readonly LocalText[] = [
  { tr: 'Ben de yabancıyım, inan bir fikrim yok.', en: 'I’m a stranger here myself, honestly no idea.' }, { tr: 'Vallahi buralarda yok öyle bir yer, ben bilirdim.', en: 'There’s nothing like that around here, I’d know.' },
];

const pick = (p: Person, list: readonly LocalText[]): LocalText => p.rng.pick(list);
const fits = (p: Person, who?: string): boolean => !who || who.split(' ').some((t) => p.tags.has(t));

/** The prompt that follows the nearest person, and the talk behind it. */
export class Conversation {
  readonly favours: Favours;
  readonly #ctx: GameContext;
  readonly #city: City;
  readonly #crowd: Crowd;
  readonly #book: LineBook;
  readonly #position = { x: 0, y: -1000, z: 0 };
  readonly #off: () => void;
  #near: Person | null = null;
  #open = false;
  #wait = 0;

  constructor(ctx: GameContext, city: City, crowd: Crowd, book: LineBook) {
    this.#ctx = ctx;
    this.#city = city;
    this.#crowd = crowd;
    this.#book = book;
    this.favours = new Favours(ctx, city);
    const item: Interactable = {
      id: 'npc-talk', position: this.#position, radius: REACH, priority: -1, facing: true,
      prompt: () => ({ tr: `Konuş: ${this.#near?.kin.name.tr ?? ''}`, en: `Talk: ${this.#near?.kin.name.en ?? ''}` }),
      enabled: () => this.#near !== null && !this.#open, use: () => this.talk(this.#near!),
    };
    this.#off = ctx.services.tryGet('interaction')?.add(item) ?? ((): void => {});
  }

  get near(): Person | null {
    return this.#near;
  }

  update(dt: number): void {
    if (this.#near) Object.assign(this.#position, { x: this.#near.position.x, y: this.#near.position.y + 0.9, z: this.#near.position.z });
    if ((this.#wait -= dt) > 0) return;
    this.#wait = 0.2;
    this.favours.update();
    if (this.#open) return;
    const me = this.#city.player;
    let best = REACH, near: Person | null = null;
    if (me?.onFoot && !me.armed) this.#city.near(me.position.x, me.position.z, REACH, (p) => {
      const d = p.far(me.position.x, me.position.z) - (p === this.#near ? 0.3 : 0);
      if (d < best && this.talks(p) && Math.abs(p.position.y - me.position.y) < 1.6) [best, near] = [d, p];
    });
    this.#near = near;
    if (!near) this.#position.y = -1000;
  }

  /** Shopkeepers talk through their shop; whoever runs, fights or lies on the ground has other worries. */
  talks(p: Person): boolean {
    return p.alive && !p.tags.has('shopkeeper') && (p.task?.rank ?? 0) < RANK.talk && p.fear < 0.3;
  }

  async talk(p: Person): Promise<void> {
    const dialog = this.#ctx.services.tryGet('dialog'), s = this.#city, chat = new Chat();
    // Who sits on a chair or stands behind a counter stays there and only turns the head.
    const stays = p.fixed;
    if (stays) this.#face(p);
    else if (!start(p, s, chat)) return;
    // The others wait politely.
    for (const m of p.party?.members ?? []) if (m !== p && (m.task?.rank ?? 0) < RANK.talk) m.stop();
    const hello = s.line(p, 'greet') ?? { tr: 'Buyurun?', en: 'Yes?' };
    if (!dialog) {
      p.say(hello, 3);
      chat.over = true;
      return;
    }
    this.#open = true;
    try {
      let text = hello, helped = false, topics = this.#topics(p);
      while (!chat.over && p.alive && this.#crowd.all.has(p) && (stays ? p.fixed : p.task === chat)) {
        if (stays) p.gesture('talk', true);
        else chat.speak(p, Math.min(6, 1.5 + text.tr.length * 0.045));
        const options = topics.map((t) => ({ text: pick(p, T[t]), disabled: t === 'tip' && (this.#ctx.services.tryGet('economy')?.money ?? 0) < TIP }));
        const answer = await dialog.ask({ speaker: p.kin.name, text, options }), topic = topics[answer] ?? 'bye';
        this.#ctx.events.emit('npc:talked', { npc: p, topic });
        if (topic === 'bye') break;
        text = await this.#answer(p, topic);
        helped ||= topic === 'help';
        topics = topics.filter((t) => t !== topic || t === 'way');
        if (helped && this.favours.active?.npc === p) break;
      }
    } finally {
      this.#open = false;
      chat.over = true;
      if (stays) p.handle.lookAt(null);
      if (p.task === chat) {
        finish(p, s);
        carryOn(p, s);
      }
    }
  }

  #face(p: Person): void {
    const me = this.#city.player;
    if (me) p.handle.lookAt({ x: me.position.x, y: me.position.y + 1.6, z: me.position.z });
  }

  #topics(p: Person): Topic[] {
    const list: Topic[] = p.tags.has('visitor') ? ['news', 'joke', 'way'] : p.tags.has('police') ? ['way', 'where', 'news'] : p.tags.has('child') ? ['news', 'joke'] : ['way', 'news', 'joke', 'help'];
    if (!p.tags.has('police')) list.push('tip');
    return [...list, 'bye'];
  }

  async #answer(p: Person, topic: Topic): Promise<LocalText> {
    const { now, rng } = this.#city, random = (): number => rng.next(), { services } = this.#ctx;
    switch (topic) {
      case 'news': return this.#book.fresh(STORIES.filter((l) => fits(p, l.who)), now, random);
      case 'joke': return this.#book.fresh(JOKES, now, random);
      case 'where': {
        const { x, z } = p.position, street = this.#city.roads?.nearest(x, z, { maxDistance: 60 })?.edge.name, area = services.get('world').districtAt(x, z)?.name;
        return { tr: `${area?.tr ?? 'İstanbul'}${street ? `, ${street}` : ''}. Kaybolmak ayıp değil, sormamak ayıp.`, en: `${area?.en ?? 'Istanbul'}${street ? `, ${street}` : ''}. No shame in being lost, only in not asking.` };
      }
      case 'tip': {
        if (!services.tryGet('economy')?.spend(TIP, 'service:tip')) return pick(p, NOTHING);
        p.anger = 0;
        p.gesture('wave', true);
        return this.#book.fresh(THANKS.filter((l) => fits(p, l.who)), now, random);
      }
      case 'way': return this.#way(p);
      case 'help': return this.#help(p);
      default: return pick(p, T.bye);
    }
  }

  async #way(p: Person): Promise<LocalText> {
    const dialog = this.#ctx.services.tryGet('dialog')!, me = this.#city.player!, answer = await dialog.ask({ speaker: p.kin.name, text: { tr: 'Tabii, neyi arıyorsun?', en: 'Sure, what are you looking for?' }, options: GOALS.map((g) => ({ text: g.name })) }), goal = GOALS[answer];
    if (!goal) return { tr: 'Peki, sen bilirsin.', en: 'All right, as you like.' };
    const found = findGoal(this.#ctx, goal, me.position.x, me.position.z);
    if (!found || (p.tags.has('visitor') && p.rng.chance(0.7))) return p.tags.has('visitor') ? LOST[0]! : LOST[1]!;
    this.#ctx.services.tryGet('map')?.setWaypoint({ x: found.x, z: found.z });
    if (!p.fixed) p.turnTo(found.x, found.z);
    return describe(found, me.position.x, me.position.z, me.yaw, p.rng.next());
  }

  async #help(p: Person): Promise<LocalText> {
    const offer = p.rng.chance(0.75) ? this.favours.offer(p) : null;
    if (!offer) return pick(p, NOTHING);
    const yes = await this.#ctx.services.tryGet('dialog')!.ask({ speaker: p.kin.name, text: offer.ask, options: [{ text: { tr: `Olur, hallederim. (${offer.favour.reward} ₺)`, en: `Sure, I’ll do it. (₺${offer.favour.reward})` } }, { text: { tr: 'Şimdi olmaz, kusura bakma.', en: 'Not now, sorry.' } }] });
    if (yes !== 0) return { tr: 'Canın sağ olsun.', en: 'No matter.' };
    this.favours.accept(p, offer.favour);
    p.say({ tr: 'Allah senden razı olsun!', en: 'Bless you!' }, 3);
    return offer.ask;
  }

  dispose(): void {
    this.#off();
    this.favours.dispose();
  }
}
