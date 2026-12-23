import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, NodeMaterial, Vector3, type Node, type PerspectiveCamera } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cross, exp, Fn, normalize, screenSize, varying, vec3, vec4 } from 'three/tsl';
import type { GameContext, Rng, Vec3 } from '@contracts';
import { sharedUniform, type Air } from '../sky/air.ts';
import { lightningBolt } from './bolt.ts';

const MAX_POINTS = 220;
const SOUND_SPEED = 343;
const COLOR = [0.72, 0.8, 1.15] as const;
/** Brightness over time: a leader, the main stroke, two weaker strokes through the same channel. */
const STROKES = [[0, 0.35], [0.045, 1], [0.13, 0.55], [0.24, 0.7]] as const;
const DECAY = 26;
const LIFE = 0.55;

/** Strikes in a storm: a bolt, a flash in the clouds and on the city, and thunder when the sound arrives. */
export class Lightning {
  readonly mesh: Mesh<BufferGeometry, NodeMaterial>;
  readonly #ctx: GameContext;
  readonly #air: Air;
  readonly #rng: Rng;
  readonly #glow = sharedUniform.float(0);
  readonly #position = new BufferAttribute(new Float32Array(MAX_POINTS * 2 * 3), 3);
  readonly #along = new BufferAttribute(new Float32Array(MAX_POINTS * 2 * 3), 3);
  readonly #side = new BufferAttribute(new Float32Array(MAX_POINTS * 2 * 2), 2);
  readonly #index = new BufferAttribute(new Uint16Array(MAX_POINTS * 6), 1);
  readonly #thunder: Array<{ position: Vec3; distance: number; strength: number; wait: number }> = [];
  readonly #heading = new Vector3();
  #age = Infinity;
  #power = 0;
  #wait = 3;

  constructor(ctx: GameContext, air: Air, rng: Rng) {
    this.#ctx = ctx;
    this.#air = air;
    this.#rng = rng;
    const material = new NodeMaterial();
    material.name = 'environment / lightning';
    material.transparent = true;
    material.blending = AdditiveBlending;
    material.depthWrite = false;
    material.fog = false;
    material.lights = false;
    material.side = DoubleSide;
    const place = attribute<'vec3'>('position', 'vec3'), along = attribute<'vec3'>('along', 'vec3'), side = attribute<'vec2'>('side', 'vec2');
    const toEye = cameraPosition.sub(place).toVar(), distance = toEye.length();
    const zoom = (cameraProjectionMatrix as unknown as { element(i: number): Node<'vec4'> }).element(1).y;
    const pixel = distance.mul(2).div(zoom.mul(screenSize.y));
    const width = distance.mul(0.0035).max(pixel.mul(5)).add(3);
    const world = place.add(normalize(cross(along, toEye)).mul(side.x).mul(width));
    material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1));
    const across = varying(side.x), strength = varying(side.y.mul(air.transmittance(place).a.max(0.12)));
    material.fragmentNode = Fn(() => {
      const r2 = across.mul(across), core = exp(r2.mul(-170)).mul(16), halo = exp(r2.mul(-7)).mul(0.55).mul(r2.oneMinus());
      return vec4(vec3(...COLOR).mul(core.add(halo)).mul(strength).mul(this.#glow), 1);
    })();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.#position);
    geometry.setAttribute('along', this.#along);
    geometry.setAttribute('side', this.#side);
    geometry.setIndex(this.#index);
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'lightning';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 25;
  }

  update(dt: number, perMinute: number, cloudBase: number, camera: PerspectiveCamera): void {
    if (perMinute > 0.05) {
      this.#wait -= dt;
      if (this.#wait <= 0) {
        this.#wait = (60 / perMinute) * (0.25 + 1.5 * this.#rng.next());
        // Two of three strikes fall where the player looks, otherwise nobody would see them.
        this.strike(cloudBase, camera, this.#rng.next() < 0.67);
      }
    }
    for (let i = this.#thunder.length - 1; i >= 0; i--) {
      const t = this.#thunder[i]!;
      if ((t.wait -= dt) > 0) continue;
      this.#thunder.splice(i, 1);
      this.#ctx.events.emit('env:thunder', { position: t.position, distance: t.distance, strength: t.strength });
    }
    if (this.#age > LIFE) return;
    this.#age += dt;
    let light = 0;
    for (const [at, power] of STROKES) if (this.#age >= at) light += power * Math.exp((at - this.#age) * DECAY);
    if (this.#age > LIFE) light = 0;
    this.mesh.visible = light > 0.003;
    this.#glow.value = light;
    this.#air.flash.value.set(COLOR[0], COLOR[1], COLOR[2]).multiplyScalar(light * this.#power);
  }

  strike(cloudBase: number, camera: PerspectiveCamera, inView: boolean): void {
    const rng = this.#rng, eye = camera.position;
    camera.getWorldDirection(this.#heading);
    const ahead = Math.atan2(this.#heading.x, this.#heading.z);
    const angle = inView ? ahead + (rng.next() - 0.5) * 1.1 : rng.next() * Math.PI * 2, distance = 500 + 4200 * rng.next() ** 1.3;
    const x = eye.x + Math.sin(angle) * distance, z = eye.z + Math.cos(angle) * distance;
    const top = Math.max(cloudBase, eye.y + 400) + 60;
    this.#draw(lightningBolt({ x: x + (rng.next() - 0.5) * 500, y: top, z: z + (rng.next() - 0.5) * 500 }, { x, y: 0, z }, rng));
    this.#age = 0;
    this.#power = 0.5 * Math.min(1.6, 1500 / distance) + 0.08;
    const position: Vec3 = [x, 200, z], strength = Math.min(1, Math.max(0.08, 700 / distance));
    this.#thunder.push({ position, distance, strength, wait: distance / SOUND_SPEED });
    this.#ctx.events.emit('env:lightning', { position, distance, thunderIn: distance / SOUND_SPEED });
  }

  #draw(lines: ReturnType<typeof lightningBolt>): void {
    let v = 0, n = 0;
    for (const line of lines) {
      if (v + line.length * 2 > MAX_POINTS * 2) break;
      line.forEach((p, i) => {
        const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!;
        for (const s of [-1, 1]) {
          this.#position.setXYZ(v, p.x, p.y, p.z);
          this.#along.setXYZ(v, b.x - a.x, b.y - a.y, b.z - a.z);
          this.#side.setXY(v++, s, p.strength);
        }
        if (i > 0) for (const k of [-4, -3, -2, -2, -3, -1]) this.#index.setX(n++, v + k);
      });
    }
    this.mesh.geometry.setDrawRange(0, n);
    for (const a of [this.#position, this.#along, this.#side, this.#index]) a.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
