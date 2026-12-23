import type { LocalText, UiService, Unsubscribe } from '@contracts';
import type { FlightReadout } from '@contracts/ext/flight.ts';
import '@contracts/ext/ui.ts';
import './cockpit-panel.css';

/** Measuring units of the display: metric, or those of the English-speaking pilot. */
export type Units = 'kmh' | 'mph';

export interface CockpitReadout extends Readonly<FlightReadout> {
  kind: 'plane' | 'helicopter';
  /** Has wheels that fold in. */
  retractable: boolean;
  /** 0..1 shaking that announces the stall. */
  buffet: number;
  engineFailed: boolean;
}

type Alarm = 'stall' | 'engine' | 'slow' | 'gear';

const ALARMS: Record<Alarm, LocalText> = {
  stall: { tr: 'Perdövites! Burnu indir', en: 'Stall! Nose down' },
  slow: { tr: 'Hız düşük', en: 'Low speed' },
  engine: { tr: 'Motor durdu', en: 'Engine out' },
  gear: { tr: 'Tekerler kapalı', en: 'Gear is up' },
};
const POINTS: LocalText = { tr: 'K KD D GD G GB B KB', en: 'N NE E SE S SW W NW' };
/** Width of one degree on the tape, and height of one degree of pitch, units of their drawings. */
const DEGREE = 1.1;
const PITCH = 1.25;

const ladder = [-60, -50, -40, -30, -20, -10, -5, 5, 10, 20, 30, 40, 50, 60].map((d) => {
  const w = d % 10 === 0 ? 13 : 6;
  return `<line x1="${-w}" x2="${w}" y1="${-d * PITCH}" y2="${-d * PITCH}"/>`;
}).join('');
const marks = [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60].map((a) => `<line y1="-47" y2="${a % 30 === 0 ? -40 : -43}" transform="rotate(${a})"/>`).join('');

const html = `
<div class="cockpit-tape"><svg viewBox="0 0 24 24"><g></g></svg></div>
<div class="cockpit-row">
  <div class="cockpit-cell speed"><b class="ui-number">0</b><span></span></div>
  <svg class="cockpit-horizon" viewBox="-50 -50 100 100">
    <defs><clipPath id="cockpit-glass"><circle r="47"/></clipPath></defs>
    <g clip-path="url(#cockpit-glass)"><g class="roll"><g class="pitch">
      <rect class="sky" x="-80" y="-200" width="160" height="200"/><rect class="ground" x="-80" width="160" height="200"/>
      <line class="line" x1="-80" x2="80"/><g class="ladder">${ladder}</g>
    </g><path class="pointer" d="M0-39-4-32H4z"/></g></g>
    <g class="marks">${marks}<path d="M0-40-3.5-47H3.5z"/></g>
    <path class="wings" d="M-30 0H-12L-7 6M30 0H12L7 6"/><circle class="nose" r="1.8"/>
    <circle class="ring" r="47"/>
  </svg>
  <div class="cockpit-cell height"><b class="ui-number">0</b><span></span></div>
</div>
<div class="cockpit-lever"><i></i></div>
<div class="cockpit-foot"><span class="climb"><i></i><b></b></span><span class="above"></span><span class="flaps"><i></i><i></i><i></i></span><span class="gear"></span></div>
<div class="cockpit-alarm" hidden></div>`;

/** Instruments of an aircraft: heading, artificial horizon, speed, height, climb, engine lever, flaps, wheels, warnings. */
export class CockpitPanel {
  readonly #root = document.createElement('div');
  readonly #ui: UiService;
  readonly #undock: Unsubscribe;
  readonly #found = new Map<string, Element>();
  /** Last value written, by what it belongs to: the page is touched only when a number really changes. */
  readonly #shown = new Map<string, string | number>();

