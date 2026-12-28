import type { LocalText } from '@contracts';
import type { Row } from './readings.ts';

export type Device = 'phone' | 'tablet' | 'computer';
/**
 * `slowed` = the pictures became fewer, `eased` = the game drew less in time and the pace held, `weak` = too slow from the beginning,
 * `short` = stopped before anything could be told.
 */
export type Verdict = 'steady' | 'slowed' | 'eased' | 'weak' | 'short';

export interface Story {
  verdict: Verdict;
  /** Minute in which it began, counted from 1. */
  minute: number;
  sentences: LocalText[];
}

const OWNER: Record<Device, LocalText> = { phone: { tr: 'Telefonun', en: 'Your phone' }, tablet: { tr: 'Tabletin', en: 'Your tablet' }, computer: { tr: 'Bilgisayarın', en: 'Your computer' } };
/** Rows in a row that must agree: a single slow one is a crowd or a new quarter. */
const AGREE = 3;
/** Per cent. Streets differ by a fifth in what a pixel costs, so less proves nothing. */
const HOTTER = 25;

const mean = (rows: readonly Row[], of: (r: Row) => number): number => rows.reduce((sum, r) => sum + of(r), 0) / Math.max(1, rows.length);
const area = (r: Row): number => r.pixels[0] * r.pixels[1];

/** Three plain sentences about a ride of `planned` seconds. `exact` = the card has a clock of its own. */
export function tell(rows: readonly Row[], planned: number, device: Device, exact: boolean): Story {
  const seconds = rows.at(-1)?.at ?? 0, minutes = Math.max(1, Math.round(seconds / 60)), tr = OWNER[device].tr, en = OWNER[device].en;
  // The first moments load the streets; the first quarter shows the device while it is still cool.
  const cool = rows.filter((r) => r.at > planned * 0.04 && r.at <= planned * 0.25), later = rows.filter((r) => r.at > planned * 0.25);
  if (cool.length < AGREE || later.length < AGREE) {
    return { verdict: 'short', minute: 0, sentences: [
      { tr: 'Test çok kısa sürdü, ısınma hakkında bir şey söylemek zor.', en: 'The test was too short to say anything about heat.' },
      { tr: 'Cihazın ne zaman yavaşladığını görmek için en az beş dakika sürmesi iyi olur.', en: 'Let it run for at least five minutes to see when the device slows down.' },
      { tr: 'Ayarlar sayfasından istediğin zaman yeniden başlatabilirsin.', en: 'You can start it again from the settings at any time.' },
    ] };
  }
  const start = mean(cool, (r) => r.fps), end = mean(later.slice(-AGREE), (r) => r.fps), target = cool[cool.length - 1]!.target;
  const since = (wrong: (r: Row) => boolean): number => {
    const i = later.findIndex((_, k) => k + AGREE <= later.length && later.slice(k, k + AGREE).every(wrong));
    return i < 0 ? 0 : Math.floor(((later[i - 1] ?? cool.at(-1))?.at ?? 0) / 60) + 1;
  };
  const eased = since((r) => r.target < target * 0.95 || area(r) < mean(cool, area) * 0.93), slowed = since((r) => r.fps < Math.min(start, r.target) * 0.9);
  const verdict: Verdict = start < target * 0.85 ? 'weak' : slowed ? 'slowed' : eased ? 'eased' : 'steady', minute = verdict === 'slowed' ? slowed : verdict === 'eased' ? eased : 0;
  const first: Record<Exclude<Verdict, 'short'>, LocalText> = {
    steady: { tr: `${tr} ${minutes} dakika boyunca hiç yavaşlamadı.`, en: `${en} did not slow down in ${minutes} minutes.` },
    slowed: { tr: `${tr} ${minute}. dakikada yavaşlamaya başladı.`, en: `${en} began to slow down in minute ${minute}.` },
    eased: { tr: `${tr} ${minute}. dakikada zorlandı; oyun yükünü biraz azalttı ve akıcı kaldı.`, en: `${en} struggled in minute ${minute}; the game drew a little less and stayed smooth.` },
    weak: { tr: `${tr} bu ayarlarda baştan beri zorlanıyor.`, en: `${en} struggles with these settings from the start.` },
  };
  return { verdict, minute, sentences: [first[verdict], pace(start, end, target), rest(rows, cool, later.filter((r) => r.at > seconds * 0.75), exact)] };
}

function pace(start: number, end: number, target: number): LocalText {
  const [a, b, t] = [start, end, target].map(Math.round) as [number, number, number];
  if (Math.abs(a - b) <= 1) return { tr: `Baştan sona saniyede ortalama ${b} kare çizdi; hedef ${t} kareydi.`, en: `It drew ${b} pictures a second from start to end; the goal was ${t}.` };
  return { tr: `Saniyede ortalama ${a} kareyle başladı, ${b} kareyle bitirdi; hedef ${t} kareydi.`, en: `It started with ${a} pictures a second and ended with ${b}; the goal was ${t}.` };
}

/** What tells most: the card slower at the same work, then the battery, then how much rest the card had. */
function rest(rows: readonly Row[], cool: readonly Row[], end: readonly Row[], exact: boolean): LocalText {
  const first = rows[0]!, last = rows.at(-1)!, before = mean(cool, (r) => r.card), after = mean(end, (r) => r.card);
  if (exact && before > 0) {
    const longer = Math.round((after / mean(end, area) / (before / mean(cool, area)) - 1) * 100);
    if (longer >= HOTTER) return { tr: `Ekran kartı aynı iş için yüzde ${longer} daha uzun çalıştı; bu, ısındığına işaret eder.`, en: `The graphics card needed ${longer}% longer for the same work, a sign of heat.` };
  }
  const used = first.battery !== undefined && last.battery !== undefined && !last.charging ? Math.round(first.battery - last.battery) : 0;
  if (used >= 1) return { tr: `Bu sürede pilin yüzde ${used} azaldı.`, en: `It used ${used}% of the battery.` };
  if (exact && before > 0) {
    const idle = Math.round(Math.max(0, 1 - (mean(rows, (r) => r.card) * last.fps) / 1000) * 100);
    return { tr: `Ekran kartının zamanının yüzde ${idle} kadarı boş geçti.`, en: `The graphics card rested about ${idle}% of the time.` };
  }
  return { tr: `Şehri ${last.pixels[0]} × ${last.pixels[1]} noktayla çizdi.`, en: `It drew the city with ${last.pixels[0]} × ${last.pixels[1]} pixels.` };
}
