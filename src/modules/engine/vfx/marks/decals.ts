import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, PlaneGeometry, type Node } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, mix, positionGeometry, smoothstep, texture, transformNormalToView, vec2, vec3, vec4, varyingProperty } from 'three/tsl';
import type { Point3 } from '@contracts';
import { CELL } from '../atlas/cells.ts';
import { cellUv, type Shading } from '../particles/shading.ts';

export type DecalKind = 'bullet' | 'scorch' | 'blood' | 'oil';

/** Size in metres when the caller gives none, and seconds until it has faded. */
const KINDS: Record<DecalKind, { index: number; cell: number; variants: number; size: number; seconds: number }> = {
  bullet: { index: 0, cell: CELL.bullet, variants: 1, size: 0.11, seconds: 180 },
  scorch: { index: 1, cell: CELL.scorch, variants: 1, size: 3, seconds: 240 },
  blood: { index: 2, cell: CELL.blood, variants: CELL.bloodCount, size: 0.5, seconds: 90 },
  oil: { index: 3, cell: CELL.oil, variants: 1, size: 1.1, seconds: 300 },
};
const FADE_SECONDS = 6;
/** Two of the same kind closer than this share of their size: the older one is replaced, so nothing builds up. */
const MERGE = 0.25;

/** Moves a surface towards the eye along the line of sight: it stays on the same pixels, but wins against the wall below it at any distance. */
export function pullForward(position: Node<'vec3'>): Node<'vec3'> {
  const toEye = cameraPosition.sub(position).toConst(), d = toEye.length().max(0.01).toConst();
  return position.add(toEye.div(d).mul(d.mul(0.004).add(0.006).min(d.mul(0.3)))) as unknown as Node<'vec3'>;
}

/** Bullet holes, soot, blood and oil: flat pictures on walls and streets, all in one draw call. The oldest place is used again. */
export class Decals {
  readonly mesh: Mesh<InstancedBufferGeometry, MeshStandardNodeMaterial>;
  readonly #capacity: number;
  /** x y z size | nx ny nz turn | cell kind birth life */
  readonly #place: InstancedBufferAttribute;
  readonly #face: InstancedBufferAttribute;
  readonly #kind: InstancedBufferAttribute;
  readonly #random: () => number;
  #next = 0;
  #used = 0;

