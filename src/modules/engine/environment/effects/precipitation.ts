import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NodeMaterial, PlaneGeometry, Vector3, type Node, type PerspectiveCamera } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cos, cross, exp, float, Fn, fract, normalize, positionGeometry, screenSize, sin, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import type { Rng } from '@contracts';
import { fleeting } from '@kit/render/fleeting.ts';
import { fadeOut, sharedUniform, type Air } from '../sky/air.ts';

/** Boxes around the camera in metres. Drops that leave one side come back on the other. */
const BOXES = [9, 26, 70] as const;
const SHARES = [0.3, 0.35, 0.35] as const;

type Kind = 'rain' | 'snow';

const KINDS = {
  /** `shutter`: seconds a drop is smeared over; `width` in metres per box. */
  rain: { fall: 8.6, shutter: 0.034, widths: [0.0026, 0.0065, 0.022], drift: 0.55 },
  snow: { fall: 1.25, shutter: 0, widths: [0.0085, 0.014, 0.032], drift: 0.6 },
} as const;

/**
 * Rain or snow: thousands of drops in three nested boxes that travel with the camera. Everything moves in the vertex
 * shader; the CPU only adds up how far wind and gravity have carried the air.
 */
export class Precipitation {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>;
  /** Drops nearer than this stay away: the camera stands under a roof. */
  readonly dryRadius = sharedUniform.float(0);
  readonly #kind: Kind;
  readonly #count: number;
  readonly #shift: Array<Node<'vec3'> & { value: Vector3 }>;
  /** Velocity of the drops relative to the camera. */
  readonly #flow = sharedUniform.vec3(0, -9, 0);
  readonly #turn = sharedUniform.float(0);
  readonly #strength = sharedUniform.float(0);
  readonly #fallen = new Vector3();
  readonly #eye = new Vector3(NaN, 0, 0);
  readonly #eyeSpeed = new Vector3();

