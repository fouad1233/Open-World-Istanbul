/**
 * Contact sheets of clips without a browser: eight phases from the side, eight from the front.
 *
 *   node --no-warnings dev/samples/motion-sheet.ts walk,run -o /tmp/sheet.png [--zoom 150] [--phases 8] [--turn 90,0] [--flat]
 *
 * `--flat` puts the directions side by side: many clips on one sheet with `--phases 4`.
 */
import { parseArgs } from 'node:util';
import { bakeClip, CLIPS, createPose, REFERENCE_RIG, sampleClip, type ClipId } from '../../src/kit/person/motion/index.ts';
import { Canvas3 } from './motion-figure.ts';
import { savePng } from './motion-png.ts';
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
savePng(o.out, canvas);
