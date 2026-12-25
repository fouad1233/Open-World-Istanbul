/** A small picture: filled polygons, lines and stroke text on an oversampled RGB buffer, written as PNG. */
import { deflateSync } from 'node:zlib';
import { strokes } from './font.mjs';

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export class Canvas {
  /** `s` = samples per pixel and axis. All positions are in final pixels. */
  constructor(width, height, s = 2) {
    Object.assign(this, { width, height, s, w: width * s, h: height * s });
    this.px = new Uint8Array(this.w * this.h * 3);
  }

  blend(x, y, c, a) {
    const k = (y * this.w + x) * 3, p = this.px;
    p[k] += (c[0] - p[k]) * a;
    p[k + 1] += (c[1] - p[k + 1]) * a;
    p[k + 2] += (c[2] - p[k + 2]) * a;
  }

  /** Even-odd fill of rings of [x, y]: holes are simply further rings. */
  polygon(rings, color, alpha = 1) {
    const { s, w, h } = this, edges = [];
    let top = h, bottom = 0;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x0, y0] = ring[j], [x1, y1] = ring[i];
      if (y0 === y1) continue;
      edges.push(y0 < y1 ? [y0 * s, y1 * s, x0 * s, (x1 - x0) / (y1 - y0)] : [y1 * s, y0 * s, x1 * s, (x0 - x1) / (y0 - y1)]);
      top = Math.min(top, y0 * s, y1 * s);
      bottom = Math.max(bottom, y0 * s, y1 * s);
    }
    for (let y = Math.max(0, Math.ceil(top - 0.5)); y < Math.min(h, bottom); y++) {
      const at = y + 0.5, cross = [];
      for (const e of edges) if (e[0] <= at && e[1] > at) cross.push(e[2] + (at - e[0]) * e[3]);
      cross.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cross.length; i += 2) for (let x = Math.max(0, Math.ceil(cross[i] - 0.5)), end = Math.min(w, cross[i + 1] - 0.5); x < end; x++) this.blend(x, y, color, alpha);
    }
  }

  line(points, width, color, alpha = 1) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], l = Math.hypot(bx - ax, by - ay) || 1, nx = ((ay - by) / l) * width / 2, ny = ((bx - ax) / l) * width / 2, ex = (ny * 0.6), ey = (-nx * 0.6);
      this.polygon([[[ax + nx - ex, ay + ny - ey], [bx + nx + ex, by + ny + ey], [bx - nx + ex, by - ny + ey], [ax - nx - ex, ay - ny - ey]]], color, alpha);
    }
  }

  dot(x, y, r, color, alpha = 1) {
    this.polygon([Array.from({ length: 10 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 5), y + r * Math.sin((i * Math.PI) / 5)])], color, alpha);
  }

  /** Text around (x, y), `size` = height of a capital, `turn` in radians. */
  text(text, x, y, { size = 9, turn = 0, color = [20, 20, 20], halo = [255, 255, 255], weight = 0.17, align = 0.5, raw = false } = {}) {
    const k = size / 6, { lines, width } = strokes(text, raw), c = Math.cos(turn), n = Math.sin(turn);
    const put = lines.map((l) => l.map(([u, v]) => {
      const a = (u - width * align) * k, b = (v - 3) * k;
      return [x + a * c - b * n, y + a * n + b * c];
    }));
    if (halo) for (const l of put) this.line(l, size * weight + size * 0.32, halo, 0.85);
    for (const l of put) this.line(l, Math.max(1, size * weight), color);
  }

  png() {
    const { width, height, s, w, px } = this, raw = Buffer.alloc(height * (width * 3 + 1)), n = s * s;
    for (let y = 0, k = 0; y < height; y++) {
      raw[k++] = 0;
      for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) sum += px[((y * s + j) * w + x * s + i) * 3 + c];
        raw[k++] = sum / n;
      }
    }
    return encode(width, height, raw);
  }
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  let c = 0xffffffff;
  for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, data.length + 8);
  return out;
}

/** 8-bit RGB rows, each with its filter byte 0 in front. */
export function encode(width, height, raw) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