  constructor(shading: Shading, capacity: number, random: () => number) {
    this.#capacity = capacity;
    this.#random = random;
    const quad = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry();
    g.setIndex(quad.index);
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('normal', quad.getAttribute('normal'));
    const column = (name: string): InstancedBufferAttribute => {
      const a = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      g.setAttribute(name, a);
      return a;
    };
    this.#place = column('dPlace');
    this.#face = column('dFace');
    this.#kind = column('dKind');
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material(shading));
    this.mesh.name = 'vfx decals';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.receiveShadow = true;
    // Directly after the solid world, before glass and water.
    this.mesh.renderOrder = -20;
  }

  get count(): number {
    return this.#used;
  }

  add(kind: DecalKind, at: Point3, normal: Point3, size: number | undefined, now: number): void {
    const k = KINDS[kind], s = size ?? k.size, i = this.#similar(k.index, at, s, now) ?? this.#next;
    if (i === this.#next) this.#next = (this.#next + 1) % this.#capacity;
    const l = Math.hypot(normal.x, normal.y, normal.z) || 1, r = this.#random;
    this.#place.setXYZW(i, at.x, at.y, at.z, s * (0.85 + 0.3 * r()));
    this.#face.setXYZW(i, normal.x / l, normal.y / l, normal.z / l, r() * Math.PI * 2);
    this.#kind.setXYZW(i, k.cell + Math.floor(r() * k.variants), k.index, now, k.seconds);
    for (const a of [this.#place, this.#face, this.#kind]) {
      a.addUpdateRange(i * 4, 4);
      a.needsUpdate = true;
    }
    this.#used = Math.max(this.#used, i + 1);
    this.mesh.geometry.instanceCount = this.#used;
    this.mesh.visible = true;
  }

  clear(): void {
    this.#used = this.#next = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  #similar(kind: number, at: Point3, size: number, now: number): number | undefined {
    const p = this.#place.array, k = this.#kind.array, near = (size * MERGE) ** 2;
    for (let i = 0, o = 0; i < this.#used; i++, o += 4) {
      if (k[o + 1] !== kind || now - k[o + 2]! > k[o + 3]!) continue;
      if ((p[o]! - at.x) ** 2 + (p[o + 1]! - at.y) ** 2 + (p[o + 2]! - at.z) ** 2 < near) return i;
    }
    return undefined;
  }
}

function material(shading: Shading): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false });
  m.name = 'vfx decal';
  const spot = varyingProperty('vec4', 'vfxSpot'), wet = varyingProperty('vec2', 'vfxWet');
  const right = varyingProperty('vec3', 'vfxRight'), up = varyingProperty('vec3', 'vfxUp'), out = varyingProperty('vec3', 'vfxOut');

  m.positionNode = Fn(() => {
    const place = attribute<'vec4'>('dPlace', 'vec4'), face = attribute<'vec4'>('dFace', 'vec4'), kind = attribute<'vec4'>('dKind', 'vec4');
    const n = face.xyz.toConst(), age = shading.now.sub(kind.z).toConst();
    const side = n.y.abs().greaterThan(0.9).select(vec3(1, 0, 0), vec3(0, 1, 0)).cross(n).normalize().toConst(), top = n.cross(side).toConst();
    const c = face.w.cos().toConst(), s = face.w.sin().toConst();
    right.assign(side.mul(c).add(top.mul(s)));
    up.assign(top.mul(c).sub(side.mul(s)));
    out.assign(n);
    // Blood and oil spread for a moment.
    const flows = kind.y.greaterThan(1.5).toConst(), grown = flows.select(smoothstep(-0.4, 1.6, age).mul(0.65).add(0.35), float(1));
    const left = smoothstep(0, FADE_SECONDS, kind.w.sub(age)).toConst(), size = place.w.mul(grown).mul(left.greaterThan(0).select(1, 0));
    spot.assign(vec4(positionGeometry.xy.add(0.5), kind.x, kind.y));
    wet.assign(vec2(left, smoothstep(60, 5, age)));
    return pullForward(place.xyz.add(right.mul(positionGeometry.x.mul(size))).add(up.mul(positionGeometry.y.mul(size))) as unknown as Node<'vec3'>);
  })();

  const s = texture(shading.sprites, cellUv(spot.z as Node<'float'>, spot.xy as Node<'vec2'>)).toConst();
  const is = (kind: number): Node<'float'> => spot.w.sub(kind).abs().lessThan(0.5).select(1, 0) as unknown as Node<'float'>;
  const soot = mix(vec3(0.012, 0.011, 0.01), vec3(0.09, 0.085, 0.08), s.g);
  const blood = mix(vec3(0.05, 0.002, 0.002), vec3(0.16, 0.008, 0.006), s.g).mul(wet.y.mul(0.55).add(0.45));
  const color = vec3(s.g.mul(0.42)).mul(is(0)).add(soot.mul(is(1))).add(blood.mul(is(2))).add(vec3(0.009, 0.008, 0.008).mul(is(3)));
  m.colorNode = vec4(color, s.r.mul(wet.x).mul(mix(float(1), 0.86, is(2).add(is(3)))));
  // Fresh blood and oil shine.
  m.roughnessNode = float(0.92).sub(is(2).mul(wet.y).mul(0.62)).sub(is(3).mul(0.72));
  m.metalnessNode = float(0);
  const bump = s.ba.mul(2).sub(1);
  m.normalNode = transformNormalToView(right.mul(bump.x.mul(0.8)).add(up.mul(bump.y.mul(0.8))).add(out).normalize() as unknown as Node<'vec3'>);
  return m;
}
