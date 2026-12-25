export interface Label {
  text: string;
  /** Middle of the text on the screen. */
  x: number;
  y: number;
  size: number;
  /** 400..800, default 640. */
  weight?: number;
  color: string;
  halo: string;
  /** Extra room between letters, em. */
  spacing?: number;
  /** Clockwise, radians. */
  angle?: number;
  /** Higher ones get their place first. */
  priority: number;
  /** Text hangs below or beside a badge of this radius; 0 or absent = centred on the point. */
  badge?: number;
  italic?: boolean;
  /** Same text not again within so many pixels. */
  apart?: number;
}

/** Keeps texts from lying on each other: whoever comes first keeps the place. */
export class Shelf {
  readonly #boxes: Array<readonly [number, number, number, number]> = [];

  free(x0: number, y0: number, x1: number, y1: number): boolean {
    return !this.#boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
  }

  take(x0: number, y0: number, x1: number, y1: number): void {
    this.#boxes.push([x0, y0, x1, y1]);
  }
}

const widths = new Map<string, number>();

/** Draws as many labels as fit, most important first. Badges must already be on the shelf. */
export function drawLabels(c: CanvasRenderingContext2D, labels: Label[], shelf: Shelf, width: number, height: number): number {
  const said = new Map<string, Array<readonly [number, number]>>();
  let drawn = 0;
  c.lineJoin = 'round';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  for (const l of labels.sort((a, b) => b.priority - a.priority)) {
    if (l.x < -40 || l.y < -20 || l.x > width + 40 || l.y > height + 20) continue;
    const font = `${l.italic ? 'italic ' : ''}${l.weight ?? 640} ${l.size}px Archivo, system-ui, sans-serif`, spacing = (l.spacing ?? 0) * l.size, key = `${font}|${spacing}|${l.text}`;
    c.font = font;
    c.letterSpacing = `${spacing}px`;
    let w = widths.get(key);
    if (w === undefined) {
      if (widths.size > 6000) widths.clear();
      widths.set(key, (w = c.measureText(l.text).width));
    }
    const near = said.get(l.text);
    if (l.apart && near?.some(([x, y]) => Math.hypot(x - l.x, y - l.y) < l.apart!)) continue;
    const cos = Math.abs(Math.cos(l.angle ?? 0)), sin = Math.abs(Math.sin(l.angle ?? 0)), hw = (w * cos + l.size * sin) / 2 + 3, hh = (w * sin + l.size * cos) / 2 + 2;
    // Beside the badge, then on its other side, then below.
    const spots = l.badge ? [[l.x + l.badge + 3 + w / 2, l.y], [l.x, l.y + l.badge + 2 + l.size / 2], [l.x - l.badge - 3 - w / 2, l.y]] : [[l.x, l.y]];
    const spot = spots.find(([x, y]) => shelf.free(x - hw, y - hh, x + hw, y + hh));
    if (!spot) continue;
    const [x, y] = spot;
    shelf.take(x - hw, y - hh, x + hw, y + hh);
    said.set(l.text, [...(near ?? []), [l.x, l.y]]);
    c.save();
    c.translate(x + spacing / 2, y);
    if (l.angle) c.rotate(l.angle);
    c.strokeStyle = l.halo;
    c.lineWidth = Math.max(2.4, l.size * 0.26);
    c.strokeText(l.text, 0, 0);
    c.fillStyle = l.color;
    c.fillText(l.text, 0, 0);
    c.restore();
    drawn++;
  }
  c.letterSpacing = '0px';
  return drawn;
}
