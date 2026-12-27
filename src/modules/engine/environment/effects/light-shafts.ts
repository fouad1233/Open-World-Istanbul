import { Matrix3, Matrix4, Vector2, Vector3, Vector4, type Node, type PerspectiveCamera, type Scene, type SpotLight } from 'three/webgpu';
import { atan, dot, exp, float, Fn, If, int, interleavedGradientNoise, Loop, mix, screenCoordinate, smoothstep, sqrt, tan, uniform, uniformArray, vec2, vec3 } from 'three/tsl';
import type { QualityLevel, QualityPreset, RenderService } from '@contracts';
import type { PostEffect } from '@contracts/ext/render.ts';
import type { SunLight } from '../light/sun-light.ts';
import { hazePhaseNode, type Air } from '../sky/air.ts';
import type { WeatherLook } from '../weather/looks.ts';
import { dustOf, Ranking, strengthOf } from './shaft-math.ts';

/** Steps from the eye to the end of the shadow maps, and lamps that glow in the air. */
const STEPS: Record<QualityLevel, number> = { low: 0, medium: 8, high: 14, ultra: 16 };
const LAMPS: Record<QualityLevel, number> = { low: 0, medium: 8, high: 16, ultra: 16 };
const MOST_LAMPS = 16;
/** Looks into the cone of a lamp. */
const LAMP_LOOKS: Record<QualityLevel, number> = { low: 0, medium: 3, high: 4, ultra: 4 };
/** Metres: how far lamps glow in the air. */
const LAMP_REACH = 140;
/** Nearer than this to the lamp its halo (`lights/glow.ts`) shines, not the air. */
const LAMP_CORE = 0.7;
/** Metres in which the dust of the rays thins out: near rays stand clear, far ones do not add up to milk. */
const DUST_REACH = 40;
/** Mist throws less light forward than the sun gives it, as in `SkyLight.finish`. */
const MIST_SHARE = 0.3;
/** Below this share of white nothing is painted. */
const LEAST = 0.012;

const live = <T, K extends string>(value: T, read: (value: T) => T): Node<K> => uniform(value as never).onRenderUpdate(() => read(value)) as unknown as Node<K>;

/**
 * Light one can see in the air. The fog of the materials adds sunlight as if nothing stood in its way; this takes away what lies in
 * the shadow and adds a little where rays fall between shadows. At night the nearest lamps shine into the mist.
 */
export class LightShafts implements PostEffect {
  readonly name = 'light shafts';
  readonly share = 0.25;
  readonly #render: RenderService;
  readonly #air: Air;
  readonly #sun: SunLight;
  readonly #clouds: (position: Node<'vec3'>) => Node<'float'>;
  readonly #key = uniform(new Vector3());
  readonly #toSun = uniform(new Vector3(0, 1, 0));
  readonly #dust = uniform(0);
  readonly #day = uniform(0);
  readonly #count = uniform(0, 'int');
  /** From the eye to the lamp, range. */
  readonly #place = Array.from({ length: MOST_LAMPS }, () => new Vector4());
  readonly #color = Array.from({ length: MOST_LAMPS }, () => new Vector4());
  /** Direction and cosine of the outer edge. The cosine of the inner one is the w of the colour. */
  readonly #aim = Array.from({ length: MOST_LAMPS }, () => new Vector4());
  readonly #spots: SpotLight[] = [];
  #ranking = new Ranking<SpotLight>(MOST_LAMPS);
  #level: QualityLevel = 'low';
  /** The switch of the F3 panel. */
  #wanted = true;
  #fits = false;
  #remove: (() => void) | undefined;

  constructor(render: RenderService, air: Air, sun: SunLight, clouds: (position: Node<'vec3'>) => Node<'float'>) {
    this.#render = render;
    this.#air = air;
    this.#sun = sun;
    this.#clouds = clouds;
  }

  get active(): boolean {
    return this.#day.value > 0 || this.#count.value > 0;
  }

  get on(): boolean {
    return !!this.#remove;
  }

