/**
 * Contact sheets of clips without a browser: eight phases from the side, eight from the front.
 *
 *   node --no-warnings dev/samples/motion-sheet.ts walk,run -o /tmp/sheet.png [--zoom 150] [--phases 8] [--turn 90,0] [--flat]
 *
 * `--flat` puts the directions side by side: many clips on one sheet with `--phases 4`.
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { deflateSync } from 'node:zlib';
import { bakeClip, CLIPS, createPose, REFERENCE_RIG, sampleClip, type ClipId } from '../../src/kit/person/motion/index.ts';
import { Canvas3 } from './motion-figure.ts';
import { SCENERY } from './motion-scenery.ts';

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  out: { type: 'string', short: 'o', default: 'shots/motion.png' }, zoom: { type: 'string', default: '130' }, phases: { type: 'string', default: '8' },
  turn: { type: 'string', default: '90,0' }, from: { type: 'string', default: '0' }, to: { type: 'string', default: '1' }, wide: { type: 'string', default: '1.35' }, tall: { type: 'string', default: '2.1' }, flat: { type: 'boolean', default: false },
} });
const ids = (positionals[0] ?? 'walk').split(',') as ClipId[], zoom = Number(o.zoom), n = Number(o.phases), turns = o.turn.split(',').map(Number);
const cw = Math.round(zoom * Number(o.wide)), ch = Math.round(zoom * Number(o.tall)), a = Number(o.from), b = Number(o.to);
const perClip = o.flat ? 1 : turns.length;
const canvas = new Canvas3(cw * n * (o.flat ? turns.length : 1), ch * perClip * ids.length), pose = createPose();
canvas.clear();
ids.forEach((id, row) => {
  const def = CLIPS[id], clip = bakeClip(id, def, REFERENCE_RIG);
  turns.forEach((turn, r) => {
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / (def.loop ? n : n - 1);
      sampleClip(pose, clip, u);
      const view = { x: cw * (i + 0.5 + (o.flat ? r * n : 0)), y: ch * (row * perClip + (o.flat ? 0 : r) + 1) - zoom * 0.18, zoom, turn };
      canvas.ground(view);
      for (const [p, q, radius, color] of SCENERY[id]?.(u, pose) ?? []) canvas.stick(view, p, q, radius, radius, color ?? [120, 130, 110]);
      canvas.figure(view, pose);
    }
  });
});
writeFileSync(o.out, png(canvas.width, canvas.height, canvas.pixels));
console.log(o.out, `${canvas.width}x${canvas.height}`);

function png(width: number, height: number, rgba: Uint8ClampedArray): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) raw[y * (width * 3 + 1) + 1 + x * 3 + c] = rgba[(y * width + x) * 4 + c]!;
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function crc(data: Buffer): number {
  let c = ~0;
  for (const byte of data) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
