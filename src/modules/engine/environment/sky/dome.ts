import { BackSide, BoxGeometry, Mesh, NodeMaterial, type Node } from 'three/webgpu';
import { cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cross, dot, float, Fn, fract, normalize, positionGeometry, screenCoordinate, smoothstep, texture3D, varying, vec3, vec4 } from 'three/tsl';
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
    material.side = BackSide;
    material.fog = false;
    material.lights = false;
    material.depthWrite = false;
    const direction = varying(positionGeometry);
    // On the far plane: no size to choose, nothing is ever behind it. Without reversed depth it stays a few steps in front of it (100 km):
    // rounding put single triangles of the box behind the plane, and a pale wedge of nothing stood in the sky.
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(positionGeometry.add(cameraPosition), 1)).toVar();
    material.vertexNode = vec4(clip.xy, reversedDepth ? float(0) : clip.w.mul(0.999998), clip.w);
    material.fragmentNode = Fn(() => {
      const d = normalize(direction).toVar();
      const color = this.color(d, true).toVar();
      // Half a step of noise hides the steps of 8-bit screens in smooth skies.
      const noise = fract(fract(dot(screenCoordinate, vec3(0.06711056, 0.00583715, 0).xy)).mul(52.9829189)).sub(0.5);
      return vec4(color.mul(noise.mul(0.022).add(1)).max(0), 1);
    })();
    this.mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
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
