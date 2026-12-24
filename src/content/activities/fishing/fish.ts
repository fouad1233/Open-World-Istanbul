import type { LocalText, Rng } from '@contracts';

export type Water = 'golden-horn' | 'bosphorus' | 'marmara';
export type Bait = 'feathers' | 'mussel' | 'shrimp' | 'bread' | 'lure';

export interface Fish {
  id: string;
  name: LocalText;
  /** Months 1..12 with good catches; outside of them it is rare, not gone. */
  season: readonly [from: number, to: number];
  water: Partial<Record<Water, number>>;
  bait: Partial<Record<Bait, number>>;
  /** Centimetres; `keep` = smaller ones go back. */
  size: readonly [min: number, max: number];
  keep: number;
  /** Grams of a fish of 30 cm; weight grows with the cube of the length. */
  grams30: number;
  /** Lira per kilogram. */
  price: number;
  /** 0..1: how hard it pulls and how wild it is. */
  pull: number;
  /** Bites better in the dark. */
  night?: number;
  color: readonly [back: string, belly: string];
  shape: 'slim' | 'deep' | 'flat' | 'needle' | 'spiny';
  about: LocalText;
}

/** What really swims between the Black Sea and the Marmara, with its seasons. */
export const FISH: readonly Fish[] = [
  { id: 'istavrit', name: { tr: 'İstavrit', en: 'Horse mackerel' }, season: [1, 12], water: { bosphorus: 10, 'golden-horn': 9, marmara: 8 }, bait: { feathers: 10, shrimp: 3, mussel: 2 }, size: [10, 24], keep: 13, grams30: 240, price: 180, pull: 0.15, color: ['#5d7f8d', '#e9eef0'], shape: 'slim', about: { tr: 'Köprünün ekmeği. Kovalar onunla dolar.', en: 'The bread of the bridge; it fills the buckets.' } },
  { id: 'hamsi', name: { tr: 'Hamsi', en: 'Anchovy' }, season: [11, 2], water: { bosphorus: 4, marmara: 2 }, bait: { feathers: 6 }, size: [8, 15], keep: 9, grams30: 190, price: 150, pull: 0.08, color: ['#30566f', '#dfe8ee'], shape: 'slim', about: { tr: 'Karadeniz’den iner, kar yağınca yağlanır.', en: 'Comes down from the Black Sea and is best after the first snow.' } },
  { id: 'sardalya', name: { tr: 'Sardalya', en: 'Sardine' }, season: [6, 9], water: { marmara: 6, bosphorus: 2 }, bait: { feathers: 6, bread: 1 }, size: [10, 20], keep: 11, grams30: 230, price: 160, pull: 0.1, color: ['#3f7288', '#e6edf0'], shape: 'slim', about: { tr: 'Asma yaprağına sar, mangala at.', en: 'Wrap it in a vine leaf and put it on the coals.' } },
  { id: 'izmarit', name: { tr: 'İzmarit', en: 'Picarel' }, season: [1, 12], water: { bosphorus: 5, 'golden-horn': 4, marmara: 4 }, bait: { mussel: 7, shrimp: 6, bread: 2 }, size: [10, 21], keep: 11, grams30: 330, price: 120, pull: 0.12, color: ['#8f8a6a', '#ece8d8'], shape: 'deep', about: { tr: 'Küçük ama kavgacı. Yavru sahibi kediler bayılır.', en: 'Small but quarrelsome. Cats adore it.' } },
  { id: 'zargana', name: { tr: 'Zargana', en: 'Garfish' }, season: [9, 12], water: { bosphorus: 5, marmara: 3 }, bait: { shrimp: 5, lure: 5, feathers: 1 }, size: [25, 55], keep: 28, grams30: 30, price: 300, pull: 0.3, color: ['#2f7f78', '#e5f2ee'], shape: 'needle', about: { tr: 'Gagası uzun, kılçığı yeşil. Korkma, öyle olur.', en: 'A long beak and green bones. Don’t worry, that is normal.' } },
  { id: 'mezgit', name: { tr: 'Mezgit', en: 'Whiting' }, season: [10, 4], water: { bosphorus: 5, marmara: 3 }, bait: { mussel: 6, shrimp: 5 }, size: [12, 32], keep: 13, grams30: 220, price: 260, pull: 0.15, color: ['#9a8f78', '#f0ece2'], shape: 'slim', about: { tr: 'Hastaya, bebeğe, gönlü kırığa iyi gelir.', en: 'Good for the sick, for babies and for broken hearts.' } },
  { id: 'barbunya', name: { tr: 'Barbunya', en: 'Red mullet' }, season: [5, 10], water: { marmara: 4, bosphorus: 2 }, bait: { shrimp: 6, mussel: 3 }, size: [11, 26], keep: 13, grams30: 380, price: 700, pull: 0.18, color: ['#c8553d', '#f2c6b0'], shape: 'slim', about: { tr: 'Bıyıklı kırmızı. Rakı sofrasının kıymetlisi.', en: 'Red with a beard; the darling of long dinners.' } },
  { id: 'lufer', name: { tr: 'Lüfer', en: 'Bluefish' }, season: [9, 12], water: { bosphorus: 5, 'golden-horn': 1.5, marmara: 1.5 }, bait: { lure: 9, feathers: 0.6 }, size: [20, 45], keep: 24, grams30: 290, price: 900, pull: 0.72, night: 1.6, color: ['#48707f', '#dfe7ea'], shape: 'slim', about: { tr: 'Boğaz’ın efendisi. Misinayı dişler, ipi gevşetme.', en: 'The lord of the Bosphorus. It bites through lines; keep yours tight.' } },
  { id: 'palamut', name: { tr: 'Palamut', en: 'Bonito' }, season: [9, 11], water: { bosphorus: 6, marmara: 2 }, bait: { feathers: 2.5, lure: 5 }, size: [25, 48], keep: 27, grams30: 340, price: 320, pull: 0.62, color: ['#2f5169', '#dbe3e8'], shape: 'slim', about: { tr: 'Eylülde akın akın geçer; sırtı çizgili.', en: 'Rushes through in September, with stripes on its back.' } },
  { id: 'torik', name: { tr: 'Torik', en: 'Large bonito' }, season: [11, 1], water: { bosphorus: 0.8 }, bait: { lure: 5 }, size: [50, 68], keep: 50, grams30: 330, price: 450, pull: 0.95, color: ['#24425a', '#d5dde2'], shape: 'slim', about: { tr: 'Palamutun ağabeyi. Lakerda bundan olur.', en: 'The bonito’s big brother; lakerda is made of it.' } },
  { id: 'kefal', name: { tr: 'Kefal', en: 'Grey mullet' }, season: [4, 11], water: { 'golden-horn': 7, bosphorus: 3, marmara: 3 }, bait: { bread: 10 }, size: [20, 55], keep: 20, grams30: 290, price: 140, pull: 0.42, color: ['#6a7478', '#e3e5e2'], shape: 'slim', about: { tr: 'Ekmeğe gelir. Halk arasında adı “iskele tavuğu”.', en: 'Comes for bread; people call it the chicken of the pier.' } },
  { id: 'levrek', name: { tr: 'Levrek', en: 'Sea bass' }, season: [10, 3], water: { bosphorus: 1.6, 'golden-horn': 1.4, marmara: 2 }, bait: { shrimp: 5, lure: 4 }, size: [22, 70], keep: 25, grams30: 280, price: 750, pull: 0.7, night: 1.5, color: ['#6b7f86', '#eef1ef'], shape: 'deep', about: { tr: 'Karanlıkta, akıntının kıyısında bekler.', en: 'Waits in the dark at the edge of the current.' } },
  { id: 'kalkan', name: { tr: 'Kalkan', en: 'Turbot' }, season: [3, 5], water: { bosphorus: 0.5, marmara: 0.3 }, bait: { mussel: 2, shrimp: 2 }, size: [38, 75], keep: 45, grams30: 480, price: 1600, pull: 0.85, color: ['#7a6547', '#efe7d8'], shape: 'flat', about: { tr: 'Üstü düğmeli, fiyatı kravatlı.', en: 'Buttons on its back, a tie on its price.' } },
  { id: 'iskorpit', name: { tr: 'İskorpit', en: 'Scorpionfish' }, season: [1, 12], water: { bosphorus: 1.4, marmara: 2 }, bait: { mussel: 3, shrimp: 4 }, size: [12, 30], keep: 14, grams30: 480, price: 420, pull: 0.25, color: ['#a1543a', '#e4c3a4'], shape: 'spiny', about: { tr: 'Dikeni zehirli, çorbası şifalı. Elinle tutma!', en: 'Poisonous spines, healing soup. Don’t grab it!' } },
];

