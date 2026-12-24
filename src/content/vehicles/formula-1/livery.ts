/** Team colours: Ottoman tulips on fin, end plates and nose, start number and invented names. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { ink, lettering } from '@kit/vehicle/index.ts';

const TURQUOISE = 'metal-painted#18a7a8', NUMBER = '26';

/** Smooth petal between two points: `bow` = how far the left and the right edge swing out. */
function petal(from: Vec2, tip: Vec2, left: number, right: number): Vec2[] {
  const [dx, dy] = [tip[0] - from[0], tip[1] - from[1]], n = 6;
  const edge = (bow: number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, k = Math.sin(Math.PI * t ** 0.75) * bow;
    return [from[0] + dx * t - dy * k, from[1] + dy * t + dx * k];
  });
  return [...edge(-right), ...edge(left).reverse().slice(1, -1)];
}

/** Slender tulip as on Iznik tiles, `h` metres tall; stands on y = 0 and looks to −Z. */
export function tulip(b: ModelBuilderApi, h: number, petals: string, heart: string): void {
  const flat = (outline: readonly Vec2[], material: string, lift: number): void => void b.at({ z: -lift, rx: Math.PI / 2 }, (c) => ink(c, material).ao(1).polygon(outline.map(([x, y]): Vec3 => [x * h, 0, -y * h]).reverse()));
  flat([[-0.012, 0], [0.012, 0], [0.012, 0.45], [-0.012, 0.45]], TURQUOISE, 0);
  flat(petal([0, 0.02], [-0.26, 0.46], 0.22, -0.02), TURQUOISE, 0.0005);
  flat(petal([0, 0.02], [0.24, 0.36], -0.02, 0.22), TURQUOISE, 0.0005);
  flat(petal([0, 0.4], [-0.21, 0.98], 0.3, 0.05), petals, 0.001);
  flat(petal([0, 0.4], [0.21, 0.98], 0.05, 0.3), petals, 0.001);
  flat(petal([0, 0.4], [0, 1], 0.15, 0.15), heart, 0.002);
}

/** Draws on a plane that looks sideways, on both sides of the car; `x` = distance from the middle. */
function sides(b: ModelBuilderApi, x: number, y: number, z: number, fn: (b: ModelBuilderApi, side: 1 | -1) => void): void {
  b.mirrorX((c, side) => c.at({ x, y, z, ry: -Math.PI / 2 }, (d) => fn(d, side)));
}

export function livery(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const word = (c: ModelBuilderApi, text: string, h: number, material: string, side: 1 | -1): void => void c.at({ s: [side, 1, 1] }, (d) => lettering(ink(d, material), text, h, { align: 'centre', weight: 0.18 }));
  // A bed of tulips on the fin, growing towards the number.
  for (const [z, y, h] of [[1.36, 0.722, 0.125], [1.5, 0.69, 0.15], [1.65, 0.65, 0.18]] as const) sides(b, 0.0095, y, z, (c) => tulip(c, h, 'white', 'metal-painted#f2b705'));
  sides(b, 0.0095, 0.65, 1.88, (c, side) => word(c, NUMBER, 0.13, 'white', side));
  sides(b, 0.57, 0.645, 2.36, (c) => tulip(c, 0.29, 'white', 'metal-painted#f2b705'));
  // Name on the flank of the side pod.
  b.mirrorX((c, side) => c.at({ x: 0.775, y: 0.44, z: -0.06, ry: -Math.PI / 2 - 0.045, rx: 0 }, (d) => word(d, 'BOĞAZ', 0.1, 'white', side)));
  sides(b, 0.905, 0.12, -2.11, (c, side) => word(c, 'LALE', 0.06, 'white', side));
  b.mirrorX((c) => c.at({ x: 0.742, y: 0.3, z: 0.42, ry: -Math.PI / 2 - 0.2 }, (d) => tulip(d, 0.22, 'white', 'metal-painted#f2b705')));
  // Nose, readable from the front.
  b.at({ y: 0.53, z: -1.78, rx: 1.34 }, (c) => lettering(ink(c, 'white'), NUMBER, 0.13, { align: 'centre', weight: 0.18 }));
}
