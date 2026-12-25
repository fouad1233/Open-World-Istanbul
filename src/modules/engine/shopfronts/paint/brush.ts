import { SeededRng } from '@core/math/rng.ts';

type Ctx = OffscreenCanvasRenderingContext2D;

export const PACKS = ['#c8201f', '#e8b20f', '#1c6fb8', '#2f8f45', '#f3efe4', '#e8681c', '#6b2a7a', '#d9447a', '#16494f', '#f5d76a'] as const;

/** Draws in metres, x to the right and y down, with a little light on everything. */
export class Brush {
  readonly c: Ctx;
  readonly width: number;
  readonly height: number;
  readonly #rng: SeededRng;

  constructor(c: Ctx, width: number, height: number, seed: string) {
    this.c = c;
    this.width = width;
    this.height = height;
    this.#rng = new SeededRng(seed);
  }

  r(min = 0, max = 1): number {
    return min + (max - min) * this.#rng.next();
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.#rng.next() * list.length)]!;
  }

  rect(x: number, y: number, w: number, h: number, color: string): this {
    this.c.fillStyle = color;
    this.c.fillRect(x, y, w, h);
    return this;
  }

  /** Rounded body, lit from above left. */
  body(x: number, y: number, w: number, h: number, color: string, radius = 0.01): this {
    const g = this.c.createLinearGradient(x, y, x + w, y);
    this.c.fillStyle = color;
    this.#path(x, y, w, h, radius);
    this.c.fill();
    g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.28, 'rgba(255,255,255,.22)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.38)');
    this.c.fillStyle = g;
    this.c.fill();
    return this;
  }

  #path(x: number, y: number, w: number, h: number, r: number): void {
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  }

  ball(x: number, y: number, rx: number, ry: number, color: string): this {
    const g = this.c.createRadialGradient(x - rx * 0.35, y - ry * 0.45, 0, x, y, Math.max(rx, ry) * 1.05);
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, 0, 0, 7);
    this.c.fillStyle = color;
    this.c.fill();
    g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.35, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
    this.c.fillStyle = g;
    this.c.fill();
    return this;
  }

  shape(points: ReadonlyArray<readonly [number, number]>, color: string): this {
    this.c.beginPath();
    points.forEach(([x, y], i) => (i ? this.c.lineTo(x, y) : this.c.moveTo(x, y)));
    this.c.closePath();
    this.c.fillStyle = color;
    this.c.fill();
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, width: number, color: string): this {
    this.c.beginPath();
    this.c.moveTo(x0, y0);
    this.c.lineTo(x1, y1);
    this.c.lineWidth = width;
    this.c.strokeStyle = color;
    this.c.stroke();
    return this;
  }

  text(text: string, x: number, y: number, size: number, color: string, maxWidth = 9): this {
    // Letters below a pixel are not drawn by the canvas: paint them a hundred times larger.
    this.c.save();
    this.c.translate(x, y);
    this.c.scale(0.01, 0.01);
    this.c.font = `700 ${size * 100}px "Arial Narrow", "Liberation Sans Narrow", Arial, "Liberation Sans", sans-serif`;
    this.c.textAlign = 'center';
    this.c.textBaseline = 'middle';
    this.c.fillStyle = color;
    this.c.fillText(text, 0, 0, maxWidth * 100);
    this.c.restore();
    return this;
  }

  /** Small card with a price. */
  price(x: number, y: number, from: number, to: number, ground = '#fff6d8'): this {
    return this.rect(x - 0.055, y - 0.03, 0.11, 0.06, ground).text(`${Math.round(this.r(from, to) / 5) * 5} ₺`, x, y, 0.045, '#a8101a', 0.1);
  }

  /** Wall of shelves; `fill` puts goods on a board: from, to, level of the board and free height. */
  shelves(top: number, bottom: number, rows: number, wall: string, wood: string, fill: (x0: number, x1: number, y: number, h: number, row: number) => void): this {
    const step = (bottom - top) / rows;
    this.rect(0, top, this.width, bottom - top, wall);
    for (let i = 0; i < rows; i++) {
      const y = top + step * (i + 1), g = this.c.createLinearGradient(0, y - step, 0, y);
      g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.35, 'rgba(0,0,0,.08)');
      this.c.fillStyle = g;
      this.c.fillRect(0, y - step, this.width, step);
      fill(0.03, this.width - 0.03, y - 0.03, step - 0.07, i);
      this.rect(0, y - 0.03, this.width, 0.03, wood).rect(0, y - 0.03, this.width, 0.006, 'rgba(255,255,255,.35)');
    }
    for (let x = 0; x <= this.width + 0.01; x += this.width / 3) this.rect(x - 0.015, top, 0.03, bottom - top, wood);
    return this;
  }

  /** Repeats `draw` side by side until the row is full; it returns the width it used. */
  row(x0: number, x1: number, draw: (x: number) => number): this {
    for (let x = x0, n = 0; x < x1 - 0.02 && n < 200; n++) x += Math.max(0.02, draw(x));
    return this;
  }
}
