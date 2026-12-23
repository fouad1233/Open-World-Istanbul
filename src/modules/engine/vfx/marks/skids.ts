import { InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, DoubleSide, Mesh, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, float, Fn, mix, positionGeometry, smoothstep, texture, transformNormalToView, vec2, vec3, vec4, varyingProperty } from 'three/tsl';
import type { Point3 } from '@contracts';
import type { Shading } from '../particles/shading.ts';
import { pullForward } from './decals.ts';

/** A segment grows with the wheel until it is this long, then the next one starts. */
const SEGMENT = 0.35;
/** A longer jump is a teleport or another skid. */
const GAP_METRES = 3;
const GAP_SECONDS = 0.4;
const LIFE = 75;
const FADE = 15;
/** Wheels remembered at the same time; the one that was silent the longest makes room. */
const TRACKS = 128;

interface Track {
  id: number;
  x: number;
  y: number;
  z: number;
  /** End of the last finished segment: left and right edge. */
  left: Point3;
  right: Point3;
  strength: number;
  /** Metres since the start of the mark, for the pattern. */
  along: number;
  time: number;
  /** Segment that is still growing, -1 = none yet. */
  slot: number;
}

/** Tyre marks as bands of joined quads that lie on the road, all in one draw call. */
export class Skids {
  readonly mesh: Mesh<InstancedBufferGeometry, MeshStandardNodeMaterial>;
  readonly #capacity: number;
  /** left start + strength start | right start + strength end | left end + metres | right end + time */
  readonly #columns: InstancedBufferAttribute[];
  readonly #tracks = new Map<number, Track>();
  #next = 0;
  #used = 0;

  constructor(shading: Shading, capacity: number) {
    this.#capacity = capacity;
    const g = new InstancedBufferGeometry();
    // x = 0 start, 1 end; y = 0 left, 1 right.
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0]), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    this.#columns = ['kA', 'kB', 'kC', 'kD'].map((name) => {
      const a = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      g.setAttribute(name, a);
      return a;
    });
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material(shading));
    this.mesh.name = 'vfx skids';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = -21;
  }

  get count(): number {
    return this.#used;
  }

  /** Strength of segment `i` at its end; for tests and the debug panel. */
  segment(i: number): number[] {
    return this.#columns.flatMap((c) => [c.getX(i), c.getY(i), c.getZ(i), c.getW(i)]);
  }

  add(id: number, at: Point3, width: number, strength: number, now: number): void {
    const t = this.#track(id);
    const dx = at.x - t.x, dy = at.y - t.y, dz = at.z - t.z, length = Math.hypot(dx, dy, dz);
    if (strength <= 0.01 || now - t.time > GAP_SECONDS || length > GAP_METRES) {
      this.#restart(t, at, strength, now);
      return;
    }
    // Too short to have a direction.
    if (length < 0.04) {
      t.time = now;
      return;
    }
    const flat = Math.hypot(dx, dz) || 1, sx = (-dz / flat) * width * 0.5, sz = (dx / flat) * width * 0.5;
    const [a, b, c, d] = this.#columns as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    if (t.slot < 0) {
      t.slot = this.#next;
      this.#next = (this.#next + 1) % this.#capacity;
      this.#used = Math.max(this.#used, t.slot + 1);
      this.mesh.geometry.instanceCount = this.#used;
      this.mesh.visible = true;
      if (Number.isNaN(t.left.x)) {
        setXyz(t.left, t.x - sx, t.y, t.z - sz);
        setXyz(t.right, t.x + sx, t.y, t.z + sz);
      }
    }
    const i = t.slot, end = Math.min(strength, 1);
    a.setXYZW(i, t.left.x, t.left.y, t.left.z, t.strength);
    b.setXYZW(i, t.right.x, t.right.y, t.right.z, end);
    c.setXYZW(i, at.x - sx, at.y, at.z - sz, t.along);
    d.setXYZW(i, at.x + sx, at.y, at.z + sz, now);
    for (const column of this.#columns) {
      column.addUpdateRange(i * 4, 4);
      column.needsUpdate = true;
    }
    t.time = now;
    if (length < SEGMENT) return;
    setXyz(t.left, at.x - sx, at.y, at.z - sz);
    setXyz(t.right, at.x + sx, at.y, at.z + sz);
    t.x = at.x;
    t.y = at.y;
    t.z = at.z;
    t.along += length;
    t.strength = end;
    t.slot = -1;
  }

  clear(): void {
    this.#used = this.#next = 0;
    this.#tracks.clear();
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  #restart(t: Track, at: Point3, strength: number, now: number): void {
    t.x = at.x;
    t.y = at.y;
    t.z = at.z;
    t.left.x = NaN;
    // A mark starts softly.
    t.strength = Math.min(strength, 1) * 0.2;
    t.along = 0;
    t.time = strength > 0.01 ? now : -Infinity;
    t.slot = -1;
  }

  #track(id: number): Track {
    let t = this.#tracks.get(id);
    if (t) return t;
    if (this.#tracks.size < TRACKS) t = { id, x: 0, y: 0, z: 0, left: { x: NaN, y: 0, z: 0 }, right: { x: 0, y: 0, z: 0 }, strength: 0, along: 0, time: -Infinity, slot: -1 };
    else {
      for (const x of this.#tracks.values()) if (!t || x.time < t.time) t = x;
      this.#tracks.delete(t!.id);
      t!.id = id;
      t!.time = -Infinity;
    }
    this.#tracks.set(id, t!);
    return t!;
  }
}

function setXyz(to: Point3, x: number, y: number, z: number): void {
  to.x = x;
  to.y = y;
  to.z = z;
}

function material(shading: Shading): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.name = 'vfx skid';
  const band = varyingProperty('vec3', 'vfxBand'), up = varyingProperty('vec3', 'vfxOut');
  m.positionNode = Fn(() => {
    const a = attribute<'vec4'>('kA', 'vec4'), b = attribute<'vec4'>('kB', 'vec4'), c = attribute<'vec4'>('kC', 'vec4'), d = attribute<'vec4'>('kD', 'vec4');
    const end = positionGeometry.x, side = positionGeometry.y;
    const left = mix(a.xyz, c.xyz, end), right = mix(b.xyz, d.xyz, end);
    const length = c.xyz.sub(a.xyz).length();
    const age = shading.now.sub(d.w), alpha = mix(a.w, b.w, end).mul(smoothstep(LIFE, LIFE - FADE, age));
    band.assign(vec3(side, c.w.add(end.mul(length)), alpha));
    const n = right.sub(left).cross(c.xyz.sub(a.xyz)).toConst();
    up.assign(n.mul(n.y.sign()).normalize());
    return pullForward(mix(left, right, side) as unknown as Node<'vec3'>);
  })();
  // Four ribs of the tyre, uneven where the road has holes.
  const across = band.x.sub(0.5).abs().mul(2), edge = smoothstep(1, 0.82, across);
  const ribs = band.x.mul(4).fract().sub(0.5).abs().mul(2).smoothstep(0.98, 0.7).mul(0.4).add(0.6);
  const grain = texture(shading.noise, vec2(band.x.mul(0.35), band.y.mul(0.42))).b.mul(1.1).add(0.35).clamp(0, 1);
  m.colorNode = vec4(vec3(0.014, 0.013, 0.013), edge.mul(ribs).mul(grain).mul(band.z).mul(0.85));
  m.roughnessNode = float(0.75);
  m.metalnessNode = float(0);
  m.normalNode = transformNormalToView(up as unknown as Node<'vec3'>);
  return m;
}
