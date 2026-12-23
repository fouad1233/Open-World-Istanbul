import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { InteriorScene } from '@contracts/ext/interiors.ts';
import { paintPanorama } from './scenes.ts';

const WINDOWS: Array<[InteriorScene, number, number]> = [['bosphorus', 62, 110], ['strait', 4, 290], ['golden-horn', 70, 215], ['skyline', 270, 170], ['street', 8, 40]];

it.each(WINDOWS)('%s: a skyline over the horizon, the same for the same seed', (scene, height, headingDeg) => {
  const t = performance.now(), a = paintPanorama({ scene, height, headingDeg }, 1)!, b = paintPanorama({ scene, height, headingDeg }, 1)!;
  expect(Buffer.compare(a.far.color, b.far.color)).toBe(0);
  if (process.env.OWI_PAINT) console.log(scene, Math.round(performance.now() - t), 'ms for two paintings');
  const { width, height: h } = a.far.frame, zero = Math.floor(((scene === 'skyline' ? -2 : 0.2) - a.far.frame.bottom) / (a.far.frame.top - a.far.frame.bottom) * a.far.frame.height);
  let covered = 0, lit = 0;
  for (let x = 0; x < width; x++) if (a.far.color[(zero * width + x) * 4 + 3]) covered++;
  for (let i = 0; i < width * h; i++) if (a.far.info[i * 4]! > 100) lit++;
  expect(covered / width).toBeGreaterThan(0.5);
  if (scene !== 'street') expect(lit).toBeGreaterThan(2000);
  // Look at it: OWI_PAINT=<folder> writes the paintings as PPM files.
  const folder = process.env.OWI_PAINT;
  if (folder) for (const [name, s] of [['far', a.far], ['near', a.near]] as const) {
    if (!s) continue;
    const { width: w, height: k } = s.frame, out = Buffer.alloc(w * k * 3);
    for (let y = 0; y < k; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) out[((k - 1 - y) * w + x) * 3 + c] = s.color[(y * w + x) * 4 + 3] ? s.color[(y * w + x) * 4 + c]! : [150, 180, 205][c]!;
    writeFileSync(`${folder}/${scene}-${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${w} ${k} 255\n`), out]));
  }
});

it('a room without windows needs no painting', () => {
  expect(paintPanorama({ scene: 'none', height: 0, headingDeg: 0 }, 1)).toBeNull();
});
