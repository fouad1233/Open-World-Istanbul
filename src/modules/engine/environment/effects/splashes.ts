import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NodeMaterial, PlaneGeometry, Vector2, Vector3, type PerspectiveCamera } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cross, exp, float, Fn, fract, normalize, positionGeometry, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Rng } from '@contracts';
import { fadeOut, sharedUniform, type Air } from '../sky/air.ts';

const SPLASHES = 320;
const SPLASH_SECONDS = 0.28;

/** Little crowns where drops hit the ground around the player. Places are chosen by the CPU, so they lie on real ground. */
export class Splashes {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>;
  readonly #places = new InstancedBufferAttribute(new Float32Array(SPLASHES * 4), 4);
  readonly #now = sharedUniform.float(0);
  readonly #rng: Rng;
  readonly #ahead = new Vector3();
  readonly #flat = new Vector2();
  #next = 0;
  #owed = 0;

  constructor(air: Air, rng: Rng) {
    this.#rng = rng;
    const material = new NodeMaterial();
    material.name = 'environment / splashes';
    material.transparent = true;
    material.depthWrite = false;
    material.fog = false;
    material.lights = false;
    const place = attribute<'vec4'>('place', 'vec4');
    const age = this.#now.sub(place.w).div(SPLASH_SECONDS).toVar();
    const toEye = cameraPosition.sub(place.xyz).toVar(), distance = toEye.length();
    const right = normalize(cross(vec3(0, 1, 0), toEye).add(vec3(1e-5, 0, 0)));
    const grow = age.clamp(0, 1).sqrt(), size = vec2(grow.mul(0.05).add(0.012), grow.mul(0.055).add(0.01)).mul(fract(place.w.mul(13.7)).mul(0.7).add(0.65));
    const lift = positionGeometry.y.add(1).mul(0.5);
    const world = place.xyz.add(right.mul(positionGeometry.x).mul(size.x).mul(lift.mul(0.5).add(0.5))).add(vec3(0, 1, 0).mul(lift.mul(size.y))).add(normalize(toEye).mul(0.02));
    material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1));
    const share = varying(age.clamp(0, 1).oneMinus().mul(age.lessThan(1).select(float(1), float(0))).mul(fadeOut(11, 17, distance)));
    const point = varying(vec2(positionGeometry.x, lift)), away = varying(toEye.negate());
    material.fragmentNode = Fn(() => {
      // Two arcs of thrown water and a bright foot.
      const arc = exp(point.x.abs().sub(point.y.mul(0.75).add(0.12)).pow(2).mul(-60)).mul(fadeOut(0.55, 1, point.y));
      const foot = exp(point.x.mul(point.x).mul(3).add(point.y.mul(point.y).mul(40)).negate()).mul(0.8);
      return vec4(air.mistLight(away.normalize()).mul(1.25), arc.add(foot).min(1).mul(share).mul(0.6));
    })();
    const plane = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    for (let i = 0; i < SPLASHES; i++) this.#places.setW(i, -99);
    geometry.setAttribute('place', this.#places);
    geometry.instanceCount = SPLASHES;
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'splashes';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 29;
  }

  /** `heightAt` gives the surface below the open sky. */
  update(dt: number, rain: number, covered: boolean, camera: PerspectiveCamera, heightAt: (x: number, z: number) => number): void {
    this.#now.value += dt;
    this.mesh.visible = rain > 0.05 && !covered;
    if (!this.mesh.visible) return;
    this.#owed = Math.min(40, this.#owed + (dt * rain * SPLASHES) / SPLASH_SECONDS);
    if (this.#owed < 1) return;
    camera.getWorldDirection(this.#ahead);
    this.#flat.set(this.#ahead.x, this.#ahead.z).normalize();
    this.#places.clearUpdateRanges();
    for (; this.#owed >= 1; this.#owed--) {
      // Mostly in front of the player, where they are seen.
      const r = 1 + 14 * this.#rng.next() ** 1.4, a = (this.#rng.next() - 0.5) * 2.4;
      const x = camera.position.x + (this.#flat.x * Math.cos(a) - this.#flat.y * Math.sin(a)) * r;
      const z = camera.position.z + (this.#flat.y * Math.cos(a) + this.#flat.x * Math.sin(a)) * r;
      this.#places.setXYZW(this.#next, x, heightAt(x, z), z, this.#now.value + this.#rng.next() * dt);
      this.#places.addUpdateRange(this.#next * 4, 4);
      this.#next = (this.#next + 1) % SPLASHES;
    }
    this.#places.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
