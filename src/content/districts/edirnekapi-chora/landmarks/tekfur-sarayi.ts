/** Palace of the Porphyrogenitus (Tekfur Sarayı), late 13th century: three floors of arched windows in striped brick and stone, restored under a low roof. */
import type { LandmarkBuilder, Vec3 } from '@contracts';
import { PlanLine, collideWall, drawWall, masonry, type WallOpening } from '@kit/fortress/index.ts';

const W = 24, D = 12.6, H = 13.5;

export default {
  build(b) {
    const sides: Array<[Vec3, Vec3]> = [
      [[W / 2, 0, -D / 2], [-W / 2, 0, -D / 2]], [[-W / 2, 0, -D / 2], [-W / 2, 0, D / 2]],
      [[-W / 2, 0, D / 2], [W / 2, 0, D / 2]], [[W / 2, 0, D / 2], [W / 2, 0, -D / 2]],
    ];
    sides.forEach((path, i) => {
      const line = new PlanLine(path), openings: WallOpening[] = [];
      const row = (n: number, y: number, w: number, h: number, kind: 'blind' | 'through'): void => {
        for (let k = 0; k < n; k++) openings.push({ s: (line.length * (k + 0.5)) / n, y, w, h, shape: 'round', kind, ring: 0.45 });
      };
      const long = line.length > 18;
      row(long ? 4 : 2, -0.05, 3.2, 3.8, i === 0 ? 'through' : 'blind');
      row(long ? 5 : 3, 5.2, 1.9, 2.8, 'blind');
      row(long ? 7 : 3, 9.3, 1.7, 2.9, 'blind');
      const spec = { line, top: () => H, style: masonry('theodosian'), thickness: 1.2, openings, worn: 0.1, seed: 40 + i };
      drawWall(b, spec);
      collideWall(b, spec);
      // The chequered bands of red and white that the palace is known for.
      if (b.detail) for (const y of [4.4, 8.4, 12.7]) for (let s = 0.4; s < line.length - 0.3; s += 0.55) b.at(line.frame(s, y, 0.04), () => b.mat('limestone', Math.floor(s / 0.55) % 2 ? '#a4533f' : '#e4dac6').box(0.36, 0.36, 0.08));
    });
    b.mat('limestone', '#e0d6c2').box(W + 0.7, 0.45, D + 0.7, { y: H });
    b.mat('limestone', '#a9573d').box(W + 0.3, 2.4, D + 0.3, { y: H + 0.45, taper: [0.55, 0.06] });
  },
} satisfies LandmarkBuilder;
