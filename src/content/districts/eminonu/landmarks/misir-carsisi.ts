import type { LandmarkBuilder } from '@contracts';
import { nearCopies, type NearPiece } from '@kit/near/index.ts';
import { Parts } from '@kit/ottoman/index.ts';
import { type ArmOptions, bazaarArm, innerSets, outerSets, SECTION } from './parts/bazaar-arm.ts';
import { crossing, gateBlock } from './parts/bazaar-gate.ts';
import { STALL_GOODS } from './parts/stall-goods.ts';

/** Axes of the two streets, their crossing on the floor (1 m in 20 up from the sea), and where the shops of each arm begin and end. */
const AXIS_X = -34, AXIS_Z = 25.6, CROSS = 4.75, FRONT = -81.4, HEAD = 15.4, FAR = 101.3, TAIL = 13.3, FAR_FLOOR = 7.1, START = 0.7;

const SHORT: ArmOptions = { length: AXIS_Z - SECTION.core - FRONT - HEAD, bays: 14, gates: [[7, 1]], corner: 1 };
const LONG: ArmOptions = { length: FAR - TAIL - AXIS_X - SECTION.core, bays: 19, gates: [[9, -1]], corner: 1, cornerFirst: true, shift: 3 };

/** Fine goods of the outer stalls and of the shops inside of an arm that starts at (x, y, z), climbs by `rise` and runs to +Z (`turn` 0) or +X (`turn` π/2), in pieces of about 12 m per side. */
function stalls(arm: ArmOptions, [x, y, z]: readonly [number, number, number], rise: number, turn: number): NearPiece[] {
  const cos = Math.cos(turn), sin = Math.sin(turn), pieces: NearPiece[] = [], parts = Math.round(arm.length / 12);
  // The arm is tilted as a whole, walls and shelves with it.
  const angle = Math.atan(rise / arm.length), level = Math.cos(angle), climb = Math.sin(angle), up = [-climb * sin, level, -climb * cos] as const;
  const at = (px: number, pz: number): [number, number] => [x + px * cos + pz * sin, z - px * sin + pz * cos];
  // Shops inside are not seen from the pavement, stalls outside not from the vaulted street.
  const across = (px: number, pz: number): number => Math.abs((px - x) * cos - (pz - z) * sin);
  for (const [all, line, inside] of [[outerSets(arm), SECTION.outside, false], [innerSets(arm), SECTION.street, true]] as const) for (const side of [1, -1]) for (let i = 0; i < parts; i++) {
    const from = (i / parts) * arm.length, to = ((i + 1) / parts) * arm.length, [x0, z0] = at(side * line, from), [x1, z1] = at(side * line, to);
    pieces.push({
      x0, z0, x1, z1, seen: (px, pz) => across(px, pz) < 9 === inside, y: y + (rise * (from + to)) / 2 / arm.length,
      spots: () => all.filter((s) => s.x * side > 0 && s.z >= from && s.z < to).map((s) => { const [wx, wz] = at(s.x, s.z * level); return { kind: s.kind, x: wx, y: y + climb * s.z, z: wz, ry: s.ry + turn, up }; }),
    });
  }
  return pieces;
}

/**
 * Spice Bazaar, Mısır Çarşısı (Kâzım Ağa and Mustafa Ağa, 1664): two vaulted streets of about 85 and 115 m in the shape of an L, 6 gates, domed heads at both ends.
 * All of it can be walked. Origin: 34 m beside the axis of the short arm (nothing stands there); −Z = main gate towards the New Mosque, +X = long arm.
 * y = 0 is the pavement at the main gate; both floors climb with the street outside. Plan from the outline of the map; heights estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts(), short = SHORT.length, long = LONG.length;
    parts.at(b, { x: AXIS_X, z: FRONT }, () => gateBlock(b, parts, { width: 31, depth: HEAD, rise: START, domes: [3, 2], anchor: 'gate.main' }));
    parts.at(b, { x: FAR, y: FAR_FLOOR, z: AXIS_Z, ry: -Math.PI / 2 }, () => gateBlock(b, parts, { width: 29, depth: TAIL, domes: [3, 2], anchor: 'gate.far' }));
    parts.at(b, { x: AXIS_X, y: CROSS, z: AXIS_Z }, () => crossing(b, parts, SECTION.street, SECTION.core, SECTION.outside));
    // Inner corner of the L, where the small shops of both arms meet.
    b.mat('plaster-worn', '#d8c9a8').box(4.8, 7.2, 4.8, { x: -23.9, y: 2.6, z: 15.5, skip: 'b' }).mat('lead').box(5, 0.15, 5, { x: -23.9, y: 9.8, z: 15.5, skip: 'b' }).collideBox(4.8, 6, 4.8, { x: -23.9, y: 3, z: 15.5 });
    parts.flush(b, b.lod ? 2 : 1);
    // The arms are tilted as a whole, so each collects its own parts.
    b.at({ x: AXIS_X, y: START, z: FRONT + HEAD }, () => void b.at({ rx: -Math.atan((CROSS - START) / short) }, () => {
      const own = new Parts();
      bazaarArm(b, own, SHORT);
      own.flush(b, b.lod ? 0 : 3);
    }));
    b.at({ x: AXIS_X + SECTION.core, y: CROSS, z: AXIS_Z, ry: Math.PI / 2 }, () => void b.at({ rx: -Math.atan((FAR_FLOOR - CROSS) / long) }, () => {
      const own = new Parts();
      bazaarArm(b, own, LONG);
      own.flush(b, b.lod ? 0 : 3);
    }));
    for (let i = 0; i < 6; i++) b.anchor(`queue.${i + 1}`, [AXIS_X + (i % 2 ? 2.2 : -2.2), START + 0.4 + i * 0.55, FRONT + HEAD + 8 + i * 12], i % 2 ? -Math.PI / 2 : Math.PI / 2);
    b.anchor('photo.1', [AXIS_X, 0, FRONT - 14], Math.PI);
  },
  live(ctx, site) {
    return nearCopies(ctx, site, 'spice-bazaar', STALL_GOODS, [
      ...stalls(SHORT, [AXIS_X, START, FRONT + HEAD], CROSS - START, 0),
      ...stalls(LONG, [AXIS_X + SECTION.core, CROSS, AXIS_Z], FAR_FLOOR - CROSS, Math.PI / 2),
    ]);
  },
} satisfies LandmarkBuilder;
