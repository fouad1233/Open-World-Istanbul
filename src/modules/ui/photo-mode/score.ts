/** Judges a picture the way a friend with a good eye would. Pure numbers in, points and remarks out. */
import type { LocalText, WeatherId } from '@contracts';

/** A landmark as the lens sees it. Picture coordinates: -1..1, x right, y up; values outside are cut off. */
export interface Subject {
  id: string;
  name: LocalText;
  box: { left: number; right: number; bottom: number; top: number };
  /** Share of it that nothing hides, 0..1. */
  clear: number;
  /** Metres. */
  distance: number;
}

export interface Scene {
  subjects: readonly Subject[];
  /** Radians the camera is tilted sideways. */
  roll: number;
  /** Degrees of the sun over the horizon. */
  sunHeight: number;
  /** Degrees between view and sun on the ground: 0 = into the sun, 180 = the sun behind the photographer. */
  sunSide: number;
  weather: WeatherId;
  /** Metres to the sharp plane and whether the rest is blurred. */
  focus: number;
  blurred: boolean;
  /** The player stands in the picture. */
  portrait: boolean;
}

export interface Verdict {
  /** 0..100. */
  score: number;
  /** 0..5. */
  stars: number;
  /** Landmark the picture is about. */
  main: Subject | null;
  /** Everything that can be recognised, best first. */
  seen: readonly Subject[];
  parts: { subject: number; composition: number; light: number; extra: number };
  remarks: readonly LocalText[];
}

export const LIMITS = { subject: 45, composition: 25, light: 20, extra: 10 } as const;
/** From here on a landmark counts as photographed. */
export const GOOD = 50;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** 1 between b and c, falling to 0 at a and d. */
const plateau = (v: number, a: number, b: number, c: number, d: number): number => (v < b ? clamp01((v - a) / (b - a)) : v > c ? clamp01((d - v) / (d - c)) : 1);

/** Share of the landmark that is inside the picture. */
export function framed({ box: b }: Subject): number {
  const w = Math.min(1, b.right) - Math.max(-1, b.left), h = Math.min(1, b.top) - Math.max(-1, b.bottom);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.max(1e-6, (b.right - b.left) * (b.top - b.bottom));
}

/** Share of the picture it fills along its longer side. */
const size = ({ box: b }: Subject): number => Math.max((b.top - b.bottom) / 2, (b.right - b.left) / 2);

/** 0..1: how much this picture is a picture of it. */
export function weight(s: Subject): number {
  const big = size(s);
  return clamp01(s.clear * 1.15) * framed(s) ** 0.6 * (big < 0.035 ? 0 : plateau(big, 0.02, 0.42, 1.05, 4));
}

export function judge(scene: Scene): Verdict {
  const remarks: LocalText[] = [];
  const say = (tr: string, en: string): void => void remarks.push({ tr, en });
  const seen = scene.subjects.map((s) => ({ s, w: weight(s) })).filter((x) => x.w > 0.06).sort((a, b) => b.w - a.w);
  const main = seen[0]?.s ?? null, best = seen[0]?.w ?? 0;
  const subject = LIMITS.subject * clamp01(best + Math.min(0.2, (seen.length - 1) * 0.05) * best);
  const tilt = Math.abs(scene.roll), level = 1 - clamp01((tilt - 0.02) / 0.2);

  let composition = 5 * level;
  if (main) {
    const { box: b } = main, x = (b.left + b.right) / 2, top = b.top, whole = framed(main);
    // The middle is calm, the thirds are lively; what lies in between looks like a mistake.
    const place = Math.max(1 - Math.abs(x) / 0.14, 1 - Math.abs(Math.abs(x) - 1 / 3) / 0.16);
    const air = plateau(top, -0.2, 0.3, 0.86, 1.02);
    composition += (9 * clamp01(place + 0.25) + 7 * air + 4 * clamp01((whole - 0.6) / 0.35)) * clamp01(main.clear * 1.3 + 0.1);
    if (top > 1) say('Tepesi kadrajın dışında kalmış, biraz geri çekil.', 'The top is cut off, step back a little.');
    else if (whole > 0.95 && size(main) > 0.35) say(`${main.name.tr} kadraja tam oturmuş.`, `${main.name.en} sits perfectly in the frame.`);
    else if (size(main) < 0.16) say('Uzaktan ufacık kalmış, biraz yaklaş.', 'It looks tiny from here, get closer.');
    if (main.clear < 0.55) say('Önünde bir şeyler var, yarısı görünmüyor.', 'Something is in the way, half of it is hidden.');
    if (place > 0.6 && Math.abs(x) > 0.2) say('Üçte bir kuralını bilen birinin işi bu.', 'Somebody knows the rule of thirds.');
  } else say('Tanıdık bir yer göremedim ama manzara manzaradır.', 'Nothing I recognise, but a view is a view.');
  if (tilt > 0.12) say('Ufuk yan yatmış, vapur batıyor sandım.', 'The horizon is so crooked I thought the ferry was sinking.');

  const low = plateau(scene.sunHeight, -7, -1, 9, 24), day = scene.sunHeight > 24, dark = scene.sunHeight < -7;
  const lit = plateau(scene.sunSide, 10, 95, 180, 181);
  let light = low > 0.4 ? 15 + 5 * low : day ? 7 + 9 * lit : dark ? 13 : 12;
  if (scene.weather === 'fog' || scene.weather === 'snow') light = Math.max(light, 16);
  if (scene.weather === 'overcast' || scene.weather === 'rain') light = Math.min(light, 12);
  if (scene.weather === 'storm') light = 14;
  if (scene.weather === 'snow') say('Karlı İstanbul bu, kaçmaz.', 'Istanbul in the snow, never miss it.');
  else if (scene.weather === 'fog') say('Sis yakışmış, eski film gibi.', 'The fog suits it, like an old film.');
  else if (low > 0.4 && scene.sunHeight > -2) say('Altın saati yakalamışsın, bundan iyisi can sağlığı.', 'You caught the golden hour, it does not get better.');
  else if (low > 0.4) say('Mavi saat, ışıklar yeni yanmış. Çok güzel.', 'Blue hour, the lights have just come on. Lovely.');
  else if (dark) say('Gece ışıkları iyi çıkmış.', 'The night lights came out well.');
  else if (day && lit < 0.3) say('Güneşe karşı çekmişsin, önü karanlık kalmış.', 'Shot against the sun, the front is dark.');

  let extra = 0;
  if (scene.portrait) extra += 4;
  if (scene.blurred && main) {
    const sharp = Math.abs(Math.log(Math.max(1, scene.focus) / Math.max(1, main.distance))) < 0.5 || scene.portrait;
    extra += sharp ? 4 : -4;
    if (!sharp) say('Netlik başka yere kaçmış.', 'The focus went somewhere else.');
  }
  if (seen.length > 1) {
    extra += Math.min(6, (seen.length - 1) * 3);
    say(`Tek karede ${seen.length} simge birden!`, `${seen.length} landmarks in a single picture!`);
  }
  extra = Math.min(LIMITS.extra, Math.max(0, extra));
  if (!main) light *= 0.6;
  const score = Math.round(subject + composition + light + extra), stars = score >= 88 ? 5 : score >= 72 ? 4 : score >= GOOD ? 3 : score >= 32 ? 2 : score >= 14 ? 1 : 0;
  return { score, stars, main, seen: seen.map((x) => x.s), parts: { subject: Math.round(subject), composition: Math.round(composition), light: Math.round(light), extra: Math.round(extra) }, remarks: remarks.slice(0, 3) };
}
