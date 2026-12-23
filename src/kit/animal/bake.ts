import { BeastPoser } from './pose/beast-pose.ts';
import { poseBeast } from './pose/beast-clips.ts';
import { BirdPoser, poseBird } from './pose/bird-clips.ts';
import { boneCount } from './rig/bones.ts';
import { beastMesh, BEASTS } from './shape/beast.ts';
import { birdMesh, BIRDS } from './shape/bird.ts';
import type { AnimalMesh } from './shape/weave.ts';
import { BEAST_CLIPS, BIRD_CLIPS, clipRows, rowsPerSpecies, speciesOf, type BeastClip, type BirdClip, type ClipId, type RigFamily } from './species.ts';

/** Everything the shader of one skeleton family needs. */
export interface FamilyBake {
  family: RigFamily;
  lods: Array<{
    vertices: number;
    indices: Uint16Array;
    uvs: Float32Array;
    /** RGBA, one column per vertex, three rows per species: position + head share, normal + eye, bones + weight + ambient light. */
    shape: Float32Array;
  }>;
  /** RGBA half floats: three columns per bone, one row per frame of every clip of every species. */
  motion: Uint16Array;
  motionWidth: number;
  motionHeight: number;
}

export function meshOf(family: RigFamily, row: number, lod: 0 | 1): AnimalMesh {
  const kind = speciesOf(family)[row]!.kind;
  return family === 'beast' ? beastMesh(BEASTS[kind]!, lod) : birdMesh(BIRDS[kind]!, lod);
}

/** Matrices of every frame of every clip of one species: rows x bones x 12. */
export function bakeMotion(family: RigFamily, row: number): Float32Array {
  const kind = speciesOf(family)[row]!.kind, bones = boneCount[family], out = new Float32Array(rowsPerSpecies(family) * bones * 12);
  const beast = family === 'beast' ? new BeastPoser(kind) : null, bird = beast ? null : new BirdPoser(kind);
  for (const clip of Object.keys(beast ? BEAST_CLIPS : BIRD_CLIPS) as ClipId[]) {
    const { start, frames, loop } = clipRows(family, clip);
    for (let f = 0; f <= frames; f++) {
      const t = loop ? (f % frames) / frames : f / frames;
      if (beast) poseBeast(beast, kind, clip as BeastClip, t);
      else poseBird(bird!, clip as BirdClip, t);
      (beast ?? bird!).skeleton.write(out, (start + f) * bones * 12);
    }
  }
  return out;
}

export function bakeFamily(family: RigFamily): FamilyBake {
  const species = speciesOf(family), bones = boneCount[family], rows = rowsPerSpecies(family);
  const lods = ([0, 1] as const).map((lod) => {
    const meshes = species.map((_, i) => meshOf(family, i, lod)), first = meshes[0]!, n = first.positions.length / 3;
    const shape = new Float32Array(n * 3 * species.length * 4);
    meshes.forEach((m, s) => {
      for (let v = 0; v < n; v++) {
        shape.set([m.positions[v * 3]!, m.positions[v * 3 + 1]!, m.positions[v * 3 + 2]!, m.head[v]!], (s * 3 * n + v) * 4);
        shape.set([m.normals[v * 3]!, m.normals[v * 3 + 1]!, m.normals[v * 3 + 2]!, m.eye[v]!], ((s * 3 + 1) * n + v) * 4);
        shape.set([m.skin[v * 4]!, m.skin[v * 4 + 1]!, m.skin[v * 4 + 2]!, m.skin[v * 4 + 3]!], ((s * 3 + 2) * n + v) * 4);
      }
    });
    return { vertices: n, indices: first.indices, uvs: first.uvs, shape };
  });
  const motion = new Uint16Array(species.length * rows * bones * 12);
  species.forEach((_, s) => {
    const m = bakeMotion(family, s), offset = s * rows * bones * 12;
    for (let i = 0; i < m.length; i++) motion[offset + i] = toHalf(m[i]!);
  });
  return { family, lods, motion, motionWidth: bones * 3, motionHeight: species.length * rows };
}

const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
/** IEEE half float, rounded to nearest; numbers under 6e-5 become 0. */
export function toHalf(v: number): number {
  F32[0] = v;
  const x = U32[0]!, sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112;
  if (e <= 0) return sign;
  if (e >= 31) return sign | 0x7bff;
  return sign | (((e << 10) | ((x >>> 13) & 0x3ff)) + ((x >>> 12) & 1));
}
