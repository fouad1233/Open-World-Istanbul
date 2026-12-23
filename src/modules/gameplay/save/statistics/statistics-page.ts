import type { GameContext, LocalText, UiService } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { el, say } from '../dom.ts';
import { comparison } from './comparison.ts';
import './statistics-page.css';
import type { Tracker, Way } from './tracker.ts';

const WAYS: ReadonlyArray<{ way: Way; name: LocalText }> = [
  { way: 'walked', name: { tr: 'Yürüyerek', en: 'On foot' } }, { way: 'driven', name: { tr: 'Direksiyonda', en: 'Driving' } },
  { way: 'ridden', name: { tr: 'Yolcu olarak', en: 'As a passenger' } }, { way: 'sailed', name: { tr: 'Teknede', en: 'By boat' } },
  { way: 'flown', name: { tr: 'Havada', en: 'In the air' } }, { way: 'swum', name: { tr: 'Yüzerek', en: 'Swimming' } },
];
const DAY = 86_400_000;

const number = (n: number, digits = 0): LocalText => ({ tr: n.toLocaleString('tr', { maximumFractionDigits: digits }), en: n.toLocaleString('en-GB', { maximumFractionDigits: digits }) });
const unit = (n: LocalText, tr: string, en = tr): LocalText => ({ tr: `${n.tr} ${tr}`, en: `${n.en} ${en}` });

export function distance(metres: number): LocalText {
  return metres < 1000 ? unit(number(Math.round(metres)), 'm') : unit(number(metres / 1000, metres < 100_000 ? 1 : 0), 'km');
}

export function duration(seconds: number): LocalText {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60);
  return h ? { tr: `${h} sa ${m} dk`, en: `${h} h ${m} min` } : { tr: `${m} dk`, en: `${m} min` };
}

/** `Karnen`: how far, what was eaten, what it cost. */
export function statisticsPage(ctx: GameContext, tracker: Tracker): MenuPage {
  return {
    id: 'statistics', order: 60, where: 'pause', title: { tr: 'İstatistikler', en: 'Statistics' },
    open(host) {
      const ui = ctx.services.tryGet('ui');
      if (!ui) return;
      const page = el('div', 'stats', ways(ui, tracker), table(ctx, ui, tracker), facts(ctx, ui, tracker), wallet(ctx, ui));
      host.append(page);
      return () => page.remove();
    },
  };
}

/** A block the keyboard can stop at, so the page scrolls without a mouse. */
function block(name: string, ...children: Array<Node | string>): HTMLElement {
  const b = el('section', `stats-block ${name}`, ...children);
  b.tabIndex = 0;
  return b;
}

function ways(ui: UiService, t: Tracker): HTMLElement {
  const total = WAYS.reduce((sum, { way }) => sum + t[way], 0), longest = Math.max(...WAYS.map(({ way }) => t[way]), 1);
  const bars = el('dl', 'stats-bars');
  for (const { way, name } of [...WAYS].sort((a, b) => t[b.way] - t[a.way])) {
    if (t[way] < 1 && way !== 'walked') continue;
    const bar = el('i');
    bar.style.setProperty('--share', (t[way] / longest).toFixed(4));
    bars.append(el('div', '', say(ui, 'dt', '', name), el('dd', 'stats-track', bar), say(ui, 'dd', 'ui-number', distance(t[way]))));
  }
  return block('stats-ways', el('div', 'stats-total', say(ui, 'h3', 'ui-caps', { tr: 'Toplam yol', en: 'Distance' }), say(ui, 'p', 'stats-big ui-name', distance(total)), say(ui, 'p', 'stats-soft', comparison(total))), bars);
}

