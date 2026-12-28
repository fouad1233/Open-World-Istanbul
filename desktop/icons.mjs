/** Makes the icon files of Windows (.ico) and the Mac (.icns) from the icon of the web page. Both are envelopes around PNG pictures. */
import { crc32, deflateSync, inflateSync } from 'node:zlib';

/** 8 bit RGB or RGBA without interlace, which is what public/icons holds. Returns RGBA rows. */
export function readPng(file) {
  const width = file.readUInt32BE(16), height = file.readUInt32BE(20), [depth, colour, , , interlace] = file.subarray(24, 29), n = { 2: 3, 6: 4 }[colour];
  if (depth !== 8 || !n || interlace) throw new Error('Only 8 bit RGB(A) without interlace');
  const parts = [];
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(parts)), row = width * n, rgb = new Uint8Array(row * height), rgba = new Uint8Array(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const at = y * row + i, a = i >= n ? rgb[at - n] : 0, b = y ? rgb[at - row] : 0, c = i >= n && y ? rgb[at - row - n] : 0, p = a + b - c;
      const nearest = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      rgb[at] = raw[y * (row + 1) + 1 + i] + [0, a, b, (a + b) >> 1, nearest][filter];
      rgba[y * width * 4 + Math.floor(i / n) * 4 + (i % n)] = rgb[at];
    }
  }
  return { width, height, rgba };
}

export function writePng({ width, height, rgba }) {
  const chunk = (name, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length, 0);
    out.write(name, 4, 'latin1');
    out.set(data, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const head = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 6, 0, 0, 0]), rows = Buffer.alloc((width * 4 + 1) * height);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  for (let y = 0; y < height; y++) rows.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * The square picture as a tile with round corners in a clear sheet of `size` pixels.
 * `share` = side of the tile to side of the sheet, `radius` = corner to side of the tile.
 */
export function tile({ width, rgba }, size, share, radius) {
  const out = new Uint8Array(size * size * 4), side = size * share, edge = (size - side) / 2, scale = width / side, corner = radius * side;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Distance from the edge of the tile, negative inside: half a pixel to each side makes it smooth.
      const dx = Math.abs(x + 0.5 - size / 2) - side / 2 + corner, dy = Math.abs(y + 0.5 - size / 2) - side / 2 + corner;
      const cover = Math.min(1, Math.max(0, 0.5 - Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - Math.min(Math.max(dx, dy), 0) + corner));
      if (!cover) continue;
      const x0 = Math.max(0, (x - edge) * scale), x1 = Math.min(width, (x + 1 - edge) * scale), y0 = Math.max(0, (y - edge) * scale), y1 = Math.min(width, (y + 1 - edge) * scale);
      let weight = 0, r = 0, g = 0, b = 0;
      for (let v = Math.floor(y0); v < y1; v++) {
        for (let u = Math.floor(x0); u < x1; u++) {
          const w = (Math.min(u + 1, x1) - Math.max(u, x0)) * (Math.min(v + 1, y1) - Math.max(v, y0)), at = (v * width + u) * 4;
          weight += w;
          r += w * rgba[at];
          g += w * rgba[at + 1];
          b += w * rgba[at + 2];
        }
      }
      out.set([r / weight, g / weight, b / weight, cover * 255].map(Math.round), (y * size + x) * 4);
    }
  }
  return { width: size, height: size, rgba: out };
}

/** The whole square with slightly round corners, as programs on Windows have it. */
export function ico(picture) {
  const pages = [16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, png: writePng(tile(picture, size, 1, 0.16)) }));
  const head = Buffer.alloc(6 + pages.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pages.length, 4);
  let at = head.length;
  pages.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    // 0 stands for 256.
    head[entry] = head[entry + 1] = size % 256;
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(png.length, entry + 8);
    head.writeUInt32LE(at, entry + 12);
    at += png.length;
  });
  return Buffer.concat([head, ...pages.map((p) => p.png)]);
}

/** Apple's sheet: a tile of 824 in 1024 with corners of 185, so it stands in the Dock like its neighbours. */
export function icns(picture) {
  const parts = Object.entries({ ic11: 32, ic12: 64, ic07: 128, ic13: 256, ic08: 256, ic14: 512, ic09: 512 }).map(([type, size]) => {
    const png = writePng(tile(picture, size, 824 / 1024, 185.4 / 824)), head = Buffer.alloc(8);
    head.write(type, 'latin1');
    head.writeUInt32BE(png.length + 8, 4);
    return Buffer.concat([head, png]);
  });
  const head = Buffer.alloc(8);
  head.write('icns', 'latin1');
  head.writeUInt32BE(8 + parts.reduce((sum, p) => sum + p.length, 0), 4);
  return Buffer.concat([head, ...parts]);
}
