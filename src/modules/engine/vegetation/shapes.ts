/**
 * Plants as rows of vertices that the shader reads by number, so one draw call shows every species.
 * All shapes have the same number of places; everything is a quad (corners 0 1 2, 0 2 3).
 */
import type { MeshData, ModelData } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import { MATERIALS, MASK_TEXTURES, TEXTURE_IDS } from '@kit/materials/table.ts';
import { PLANTS, SHAPES } from '@kit/plants/index.ts';

/** Quads per shape at LOD 0 and LOD 1; two triangles each. */
export const QUADS = [1250, 200] as const;
/** Vertices per shape over both levels. */
export const STRIDE = (QUADS[0] + QUADS[1]) * 4;
/** Texels per row of the vertex texture. */
export const ROW = 2048;
/** Bit of the layer byte that marks cut-out leaves. */
export const LEAF = 128;

const clampByte = (v: number): number => Math.min(255, Math.max(0, Math.round(v)));

/** Pairs triangles that share the edge of a quad; a single one becomes a quad with two corners in one place. */
export function quads(indices: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const quad = i + 5 < indices.length ? join(indices, i) : null;
    if (quad) i += 3;
    out.push(...(quad ?? [indices[i]!, indices[i + 1]!, indices[i + 2]!, indices[i + 2]!]));
  }
  return out;
}

/** Triangles at `i` and `i + 3` as p q r s, when the second one is p r s. */
function join(ix: ArrayLike<number>, i: number): number[] | null {
  for (let turn = 0; turn < 3; turn++) {
    const p = ix[i + turn]!, q = ix[i + ((turn + 1) % 3)]!, r = ix[i + ((turn + 2) % 3)]!;
    for (let k = 0; k < 3; k++) if (ix[i + 3 + k] === p && ix[i + 3 + ((k + 1) % 3)] === r) return [p, q, r, ix[i + 3 + ((k + 2) % 3)]!];
  }
  return null;
}

/** Four numbers per vertex: x y | z layer ao | u v | normal colour. */
function writeVertex(m: MeshData, v: number, out: Uint32Array, at: number): void {
  const def = MATERIALS[Math.floor(m.materials[v]!)]!, [x, y, z] = [m.positions[v * 3]!, m.positions[v * 3 + 1]!, m.positions[v * 3 + 2]!];
  const place = (a: number): number => Math.min(65535, Math.max(0, Math.round((a + 64) * 512)));
  const texel = (a: number): number => Math.min(65535, Math.max(0, Math.round((a / def.metres + 8) * 1024)));
  const layer = TEXTURE_IDS.indexOf(def.texture) | (MASK_TEXTURES.has(def.texture) ? LEAF : 0);
  let [nx, ny, nz] = [m.normals[v * 3]!, m.normals[v * 3 + 1]!, m.normals[v * 3 + 2]!];
  // Octahedral normal, one byte per axis.
  const l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1;
  [nx, ny, nz] = [nx / l, ny / l, nz / l];
  if (ny < 0) [nx, nz] = [(1 - Math.abs(nz)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (nz < 0 ? -1 : 1)];
  const [r, g, b] = [m.colors[v * 4]!, m.colors[v * 4 + 1]!, m.colors[v * 4 + 2]!];
  out[at] = (place(x) | (place(y) << 16)) >>> 0;
  out[at + 1] = (place(z) | (layer << 16) | (m.colors[v * 4 + 3]! << 24)) >>> 0;
  out[at + 2] = (texel(m.uvs[v * 2]!) | (texel(m.uvs[v * 2 + 1]!) << 16)) >>> 0;
  out[at + 3] = (clampByte((nx * 0.5 + 0.5) * 255) | (clampByte((nz * 0.5 + 0.5) * 255) << 8) | (((r >> 3) | ((g >> 2) << 5) | ((b >> 3) << 11)) << 16)) >>> 0;
}

/** Writes a model to `places` quads from vertex `first`; what is left stays zero and has no size. */
export function writeModel(model: ModelData, out: Uint32Array, first: number, places: number): number {
  let used = 0;
  for (const node of model.nodes) for (const mesh of [node.meshes.solid, node.meshes.foliage]) {
    if (!mesh) continue;
    const q = quads(mesh.indices);
    for (let i = 0; i < q.length && used < places * 4; i++, used++) writeVertex(mesh, q[i]!, out, (first + used) * 4);
  }
  return used / 4;
}

export function buildShapes(): { vertices: Uint32Array; sizes: Float32Array } {
  const vertices = new Uint32Array(Math.ceil((SHAPES.length * STRIDE) / ROW) * ROW * 4), sizes = new Float32Array(SHAPES.length * 2);
  SHAPES.forEach((s, i) => {
    const plant = PLANTS[s.plant]!;
    for (const lod of [0, 1] as const) {
      const model = buildModel((b) => plant.draw(b, { variant: s.variant }), { lod, seed: plant.id });
      writeModel(model, vertices, i * STRIDE + lod * QUADS[0] * 4, QUADS[lod]);
      for (const node of model.nodes) for (const mesh of Object.values(node.meshes)) {
        for (let v = 0; v < mesh.positions.length; v += 3) {
          sizes[i * 2] = Math.max(sizes[i * 2]!, mesh.positions[v + 1]!);
          sizes[i * 2 + 1] = Math.max(sizes[i * 2 + 1]!, Math.hypot(mesh.positions[v]!, mesh.positions[v + 2]!));
        }
      }
    }
  });
  return { vertices, sizes };
}
