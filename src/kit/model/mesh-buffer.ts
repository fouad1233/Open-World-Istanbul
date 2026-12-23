import type { MeshData, RenderClass, Vec3 } from '@contracts';

/** Growing vertex lists for one render class of one node. */
export class MeshBuffer {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  materials: number[] = [];
  indices: number[] = [];

  get vertexCount(): number {
    return this.materials.length;
  }

  toData(): MeshData {
    return {
      positions: Float32Array.from(this.positions),
      normals: Float32Array.from(this.normals),
      uvs: Float32Array.from(this.uvs),
      colors: Uint8Array.from(this.colors),
      materials: Float32Array.from(this.materials),
      indices: Uint32Array.from(this.indices),
    };
  }
}

/** Mutable node while a model is being built. */
export interface NodeDraft {
  name: string;
  parent: string | null;
  position: Vec3;
  rotation: Vec3;
  meshes: Map<RenderClass, MeshBuffer>;
}

/**
 * Per-corner normals: faces that meet at less than `creaseCos` share a smooth normal, sharper ones keep an
 * edge. Works on positions, so callers do not need to weld vertices first.
 */
export function creasedNormals(positions: ArrayLike<number>, indices: ArrayLike<number>, creaseCos: number): Float64Array {
  const faces = indices.length / 3;
  const fn = new Float64Array(faces * 3);
  const area = new Float64Array(faces);
  const corners = new Map<string, number[]>();
  const key = (v: number): string => `${Math.round(positions[v * 3]! * 2e3)},${Math.round(positions[v * 3 + 1]! * 2e3)},${Math.round(positions[v * 3 + 2]! * 2e3)}`;
  for (let f = 0; f < faces; f++) {
    const [a, b, c] = [indices[f * 3]!, indices[f * 3 + 1]!, indices[f * 3 + 2]!];
    const ux = positions[b * 3]! - positions[a * 3]!, uy = positions[b * 3 + 1]! - positions[a * 3 + 1]!, uz = positions[b * 3 + 2]! - positions[a * 3 + 2]!;
    const vx = positions[c * 3]! - positions[a * 3]!, vy = positions[c * 3 + 1]! - positions[a * 3 + 1]!, vz = positions[c * 3 + 2]! - positions[a * 3 + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    area[f] = l;
    if (l > 0) fn.set([nx / l, ny / l, nz / l], f * 3);
    for (const v of [a, b, c]) {
      const k = key(v);
      const list = corners.get(k);
      if (list) list.push(f);
      else corners.set(k, [f]);
    }
  }
  const out = new Float64Array(indices.length * 3);
  for (let f = 0; f < faces; f++) {
    for (let c = 0; c < 3; c++) {
      let x = 0, y = 0, z = 0;
      for (const g of corners.get(key(indices[f * 3 + c]!))!) {
        const dot = fn[f * 3]! * fn[g * 3]! + fn[f * 3 + 1]! * fn[g * 3 + 1]! + fn[f * 3 + 2]! * fn[g * 3 + 2]!;
        if (dot < creaseCos) continue;
        x += fn[g * 3]! * area[g]!;
        y += fn[g * 3 + 1]! * area[g]!;
        z += fn[g * 3 + 2]! * area[g]!;
      }
      const l = Math.hypot(x, y, z) || 1;
      out.set([x / l, y / l, z / l], (f * 3 + c) * 3);
    }
  }
  return out;
}