export function inSeason(fish: Fish, month: number): boolean {
  const [from, to] = fish.season;
  return from <= to ? month >= from && month <= to : month >= from || month <= to;
}

export function waterAt(lat: number, lon: number): Water {
  // West of the mouth between Sarayburnu and Karaköy, and south of Sarayburnu and Harem.
  if (lat > 41.0145 && lat < 41.07 && lon < 28.9785) return 'golden-horn';
  return lat < 41.008 ? 'marmara' : 'bosphorus';
}

/** How likely each fish is; relative numbers. */
export function chances(at: { month: number; water: Water; bait: Bait; night: number }): Array<{ fish: Fish; weight: number }> {
  return FISH.map((fish) => ({ fish, weight: (fish.water[at.water] ?? 0) * (fish.bait[at.bait] ?? 0) * (inSeason(fish, at.month) ? 1 : 0.06) * (1 + at.night * ((fish.night ?? 1) - 1)) })).filter((c) => c.weight > 0);
}

export interface Catch { fish: Fish; cm: number; grams: number }

export function draw(rng: Rng, at: Parameters<typeof chances>[0]): Catch | null {
  const list = chances(at);
  let left = rng.next() * list.reduce((n, c) => n + c.weight, 0);
  for (const { fish, weight } of list) {
    if ((left -= weight) > 0) continue;
    // Big ones are rare.
    const k = rng.next() ** 1.9, cm = Math.round((fish.size[0] + (fish.size[1] - fish.size[0]) * k) * 10) / 10;
    return { fish, cm, grams: Math.max(5, Math.round(fish.grams30 * (cm / 30) ** 3)) };
  }
  return null;
}

export function value({ fish, grams }: Catch): number {
  return Math.max(2, Math.round((fish.price * grams) / 1000));
}
