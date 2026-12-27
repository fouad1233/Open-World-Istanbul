import { BufferAttribute, Color, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cross, float, mix, normalize, smoothstep, transformNormalToView, varying, vec3, vec4 } from 'three/tsl';
import { globals } from '@kit/render/index.ts';
import { THREAD_STRIDE } from '../bake/threads.ts';
import { LINE, pixelAt, SOLID } from './thin.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** The threads of one landmark at its place. */
export interface ThreadSet { threads: Float32Array; x: number; y: number; z: number; yaw: number; floodlight: string | null; /** Without the strips that shine: `live` shows its own. */ dark: boolean }

const STRIDE = 16, NAMES = ['threadStart', 'threadEnd', 'threadPaint', 'threadShine'] as const;
/** Half width of a line in pixels; a softened edge comes on top. */
const WIDTH = 0.6;
/** A line of true contrast (exponent 1) vanishes for the eye long before the real thing does. */
const CONTRAST = 0.45;
/** Seen against the sky a round bar is darker than its paint. */
const SHADED = 0.35;
/** Brightness of a light strip, relative to white paper in the sun. */
const GLOW = 1.4;
/** Light strips look this many metres thick at night, whatever they really are. */
const HALO = 0.16;

/**
 * Cables, hangers, masts and distant minarets of all landmarks: one draw call of quads that face the viewer. A line never gets narrower than about
 * a pixel; it becomes paler instead, so it neither breaks nor sparkles, and hangers closer than a pixel add up to an even veil.
 */
export class Threads {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  #room = 0;
  #data = new InstancedInterleavedBuffer(new Float32Array(STRIDE), STRIDE);

  constructor() {
    this.mesh = new Mesh(new InstancedBufferGeometry(), threadMaterial());
    this.mesh.name = 'landmark threads';
    this.mesh.frustumCulled = this.mesh.castShadow = this.mesh.receiveShadow = this.mesh.matrixAutoUpdate = this.mesh.visible = false;
  }

  get count(): number {
    return this.mesh.visible ? this.mesh.geometry.instanceCount : 0;
  }

  show(sets: readonly ThreadSet[]): void {
    const all = sets.reduce((n, s) => n + s.threads.length / THREAD_STRIDE, 0);
    this.mesh.visible = all > 0;
    if (all > this.#room) this.#grow(all);
    const to = this.#data.array as Float32Array, lamp = new Color();
    let o = 0;
    for (const { threads: t, x, y, z, yaw, floodlight, dark } of sets) {
      const c = Math.cos(yaw), k = Math.sin(yaw);
      lamp.set(floodlight ?? 0);
      for (let i = 0; i < t.length; i += THREAD_STRIDE) {
        const shines = t[i + 11]!;
        if (dark && shines) continue;
        for (let e = 0; e < 8; e += 4) {
          const px = t[i + e]!, pz = t[i + e + 2]!;
          to[o + e] = x + px * c + pz * k;
          to[o + e + 1] = y + t[i + e + 1]!;
          to[o + e + 2] = z + pz * c - px * k;
          to[o + e + 3] = t[i + e + 3]!;
        }
        const r = t[i + 8]!, g = t[i + 9]!, b = t[i + 10]!;
        to[o + 8] = r * SHADED;
        to[o + 9] = g * SHADED;
        to[o + 10] = b * SHADED;
        to[o + 12] = r * (shines ? GLOW : lamp.r * 0.4);
        to[o + 13] = g * (shines ? GLOW : lamp.g * 0.4);
        to[o + 14] = b * (shines ? GLOW : lamp.b * 0.4);
        to[o + 11] = 1;
        to[o + 15] = shines;
        o += STRIDE;
      }
    }
    this.mesh.geometry.instanceCount = o / STRIDE;
    this.#data.clearUpdateRanges();
    this.#data.addUpdateRange(0, o);
    this.#data.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardNodeMaterial).dispose();
  }

  #grow(need: number): void {
    this.#room = Math.ceil(need * 1.5) + 200;
    const g = new InstancedBufferGeometry();
    this.#data = new InstancedInterleavedBuffer(new Float32Array(this.#room * STRIDE), STRIDE);
    // x = side of the line, y = start or end.
    g.setAttribute('position', new BufferAttribute(Float32Array.of(-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0), 3));
    NAMES.forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(this.#data, 4, i * 4)));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }
}

function threadMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: 2, roughness: 0.75 });
  const corner = attribute<'vec3'>('position', 'vec3'), [a, b, paint, shine] = NAMES.map((n) => attribute<'vec4'>(n, 'vec4')) as unknown as [V4, V4, V4, V4];
  const at = mix(a.xyz, b.xyz, corner.y) as V3, along = normalize(b.xyz.sub(a.xyz)) as V3, eye = at.sub(cameraPosition) as V3;
  const across = normalize(cross(along, eye).add(vec3(1e-6, 0, 0))) as V3, pixel = pixelAt(at), thick = mix(a.w, b.w, corner.y) as F;
  // By day a light strip is the thin tube it is; at night its glow is broad.
  const radius = mix(thick, thick.max(HALO), shine.w.mul(globals.night)) as F, half = radius.max(pixel.mul(WIDTH)) as F;
  // One more pixel for the soft edge.
  const out = half.add(pixel);
  m.positionNode = at.add(across.mul(corner.x.mul(out)));
  const line = varying(vec4(corner.x.mul(out), half, pixel, 1), 'vThreadLine') as V4;
  const part = radius.div(half).clamp(0, 1).pow(CONTRAST), leaves = smoothstep(SOLID, LINE, thick.div(pixel));
  const strength = varying(part.mul(leaves).mul(mix(float(1), globals.night, shine.w)), 'vThreadStrength') as F;
  m.opacityNode = line.y.sub(line.x.abs()).div(line.z).add(0.5).clamp(0, 1).mul(strength);
  m.colorNode = varying(paint.rgb.mul(shine.w.oneMinus()), 'vThreadPaint');
  m.emissiveNode = varying(shine.rgb.mul(globals.night), 'vThreadShine');
  // A round bar turns its middle towards the viewer.
  m.normalNode = transformNormalToView(varying(normalize(cross(across, along)), 'vThreadNormal').normalize()) as V3;
  m.name = 'landmarks / threads';
  return m;
}