function table(ctx: GameContext, ui: UiService, t: Tracker): HTMLElement {
  const inventory = ctx.services.tryGet('inventory');
  const eaten = t.top('item:', 200).filter(({ key }) => ['food', 'drink'].includes(inventory?.items.get(key)?.kind ?? ''));
  const list = el('ul', 'stats-dishes');
  for (const { key, count } of eaten.slice(0, 6)) {
    const picture = el('span', 'stats-dish-icon');
    picture.innerHTML = inventory?.iconSvg?.(key) ?? '';
    list.append(el('li', '', picture, el('b', 'ui-number', `×${number(count)[ctx.settings.get('language')]}`), say(ui, 'span', '', inventory!.items.get(key)!.name)));
  }
  const nothing = say(ui, 'p', 'stats-soft', { tr: 'Daha bir şey yemedin. Martılar bile senden tok.', en: 'You have not eaten yet. Even the gulls are fuller than you.' });
  return block('stats-table', say(ui, 'h3', 'ui-caps', { tr: 'Sofrandan geçenler', en: 'On your table' }), eaten.length ? list : nothing);
}

function facts(ctx: GameContext, ui: UiService, t: Tracker): HTMLElement {
  const districts = ctx.services.tryGet('world')?.districts.size;
  const metric = ctx.settings.get('units') === 'kmh';
  const money = (n: number): LocalText => ({ tr: ui.money(n), en: ui.money(n) });
  const lines: ReadonlyArray<readonly [LocalText, LocalText]> = [
    [{ tr: 'Oynama süresi', en: 'Time played' }, duration(t.playTime)],
    [{ tr: 'Gezdiğin semtler', en: 'Neighbourhoods seen' }, districts ? unit(number(t.districts.size), `/ ${districts}`) : number(t.districts.size)],
    [{ tr: 'Harcadığın para', en: 'Money spent' }, money(t.count('spent'))],
    [{ tr: 'Kazandığın para', en: 'Money earned' }, money(t.count('earned'))],
    [{ tr: 'Biten işler', en: 'Jobs finished' }, number(t.count('missions'))],
    [{ tr: 'En yüksek hız', en: 'Top speed' }, unit(number(t.topSpeed * (metric ? 3.6 : 2.237)), metric ? 'km/sa' : 'mil/sa', metric ? 'km/h' : 'mph')],
    [{ tr: 'Kaza', en: 'Crashes' }, number(t.count('crashes'))],
    [{ tr: 'Hastaneye düştün', en: 'Trips to hospital' }, unit(number(t.count('deaths')), 'kez', 'times')],
    [{ tr: 'Çöp kutusuna attığın', en: 'Litter in bins' }, number(t.count('bin'))],
    [{ tr: 'Yere attığın', en: 'Litter on the street' }, number(t.count('street'))],
  ];
  return block('stats-facts', el('dl', '', ...lines.map(([name, value]) => el('div', '', say(ui, 'dt', '', name), say(ui, 'dd', 'ui-number', value)))));
}

function wallet(ctx: GameContext, ui: UiService): HTMLElement {
  const economy = ctx.services.tryGet('economy'), history = economy?.history ?? [];
  const list = el('ol');
  for (const m of history) {
    const date = new Date(m.at), options: Intl.DateTimeFormatOptions = Date.now() - m.at < DAY ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' };
    const amount = el('b', 'ui-number', `${m.amount > 0 ? '+' : ''}${ui.money(m.amount)}`);
    amount.toggleAttribute('data-in', m.amount > 0);
    const row = el('li', '', say(ui, 'span', '', economy?.reasonText?.(m.reason) ?? { tr: m.reason, en: m.reason }), say(ui, 'time', 'stats-soft', { tr: date.toLocaleString('tr', options), en: date.toLocaleString('en-GB', options) }), amount);
    row.tabIndex = 0;
    list.append(row);
  }
  const head = el('header', '', say(ui, 'h3', 'ui-caps', { tr: 'Cüzdan hareketleri', en: 'Wallet' }), el('b', 'ui-number', economy ? ui.money(economy.money) : ''));
  return el('section', 'stats-block stats-wallet', head, history.length ? list : say(ui, 'p', 'stats-soft', { tr: 'Henüz para girip çıkmadı.', en: 'No money has moved yet.' }));
}
