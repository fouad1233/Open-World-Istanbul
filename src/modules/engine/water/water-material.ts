import {
  AddEquation, CustomBlending, DoubleSide, EnvironmentNode, LightingModel, LightingNode, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor,
  type Node, type NodeBuilder, type NodeMaterialParameters,
} from 'three/webgpu';
import {
  cameraViewMatrix, cameraWorldMatrix, context, dot, exp, float, fwidth, If, max, min, mix, normalize, positionView, positionWorld, property, reflect, roughness, select,
  smoothstep, sqrt, vec2, vec3, vec4,
} from 'three/tsl';
import { inMirror, mirror, mirrored } from '@kit/render/mirror.ts';
import { EXTINCTION, fade, fresnel, plainSky, POND, roughFresnel, waterColour } from './optics.ts';
import { rainRings } from './rain-rings.ts';
import { SeaMap } from './sea-map.ts';
import { ORIGIN_STEP, type WaterShared } from './water-shared.ts';
import { SLOPE_VARIANCE } from './wave-formula.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** What a wake adds to the surface below it. */
export interface Disturbance {
  slope: V2;
  /** 0..1 white water. */
  foam: F;
  /** 0..1 how much the ripples are flattened by the turbulence. */
  calm: F;
  /** 0..1 blend over the sea. */
  alpha: F;
}

export interface WaterMaterialOptions {
  shared: WaterShared;
  /** Vertex stage: local position; must also write `p` and `gains`. */
  position: () => V3;
  /** Position relative to the local origin and wave gains per band, as varyings. */
  p: V2;
  gains?: V4;
  disturbance?: () => Disturbance;
  /** Lakes and ponds: no big waves, no map, fresh green water. */
  pond?: boolean;
}

/** Values of the current pixel, shared between the surface and the light loop. */
class Pixel {
  readonly view = property('vec3', 'waterView') as unknown as V3;
  readonly slope = property('vec2', 'waterSlope') as unknown as V2;
  readonly sigma = property('float', 'waterSigma') as unknown as F;
  readonly mirror = property('float', 'waterMirror') as unknown as F;
  readonly ray = property('vec3', 'waterRay') as unknown as V3;
  readonly diffuse = property('vec3', 'waterDiffuse') as unknown as V3;
  readonly foam = property('float', 'waterFoam') as unknown as F;
  readonly alpha = property('float', 'waterAlpha') as unknown as F;
  readonly from = property('vec2', 'waterFrom') as unknown as V2;
  readonly light = property('vec3', 'waterLight') as unknown as V3;
}

interface DirectLight {
  lightDirection: V3;
  lightColor: V3;
  reflectedLight: { directDiffuse: V3; directSpecular: V3 };
}

/** Metres per tile; they fit into `ORIGIN_STEP` a whole number of times, so moving the origin does not move the foam. */
const FOAM_NET = ORIGIN_STEP / 140;
const FOAM_BUBBLES = ORIGIN_STEP / 488;
/**
 * Share of the slope of the waves that moves the picture of the shore. With all of it the image is torn to pieces that only an eye that sees
 * the water move puts together again; painters and photographs of a quiet moment show it like this.
 */
const WAVER = 0.34;
/** Spread of a point light in slope units: the size of the sun disc, and enough to keep single pixels from flashing. */
const GLINT = 0.00035;

/** Foam where `cover` (0..1) asks for it: first single threads of the net, at 1 a closed blanket with a few holes. */
function lather(cover: F, pattern: F): F {
  const from = cover.mul(-0.95).add(0.86);
  return smoothstep(from, from.add(0.34), pattern).mul(smoothstep(0, 0.25, cover)) as unknown as F;
}

/**
 * Sun, moon and lamps glitter on a Gaussian field of facets (Cox and Munk). Sky, shoreline and city lights come from
 * their mirror directions. Everything below the surface is one diffuse colour.
 */
class WaterLighting extends LightingModel {
  readonly #px: Pixel;
  readonly #shared: WaterShared;
  readonly #open: boolean;

  constructor(px: Pixel, shared: WaterShared, open: boolean) {
    super();
    this.#px = px;
    this.#shared = shared;
    this.#open = open;
  }

