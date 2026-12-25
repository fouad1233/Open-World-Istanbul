/** Borders around the picture. The viewfinder and the saved file are painted by the same function, so they never differ. */
import type { LocalText } from '@contracts';

export interface FrameText {
  /** `Galata Kulesi`. */
  title: string;
  /** `Galata, Beyoğlu · 18:42`. */
  line: string;
}

export interface Frame {
  id: string;
  name: LocalText;
  /** Width : height the picture is cut to, absent = the whole screen. */
  ratio?: number;
  paint(g: CanvasRenderingContext2D, w: number, h: number, text: FrameText): void;
}

const FONT = "'Archivo', system-ui, sans-serif";
const PAPER = '#f3ecdc', INK = '#1b2028';

/** Fills everything outside the opening. */
function border(g: CanvasRenderingContext2D, w: number, h: number, left: number, top: number, right: number, bottom: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.rect(0, 0, w, h);
  g.rect(left, h - bottom, w - left - right, -(h - top - bottom));
  g.fill('evenodd');
}

function fit(g: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, width: number): number {
  g.font = font(size);
  const wide = g.measureText(text).width;
  const s = wide > width ? (size * width) / wide : size;
  g.font = font(s);
  return s;
}

/** Small line in the corner: where and when. */
function stamp(g: CanvasRenderingContext2D, w: number, h: number, { title, line }: FrameText, bottom = 0): void {
  const u = Math.min(w, h) / 100;
  g.save();
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgb(6 10 14 / .8)';
  g.shadowBlur = u * 1.2;
  g.fillStyle = '#f7f1e6';
  g.font = `700 ${u * 2.9}px ${FONT}`;
  g.fillText(title, w - u * 3.4, h - bottom - u * 6.4);
  g.font = `500 ${u * 2.1}px ${FONT}`;
  g.fillText(line, w - u * 3.4, h - bottom - u * 3.3);
  g.restore();
}

export const FRAMES: readonly Frame[] = [
  { id: 'none', name: { tr: 'Çerçevesiz', en: 'No frame' }, paint: stamp },
  {
    id: 'instant', name: { tr: 'Şipşak', en: 'Instant' }, ratio: 0.86,
    paint(g, w, h, { title, line }) {
      const u = w / 100;
      border(g, w, h, 6 * u, 6 * u, 6 * u, 22 * u, '#f8f6f0');
      g.strokeStyle = 'rgb(20 24 30 / .18)';
      g.lineWidth = Math.max(1, u * 0.25);
      g.strokeRect(6 * u, 6 * u, w - 12 * u, h - 28 * u);
      g.fillStyle = INK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fit(g, title, (s) => `italic 640 ${s}px ${FONT}`, 6.4 * u, 86 * u);
      g.fillText(title, w / 2, h - 13.4 * u);
      g.fillStyle = 'rgb(27 32 40 / .6)';
      g.font = `500 ${3 * u}px ${FONT}`;
      g.fillText(line, w / 2, h - 6.2 * u);
    },
  },
  {
    id: 'postcard', name: { tr: 'Kartpostal', en: 'Postcard' }, ratio: 1.5,
    paint(g, w, h, { title, line }) {
      const u = h / 100, m = 5 * u;
      border(g, w, h, m, m, m, m, PAPER);
      // A thin red line, as printers of the fifties liked it.
      g.strokeStyle = '#a8322a';
      g.lineWidth = u * 0.45;
      g.strokeRect(m - 1.6 * u, m - 1.6 * u, w - 2 * m + 3.2 * u, h - 2 * m + 3.2 * u);
      g.save();
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.lineJoin = 'round';
      const size = fit(g, title, (s) => `800 ${s}px ${FONT}`, 11 * u, w * 0.62);
      g.strokeStyle = PAPER;
      g.lineWidth = size * 0.2;
      g.strokeText(title, m + 4 * u, h - m - 8.5 * u);
      g.fillStyle = '#a8322a';
      g.fillText(title, m + 4 * u, h - m - 8.5 * u);
      g.font = `650 ${3.1 * u}px ${FONT}`;
      const text = `İstanbul Hatırası · ${line}`, wide = g.measureText(text).width;
      g.fillStyle = PAPER;
      g.fillRect(m + 4 * u, h - m - 6.3 * u, wide + 2.6 * u, 4.6 * u);
      g.fillStyle = INK;
      g.fillText(text, m + 5.3 * u, h - m - 2.95 * u);
      g.restore();
    },
  },
  {
    id: 'film', name: { tr: 'Film şeridi', en: 'Film strip' }, ratio: 1.5,
    paint(g, w, h, { title, line }) {
      const u = h / 100, band = 9 * u;
      border(g, w, h, 0, band, 0, band, '#14110e');
      const holes = 16, step = w / holes;
      g.fillStyle = '#e9e2d2';
      for (const y of [band * 0.3, h - band * 0.72]) for (let i = 0; i < holes; i++) {
        g.beginPath();
        g.roundRect((i + 0.29) * step, y, step * 0.42, band * 0.42, u * 0.8);
        g.fill();
      }
      stamp(g, w, h, { title, line }, band);
    },
  },
  {
    id: 'cinema', name: { tr: 'Sinema', en: 'Cinema' }, ratio: 2.39,
    paint: (g, w, h, text) => stamp(g, w, h, text),
  },
  { id: 'square', name: { tr: 'Kare', en: 'Square' }, ratio: 1, paint: stamp },
];

/** The largest box of this shape in the middle of the screen. */
export function crop(width: number, height: number, ratio?: number): { x: number; y: number; w: number; h: number } {
  if (!ratio) return { x: 0, y: 0, w: width, h: height };
  const w = Math.min(width, height * ratio), h = w / ratio;
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w: Math.round(w), h: Math.round(h) };
}
