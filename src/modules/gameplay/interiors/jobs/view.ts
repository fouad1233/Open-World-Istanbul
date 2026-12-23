import { defineJob } from '@core/jobs/index.ts';
import { paintPanorama } from '../view/scenes.ts';

export default defineJob<'interiors/view'>(({ view, seed }) => {
  const p = paintPanorama(view, seed);
  if (!p) return { output: null, transfer: [] };
  // Plain data: a class does not survive the way out of the worker.
  const plain = (s: { frame: typeof p.far.frame; color: Uint8Array; info: Uint8Array }) => ({ frame: s.frame, color: s.color, info: s.info });
  const output = { ...p, far: plain(p.far), near: p.near && plain(p.near) };
  return { output, transfer: [p.far, p.near].flatMap((s) => (s ? [s.color.buffer as ArrayBuffer, s.info.buffer as ArrayBuffer] : [])) };
});
