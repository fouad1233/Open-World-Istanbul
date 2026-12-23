/** Clips as a table of bone matrices, one row per frame: a crowd reads its poses from this texture on the graphics card. */
import { BONE_COUNT } from '../skeleton.ts';
import { sampleClip, type Clip } from './clip.ts';
import { createPose } from './pose.ts';
import { solveSkeleton, type Rig } from './rig.ts';

/** RGBA texels per row: three rows of a 3x4 matrix for each bone. */
export const CROWD_WIDTH = BONE_COUNT * 3;

export interface CrowdClip {
  /** First row; the clip owns `frames + 1` of them, in loops the last one repeats the first. */
  row: number;
  frames: number;
  seconds: number;
  loop: boolean;
  /** Metres per second over the ground. */
  speed: number;
}

export interface CrowdTable {
  /** rows x CROWD_WIDTH x 4 floats: texel (bone * 3 + r, row) = row r of the matrix. */
  data: Float32Array;
  rows: number;
  clips: Record<string, CrowdClip>;
}

/**
 * Bakes clips for one body. With `inverseBind` (26 column-major 4x4, `PersonShape.inverseBind`) the table holds finished
 * skin matrices, without it bone matrices of the canonical pose. `fps` = rows per second; the shader mixes two
 * neighbouring rows, so 15 are enough for everything but fights. `scale` = legs of this body / legs of the clips.
 */
export function bakeCrowd(clips: readonly Clip[], rig: Rig, inverseBind?: Float32Array, fps = 15, scale = 1): CrowdTable {
  const counts = clips.map((c) => Math.max(2, Math.round(c.seconds * fps)));
  const rows = counts.reduce((sum, n) => sum + n + 1, 0), data = new Float32Array(rows * CROWD_WIDTH * 4);
  const table: CrowdTable = { data, rows, clips: {} }, pose = createPose();
  let row = 0;
  clips.forEach((clip, i) => {
    const frames = counts[i]!;
    table.clips[clip.id] = { row, frames, seconds: clip.seconds, loop: clip.loop, speed: clip.speed * scale };
    for (let f = 0; f <= frames; f++, row++) {
      sampleClip(pose, clip, clip.loop && f === frames ? 0 : f / frames);
      if (scale !== 1) for (let k = pose.length - 3; k < pose.length; k++) pose[k] = pose[k]! * scale;
      writeMatrices(data, row * CROWD_WIDTH * 4, pose, rig, inverseBind);
    }
  });
  return table;
}

/** Row to read for a person who plays `clip` since `seconds`; the fraction mixes with the next row. */
export function crowdRow(clip: CrowdClip, seconds: number): number {
  const u = seconds / clip.seconds;
  return clip.row + (clip.loop ? u - Math.floor(u) : Math.min(1, Math.max(0, u))) * clip.frames;
}

const P = new Float64Array(BONE_COUNT * 3), W = new Float64Array(BONE_COUNT * 4);

/** The upper three rows of 26 matrices, also for one hero: 26 x 12 floats at `o`. */
export function writeMatrices(out: Float32Array, o: number, pose: Float32Array, rig: Rig, inverseBind?: Float32Array): void {
  solveSkeleton(pose, rig, P, W);
  for (let bone = 0; bone < BONE_COUNT; bone++, o += 12) {
    const w = bone * 4, x = W[w]!, y = W[w + 1]!, z = W[w + 2]!, s = W[w + 3]!, p = bone * 3;
    for (let r = 0; r < 3; r++) {
      const a = r === 0 ? 1 - 2 * (y * y + z * z) : r === 1 ? 2 * (x * y + s * z) : 2 * (x * z - s * y);
      const b = r === 0 ? 2 * (x * y - s * z) : r === 1 ? 1 - 2 * (x * x + z * z) : 2 * (y * z + s * x);
      const c = r === 0 ? 2 * (x * z + s * y) : r === 1 ? 2 * (y * z - s * x) : 1 - 2 * (x * x + y * y);
      const d = P[p + r]!, i = o + r * 4;
      if (inverseBind) {
        const m = bone * 16;
        for (let k = 0; k < 4; k++) out[i + k] = a * inverseBind[m + k * 4]! + b * inverseBind[m + k * 4 + 1]! + c * inverseBind[m + k * 4 + 2]! + (k === 3 ? d : 0);
      } else {
        out[i] = a;
        out[i + 1] = b;
        out[i + 2] = c;
        out[i + 3] = d;
      }
    }
  }
}
