/** Writes one segment of talk radio. Pure: the same scene and dice give the same words. */
import type { LocalText, Rng } from '@contracts';
import type { RadioScene } from '@contracts/ext/radio-scene.ts';
import { ADVERTS, CALLERS, HEADLINES, HOURS, SKIES, TRAFFIC, type Band } from './pool.ts';

export const SEGMENTS = ['headlines', 'traffic', 'weather', 'callers'] as const;
export type SegmentId = (typeof SEGMENTS)[number];

export interface Segment {
  title: string;
  artist: string;
  lines: Array<{ at: number; text: LocalText }>;
}

export const bandOf = (hour: number): Band => (hour < 6 || hour >= 22 ? 'night' : hour < 10 ? 'morning' : hour < 16 ? 'day' : hour < 20 ? 'rush' : 'evening');

/** `08.40`, the way a Turkish announcer's script writes it; to five minutes. */
export function clock(hour: number): string {
  const all = (Math.floor((hour * 60) / 5) * 5) % 1440;
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${two(Math.floor(all / 60))}.${two(all % 60)}`;
}

const HEADS: Record<SegmentId, { title: string; artist: string }> = {
  headlines: { title: 'Gündem 34', artist: 'Nevin Tokgöz' },
  traffic: { title: 'Yol Durumu', artist: 'Cengiz Kavşak' },
  weather: { title: 'Hava Raporu', artist: 'Poyraz Hanım' },
  callers: { title: 'Hat Sizde', artist: 'Nevin Tokgöz' },
};

/** `n` different entries in random order. */
function some<T>(rng: Rng, list: readonly T[], n: number): T[] {
  const left = [...list];
  return Array.from({ length: Math.min(n, left.length) }, () => left.splice(rng.int(0, left.length - 1), 1)[0]!);
}

const both = (name: string, text: LocalText): LocalText => ({ tr: `${name}: ${text.tr}`, en: `${name}: ${text.en}` });

function opening(id: SegmentId, scene: RadioScene | null): LocalText {
  const tr = scene ? `Saat ${clock(scene.hour)}. ` : '';
  const en = scene ? `It is ${clock(scene.hour)}. ` : '';
  const rest: Record<SegmentId, LocalText> = {
    headlines: { tr: 'Burası Haber 34, ben Nevin Tokgöz. Önce başlıklar.', en: 'This is Haber 34, I am Nevin Tokgöz. The headlines first.' },
    traffic: { tr: 'Yol durumu için sözü Cengiz Kavşak’a veriyorum. Cengiz, neredesin?', en: 'Over to Cengiz Kavşak for the traffic. Cengiz, where are you?' },
    weather: { tr: 'Hava raporu Poyraz Hanım’dan. Buyurun.', en: 'The weather with Poyraz Hanım. Go ahead.' },
    callers: { tr: 'Hatlar açık. İstanbul konuşuyor, biz dinliyoruz.', en: 'The lines are open. İstanbul talks, we listen.' },
  };
  return { tr: tr + rest[id].tr, en: en + rest[id].en };
}

function body(id: SegmentId, scene: RadioScene | null, rng: Rng, n: number): LocalText[] {
  const band = bandOf(scene?.hour ?? 13);
  if (id === 'headlines') {
    const news = some(rng, HEADLINES, n - 1);
    news.splice(Math.ceil(news.length / 2), 0, rng.pick(ADVERTS));
    return news;
  }
  if (id === 'traffic') return [...some(rng, TRAFFIC[band], n - 2), ...some(rng, TRAFFIC.any, 2)].map((t) => both('Cengiz', t));
  if (id === 'weather') {
    const sky = SKIES[scene?.weather ?? 'few-clouds'];
    return [...some(rng, sky, Math.min(sky.length, n - 1)), HOURS[band], ...some(rng, SKIES.any, n)].slice(0, n).map((t) => both('Poyraz Hanım', t));
  }
  return some(rng, CALLERS, Math.ceil(n / 2)).flatMap(([question, answer]) => [question, both('Nevin', answer)]).slice(0, n);
}

/** Lines spread over `seconds` of music: one every ten seconds or so, none in the last six. */
export function segment(id: SegmentId, scene: RadioScene | null, rng: Rng, seconds: number): Segment {
  const count = Math.max(2, Math.floor((seconds - 8) / 10));
  const texts = [opening(id, scene), ...body(id, scene, rng, count - 1)];
  const step = (seconds - 8) / texts.length;
  return { ...HEADS[id], lines: texts.map((text, i) => ({ at: 1.2 + i * step, text })) };
}
