import type { BuildingPlan, WallRun } from '@kit/facade/index.ts';
import { STYLES } from '@kit/facade/index.ts';
import { roll } from '@kit/facade/dice.ts';
import { TEXTURE_IDS } from '@kit/materials/table.ts';
import { EDGE } from '@kit/world/index.ts';
import { Numbers } from './soup.ts';

/** Numbers per piece of wall: six vec4 attributes `w0` to `w5` of one instance. */
export const WALL_STRIDE = 24;

/** Bits of the flags in `w3.z`, above style (4 bits) and surface (6 bits). */
export const WALL_FLAG = { bands: 1, quoins: 2, party: 4, parapet: 8, frame: 16, clad: 32, sheltered: 64 } as const;

const SURFACE = new Map(TEXTURE_IDS.map((id, i) => [id, i]));
const BRICK = SURFACE.get('brick-red')!, WORN = SURFACE.get('plaster-worn')!;

/**
 * w0 = both ends, w1 = bottom, top, floor level, start in the bay grid, w2 = bay width, floor height, ground floor height,
 * floors, w3 = bays of upper floors, of the ground floor, style + surface + flags, random number, w4 = terrain at both ends of
 * the grid, length of the grid, eaves (all from floor level), w5 = colours of wall, trim and joinery, wear.
 */
export function writeWall(out: Numbers<Float32Array>, plan: BuildingPlan, run: WallRun): void {
  const { spec } = plan, party = (run.flags & EDGE.party) !== 0 && run.role !== 'cheek', o = out.room(WALL_STRIDE), d = out.data;
  // Blind walls are rarely finished: raw brick between concrete, or plaster nobody repaints.
  const plain = party && !['timber', 'yali', 'glass-tower', 'mall', 'industrial'].includes(spec.style), raw = plain && roll(spec.seed, 80) < 0.3;
  const surface = raw ? BRICK : plain && spec.wear > 0.55 && roll(spec.seed, 82) < 0.5 ? WORN : SURFACE.get(spec.surface)!;
  const clad = !party && run.role === 'whole' && roll(spec.seed, 81) < 0.4 && ['apartment', 'estate', 'informal', 'school'].includes(spec.style) || (run.role === 'ground' && !party && spec.style !== 'timber');
  const flags = (spec.bands && !party ? WALL_FLAG.bands : 0) | (spec.quoins && !party && run.role !== 'cheek' ? WALL_FLAG.quoins : 0) | (party ? WALL_FLAG.party : 0) | (spec.parapet > 0 ? WALL_FLAG.parapet : 0)
    | (raw ? WALL_FLAG.frame : 0) | (clad ? WALL_FLAG.clad : 0) | (run.role === 'ground' && spec.recess > 0 ? WALL_FLAG.sheltered : 0);
  d[o] = run.ax; d[o + 1] = run.az; d[o + 2] = run.bx; d[o + 3] = run.bz;
  d[o + 4] = run.y0; d[o + 5] = run.y1; d[o + 6] = run.level; d[o + 7] = run.u0;
  d[o + 8] = raw ? Math.min(4, run.length) : run.bayW; d[o + 9] = spec.floorH; d[o + 10] = run.groundH; d[o + 11] = run.bays ? run.floors : 0;
  d[o + 12] = run.upper; d[o + 13] = run.ground; d[o + 14] = STYLES.indexOf(spec.style) + surface * 16 + flags * 1024; d[o + 15] = (run.seed % 65536) / 65536;
  d[o + 16] = run.ga - run.level; d[o + 17] = run.gb - run.level; d[o + 18] = run.bays ? run.bays * run.bayW : run.length; d[o + 19] = plan.eaves - run.level;
  d[o + 20] = raw ? 0x8e6352 : spec.wall; d[o + 21] = raw ? 0x9d9a92 : spec.trim; d[o + 22] = spec.joinery; d[o + 23] = party ? Math.min(1, spec.wear + 0.25) : spec.wear;
}
