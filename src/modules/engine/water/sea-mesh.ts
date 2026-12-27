import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Node, type WebGPURenderer } from 'three/webgpu';
import { attribute, Fn, log, PI2, positionPrevious, pow, smoothstep, uniform, varyingProperty, vec3 } from 'three/tsl';
import { mirror } from '@kit/render/mirror.ts';
import { WaterMaterial } from './water-material.ts';
import type { WaterShared } from './water-shared.ts';
import { WaveNodes } from './wave-nodes.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const SECTORS = 256;
/** Rings that carry waves, and rings from there to the horizon. */
const RINGS_NEAR = 330;
const RINGS_FAR = 30;

/** x, z = direction, y = ring: -1 is the middle, 0..1 the wave zone, 1..2 the way to the horizon. */
function polarGrid(): BufferGeometry {
  const rings = RINGS_NEAR + RINGS_FAR + 2, positions = new Float32Array(rings * SECTORS * 3), index = new Uint32Array((rings - 1) * SECTORS * 6);
  let v = 0;
  for (let r = 0; r < rings; r++) for (let s = 0; s < SECTORS; s++) {
    // Every second ring is turned by half a step: rounder triangles.
    const a = ((s + (r & 1) * 0.5) / SECTORS) * Math.PI * 2, t = r - 1;
    positions[v++] = Math.cos(a);
    positions[v++] = r === 0 ? -1 : t <= RINGS_NEAR ? t / RINGS_NEAR : 1 + (t - RINGS_NEAR) / RINGS_FAR;
    positions[v++] = Math.sin(a);
  }
  let k = 0;
  for (let r = 0; r < rings - 1; r++) for (let s = 0; s < SECTORS; s++) {
    const n = (s + 1) % SECTORS, a = r * SECTORS + s, b = r * SECTORS + n, c = a + SECTORS, d = b + SECTORS;
    index.set(r & 1 ? [a, b, d, a, d, c] : [a, b, c, b, d, c], k);
    k += 6;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

/**
 * One disc around the camera from arm's length to the horizon. Triangles grow with distance, so there are no levels,
 * no seams and nothing pops; a wave leaves the mesh before the triangles get too big for it and lives on as shading.
 */
export class SeaMesh {
  readonly mesh: Mesh;
  /** x = innermost ring, y = end of the wave zone, z = horizon; metres. */
  readonly #radii = uniform(new Vector3(0.35, 1500, 60000));

  constructor(shared: WaterShared) {
    const p = varyingProperty('vec2', 'vSeaPosition') as unknown as V2, gains = varyingProperty('vec4', 'vSeaGains') as unknown as V4;
    const radii = this.#radii;
    const position = Fn(() => {
      const at = attribute<'vec3'>('position', 'vec3'), ring = at.y.toConst();
      const near = radii.x.mul(pow(radii.y.div(radii.x), ring.clamp(0, 1)));
      const far = radii.y.mul(pow(radii.z.div(radii.y), ring.sub(1).clamp(0, 1)));
      const r = ring.lessThan(0).select(0, ring.lessThanEqual(1).select(near, far)).toConst();
      const local = shared.uniforms.camera.add(at.xz.mul(r)).toConst() as unknown as V2;
      p.assign(local);
      const exposure = shared.map.seaNode(local).x.toConst() as unknown as F;
      const g = WaveNodes.gains(exposure).toConst() as unknown as V4;
      gains.assign(g);
      const spacing = r.mul(PI2.div(SECTORS).max(log(radii.y.div(radii.x)).div(RINGS_NEAR))).max(0.02).toConst();
      const h = shared.waves.surface(local, g, (index) => smoothstep(2.5, 6, shared.waves.length(index).div(spacing)) as unknown as F).x;
      const out = vec3(local.x, h, local.y).toConst();
      // For temporal antialiasing: the water stands still where it is, it does not travel with the camera.
      positionPrevious.assign(out);
      return out;
    })() as unknown as V3;
    this.mesh = new Mesh(polarGrid(), new WaterMaterial({ shared, position: () => position, p, gains }));
    this.mesh.name = 'sea';
    this.mesh.frustumCulled = false;
    // First of all transparent things: wakes, glass and spray are drawn over it.
    this.mesh.renderOrder = -20;
    this.mesh.receiveShadow = true;
    // The card counts the pixels of the sea; where a street hides it all, nobody needs a mirror image.
    this.mesh.occlusionTest = true;
    this.mesh.onBeforeRender = (renderer) => void (mirror.seaInSight = !(renderer as unknown as WebGPURenderer).isOccluded(this.mesh));
  }

  update(originX: number, originZ: number, cameraHeight: number, far: number): void {
    this.mesh.position.set(originX, 0, originZ);
    const h = Math.abs(cameraHeight);
    this.#radii.value.set(Math.min(60, Math.max(0.35, h * 0.12)), Math.min(12000, Math.max(1500, h * 12)), far * 0.98);
  }

  dispose(): void {
    mirror.seaInSight = false;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as WaterMaterial).dispose();
  }
}
