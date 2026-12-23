/** Flying buttresses: fins that run from the rear corners of the roof down to the tail and leave the upright rear window between them. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Panels } from '@kit/vehicle/index.ts';

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** `from` = z on the roof edge where the fin leaves it, `to` = z where it melts into the deck. */
export function buttresses(b: ModelBuilderApi, p: Panels, from: number, to: number): void {
  if (b.lod === 2) return;
  const { glass, deck, shape: s } = p.car, n = b.lod === 0 ? 14 : 5, roofEnd = s.cabin.roofEnd - 0.05;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= n; i++) {
    const z = mix(from, to, i / n), t = Math.max(0, (z - roofEnd) / (to - roofEnd));
    // The first rows lie under the skin, so that the fin grows out of the pillar.
    const grow = Math.min(1, i / 3);
    // Along the roof the ridge follows its edge, behind it falls in one hollow line to the tail.
    const top = glass.rim(glass.side(Math.min(z, roofEnd), 9)[0]), foot = glass.at(glass.side(Math.min(z, roofEnd), 0)[0], 0);
    const xFoot = mix(foot[0] - 0.012 + 0.024 * grow, s.width / 2 - 0.19, t), xTop = mix(top[0] - 0.01 + 0.025 * grow, s.width / 2 - 0.25, t), low = deck.height(xFoot, z) - 0.02;
    const y = mix(top[1] - 0.012 + 0.018 * grow, deck.height(xTop, to) + 0.004, 1 - (1 - t) ** 1.45), thick = mix(0.085, 0.05, t), h = Math.max(0.01, y - low);
    rows.push([[xFoot, low, z], [mix(xFoot, xTop, 0.3) + 0.02 * grow, low + h * 0.36, z], [mix(xFoot, xTop, 0.7) + 0.022 * grow, low + h * 0.76, z], [xTop + 0.004, y - 0.008, z], [xTop - 0.02, y, z], [xTop - thick, y - 0.012, z], [xTop - thick - 0.03, Math.min(y - 0.014, deck.height(xTop - thick, z) - 0.02), z]]);
  }
  const m = rows[0]!.length, idx: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) {
    const q = i * m + k;
    idx.push(q, q + 1, q + m, q + 1, q + m + 1, q + m);
  }
  b.mirrorX((c) => c.mat('paint').ao(1).mesh(rows.flat(2), idx));
}
