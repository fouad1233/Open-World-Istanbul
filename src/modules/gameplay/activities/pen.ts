import type { LocalText } from '@contracts';
import type { ActivityFrame } from '@contracts/ext/activities.ts';

export const FONT = "'Archivo', system-ui, 'Segoe UI', Roboto, sans-serif";

/** The picture of one frame with the few shapes every activity needs. */
export class Pen implements ActivityFrame {
  w = 0;
  h = 0;
  t = 0;
  dt = 0;
  readonly free = { x: 0, y: 0, w: 0, h: 0 };
  readonly g: CanvasRenderingContext2D;
  readonly #say: (text: LocalText) => string;

  constructor(g: CanvasRenderingContext2D, say: (text: LocalText) => string) {
    this.g = g;
    this.#say = say;
  }

  text(text: LocalText | string, x: number, y: number, opts: { size?: number; color?: string; align?: 'left' | 'center' | 'right'; weight?: number; max?: number } = {}): void {
    const { g } = this, { size = 16, color = '#f7f1e6', align = 'center', weight = 600, max } = opts;
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    const words = typeof text === 'string' ? text : this.#say(text);
    if (!max) return g.fillText(words, x, y);
    const lines: string[] = [];
    let line = '';
    for (const word of words.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (line && g.measureText(longer).width > max) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    lines.push(line);
    for (const [i, l] of lines.entries()) g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.32);
  }

  plate(x: number, y: number, w: number, h: number, color = 'rgb(12 18 25 / .84)', radius = 8): void {
    const { g } = this;
    g.beginPath();
    g.roundRect(x, y, w, h, radius);
    g.fillStyle = color;
    g.fill();
  }

  gauge(x: number, y: number, w: number, h: number, value: number, opts: { color?: string; good?: readonly [number, number]; needle?: boolean } = {}): void {
    const { g } = this, v = Math.max(0, Math.min(1, value)), { color = '#ec6aa8', good, needle } = opts;
    this.plate(x - 3, y - 3, w + 6, h + 6, 'rgb(12 18 25 / .84)', h / 2 + 3);
    this.plate(x, y, w, h, 'rgb(247 241 230 / .14)', h / 2);
    if (good) this.plate(x + good[0] * w, y, (good[1] - good[0]) * w, h, '#7bd389', h / 3);
    if (!needle) {
      if (v > 0.01) this.plate(x, y, Math.max(h, v * w), h, color, h / 2);
      return;
    }
    g.fillStyle = '#f7f1e6';
    g.beginPath();
    g.roundRect(x + v * w - 2.5, y - 6, 5, h + 12, 2.5);
    g.fill();
  }
}
