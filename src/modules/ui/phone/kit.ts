/** What every app gets: the game, the services of the phone and a handful of small screen parts. */
import type { GameContext, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import type { PhoneApp, PhoneService } from '@contracts/ext/phone.ts';
import type { Cab } from './cab.ts';
import type { Errands } from './errands.ts';
import { icon, type IconName } from './icons.ts';
import type { Inbox } from './inbox.ts';
import type { Rumours } from './rumours.ts';

export interface Kit {
  readonly ctx: GameContext;
  readonly ui: UiService;
  readonly phone: PhoneService;
  readonly inbox: Inbox;
  readonly cab: Cab;
  readonly errands: Errands;
  readonly rumours: Rumours;
  /** Small things that are saved: high score, wallpaper. */
  readonly store: Record<string, number>;
  /** Puts the phone away, opens the city map and comes back with the marked place, null = nothing marked. */
  pickOnMap(): Promise<{ x: number; z: number } | null>;
}

/** Default export of a file in `apps/`. */
export type AppMaker = (kit: Kit) => PhoneApp;

export const text = (tr: string, en: string): LocalText => ({ tr, en });

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, name = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...children);
  return e;
}

export function say<K extends keyof HTMLElementTagNameMap>(ui: UiService, tag: K, name: string, words: LocalText): HTMLElementTagNameMap[K] {
  const e = el(tag, name);
  ui.write(e, words);
  return e;
}

export function button(ui: UiService, name: string, words: LocalText, press: () => void, sign?: IconName): HTMLButtonElement {
  const b = el('button', `pn-button ${name}`);
  b.type = 'button';
  if (sign) b.append(icon(sign));
  b.append(say(ui, 'span', '', words));
  b.addEventListener('click', press);
  return b;
}

/** A line of a list: sign or colour, two lines of text, something at the end. */
export function row(ui: UiService, o: { sign?: Node; title: LocalText; line?: LocalText; end?: Node | string; press?: () => void }): HTMLElement {
  const words = el('span', 'pn-row-words', say(ui, 'b', '', o.title));
  if (o.line) words.append(say(ui, 'small', '', o.line));
  const e = el(o.press ? 'button' : 'div', 'pn-row', ...(o.sign ? [o.sign] : []), words, ...(o.end !== undefined ? [el('span', 'pn-row-end', o.end)] : []));
  if (o.press) e.addEventListener('click', o.press);
  return e;
}

/** Runs now and every so many seconds until the app closes. */
export function every(seconds: number, run: () => void): Unsubscribe {
  run();
  const id = setInterval(run, seconds * 1000);
  return () => clearInterval(id);
}

export function clock(hours: number): string {
  const m = Math.floor((((hours % 24) + 24) % 24) * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}

export function metres(m: number): string {
  return m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0).replace('.', ',')} km`;
}