  override direct(light: unknown): void {
    const { lightDirection, lightColor, reflectedLight } = light as DirectLight, px = this.#px;
    const l = lightDirection.transformDirection(cameraWorldMatrix).toConst() as unknown as V3;
    const h = normalize(l.add(px.view)).toConst();
    const variance = px.sigma.mul(px.sigma).add(GLINT).toConst();
    const miss = h.xz.div(max(h.y, 0.05)).negate().sub(px.slope).toConst();
    const facets = exp(dot(miss, miss).div(variance).mul(-0.5)).div(variance.mul(Math.PI * 2));
    const h2 = h.y.mul(h.y);
    // Facets hide each other at flat angles.
    const flat = max(px.view.y, px.sigma.mul(0.35)).max(0.03);
    const glitter = facets.mul(fresnel(dot(px.view, h).max(0) as unknown as F)).div(flat.mul(4).mul(max(h2.mul(h2), 0.02)));
    const above = smoothstep(-0.01, 0.02, l.y);
    reflectedLight.directSpecular.addAssign(lightColor.mul(min(glitter, 900)).mul(above).mul(px.foam.oneMinus()));
    const irradiance = lightColor.mul(max(l.y, 0)).toConst();
    px.light.addAssign(irradiance);
    reflectedLight.directDiffuse.addAssign(irradiance.mul(px.diffuse).mul(1 / Math.PI));
  }

  override indirect(builder: NodeBuilder): void {
    const px = this.#px, shared = this.#shared;
    const { irradiance, radiance, reflectedLight } = (builder as unknown as { context: { irradiance: V3; radiance: V3; reflectedLight: { indirectDiffuse: V3; indirectSpecular: V3 } } }).context;
    px.light.addAssign(irradiance);
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(px.diffuse).mul(1 / Math.PI));
    const hasSky = (builder as unknown as { environmentNode: unknown }).environmentNode !== null && (builder as unknown as { environmentNode: unknown }).environmentNode !== undefined;
    const sky = (shared.sky ? shared.sky(px.ray) : hasSky ? radiance : plainSky(px.ray)).toVar() as unknown as V3;
    if (shared.sky) {
      // Far or ruffled water smears the clouds, upwards more than sideways: facets that lean towards the eye show higher sky.
      const mirror = shared.sky;
      If(px.sigma.greaterThan(0.05), () => {
        const side = normalize(vec3(px.ray.z.negate(), 0, px.ray.x)).mul(px.sigma);
        const tap = (up: number, aside: number): V3 => mirror(normalize(px.ray.add(vec3(0, px.sigma.mul(up), 0)).add(side.mul(aside))) as unknown as V3);
        const blurred = sky.mul(0.34).add(tap(1.1, 0.7).mul(0.36)).add(tap(2.4, -0.7).mul(0.3));
        sky.assign(mix(sky, blurred, smoothstep(0.05, 0.09, px.sigma)));
      });
    }
    const bare = px.foam.oneMinus().toConst();
    if (this.#open) {
      // How much of the sky is left, and what stands in its place.
      const left = float(1).toVar(), there = vec3(0).toVar(), at = vec3(positionWorld.x, 0, positionWorld.z).toConst() as unknown as V3, known = float(0).toVar();
      If(mirror.sea.greaterThan(0.002), () => {
        known.assign(inMirror(at).mul(mirror.sea));
        const level = vec3(px.view.x.negate(), max(px.view.y, 0.012), px.view.z.negate()), ray = normalize(mix(level, px.ray, WAVER)) as unknown as V3;
        const seen = mirrored(at, ray, px.sigma.mul(WAVER) as unknown as F, 'water').toConst();
        left.assign(mix(1, seen.a.oneMinus(), known));
        there.assign(seen.rgb.mul(known));
      });
      If(known.lessThan(0.998), () => {
        const shore = shared.horizon.skyline(px.from, px.ray, px.sigma.mul(0.9).add(0.01) as unknown as F).toConst(), guess = known.oneMinus();
        // Three tenths of the picture of the shore is haze, which has the colour of the sky right above it.
        left.mulAssign(shore.a.mul(0.7).mul(guess).oneMinus());
        there.addAssign(shore.rgb.mul(px.light).mul((0.7 * 0.55) / Math.PI).mul(guess));
      });
      sky.assign(sky.mul(left).add(there));
      reflectedLight.indirectSpecular.addAssign(shared.horizon.streaks(px.from, px.view, px.slope, px.sigma.max(0.035) as unknown as F, px.mirror).mul(bare));
    }
    reflectedLight.indirectSpecular.addAssign(sky.mul(px.mirror).mul(bare));
  }
}