  set on(wanted: boolean) {
    this.#wanted = wanted;
    if (wanted && this.#fits) this.#remove ??= this.#render.addPostEffect?.(this);
    else {
      this.#remove?.();
      this.#remove = undefined;
    }
  }

  configure(quality: QualityPreset): void {
    this.#level = quality.level;
    // A phone has no glow whatever its level is called, and no shafts either.
    this.#fits = STEPS[quality.level] > 0 && quality.bloom;
    this.#ranking = new Ranking(LAMPS[quality.level]);
    this.on = this.#wanted;
  }

  /** Every picture, before it is drawn. */
  update(look: WeatherLook, toSun: Vector3, key: Vector3, night: number): void {
    if (!this.on) return;
    const { camera, scene } = this.#render;
    this.#key.value.copy(key);
    this.#toSun.value.copy(toSun);
    this.#dust.value = dustOf(look.haze, look.mist, toSun.y);
    this.#day.value = strengthOf(Math.max(key.x, key.y, key.z), look.haze, look.mist, this.#dust.value, toSun.y) > LEAST ? 1 : 0;
    this.#chooseLamps(look, night, camera, scene);
  }

  #chooseLamps(look: WeatherLook, night: number, camera: PerspectiveCamera, scene: Scene): void {
    this.#count.value = 0;
    if (night < 0.05) return;
    // The lights service keeps its real lamps as a fixed pool in the scene.
    if (!this.#spots.length) for (const o of scene.children) if ((o as SpotLight).isSpotLight) this.#spots.push(o as SpotLight);
    const best = this.#ranking, eye = camera.position;
    best.clear();
    for (const s of this.#spots) {
      if (!s.visible || s.intensity <= 0) continue;
      const d = s.position.distanceTo(eye);
      if (d < LAMP_REACH) best.offer(s, (s.intensity * (1 - d / LAMP_REACH)) / (d + 6));
    }
    const { count } = best, clear = look.haze * 2.5;
    for (let i = 0; i < count; i++) {
      const s = best.items[i]!, d = s.position.distanceTo(eye), mist = look.mist * Math.exp(-Math.max(0, s.position.y) / look.mistHeight);
      const strength = s.intensity * (clear + mist) * Math.exp(-(look.haze + mist) * d) * Math.min(1, (1 - d / LAMP_REACH) * 3) * best.share(i) * (0.6 / (4 * Math.PI));
      this.#place[i]!.set(s.position.x - eye.x, s.position.y - eye.y, s.position.z - eye.z, s.distance);
      const inner = Math.cos(s.angle * (1 - s.penumbra)), outer = s.angle > 3 ? -3 : Math.cos(s.angle), { r, g, b } = s.color;
      this.#color[i]!.set(r * strength, g * strength, b * strength, s.angle > 3 ? -2 : inner);
      const aim = this.#aim[i]!, { x, y, z } = s.target.position;
      aim.set(x - s.position.x, y - s.position.y, z - s.position.z, 0).normalize().w = outer;
    }
    this.#count.value = count;
  }

  paint({ uv, metres }: { uv: Node<'vec2'>; metres: Node<'float'> }): Node<'vec3'> {
    const { camera } = this.#render;
    const lens = live<Vector2, 'vec2'>(new Vector2(), (v) => v.set(1 / camera.projectionMatrix.elements[0]!, 1 / camera.projectionMatrix.elements[5]!));
    const turn = live<Matrix3, 'mat3'>(new Matrix3(), (m) => m.setFromMatrix4(camera.matrixWorld as Matrix4));
    const eye = live<Vector3, 'vec3'>(new Vector3(), (v) => v.copy(camera.position));

    const way = turn.mul(vec3(uv.mul(2).sub(1).mul(vec2(1, -1)).mul(lens), -1)).toConst(), stretch = way.length().toConst();
    const direction = way.div(stretch).toConst() as Node<'vec3'>, distance = metres.mul(stretch).toConst();
    const noise = interleavedGradientNoise(screenCoordinate.xy).toConst(), light = vec3(0).toVar();
    If(this.#day.greaterThan(0), () => light.assign(this.#sunlight(eye, direction, distance, noise)));
    If(this.#count.greaterThan(int(0)), () => light.addAssign(this.#lamplight(direction, distance.min(LAMP_REACH * 1.5), noise)));
    return light as unknown as Node<'vec3'>;
  }

  #sunlight(eye: Node<'vec3'>, direction: Node<'vec3'>, distance: Node<'float'>, noise: Node<'float'>): Node<'vec3'> {
    const { haze, mist, mistHeight } = this.#air, steps = STEPS[this.#level], shadow = this.#sun.shadow;
    const reach = distance.min(shadow?.reach ?? 1).toConst(), lit = shadow?.ray(direction) ?? ((): Node<'float'> => float(1));
    const depth = float(0).toVar(), all = float(0).toVar(), bright = float(0).toVar(), open = float(0).toVar(), dusty = float(0).toVar();
    Loop({ start: 0, end: steps, type: 'int' }, ({ i }: { i: Node<'int'> }) => {
      // Short steps near the eye, long ones far away.
      const x = float(i).add(noise).div(steps).toConst(), t = reach.mul(x).mul(x.mul(0.6).add(0.4)).toConst(), long = reach.mul(x.mul(1.2).add(0.4)).div(steps).toConst();
      const fog = mist.mul(exp(eye.y.add(direction.y.mul(t)).max(0).div(mistHeight).negate())).toConst();
      depth.addAssign(haze.add(fog).mul(long));
      const given = haze.add(fog.mul(MIST_SHARE)).mul(long).mul(exp(depth.negate())).toConst(), sun = lit(t).toConst();
      all.addAssign(given);
      bright.addAssign(given.mul(sun));
      open.addAssign(long.mul(sun));
      dusty.addAssign(long.mul(sun).mul(exp(t.div(-DUST_REACH))));
    });
    // Rays are seen beside shadows. A place that lies in the sun as a whole gets no veil.
    const between = open.div(reach.max(0.1)).oneMinus().mul(2.2).clamp(0, 1);
    const extra = this.#dust.mul(dusty).mul(between);
    const phase = hazePhaseNode(dot(direction, this.#toSun).min(0.965));
    return this.#key.mul(phase).mul(bright.sub(all).add(extra)).mul(this.#clouds(eye.add(direction.mul(reach.mul(0.5))) as Node<'vec3'>)) as unknown as Node<'vec3'>;
  }

  /** Lamp in even fog: along the ray its light is spread evenly over the angle seen from the lamp, so a few looks at even angles are exact but for the edge of the cone. */
  #lamplight(direction: Node<'vec3'>, distance: Node<'float'>, noise: Node<'float'>): Node<'vec3'> {
    const place = uniformArray(this.#place, 'vec4'), color = uniformArray(this.#color, 'vec4'), aim = uniformArray(this.#aim, 'vec4'), looks = LAMP_LOOKS[this.#level];
    return Fn(() => {
      const sum = vec3(0).toVar();
      Loop({ start: int(0), end: this.#count as unknown as Node<'int'>, type: 'int' }, ({ i }: { i: Node<'int'> }) => {
        const p = (place.element(i) as unknown as Node<'vec4'>).toConst(), c = (color.element(i) as unknown as Node<'vec4'>).toConst(), a = (aim.element(i) as unknown as Node<'vec4'>).toConst();
        const middle = dot(p.xyz, direction).toConst(), h2 = dot(p.xyz, p.xyz).sub(middle.mul(middle)).toConst();
        If(h2.lessThan(p.w.mul(p.w)), () => {
          const h = sqrt(h2.max(LAMP_CORE * LAMP_CORE)).toConst(), from = atan(middle.negate().div(h)).toConst(), to = atan(distance.sub(middle).div(h)).toConst();
          const seen = float(0).toVar();
          for (let k = 0; k < looks; k++) {
            const t = middle.add(h.mul(tan(mix(from, to, noise.add(k).div(looks)))));
            const q = direction.mul(t).sub(p.xyz).toConst(), d2 = dot(q, q).max(0.01).toConst();
            const fade = d2.div(p.w.mul(p.w)).toConst();
            seen.addAssign(smoothstep(a.w, c.w, dot(q, a.xyz).div(sqrt(d2))).mul(fade.mul(fade).oneMinus().max(0)));
          }
          sum.addAssign(c.rgb.mul(seen.mul(to.sub(from)).div(h.mul(looks))));
        });
      });
      return sum;
    })() as unknown as Node<'vec3'>;
  }

  /** Shade takes light from the air, never from the thing behind it. */
  blend(light: Node<'vec3'>, layer: Node<'vec3'>): Node<'vec3'> {
    return light.add(layer).max(light.mul(0.35)) as unknown as Node<'vec3'>;
  }

  dispose(): void {
    this.#remove?.();
    this.#remove = undefined;
  }
}
