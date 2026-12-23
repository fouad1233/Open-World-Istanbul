/** Small software renderer: triangles with depth, lines, digits, PNG. Pictures without a browser and without a graphics card. */
import { deflateSync } from 'node:zlib';

/** 3 x 5 pixels, one octal digit per row. */
const ROWS = { 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71111', 8: '75757', 9: '75717' };

export class Canvas {
  constructor(width, height, color = [205, 208, 212]) {
    this.width = width;
    this.height = height;
    this.rgb = new Float32Array(width * height * 3);
    this.depth = new Float32Array(width * height).fill(Infinity);
    for (let i = 0; i < this.rgb.length; i++) this.rgb[i] = color[i % 3];
  }

  blend(x, y, [r, g, b], a = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 3, d = this.rgb;
    d[i] += (r - d[i]) * a;
    d[i + 1] += (g - d[i + 1]) * a;
    d[i + 2] += (b - d[i + 2]) * a;
  }

  /** Corners are [x, y, depth] in pixels; the nearest wins. `keepBack` also draws faces that look away. */
  triangle(a, b, c, color, { alpha = 1, keepBack = false } = {}) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9 || (area > 0 && !keepBack)) return;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(this.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(this.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area, w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const d = u * a[2] + v * b[2] + w * c[2], i = y * this.width + x;
      if (d >= this.depth[i]) continue;
      this.depth[i] = d;
      this.blend(x, y, color, alpha);
    }
  }

  line(x0, y0, x1, y1, color, width = 1) {
    const n = Math.min(4000, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
      for (let dy = 0; dy < width; dy++) for (let dx = 0; dx < width; dx++) this.blend(x + dx, y + dy, color);
    }
  }

  number(value, x, y, color = [0, 0, 0], size = 2) {
    [...String(value)].forEach((ch, k) => [...ROWS[ch]].forEach((row, r) => {
      for (let bit = 0; bit < 3; bit++) if (Number(row) & (4 >> bit)) for (let i = 0; i < size * size; i++) this.blend(Math.round(x) + (k * 4 + bit) * size + (i % size), Math.round(y) + r * size + Math.floor(i / size), color);
    }));
  }

  /** Copies another picture into this one. */
  put(other, x0, y0) {
    for (let y = 0; y < other.height; y++) this.rgb.set(other.rgb.subarray(y * other.width * 3, (y + 1) * other.width * 3), ((y0 + y) * this.width + x0) * 3);
  }

  png() {
    const raw = Buffer.alloc((this.width * 3 + 1) * this.height);
    for (let y = 0, o = 0, i = 0; y < this.height; y++) {
      raw[o++] = 0;
      for (let x = 0; x < this.width * 3; x++) raw[o++] = Math.max(0, Math.min(255, Math.round(this.rgb[i++])));
    }
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.width, 0);
    head.writeUInt32BE(this.height, 4);
    head.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  }
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  let crc = 0xffffffff;
  for (const b of body) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
