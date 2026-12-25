import type { LocalText, Rng } from '@contracts';

export interface Horse { name: string; color: string; silk: string; skill: number; odds: number; form: LocalText }

const NAMES = ['Lodos Bey', 'Çifte Kavrulmuş', 'Son Vapur', 'Gözleme Hanım', 'Rüzgârgülü', 'Demli Çay', 'Kızıl Elma', 'Tatlı Bela', 'Poyraz Kızı', 'Yedi Tepe', 'Simit Şah', 'Ters Akıntı', 'Aslan Sütü', 'Mor Salkım'];
const FORMS: readonly LocalText[] = [{ tr: 'Son iki koşuyu aldı', en: 'Won the last two' }, { tr: 'Ağır pist sever', en: 'Likes it muddy' }, { tr: 'Start kapısında uyur', en: 'Sleeps in the gate' }, { tr: 'Son düzlükte açılır', en: 'Comes alive in the straight' }, { tr: 'Havuç görünce uçar', en: 'Flies for a carrot' }, { tr: 'Jokeyi yeni', en: 'New jockey' }];
const COATS = ['#5a3420', '#2c1d16', '#8a4f28', '#a9a39a', '#3b2418', '#c08a50', '#e6ded2'], SILKS = ['#e2382f', '#f2b632', '#2f7fd0', '#37a35a', '#e76aa6', '#f3f1ea', '#7b4fb0'];
export const LENGTH = 1400;

export function field(rng: Rng): Horse[] {
  const names = [...NAMES], horses = Array.from({ length: 7 }, (_, i): Horse => ({ name: names.splice(rng.int(0, names.length - 1), 1)[0]!, color: COATS[i]!, silk: SILKS[i]!, skill: rng.range(0, 1), odds: 0, form: rng.pick(FORMS) }));
  const chances = chancesOf(horses);
  // The bookmaker keeps an eighth.
  horses.forEach((h, i) => (h.odds = Math.max(1.2, Math.round((0.875 / chances[i]!) * 10) / 10)));
  return horses;
}

/** Share of the races each horse wins; matches `Race` closely enough for fair odds, see the test. */
export function chancesOf(horses: readonly Horse[]): number[] {
  const force = horses.map((h) => Math.exp(h.skill * 4.4)), sum = force.reduce((a, b) => a + b, 0);
  return force.map((f) => f / sum);
}

export class Race {
  readonly at: number[];
  readonly order: number[] = [];
  readonly #speed: number[];
  readonly #mood: number[];
  readonly #horses: readonly Horse[];
  readonly #rng: Rng;
  #next = 0;

  constructor(horses: readonly Horse[], rng: Rng) {
    this.#horses = horses;
    this.#rng = rng;
    this.at = horses.map(() => 0);
    this.#speed = horses.map(() => 0);
    this.#mood = horses.map(() => 0);
  }

  get over(): boolean {
    return this.order.length === this.at.length;
  }

  update(dt: number): void {
    if ((this.#next -= dt) <= 0) {
      this.#next = 1.6;
      for (let i = 0; i < this.at.length; i++) this.#mood[i] = this.#rng.range(-1.15, 1.15);
    }
    for (const [i, h] of this.#horses.entries()) {
      const late = this.at[i]! / LENGTH, wish = 43 + h.skill * 1.55 + this.#mood[i]! * 2.6 + late * 3;
      this.#speed[i]! += (wish - this.#speed[i]!) * Math.min(1, dt * 1.4);
      this.at[i]! += this.#speed[i]! * dt;
      if (this.at[i]! >= LENGTH && !this.order.includes(i)) this.order.push(i);
    }
  }
}