/** Light of the sky on a level surface. The mirror image comes from `shared.sky`, so the blurred one is not even read. */
class SkyIrradiance extends LightingNode {
  readonly #sky: Node;

  constructor(sky: Node) {
    super();
    this.#sky = sky;
  }

  override setup(builder: NodeBuilder): undefined {
    const level = { getUV: () => vec3(0, 1, 0), getTextureLevel: () => float(1) };
    (builder as unknown as { context: { irradiance: V3 } }).context.irradiance.addAssign((context(this.#sky, level) as unknown as V3).mul(Math.PI));
    return undefined;
  }
}

export class WaterMaterial extends NodeMaterial {
  readonly #options: WaterMaterialOptions;
  readonly #px = new Pixel();
  readonly #blend = property('float', 'waterBlend') as unknown as F;

  constructor(options: WaterMaterialOptions, parameters: NodeMaterialParameters = {}) {
    super();
    this.lights = true;
    this.fog = true;
    this.transparent = true;
    this.forceSinglePass = true;
    this.side = DoubleSide;
    // Colour arrives already weighted: reflections stay bright over clear water.
    this.blending = CustomBlending;
    this.blendEquation = AddEquation;
    this.blendSrc = OneFactor;
    this.blendDst = OneMinusSrcAlphaFactor;
    this.#options = options;
    this.positionNode = options.position();
    const { ray, view } = this.#px;
    this.normalNode = normalize(ray.add(view)).transformDirection(cameraViewMatrix) as unknown as V3;
    this.setValues(parameters);
  }

  override setupLightingModel(): LightingModel {
    return new WaterLighting(this.#px, this.#options.shared, !this.#options.pond);
  }

  override setupEnvironment(builder: NodeBuilder): Node<'vec4'> | null {
    const node = (builder as unknown as { environmentNode: Node | null | undefined }).environmentNode;
    if (!node) return null;
    return (this.#options.shared.sky ? new SkyIrradiance(node) : new EnvironmentNode(node)) as unknown as Node<'vec4'>;
  }

  override setupVariants(): void {
    const px = this.#px, { shared, p, gains, pond, disturbance } = this.#options;
    const { ripples, waves, map, shore, uniforms: u } = shared;
    px.light.assign(vec3(0));
    px.view.assign(normalize(positionView.negate()).transformDirection(cameraWorldMatrix));
    const away = positionView.length().toConst();
    const from = p.sub(u.camera).toConst() as unknown as V2;
    px.from.assign(from);
    const outward = from.div(max(from.length(), 0.01)).toConst();

    const gust = pond ? float(0.5) as unknown as F : ripples.gust(p).toConst() as unknown as F;

    /* ---- what the map says ---- */
    let depth: F, edge: F, beach: F, green: F, exposure: F, current = vec2(0) as unknown as V2, streak = float(0.5) as unknown as F, flowing = float(0) as unknown as F;
    if (pond) {
      depth = float(2) as unknown as F;
      edge = float(50) as unknown as F;
      beach = green = float(0) as unknown as F;
      exposure = float(0.12) as unknown as F;
    } else {
      const coarse = map.seaNode(p).toConst(), near = shore.node(p).toConst(), flow = map.currentNode(p).toConst();
      depth = mix(SeaMap.depth(coarse.y as F), near.y, near.w).toConst() as unknown as F;
      edge = mix(SeaMap.shore(coarse.z as F).add(4), near.x, near.w).toConst() as unknown as F;
      beach = near.z.mul(near.w).toConst() as unknown as F;
      green = coarse.w as unknown as F;
      exposure = coarse.x as unknown as F;
      // No sea under the city: tunnels and underpasses reach below y = 0.
      edge.lessThan(-3.5).and(near.w.greaterThan(0.5)).discard();
      current = flow.zw as unknown as V2;
      flowing = smoothstep(0.12, 0.9, current.length()).toConst() as unknown as F;
      // Threads of the current: constant along the path of the water, so they show where it goes. Gusts bend them.
      const thread = vec2(flow.x.mul(2.2).add(gust.mul(0.35)), p.x.add(p.y).add(u.wander).div(5200)) as unknown as V2;
      // From the air the lines round a headland would be the rings of a target; what is left of them is a breath.
      streak = mix(0.5, ripples.foam.sample(thread).a, fade(60, 380, u.cameraHeight).mul(0.88).add(0.12)).toConst() as unknown as F;
    }

    /* ---- slope of the surface ---- */
    const patch = mix(0.45, 1.35, smoothstep(0.1, 0.9, gust)).mul(mix(1, mix(0.3, 1.35, streak), flowing.mul(0.75)));
    // Sheltered water is not only lower but smoother.
    let amount = patch.mul(mix(0.5, 1.05, smoothstep(0, 0.5, exposure))) as unknown as F;
    const wake = disturbance?.();
    if (wake) amount = amount.mul(wake.calm.mul(-0.75).add(1)) as unknown as F;
    const fine = ripples.nodes(p, current, amount.toConst() as unknown as F);
    let slope = fine.slope, lost = fine.lost, height = float(0) as unknown as F;
    if (gains) {
      const channel = [gains.x, gains.y, gains.z, gains.w] as F[];
      const faded: F[] = [];
      const big = waves.surface(p, gains, (index, band, phase) => {
        const keep = fade(0.8, 2.4, fwidth(phase) as unknown as F).toConst() as unknown as F;
        faded.push(waves.slopeVariance(index).mul(channel[band]!.mul(channel[band]!)).mul(keep.mul(keep).oneMinus()) as unknown as F);
        return keep;
      }).toConst();
      height = big.x as unknown as F;
      slope = slope.add(big.yz) as unknown as V2;
      lost = lost.add(faded.reduce((a, b) => a.add(b) as unknown as F).mul(SLOPE_VARIANCE / 2)) as unknown as F;
    }
    if (wake) slope = slope.add(wake.slope) as unknown as V2;
    const rain = vec2(0).toVar();
    If(u.rain.greaterThan(0.01).and(away.lessThan(45)), () => {
      rain.assign(rainRings(p, u.time, u.rain).mul(fade(12, 45, away as unknown as F)));
    });
    slope = slope.add(rain) as unknown as V2;
    px.slope.assign(slope);
    const variance = lost.add(0.0004).add(u.rain.mul(0.004)).toConst();
    px.sigma.assign(sqrt(variance));

    /* ---- mirror direction ---- */
    const low = max(px.view.y, 0.02).toConst();
    const tangent = sqrt(low.mul(low).oneMinus()).div(low);
    // From a flat angle the slopes that lean towards the eye hide the others.
    const lean = min(variance.mul(tangent), px.sigma.mul(0.9));
    const seen = px.slope.add(outward.mul(lean)).toConst();
    const normal = normalize(vec3(seen.x.negate(), 1, seen.y.negate())).toConst();
    const bounced = reflect(px.view.negate(), normal).toConst();
    px.ray.assign(normalize(vec3(bounced.x, max(bounced.y, bounced.y.mul(-0.4)).max(0.012), bounced.z)));
    roughness.assign(sqrt(px.sigma.mul(1.4142)).clamp(0.04, 0.85));
    const facing = max(dot(normal, px.view), 0.0).toConst() as unknown as F;
    px.mirror.assign(roughFresnel(facing, px.sigma));

    /* ---- foam ---- */
    const net = ripples.foam.sample(p.div(FOAM_NET).add(u.foamDrift)).toConst(), bubbles = ripples.foam.sample(p.div(FOAM_BUBBLES).sub(u.foamDrift)).g;
    const froth = net.r.mul(0.7).add(bubbles.mul(0.3)).toConst() as unknown as F;
    let foam = float(0) as unknown as F;
    if (!pond) {
      // The wash climbs and falls along the shore; patches of the coast breathe at different times.
      const breath = u.time.mul(0.9).add(gust.mul(25)).sin().mul(0.5).add(0.5).toConst();
      const force = smoothstep(0.02, 0.5, exposure.mul(u.storm)).toConst();
      const reach = mix(0.7, 4, force).add(beach.mul(2.2)).mul(breath.mul(0.6).add(0.6)).toConst();
      const wash = fade(reach.mul(0.1) as unknown as F, reach as unknown as F, edge).mul(mix(0.6, 1, force));
      // Lines of foam that drift off the wall.
      const line = edge.mul(1.15).sub(u.time.mul(0.35)).add(net.b.mul(7)).sin().sub(0.6).mul(2.5).clamp(0, 1).mul(fade(1.5, 11, edge)).mul(mix(0.38, 0.8, force));
      foam = lather(max(wash, line) as unknown as F, froth);
      // White horses: the tops of the waves break when the wind passes about 7 m/s.
      if (gains) {
        const usual = u.heights.mul(gains).length().toConst(), top = height.div(usual.mul(0.5).max(0.03));
        const limit = mix(2.1, 0.5, u.whitecaps.mul(smoothstep(0.08, 0.45, usual)));
        const broken = smoothstep(limit, limit.add(0.45), top.add(gust.sub(0.5).mul(0.9)).add(net.b.sub(0.5).mul(0.7))).mul(u.whitecaps.mul(3).clamp(0, 1));
        // A crest is solid only where it has just broken; behind it the foam is a torn veil. From afar the pattern is only its mean.
        const solid = mix(smoothstep(0.55, 0.85, net.g), 0.75, smoothstep(40, 160, away)).toConst();
        foam = max(foam, lather(mix(broken.mul(0.45), broken, solid) as unknown as F, froth).mul(mix(0.45, 0.95, bubbles))) as unknown as F;
      }
      // Scum gathers where threads of the current meet.
      const scum = lather(smoothstep(0.80, 0.97, streak).mul(flowing).mul(0.3) as unknown as F, froth).mul(0.55);
      foam = max(foam, scum) as unknown as F;
    }
    if (wake) foam = max(foam, lather(wake.foam, froth)) as unknown as F;
    px.foam.assign(foam.clamp(0, 0.96));

    /* ---- below the surface ---- */
    const steep = px.view.y.mul(px.view.y).oneMinus().div(1.777).oneMinus().sqrt();
    const seeThrough = exp(max(depth, 0).div(steep).mul(-EXTINCTION)).mul(fade(140, 420, away as unknown as F)).toConst();
    const colour = pond ? POND : waterColour(depth, green);
    // Thin crests let the light through.
    const glow = gains ? max(height, 0).mul(0.05).mul(px.view.y.oneMinus()) : float(0);
    const body = colour.add(vec3(0.012, 0.05, 0.042).mul(glow)).mul(seeThrough.oneMinus()).mul(px.mirror.oneMinus());
    px.diffuse.assign(mix(body, vec3(0.74, 0.77, 0.78).mul(mix(0.68, 1, bubbles)), px.foam));
    px.alpha.assign(max(seeThrough.mul(px.mirror.oneMinus()).oneMinus(), px.foam));
    if (wake) this.#blend.assign(wake.alpha);
  }

  override setupOutput(builder: NodeBuilder, outputNode: Node<'vec4'>): Node<'vec4'> {
    const px = this.#px, { uniforms: u } = this.#options.shared;
    // From below: a bright round window to the sky straight up, a mirror of the murk outside of it.
    const window = smoothstep(0.62, 0.8, px.view.y.negate());
    const under = px.light.mul(mix(vec3(0.012, 0.045, 0.05), vec3(0.16, 0.27, 0.27), window)).mul(1 / Math.PI);
    const colour = select(u.under.greaterThan(0.5), vec4(under, 1), vec4(outputNode.rgb, px.alpha)) as unknown as Node<'vec4'>;
    const finished = super.setupOutput(builder, colour) as unknown as Node<'vec4'>;
    return this.#options.disturbance ? finished.mul(this.#blend) as unknown as Node<'vec4'> : finished;
  }
}
