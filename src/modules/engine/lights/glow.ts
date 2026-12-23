import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NodeMaterial, PlaneGeometry, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, exp, float, Fn, positionGeometry, screenSize, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';
import type { Lamp } from './lamp.ts';

/** Radius of the halo in metres for a lamp of 100 candela. */
const RADIUS = 0.5;
/** Distant lamps never get smaller than this on a screen of 1080 lines, so the city glitters to the horizon. */
const MIN_PIXELS = 1.3;

/** A small halo for every lamp, near or 10 km away, in one draw call. The real lights only cover the nearest few. */
export class Glow {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>;
  #capacity = 0;
  #place!: InstancedBufferAttribute;
  #tint!: InstancedBufferAttribute;
  #aim!: InstancedBufferAttribute;
  #from = Infinity;
  #to = -1;

  constructor(transmittance: ((position: Node<'vec3'>) => Node<'vec3'>) | undefined) {
    const material = new NodeMaterial();
    material.name = 'lights / glow';
    material.transparent = true;
    material.blending = AdditiveBlending;
    material.depthWrite = false;
    material.fog = false;
    material.lights = false;

    const place = attribute<'vec4'>('place', 'vec4'), tint = attribute<'vec4'>('tint', 'vec4'), aim = attribute<'vec4'>('aim', 'vec4');
    const toEye = cameraPosition.sub(place.xyz).toVar();
    const distance = toEye.length().toVar();
    const facing = dot(aim.xyz, toEye.div(distance.max(0.01)));
    // Headlights blind only from the front, street lamps can be seen from every side.
    const beam = aim.w.lessThan(0.5).select(float(1), aim.y.abs().mul(0.45).add(facing.max(0).pow(3).mul(1.4)).add(0.03));
    const on = smoothstep(place.w, place.w.add(0.03), globals.night.add(0.001));
    // Pulled towards the eye, so the housing of the lamp does not cut the halo.
    const world = place.xyz.add(toEye.div(distance.max(0.01)).mul(distance.mul(0.3).min(0.45)));
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1)).toVar();
    const zoom = (cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(1).y;
    const pixelsPerMetre = zoom.mul(screenSize.y).mul(0.5).div(distance.max(0.1));
    const wanted = tint.w.mul(pixelsPerMetre), size = wanted.max(screenSize.y.div(1080).mul(MIN_PIXELS)).toVar();
    // Smaller than a pixel: keep the size, lower the light, but slower than physics so the far shore still sparkles.
    // Far away dozens of halos lie on top of each other along a quay; each one gives less, or the row becomes one white bar.
    const share = wanted.div(size).pow(0.9).mul(smoothstep(60, 600, distance).mul(-0.6).add(1));
    material.vertexNode = vec4(clip.xy.add(positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(clip.w)), clip.z, clip.w);
    const air = transmittance ? transmittance(place.xyz) : vec3(1);
    const near = smoothstep(0.4, 2.5, distance);
    const light = varying(tint.rgb.mul(beam).mul(on).mul(share).mul(near).mul(air));
    const local = varying(positionGeometry.xy);
    material.fragmentNode = Fn(() => {
      const r2 = dot(local, local);
      return vec4(light.mul(exp(r2.mul(-14)).mul(2.6).add(exp(r2.mul(-3.6)).mul(0.22)).mul(smoothstep(0, 0.3, r2.oneMinus()))), 1);
    })();

    const plane = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'lamp glow';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.#grow(512);
  }

  set count(n: number) {
    this.mesh.geometry.instanceCount = n;
  }

  write(lamp: Lamp): void {
    const i = lamp.index;
    if (i >= this.#capacity) this.#grow(Math.max(i + 1, this.#capacity * 2));
    const { position: p, color: c, direction: d } = lamp, strength = lamp.visible ? Math.min(3, Math.sqrt(Math.max(0, lamp.intensity) / 100)) : 0;
    this.#place.setXYZW(i, p.x, p.y, p.z, lamp.threshold === 0 ? -1 : lamp.threshold);
    this.#tint.setXYZW(i, c.r * strength, c.g * strength, c.b * strength, RADIUS * (0.55 + 0.45 * strength));
    this.#aim.setXYZW(i, d?.x ?? 0, d?.y ?? 0, d?.z ?? 0, d ? 1 : 0);
    lamp.shown.copy(p);
    this.#from = Math.min(this.#from, i);
    this.#to = Math.max(this.#to, i);
  }

  /** Sends only the changed part of the buffers. */
  upload(): void {
    if (this.#to < this.#from) return;
    for (const a of [this.#place, this.#tint, this.#aim]) {
      a.clearUpdateRanges();
      a.addUpdateRange(this.#from * 4, (this.#to - this.#from + 1) * 4);
      a.needsUpdate = true;
    }
    this.#from = Infinity;
    this.#to = -1;
  }

  #grow(capacity: number): void {
    const create = (name: string, old?: InstancedBufferAttribute): InstancedBufferAttribute => {
      const data = new Float32Array(capacity * 4);
      if (old) data.set(old.array as Float32Array);
      const a = new InstancedBufferAttribute(data, 4);
      a.setUsage(DynamicDrawUsage);
      this.mesh.geometry.setAttribute(name, a);
      return a;
    };
    this.#place = create('place', this.#place);
    this.#tint = create('tint', this.#tint);
    this.#aim = create('aim', this.#aim);
    this.#capacity = capacity;
    this.#from = 0;
    this.#to = Math.max(this.#to, 0);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