  constructor(ui: UiService) {
    this.#ui = ui;
    this.#root.className = 'cockpit';
    this.#root.hidden = true;
    this.#root.innerHTML = html;
    ui.write(this.#get('.gear'), { tr: 'TEKER', en: 'GEAR' });
    this.#undock = ui.dock('bottom-right', this.#root, 15);
  }

  update(r: CockpitReadout | null, units: Units): void {
    this.#root.hidden = r === null;
    if (!r) return;
    const metric = units === 'kmh', language = document.documentElement.lang;
    this.#once('tape', language, () => this.#drawTape());
    this.#once('units', units, () => {
      this.#ui.write(this.#get('.speed span'), metric ? { tr: 'km/sa', en: 'km/h' } : { tr: 'mil/sa', en: 'mph' });
      this.#ui.write(this.#get('.height span'), metric ? { tr: 'irtifa, m', en: 'altitude, m' } : { tr: 'irtifa, ft', en: 'altitude, ft' });
    });
    this.#once('kind', r.kind, (kind) => (this.#get('.flaps').hidden = kind !== 'plane'));
    this.#once('retractable', Number(r.retractable), (v) => (this.#get('.gear').hidden = v === 0));

    const feet = metric ? 1 : 3.2808;
    this.#turn('heading', '.cockpit-tape g', Math.round(r.heading * 2) / 2, (v) => `translate(${-v * DEGREE} 0)`);
    this.#turn('roll', '.roll', Math.round(r.roll * 114.6) / 2, (v) => `rotate(${-v})`);
    this.#turn('pitch', '.pitch', Math.round(r.pitch * 57.3 * PITCH * 4) / 4, (v) => `translate(0 ${v})`);
    this.#text('.speed b', String(Math.round(r.airspeed * (metric ? 3.6 : 2.2369))));
    this.#once('height', Math.max(0, Math.round(r.altitude * feet)), (v) => (this.#get('.height b').textContent = this.#number(v)));
    this.#once('climb', Math.round(r.climb * feet * 10) / 10, (v) => (this.#get('.climb b').textContent = `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1).replace('.', language === 'tr' ? ',' : '.')} ${metric ? 'm/s' : 'ft/s'}`));
    this.#once('climbing', Math.abs(r.climb) < 0.3 ? 0 : Math.sign(r.climb), (v) => (this.#get('.climb i').style.rotate = v === 0 ? '90deg' : v > 0 ? '0deg' : '180deg'));
    // Exact near the ground, where it matters for a landing.
    const above = Math.max(0, r.aboveGround * feet), step = above < 30 ? 1 : above < 300 ? 10 : 50;
    this.#once(`above-${language}`, Math.round(above / step) * step, (v) => (this.#get('.above').textContent = this.#ui.t({ tr: `yerden ${this.#number(v)}`, en: `${this.#number(v)} above` })));
    this.#once('lever', Math.round(r.throttle * 50), (v) => (this.#get('.cockpit-lever i').style.transform = `scaleX(${v / 50})`));
    this.#once('flaps', r.flaps, (v) => this.#get('.flaps').querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('on', i < v)));
    this.#once('gear', Number(r.gearDown), (v) => this.#get('.gear').classList.toggle('on', v === 1));

    this.#once('alarm', alarmOf(r) ?? '', (alarm) => {
      const line = this.#get('.cockpit-alarm');
      line.hidden = alarm === '';
      if (alarm === '') return;
      line.classList.toggle('bad', alarm !== 'slow');
      this.#ui.write(line, ALARMS[alarm]);
    });
  }

  dispose(): void {
    this.#undock();
  }

  #number(value: number): string {
    return value.toLocaleString(document.documentElement.lang || 'tr');
  }

  #drawTape(): void {
    const names = this.#ui.t(POINTS).split(' ');
    let out = '';
    for (let d = -90; d < 450; d += 15) {
      const at = d * DEGREE, name = d % 45 === 0 ? names[(((d % 360) + 360) % 360) / 45] : null;
      out += name ? `<text x="${at}" y="13">${name}</text>` : `<line x1="${at}" x2="${at}" y1="6" y2="13"/>`;
    }
    this.#get('.cockpit-tape g').innerHTML = out;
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

  #turn(key: string, selector: string, value: number, transform: (value: number) => string): void {
    this.#once(key, value, (v) => this.#get(selector).setAttribute('transform', transform(v)));
  }
}

function alarmOf(r: CockpitReadout): Alarm | null {
  if (r.engineFailed) return 'engine';
  if (r.stalled) return 'stall';
  if (r.kind !== 'plane') return null;
  if (r.buffet > 0.15) return 'slow';
  return r.retractable && !r.gearDown && r.aboveGround < 60 && r.climb < -1 ? 'gear' : null;
}
