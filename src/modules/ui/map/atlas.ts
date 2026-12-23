import type { Theme } from './render/palette.ts';
import { PALETTES } from './render/palette.ts';
import type { FromWorker, Questions, StreetLabel, TileRequest, ToWorker } from './render/protocol.ts';
import { levelFor, tileMetres, tilesIn, type MapView, type Rect } from './projection.ts';

interface Sheet { image: ImageBitmap; labels: StreetLabel[]; used: number }

/** About 1 MB each. */
const KEEP = 130;
/** The whole city on 30 tiles: loaded once the big map opens, so a fast move never shows a hole. */
const BASE = 2;

/** Map tiles drawn by the worker, shared by radar and big map; also carries questions about streets and routes. */
export class Atlas {
  readonly world: Rect;
  /** Grows when a tile arrives. */
  version = 0;
  readonly stats = { drawn: 0, ms: 0, ready: 0 };
  #worker: Worker | null;
  readonly #sheets = new Map<string, Sheet>();
  readonly #answers = new Map<number, (output: unknown) => void>();
  readonly #box: Rect = { x0: 0, z0: 0, x1: 0, z1: 0 };
  #asked = '';
  #questions = 0;
  #tick = 0;

  constructor(worker: Worker, world: Rect, start: { base: string; poiTypes: readonly string[]; tiles: readonly string[] }, failed: (message: string) => void) {
    this.#worker = worker;
    this.world = world;
    worker.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
      if (m.type === 'tile') {
        this.#sheets.get(m.key)?.image.close();
        this.#sheets.set(m.key, { image: m.image, labels: m.labels, used: this.#tick });
        this.stats.drawn++;
        this.stats.ms += (m.ms - this.stats.ms) / Math.min(20, this.stats.drawn);
        this.version++;
      } else if (m.type === 'answer') {
        this.#answers.get(m.id)?.(m.output);
        this.#answers.delete(m.id);
      } else if (m.type === 'ready') this.stats.ready = m.ms;
      else failed(m.message);
    };
    worker.onerror = (e) => failed(e.message);
    this.#send({ type: 'open', ...start });
  }

  #send(m: ToWorker): void {
    this.#worker?.postMessage(m);
  }

  ask<K extends keyof Questions>(kind: K, input: Questions[K]['in']): Promise<Questions[K]['out']> {
    const id = ++this.#questions;
    return new Promise((resolve) => {
      this.#answers.set(id, resolve as (output: unknown) => void);
      this.#send({ type: 'ask', id, kind, input });
    });
  }

  /**
   * Paints the ground. The context must be in CSS pixels, already turned for `view.yaw`. Missing tiles are replaced by
   * enlarged ones of a lower level until they arrive. `whole` also asks for the picture of the entire city.
   */
  draw(c: CanvasRenderingContext2D, view: MapView, dpr: number, theme: Theme, whole: boolean): StreetLabel[] {
    this.#tick++;
    const level = levelFor(view.scale / dpr), density = dpr > 1.4 ? 1.55 : 1, box = view.bounds(this.#box), labels: StreetLabel[] = [], missing: TileRequest[] = [];
    const request = (l: number, x: number, y: number): TileRequest => ({ key: `${theme}/${density}/${l}/${x}/${y}`, level: l, x, y, theme, density });
    const margin = whole ? 0 : 40 * view.scale;
    c.fillStyle = PALETTES[theme].beyond;
    c.fillRect(-9999, -9999, 19998, 19998);
    c.imageSmoothingQuality = 'medium';
    for (const id of tilesIn({ x0: box.x0 - margin, z0: box.z0 - margin, x1: box.x1 + margin, z1: box.z1 + margin }, level, this.world)) {
      const r = request(level, id.x, id.y), own = this.#sheets.get(r.key);
      if (own) labels.push(...own.labels);
      else missing.push(r);
      let l = level, x = id.x, y = id.y, sheet = own;
      while (!sheet && l > 0) {
        l--;
        x >>= 1;
        y >>= 1;
        sheet = this.#sheets.get(request(l, x, y).key);
      }
      if (!sheet) continue;
      sheet.used = this.#tick;
      this.#place(c, view, dpr, sheet.image, level, id.x, id.y, level - l);
    }
    if (whole) for (const l of [0, BASE]) for (const id of tilesIn(this.world, l, this.world)) {
      const r = request(l, id.x, id.y), known = this.#sheets.get(r.key);
      if (known) known.used = this.#tick;
      else if (l !== level) missing.push(r);
    }
    else if (missing.length > 6 && level > 1) missing.unshift(...tilesIn(box, level - 2 > 0 ? level - 2 : 0, this.world).map((id) => request(id.level, id.x, id.y)).filter((r) => !this.#sheets.has(r.key)));
    this.#want(missing);
    this.#trim();
    return labels;
  }

  /** `up` = how many levels above the wanted tile the picture was found. */
  #place(c: CanvasRenderingContext2D, view: MapView, dpr: number, image: ImageBitmap, level: number, tx: number, ty: number, up: number): void {
    const size = tileMetres(level), part = 512 >> up, mask = (1 << up) - 1, sx = (tx & mask) * part, sy = (ty & mask) * part;
    const px = (m: number): number => m / view.scale, ox = view.width / 2, oy = view.height * view.anchor;
    let x0 = ox + px(tx * size - view.x), y0 = oy + px(ty * size - view.z), x1 = x0 + px(size), y1 = y0 + px(size);
    if (view.yaw === 0) {
      // Whole device pixels: neighbours meet without a seam.
      [x0, y0, x1, y1] = [x0, y0, x1, y1].map((v) => Math.round(v * dpr) / dpr);
    } else {
      x1 += 0.6;
      y1 += 0.6;
    }
    c.drawImage(image, sx, sy, part, part, x0, y0, x1 - x0, y1 - y0);
  }

  #want(missing: TileRequest[]): void {
    const signature = missing.map((r) => r.key).join();
    if (signature === this.#asked) return;
    this.#asked = signature;
    this.#send({ type: 'want', tiles: missing });
  }

  /** Nothing is missing on the screen. */
  get complete(): boolean {
    return this.#asked === '' && this.stats.ready > 0;
  }

  get size(): number {
    return this.#sheets.size;
  }

  #trim(): void {
    if (this.#sheets.size <= KEEP) return;
    const old = [...this.#sheets].filter(([, s]) => s.used < this.#tick).sort((a, b) => a[1].used - b[1].used).slice(0, this.#sheets.size - KEEP + 10);
    for (const [key, s] of old) {
      s.image.close();
      this.#sheets.delete(key);
    }
  }

  dispose(): void {
    this.#worker?.terminate();
    this.#worker = null;
    for (const s of this.#sheets.values()) s.image.close();
    this.#sheets.clear();
  }
}
