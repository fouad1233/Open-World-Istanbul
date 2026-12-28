import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, NodeMaterial, type Node } from 'three/webgpu';
import { cameraProjectionMatrix, cameraWorldMatrix, cross, dot, float, Fn, fract, normalize, positionGeometry, screenCoordinate, smoothstep, texture3D, varying, vec2, vec3, vec4 } from 'three/tsl';
import { fadeOut, hazePhaseNode, sharedUniform, type Air } from './air.ts';
import type { Clouds } from './clouds.ts';

/** Sun and moon are drawn a little larger than life; the eye remembers them that way. */
const SUN_RADIUS = 0.0085;
const MOON_RADIUS = 0.0095;

/** The visible sky: air, moon, sun, clouds and mist, drawn on the far plane behind everything else. */
export class Dome {
  readonly mesh: Mesh;
  readonly sunDisc = sharedUniform.vec3();
  readonly moon = sharedUniform.vec3(0, 1, 0);
  /** Light of the lit side, and the glow around it. */
  readonly moonColor = sharedUniform.vec3();
  readonly moonGlow = sharedUniform.vec3();
  readonly #air: Air;
  readonly #clouds: Clouds;

  constructor(air: Air, clouds: Clouds, reversedDepth: boolean) {
    this.#air = air;
    this.#clouds = clouds;
    const material = new NodeMaterial();
    material.name = 'environment / sky';
    material.side = DoubleSide;
    material.fog = false;
    material.lights = false;
    material.depthWrite = false;
    // One triangle over the whole picture, on the far plane: nothing is ever behind it. A box around the camera had corners behind the eye, and
    // WebGL2 shaded one of its triangles wrongly: a pale wedge with hard edges stood in the sky.
    const row = (i: number): Node<'vec4'> => (cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(i), at = positionGeometry.xy;
    const ray = vec3(at.add(row(2).xy).div(vec2(row(0).x, row(1).y)), -1);
    const direction = varying(cameraWorldMatrix.mul(vec4(ray, 0)).xyz);
    material.vertexNode = vec4(at, reversedDepth ? 0 : 0.999998, 1);
    material.fragmentNode = Fn(() => {
      const d = normalize(direction).toVar();
      const color = this.color(d, true).toVar();
      // Half a step of noise hides the steps of 8-bit screens in smooth skies.
      const noise = fract(fract(dot(screenCoordinate, vec3(0.06711056, 0.00583715, 0).xy)).mul(52.9829189)).sub(0.5);
      return vec4(color.mul(noise.mul(0.022).add(1)).max(0), 1);
    })();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'sky';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1000;
  }

  /** Everything the sky shows in a direction. Mirrors leave the sun disc out: the sun light makes its own highlight. */
  color(direction: Node<'vec3'>, discs: boolean): Node<'vec3'> {
    // One expression without assignments: water and particles use it outside of a Fn.
    const air = this.#air.light(direction);
    const clouds = this.#clouds.over(direction).toVar();
    const color = (discs ? air.add(this.#discs(direction)) : air).mul(clouds.a).add(clouds.rgb)
      .add(this.#air.flash.mul(clouds.a.oneMinus().mul(0.85).add(0.15)));
    const mist = this.#air.mistToSky(direction);
    return this.#air.mistLight(direction).mul(mist.oneMinus()).add(color.mul(mist));
  }

  #discs(direction: Node<'vec3'>): Node<'vec3'> {
    const above = smoothstep(-0.004, 0.002, direction.y);
    const sunEdge = direction.sub(this.#air.sun).length().div(SUN_RADIUS);
    const sun = this.sunDisc.mul(fadeOut(0.94, 1.06, sunEdge)).mul(sunEdge.min(1).pow(2).mul(0.5).oneMinus());

    // The lit half of the moon follows from where sun and moon really stand.
    const right = normalize(cross(vec3(0, 1, 0), this.moon)), up = cross(this.moon, right);
    const offset = direction.sub(this.moon).div(MOON_RADIUS);
    const a = dot(offset, right), b = dot(offset, up), r2 = a.mul(a).add(b.mul(b));
    const normal = right.mul(a).add(up.mul(b)).sub(this.moon.mul(r2.oneMinus().max(0).sqrt()));
    const lit = smoothstep(-0.03, 0.22, dot(normal, this.#air.sun)).add(0.006);
    const seas = texture3D(this.#clouds.noise, vec3(a, b, 0.4).mul(0.19).add(0.31)).level(float(0)).a;
    const craters = texture3D(this.#clouds.noise, vec3(a, b, 0.4).mul(0.55)).level(float(0)).g;
    const ground = smoothstep(0.36, 0.62, seas).mul(0.5).add(0.5).mul(craters.mul(0.3).add(0.8));
    const facing = dot(direction, this.moon);
    const disc = fadeOut(0.95, 1.05, r2.sqrt()).mul(smoothstep(0, 0.1, facing));
    const moon = this.moonColor.mul(lit).mul(ground).mul(disc).add(this.moonGlow.mul(hazePhaseNode(facing)));
    return sun.add(moon).mul(above);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as NodeMaterial).dispose();
  }
}
