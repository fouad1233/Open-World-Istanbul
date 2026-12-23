import type { LocalText, Point3, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import './helm-panel.css';
import { yawToHeading } from '@core/math/index.ts';

/** What the helm shows. Speeds in m/s, metres, `rotation.y` radians. */
export interface HelmReadout {
  speed: number;
  yaw: number;
  /** Bed below the surface, 0 = unknown. */
  depth: number;
  draft: number;
  lever: number;
  steer: number;
  wind: Readonly<Point3>;
  current: Readonly<Point3>;
  state: HelmState | null;
}

export type HelmState = 'capsized' | 'sinking' | 'flooding' | 'aground' | 'quay' | 'anchor';

const KNOTS = 1.9438;
const STATES: Record<HelmState, LocalText> = {
  capsized: { tr: 'Alabora oldun', en: 'Capsized' },
  sinking: { tr: 'Tekne batıyor', en: 'Going down' },
  flooding: { tr: 'Su alıyoruz', en: 'Taking on water' },
  aground: { tr: 'Karaya oturdun', en: 'Aground' },
  quay: { tr: 'Rıhtıma bağlı', en: 'Moored at the quay' },
  anchor: { tr: 'Demirli', en: 'At anchor' },
};
const GOOD = new Set<HelmState>(['quay', 'anchor']);
const POINTS: LocalText = { tr: 'K KD D GD G GB B KB', en: 'N NE E SE S SW W NW' };
/** Width of one degree on the tape, units of its drawing. */
const DEGREE = 1.1;

const html = `
<div class="helm-tape"><svg viewBox="0 0 24 24"><g></g></svg></div>
<div class="helm-row">
  <div class="helm-cell speed"><b class="ui-number">0</b><span></span></div>
  <svg class="helm-rose" viewBox="-50 -50 100 100">
    <circle class="ring" r="47"/>
    <path class="hull" d="M0-24C9-14 10-4 10 6V20H-10V6C-10-4-9-14 0-24z"/>
    <line class="rudder" y1="20" y2="31"/>
    <path class="flow" d="M0-30V-44M-5-39 0-44 5-39"/>
    <path class="wind" d="M0-44V-30M-5-35 0-30 5-35"/>
  </svg>
  <div class="helm-cell depth"><b class="ui-number">0</b><span></span></div>
</div>
<div class="helm-lever"><i></i></div>
<div class="helm-foot"><span class="wind"><i></i><b></b></span><span class="flow"><i></i><b></b></span></div>
<div class="helm-state" hidden></div>`;

/** Instruments of a boat: heading, knots, depth, wind and current around the hull, engine lever. */
export class HelmPanel {
  readonly #root = document.createElement('div');
  readonly #ui: UiService;
  readonly #undock: Unsubscribe;
  readonly #found = new Map<string, Element>();
  /** Last value written, by what it belongs to: the page is touched only when a number really changes. */
  readonly #shown = new Map<string, string | number>();
  readonly #tape: SVGGElement;

  constructor(ui: UiService) {
    this.#ui = ui;
    this.#root.className = 'helm';
    this.#root.hidden = true;
    this.#root.innerHTML = html;
    this.#tape = this.#get<SVGGElement>('.helm-tape g');
    ui.write(this.#get('.speed span'), { tr: 'knot', en: 'knots' });
    ui.write(this.#get('.depth span'), { tr: 'derinlik, m', en: 'depth, m' });
    this.#undock = ui.dock('bottom-right', this.#root, 15);
  }

  update(r: HelmReadout | null): void {
    this.#root.hidden = r === null;
    if (!r) return;
    const deg = yawToHeading(r.yaw), language = document.documentElement.lang;
    this.#once('tape', language, () => this.#drawTape());
    this.#turn('heading', this.#tape, Math.round(deg * 2) / 2, (v) => `translate(${-v * DEGREE} 0)`);
    this.#text('.speed b', Math.abs(r.speed * KNOTS) < 0.5 ? '0' : String(Math.round(Math.abs(r.speed) * KNOTS)));
    this.#text('.depth b', r.depth <= 0 ? '–' : r.depth < 10 ? r.depth.toFixed(1).replace('.', language === 'tr' ? ',' : '.') : String(Math.round(r.depth)));
    this.#once('shallow', Number(r.depth > 0 && r.depth < r.draft + 1.5), (v) => this.#get('.depth').classList.toggle('warn', v === 1));

    this.#arrow('.helm-rose .wind', '.helm-foot .wind b', r.wind, r.yaw, 'wind');
    this.#arrow('.helm-rose .flow', '.helm-foot .flow b', r.current, r.yaw, 'flow');
    this.#turn('rudder', this.#get('.rudder'), Math.round(-r.steer * 32), (v) => `rotate(${v} 0 20)`);
    const lever = this.#get('.helm-lever i');
    this.#once('lever', Math.round(r.lever * 50), (v) => {
      lever.style.transform = `scaleX(${v < 0 ? v / 100 : v / 50})`;
      lever.classList.toggle('astern', v < 0);
    });
    this.#once('state', r.state ?? '', () => {
      const line = this.#get('.helm-state');
      line.hidden = r.state === null;
      if (!r.state) return;
      line.classList.toggle('bad', !GOOD.has(r.state));
      this.#ui.write(line, STATES[r.state]);
    });
  }

  dispose(): void {
    this.#undock();
  }

  /** Arrow that shows where wind or water goes, seen from the boat, with its strength in knots. */
  #arrow(arrow: string, label: string, v: Readonly<Point3>, yaw: number, key: string): void {
    const knots = Math.hypot(v.x, v.z) * KNOTS, flowing = knots > 0.3;
    const element = this.#get<SVGPathElement>(arrow);
    this.#once(`${key}-on`, Number(flowing), (on) => (element.style.opacity = on ? '1' : '0'));
    // The arrows sit at the rim: wind points inwards from where it comes, water outwards to where it goes.
    if (flowing) this.#turn(key, element, Math.round((Math.atan2(v.x, -v.z) + yaw) * 57.3) + (key === 'wind' ? 180 : 0), (a) => `rotate(${a})`);
    const names: LocalText = key === 'wind' ? { tr: `rüzgâr ${Math.round(knots)}`, en: `wind ${Math.round(knots)}` } : { tr: `akıntı ${knots.toFixed(1).replace('.', ',')}`, en: `current ${knots.toFixed(1)}` };
    this.#text(label, this.#ui.t(names));
  }

  #drawTape(): void {
    const names = this.#ui.t(POINTS).split(' ');
    let out = '';
    for (let d = -90; d < 450; d += 15) {
      const at = d * DEGREE, name = d % 45 === 0 ? names[(((d % 360) + 360) % 360) / 45] : null;
      out += name ? `<text x="${at}" y="13">${name}</text>` : `<line x1="${at}" x2="${at}" y1="6" y2="13"/>`;
    }
    this.#tape.innerHTML = out;
  }

  /** Part of the panel; looked up once. */
  #get<T extends Element = HTMLElement>(selector: string): T {
    let element = this.#found.get(selector);
    if (!element) this.#found.set(selector, (element = this.#root.querySelector(selector)!));
    return element as T;
  }

  #once<T extends string | number>(key: string, value: T, write: (value: T) => void): void {
    if (this.#shown.get(key) === value) return;
    this.#shown.set(key, value);
    write(value);
  }

  #text(selector: string, text: string): void {
    this.#once(selector, text, () => (this.#get(selector).textContent = text));
  }

  #turn(key: string, element: Element, value: number, transform: (value: number) => string): void {
    this.#once(key, value, (v) => element.setAttribute('transform', transform(v)));
  }
}
