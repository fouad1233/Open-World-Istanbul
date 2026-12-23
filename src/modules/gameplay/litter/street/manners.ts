import type { GameContext, LocalText, Vec3 } from '@contracts';

const HEARD = 14;
/** Seconds between two remarks, and between two rewards. */
const QUIET = 20, REWARD_EVERY = 240;
const PRAISE: readonly LocalText[] = [
  { tr: 'Helal olsun, eline sağlık.', en: 'Good on you.' },
  { tr: 'Aferin evladım, herkes senin gibi olsa.', en: 'Well done, dear. If only everybody did that.' },
  { tr: 'Bak, çöp kutusu kullanan biri!', en: 'Look, somebody who uses a bin!' },
  { tr: 'Teşekkürler, sokak hepimizin.', en: 'Thank you, the street belongs to all of us.' },
  { tr: 'Ne güzel, sağ olasın.', en: 'How nice, thanks.' },
];
const SCOLDING: readonly LocalText[] = [
  { tr: 'Ayıp ayıp, çöp kutusu şurada!', en: 'Shame on you, there is a bin right there!' },
  { tr: 'Evinde de yere mi atıyorsun?', en: 'Do you drop it on the floor at home too?' },
  { tr: 'Hop hemşerim, düşürdün onu.', en: 'Hey neighbour, you dropped that.' },
  { tr: 'Yazık şu güzelim sokağa.', en: 'What a pity for this lovely street.' },
  { tr: 'Sonra da şehir pis diyoruz...', en: 'And then we say the city is dirty...' },
];
const GIFT: LocalText = { tr: 'Al bakalım, bir çay iç benden.', en: 'Here, have a tea on me.' };

/** The neighbourhood sees where the rubbish goes. */
export class Manners {
  readonly #ctx: GameContext;
  readonly #random: () => number;
  #sinceRemark = QUIET;
  #sinceReward = REWARD_EVERY / 2;
  #tidy = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const rng = ctx.rng('manners');
    this.#random = () => rng.next();
  }

  update(dt: number): void {
    this.#sinceRemark += dt;
    this.#sinceReward += dt;
  }

  thrown(tidy: boolean, position: Vec3): void {
    if (tidy) this.#tidy++;
    const reward = tidy && this.#tidy % 3 === 0 && this.#sinceReward > REWARD_EVERY;
    if (!reward && this.#sinceRemark < QUIET) return;
    const npc = this.#witness(position);
    if (!npc) return;
    this.#sinceRemark = 0;
    if (reward) {
      this.#sinceReward = 0;
      npc.say(GIFT, 4);
      this.#ctx.services.tryGet('economy')?.earn(Math.round(this.#ctx.services.tryGet('economy')?.price?.('tea') ?? 25), 'tidy');
      return;
    }
    const lines = tidy ? PRAISE : SCOLDING;
    if (this.#random() < (tidy ? 0.5 : 0.8)) npc.say(lines[Math.floor(this.#random() * lines.length)]!, 3.5);
  }

  #witness([x, , z]: Vec3) {
    let best = null, bestD2 = HEARD ** 2;
    for (const npc of this.#ctx.services.tryGet('npcs')?.all ?? []) {
      const d2 = (npc.position.x - x) ** 2 + (npc.position.z - z) ** 2;
      if (npc.alive && d2 < bestD2) [best, bestD2] = [npc, d2];
    }
    return best;
  }
}
