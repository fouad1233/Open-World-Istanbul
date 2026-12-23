import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Matrix3, Mesh, NodeMaterial, PlaneGeometry } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, exp, float, Fn, positionGeometry, renderGroup, screenSize, uniform, varying, vec4 } from 'three/tsl';
import type { Rng } from '@contracts';
import { fadeOut, sharedUniform, type Air } from './air.ts';
import { LATITUDE } from './astronomy.ts';
import type { Clouds } from './clouds.ts';
import type { Dome } from './dome.ts';
import { BRIGHT_STARS } from './star-catalogue.ts';

const FAINT = 900;

/** Real bright stars plus invented faint ones, each a tiny disc of constant size on the screen. One draw call. */
export class Stars {
  readonly mesh: Mesh;
  readonly strength = sharedUniform.float(0);
  readonly #turn = uniform(new Matrix3()).setGroup(renderGroup);
  readonly #time = sharedUniform.float(0);

  constructor(air: Air, clouds: Clouds, dome: Dome, reversedDepth: boolean, rng: Rng) {
    const count = BRIGHT_STARS.length + FAINT;
    const place = new Float32Array(count * 4), tint = new Float32Array(count * 4);
    const add = (i: number, ra: number, dec: number, magnitude: number, index: number): void => {
      const a = (ra / 12) * Math.PI, d = (dec / 180) * Math.PI;
      // Compressed: on a screen the faint stars must stay visible beside Sirius.
      const light = Math.pow(10, -0.4 * 0.62 * magnitude) * 0.85;
      place.set([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d), 1.15 + Math.min(1.5, light)], i * 4);
      const warm = Math.min(1, Math.max(0, (index + 0.1) / 1.7));
      tint.set([light * (0.8 + 0.3 * warm), light * (0.9 - 0.12 * warm), light * (1.12 - 0.62 * warm), rng.range(0, 40)], i * 4);
    };
    BRIGHT_STARS.forEach(([ra, dec, magnitude, index], i) => add(i, ra, dec, magnitude, index));
    for (let i = BRIGHT_STARS.length; i < count; i++) {
      const dec = (Math.asin(rng.range(-0.75, 1)) * 180) / Math.PI;
      add(i, rng.range(0, 24), dec, 5.4 - 2.2 * rng.next() ** 2.4, rng.range(-0.2, 1.3));
    }
    const plane = new PlaneGeometry(2, 2);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('place', new InstancedBufferAttribute(place, 4));
    geometry.setAttribute('tint', new InstancedBufferAttribute(tint, 4));
    geometry.instanceCount = count;

    const material = new NodeMaterial();
    material.name = 'environment / stars';
    material.transparent = true;
    material.blending = AdditiveBlending;
    material.depthWrite = false;
    material.fog = false;
    material.lights = false;
    const placeNode = attribute<'vec4'>('place', 'vec4'), tintNode = attribute<'vec4'>('tint', 'vec4');
    const direction = this.#turn.mul(placeNode.xyz).toVar();
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(direction.add(cameraPosition), 1)).toVar();
    const size = placeNode.w.mul(screenSize.y.div(1080).max(0.75));
    const corner = clip.xy.add(positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(clip.w));
    material.vertexNode = vec4(corner, reversedDepth ? float(0) : clip.w.mul(0.9999999), clip.w);
    const height = direction.y.max(0.001);
    const twinkle = tintNode.w.add(this.#time.mul(tintNode.w.mul(0.11).add(5))).sin().mul(exp(height.mul(-3)).mul(0.5)).add(1);
    const seen = exp(float(-0.16).div(height.add(0.02))).mul(clouds.over(direction).a).mul(air.mistToSky(direction));
    const free = fadeOut(0.9999, 0.99995, dot(direction, dome.moon));
    const light = varying(tintNode.rgb.mul(twinkle).mul(seen).mul(free).mul(this.strength));
    const local = varying(positionGeometry.xy);
    material.fragmentNode = Fn(() => vec4(light.mul(exp(dot(local, local).mul(-3.2))), 1))();

    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'stars';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }

  update(sidereal: number, time: number, strength: number): void {
    this.mesh.visible = strength > 0.004;
    this.strength.value = strength;
    this.#time.value = time;
    const c = Math.cos(sidereal), s = Math.sin(sidereal), cl = Math.cos((LATITUDE * Math.PI) / 180), sl = Math.sin((LATITUDE * Math.PI) / 180);
    // Same axes as `equatorialToWorld`.
    this.#turn.value.set(-s, c, 0, cl * c, cl * s, sl, sl * c, sl * s, -cl);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as NodeMaterial).dispose();
  }
}