  constructor(kind: Kind, count: number, air: Air, rng: Rng) {
    this.#kind = kind;
    this.#count = count;
    this.#shift = BOXES.map(() => sharedUniform.vec3());
    const look = KINDS[kind], rain = kind === 'rain';
    const material = new NodeMaterial();
    material.name = `environment / ${kind}`;
    material.transparent = true;
    material.depthWrite = false;
    material.fog = false;
    material.lights = false;
    material.side = DoubleSide;

    fleeting(material);

    const seed = attribute<'vec4'>('seed', 'vec4');
    const pick = (values: readonly (Node | number)[]): Node<'float'> => {
      const [a, b, c] = values.map((v) => float(v as number)) as unknown as [Node<'float'>, Node<'float'>, Node<'float'>];
      return seed.w.lessThan(0.5).select(a, seed.w.lessThan(1.5).select(b, c));
    };
    const box = pick(BOXES).toVar();
    const shift = seed.w.lessThan(0.5).select(this.#shift[0]!, seed.w.lessThan(1.5).select(this.#shift[1]!, this.#shift[2]!));
    const local = fract(seed.xyz.add(shift)).sub(0.5).toVar();
    let centre: Node<'vec3'> = cameraPosition.add(local.mul(box));
    if (!rain) {
      const phase = seed.x.mul(91).add(seed.z.mul(57)).toVar(), swing = this.#turn.mul(seed.y.mul(1.4).add(0.7));
      centre = centre.add(vec3(sin(swing.add(phase)), sin(swing.mul(0.7).add(phase.mul(1.7))).mul(0.3), cos(swing.mul(0.83).add(phase))).mul(0.16));
    }
    centre = centre.toVar();
    const toEye = cameraPosition.sub(centre).toVar(), distance = toEye.length().max(0.02).toVar();
    const zoom = (cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(1).y;
    const pixel = distance.mul(2).div(zoom.mul(screenSize.y));
    // Every drop has its own size; thinner than a pixel means fainter, not thinner.
    const real = pick(look.widths).mul(seed.y.mul(0.8).add(0.6)), width = real.max(pixel.mul(rain ? 1 : 1.7)).toVar();
    const thin = real.div(width).pow(rain ? 0.75 : 1.1);
    let position: Node<'vec3'>;
    if (rain) {
      const along = this.#flow.mul(look.shutter * 0.5).mul(seed.x.mul(0.5).add(0.75));
      const side = normalize(cross(along, toEye).add(vec3(1e-5, 0, 0)));
      position = centre.add(along.mul(positionGeometry.y)).add(side.mul(width).mul(positionGeometry.x));
    } else {
      const right = normalize(cross(vec3(0, 1, 0), toEye).add(vec3(1e-5, 0, 0)));
      position = centre.add(right.mul(positionGeometry.x).add(normalize(cross(toEye, right)).mul(positionGeometry.y)).mul(width));
    }
    material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(position, 1));
    // Drops appear and vanish softly at the walls of their box, and never right in front of the lens.
    const edge = fadeOut(0.36, 0.5, local.abs().x.max(local.abs().y).max(local.abs().z));
    const lens = smoothstep(0.35, 1.3, distance), dry = smoothstep(this.dryRadius, this.dryRadius.add(1.5), distance);
    const share = varying(edge.mul(lens).mul(dry).mul(thin).mul(this.#strength));
    const point = varying(positionGeometry.xy as Node<'vec2'>), away = varying(toEye.negate());
    material.fragmentNode = Fn(() => {
      const light = air.mistLight(away.normalize());
      if (rain) {
        // A drop is a lens that shows the whole sky upside down: brighter than its surroundings, with a hot core.
        const across = float(1).sub(point.x.abs()), ends = float(1).sub(point.y.abs()).min(0.35).div(0.35);
        return vec4(light.mul(across.mul(0.5).add(1.02)), across.mul(ends).mul(share).mul(0.5));
      }
      const r2 = point.dot(point);
      return vec4(light.mul(1.35), exp(r2.mul(-2.6)).mul(fadeOut(0.7, 1, r2)).mul(share).mul(0.95));
    })();

    const plane = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry(), seeds = new Float32Array(count * 4);
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    for (let i = 0; i < count; i++) {
      const r = rng.next();
      seeds.set([rng.next(), rng.next(), rng.next(), r < SHARES[0] ? 0 : r < SHARES[0] + SHARES[1] ? 1 : 2], i * 4);
    }
    geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = kind;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 30;
  }

  update(dt: number, amount: number, wind: Vector3, camera: PerspectiveCamera): void {
    this.mesh.visible = amount > 0.01;
    if (!this.mesh.visible) return;
    const { fall, drift } = KINDS[this.#kind];
    this.mesh.geometry.instanceCount = Math.ceil(this.#count * Math.min(1, amount));
    this.#strength.value = Math.min(1, 0.55 + amount * 0.6);
    this.#turn.value += dt;

    const eye = camera.position;
    if (dt > 0 && this.#eye.distanceTo(eye) < 60 * dt + 5) {
      const follow = Math.min(1, dt * 12);
      this.#eyeSpeed.x += ((eye.x - this.#eye.x) / dt - this.#eyeSpeed.x) * follow;
      this.#eyeSpeed.y += ((eye.y - this.#eye.y) / dt - this.#eyeSpeed.y) * follow;
      this.#eyeSpeed.z += ((eye.z - this.#eye.z) / dt - this.#eyeSpeed.z) * follow;
    } else this.#eyeSpeed.set(0, 0, 0);
    this.#eye.copy(eye);
    const vx = wind.x * drift, vz = wind.z * drift;
    this.#fallen.x += vx * dt;
    this.#fallen.y -= fall * dt;
    this.#fallen.z += vz * dt;
    this.#flow.value.set(vx - this.#eyeSpeed.x, -fall - this.#eyeSpeed.y, vz - this.#eyeSpeed.z);
    for (let i = 0; i < BOXES.length; i++) {
      const b = BOXES[i]!, s = this.#shift[i]!.value;
      s.set(wrap((this.#fallen.x - eye.x) / b), wrap((this.#fallen.y - eye.y) / b), wrap((this.#fallen.z - eye.z) / b));
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function wrap(v: number): number {
  return v - Math.floor(v);
}
