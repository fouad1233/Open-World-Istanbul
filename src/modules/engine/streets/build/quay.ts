/** The wall where the city ends at the sea: stone or concrete, dark and green where the water reaches, with a coping that hangs over a little. */
import { hash2 } from '@core/math/index.ts';
import { type Skin, skin, type SolidWriter, type V3 } from './buffers.ts';
import type { Plan } from './plan.ts';
import { groundPath } from './sweep.ts';

/** Below the sea bed in front of every wall. */
const FOOT = -2.6;
/** Top of the algae. */
const WET = 0.32;
const FACE = 0.06, OVERHANG = 0.15, BACK = -0.42, THICK = 0.24, PROUD = 0.045;
interface Look { wall: Skin; wet: Skin; coping: Skin }
const LOOKS: readonly Look[] = [
  { wall: skin('ashlar-rough', '#a19a8b'), wet: skin('ashlar-rough', '#5c6050'), coping: skin('granite', '#aba69b') },
  { wall: skin('concrete', '#a5a198'), wet: skin('concrete', '#5f6357'), coping: skin('concrete', '#b6b2a8') },
  { wall: skin('limestone', '#a89f8c'), wet: skin('limestone', '#5a5f4f'), coping: skin('granite', '#a29d93') },
];
/** Metres of coast with the same masonry. */
const STRETCH = 190;

export function buildQuay(plan: Plan, walls: readonly Float32Array[], solid: SolidWriter): void {
  const { tile, relief } = plan;
  for (const line of walls) {
    const path = groundPath(line, relief, 0.05), at = (i: number, right: number, y: number): V3 => [path.x[i]! + path.side[i * 2]! * right, y, path.z[i]! + path.side[i * 2 + 1]! * right];
    for (let i = 0; i + 1 < path.x.length; i++) {
      const j = i + 1, a = Math.max(path.y[i]!, 0.7), b = Math.max(path.y[j]!, 0.7), s = path.s[i]!;
      const look = LOOKS[Math.floor(hash2(Math.floor((tile.x + path.x[i]!) / STRETCH), Math.floor((tile.z + path.z[i]!) / STRETCH), 98) * LOOKS.length)]!;
      const band = (right: number, low: [number, number], high: [number, number], s1: Skin, ao = 255): void => solid.quad(at(i, right, low[0]), at(j, right, low[1]), at(j, right, high[1]), at(i, right, high[0]), s1, s, low[0], ao);
      const under: [number, number] = [a + PROUD - THICK, b + PROUD - THICK], top: [number, number] = [a + PROUD, b + PROUD];
      band(FACE, [FOOT, FOOT], [WET, WET], look.wet, 235);
      band(FACE, [WET, WET], under, look.wall);
      solid.quad(at(i, FACE, under[0]), at(j, FACE, under[1]), at(j, OVERHANG, under[1]), at(i, OVERHANG, under[0]), look.wall, s, 0, 120);
      band(OVERHANG, under, top, look.coping);
      solid.quad(at(i, OVERHANG, top[0]), at(j, OVERHANG, top[1]), at(j, BACK, top[1]), at(i, BACK, top[0]), look.coping, s);
      solid.quad(at(j, BACK, b - 0.1), at(i, BACK, a - 0.1), at(i, BACK, top[0]), at(j, BACK, top[1]), look.coping, -s);
    }
  }
}
