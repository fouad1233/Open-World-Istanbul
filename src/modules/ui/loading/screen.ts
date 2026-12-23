import type { LatLon, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import { COAST } from './coast.ts';
import { frameFor, onMap, smoothPath, type MapFrame, type MapPoint } from './route.ts';
import { tipFor } from './tips.ts';

const TIP_SECONDS = 8;
/** Lines that follow the shore outwards, as on old sea charts: widths of nested strokes. */
const WATER_LINES = [150, 112, 80, 52, 28];

const SEAS: ReadonlyArray<{ name: LocalText; at: LatLon }> = [
  { name: { tr: 'Haliç', en: 'Golden Horn' }, at: [41.0347, 28.9401] }, { name: { tr: 'Boğaziçi', en: 'Bosphorus' }, at: [41.0508, 29.0395] }, { name: { tr: 'Marmara Denizi', en: 'Sea of Marmara' }, at: [40.9905, 28.982] },
];

let nextTip = Math.floor(Math.random() * 24);

export interface ScreenOptions {
  way: readonly MapPoint[];
  /** Names at both ends of the way. */
  ends?: readonly [LocalText | null, LocalText | null];
  /** The name of the game instead of a title. */
  title: LocalText | null;
}

/** The picture itself. The map is drawn once; only the way on top of it changes. */
export class LoadingScreen {
  readonly root = document.createElement('div');
  readonly #ui: UiService;
  readonly #unmount: Unsubscribe;
  readonly #line = document.createElement('p');
  readonly #tip = document.createElement('p');
  readonly #percent = document.createElement('span');
  readonly #way: SVGPathElement;
  readonly #boat: SVGGElement;
  readonly #length: number;
  #shown = -1;
  #tipAge = 0;

  constructor(ui: UiService, o: ScreenOptions) {
    this.#ui = ui;
    this.root.className = 'loading ui-hit';
    this.root.setAttribute('role', 'status');
    const f = frameFor(o.way, Math.max(0.4, innerWidth / Math.max(1, innerHeight)));
    const box = `viewBox="${f.x.toFixed(0)} ${f.y.toFixed(0)} ${f.width.toFixed(0)} ${f.height.toFixed(0)}" preserveAspectRatio="xMidYMid slice"`;
    // Strokes keep the same width on the screen whatever part of the map is shown; small screens get slightly thinner ones.
    const px = f.height / (450 + innerHeight * 0.5), d = smoothPath(o.way), first = o.way[0]!, last = o.way.at(-1)!;
    this.root.innerHTML = `
      <svg class="loading-map" ${box} aria-hidden="true">
        ${WATER_LINES.map((w, i) => `<path d="${COAST}" stroke="rgb(120 160 190 / ${(0.2 + i * 0.09).toFixed(2)})" stroke-width="${(w * px).toFixed(1)}"/><path d="${COAST}" stroke="#0b1219" stroke-width="${(w * px - 2.4 * px).toFixed(1)}"/>`).join('')}
        <path class="land" d="${COAST}" stroke-width="${(1.7 * px).toFixed(2)}"/>
      </svg>
      <svg class="loading-way" ${box} aria-hidden="true">
        <path class="plan" d="${d}" stroke-width="${(2.4 * px).toFixed(2)}" stroke-dasharray="${(2 * px).toFixed(1)} ${(9 * px).toFixed(1)}"/>
        <path class="done" d="${d}" stroke-width="${(5 * px).toFixed(2)}"/>
        <circle class="end" cx="${first[0]}" cy="${first[1]}" r="${(5.5 * px).toFixed(1)}" stroke-width="${(3 * px).toFixed(1)}"/><circle class="end" cx="${last[0]}" cy="${last[1]}" r="${(5.5 * px).toFixed(1)}" stroke-width="${(3 * px).toFixed(1)}"/>
        <g class="boat"><circle r="${(19 * px).toFixed(1)}" class="halo"/><circle r="${(8.5 * px).toFixed(1)}"/></g>
      </svg>`;
    this.#way = this.root.querySelector('.done')!;
    this.#boat = this.root.querySelector('.boat')!;
    this.#length = this.#way.getTotalLength();
    this.#way.style.strokeDasharray = `${this.#length}`;

    const words = document.createElement('div');
    words.className = 'loading-words';
    if (o.title) {
      const title = document.createElement('h1');
      title.className = 'loading-title ui-name';
      ui.write(title, o.title);
      words.append(title);
    } else {
      words.insertAdjacentHTML('beforeend', '<h1 class="ui-wordmark" aria-label="Open World İstanbul"><small>Open World</small><b><i>I</i>stanbul</b></h1>');
    }
    this.#tip.className = 'loading-tip';
    this.#line.className = 'loading-line';
    this.#percent.className = 'ui-number';
    const status = document.createElement('div');
    status.className = 'loading-status';
    status.append(this.#percent, this.#line);
    words.append(this.#tip, status);
    this.root.append(words);
    this.#unmount = ui.mount('loading', this.root);
    // Beside the point where there is room for it, above it on a narrow screen.
    const upright = f.width < f.height;
    o.ends?.forEach((name, i) => name && this.#label(name, i ? last : first, f, upright ? 'above' : i ? '' : 'left'));
    for (const sea of SEAS) this.#label(sea.name, onMap(sea.at), f, 'sea');
    this.#nextTip();
    this.progress(0);
  }

  /** Names are HTML over the map, so they use the fonts and sizes of everything else. */
  #label(name: LocalText, [x, y]: MapPoint, f: MapFrame, where: string): void {
    const left = (x - f.x) / f.width, top = (y - f.y) / f.height;
    // A sea name stands centred on its point and needs room on both sides.
    const edge = where === 'sea' && f.width < f.height ? 0.2 : 0.04;
    if (left < edge || left > 1 - edge || top < 0.04 || top > 0.96) return;
    const label = document.createElement('span');
    label.className = `loading-place ui-caps ${where}`;
    this.#ui.write(label, name);
    label.style.left = `${left * 100}%`;
    label.style.top = `${top * 100}%`;
    this.root.append(label);
  }

  #nextTip(): void {
    this.#ui.write(this.#tip, tipFor(nextTip++, this.root.closest<HTMLElement>('[data-device]')?.dataset.device === 'touch'));
    this.#tip.animate([{ opacity: 0 }, { opacity: 1 }], 500);
    this.#tipAge = 0;
  }

  say(line: LocalText): void {
    this.#ui.write(this.#line, line);
  }

  progress(ratio: number): void {
    const now = Math.round(ratio * 500) / 500;
    if (now === this.#shown) return;
    this.#shown = now;
    const p = this.#way.getPointAtLength(this.#length * now);
    this.#way.style.strokeDashoffset = String(this.#length * (1 - now));
    this.#boat.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    const percent = Math.floor(now * 100);
    this.#ui.write(this.#percent, { tr: `%${percent}`, en: `${percent}%` });
  }

  update(dt: number): void {
    if ((this.#tipAge += dt) > TIP_SECONDS) this.#nextTip();
  }

  close(): void {
    this.root.classList.add('leaving');
    setTimeout(this.#unmount, 650);
  }
}
