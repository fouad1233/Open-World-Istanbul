import { Data3DTexture, HalfFloatType, LinearFilter, Mesh, NoBlending, NodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4, type Node, type WebGPURenderer } from 'three/webgpu';
import { Break, clamp, dot, exp, float, Fn, fract, If, Loop, mix, positionGeometry, smoothstep, texture, texture3D, uniform, uv, vec2, vec3, vec4, varying } from 'three/tsl';
import { fadeOut, sharedUniform } from './air.ts';
import { NOISE_SIZE } from './cloud-noise.ts';

const PLANET = 6360000;
const CIRRUS_HEIGHT = 8200;
/** How the sky dome is folded onto the square map: `r = 1 - elevation^FOLD` keeps most texels near the horizon. */
const FOLD = 0.75;
/** The map is painted in this many columns and rows, one piece at a time. */
const TILES = 6;
/** Real seconds for one complete painting. */
const PERIOD = 2.8;
/** Half width of the shadow map of the clouds in metres. */
const SHADOW_REACH = 14000;

export interface CloudLook {
  cover: number;
  blanket: number;
  cloudBase: number;
  cloudDepth: number;
  cirrus: number;
}

/** Distance to a layer at a height above a round planet. */
const layerDistance = (y: Node<'float'>, height: Node<'float'> | number): Node<'float'> => {
  const h = float(height as number), down = y.mul(PLANET);
  const c = h.mul(2 * PLANET).add(h.mul(h));
  return c.div(down.mul(down).add(c).sqrt().add(down));
};

/**
 * Two cloud layers, ray-marched into a map of the whole sky that is repainted piece by piece. Every pixel of the game
 * then costs two texture reads. Between two paintings the map drifts with the wind, so the movement is smooth.
 */
export class Clouds {
  /** Light on the clouds, written by `SkyLight`. */
  readonly key = uniform(new Vector3());
  readonly keyColor = uniform(new Vector3());
  readonly cirrusColor = uniform(new Vector3());
  readonly topLight = uniform(new Vector3());
  readonly bottomLight = uniform(new Vector3());
  readonly grey = uniform(new Vector3());

  readonly #cover = uniform(0.4);
  readonly #blanket = uniform(0);
  readonly #base = sharedUniform.float(1500);
  readonly #depth = uniform(900);
  readonly #cirrus = uniform(0.3);
  readonly #haze = uniform(8e-5);
  /** Metres the wind has carried the clouds; evolution uses the third number. */
  readonly #drift = uniform(new Vector3());
  readonly #tile = uniform(new Vector4(1, 1, 0, 0));
  readonly #fade = sharedUniform.float(1);
  readonly #shiftA = sharedUniform.vec2();
  readonly #shiftB = sharedUniform.vec2();
  readonly #shadowShift = sharedUniform.vec2();
  readonly #shadowCentre = sharedUniform.vec2();
  readonly #shadowStrength = sharedUniform.float(1);
  readonly #slope = sharedUniform.vec2();
  readonly #paintSlope = uniform(new Vector2());
  readonly #paintCentre = uniform(new Vector2());

  /** Shared with everything else in the sky that needs a pattern. */
  readonly noise: Data3DTexture;
  #targets: RenderTarget[];
  #driftAt = [new Vector2(), new Vector2(), new Vector2()];
  readonly #shadowTarget: RenderTarget;
  readonly #shadowDriftAt = new Vector2();
  readonly #mapA: ReturnType<typeof texture>;
  readonly #mapB: ReturnType<typeof texture>;
  readonly #mesh: Mesh;
  readonly #skyMaterial: NodeMaterial;
  readonly #shadowMaterial: NodeMaterial;
  readonly #camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** Painting that is faded out: 0 = the one before the newest, 1 = the newest itself after a jump. */
  #older = 0;
  #next = 0;
  #credit = 0;
  #ready = false;

  constructor(size: number, steps: number) {
    // Until the volume arrives from the worker the sky is empty.
    this.noise = new Data3DTexture(new Uint8Array(4), 1, 1, 1);
    this.noise.format = RGBAFormat;
    this.noise.type = UnsignedByteType;
    this.noise.wrapS = this.noise.wrapT = this.noise.wrapR = RepeatWrapping;
    this.noise.needsUpdate = true;

    this.#targets = [0, 1, 2].map((i) => createTarget(size, `environment / clouds ${i}`));
    this.#shadowTarget = createTarget(256, 'environment / cloud shadows');
    this.#mapA = texture(this.#targets[0]!.texture);
    this.#mapB = texture(this.#targets[1]!.texture);

    const vertex = vec4(positionGeometry.xy.mul(this.#tile.xy).add(this.#tile.zw), 0, 1);
    this.#skyMaterial = new NodeMaterial();
    this.#skyMaterial.name = 'environment / paint clouds';
    this.#skyMaterial.vertexNode = vertex;
    this.#skyMaterial.fragmentNode = this.#paint(steps);
    this.#shadowMaterial = new NodeMaterial();
    this.#shadowMaterial.name = 'environment / paint cloud shadows';
    this.#shadowMaterial.vertexNode = vec4(positionGeometry.xy, 0, 1);
    this.#shadowMaterial.fragmentNode = this.#paintShadow();
    for (const m of [this.#skyMaterial, this.#shadowMaterial]) {
      m.depthTest = m.depthWrite = false;
      m.blending = NoBlending;
      m.fog = false;
    }
    this.#mesh = new Mesh(new PlaneGeometry(2, 2), this.#skyMaterial);
    this.#mesh.frustumCulled = false;
  }

  get ready(): boolean {
    return this.#ready;
  }

  setNoise(data: Uint8Array<ArrayBuffer>): void {
    this.noise.dispose();
    this.noise.image = { data, width: NOISE_SIZE, height: NOISE_SIZE, depth: NOISE_SIZE };
    // No mipmaps: three cannot build them for volumes.
    this.noise.minFilter = this.noise.magFilter = LinearFilter;
    this.noise.needsUpdate = true;
    this.#ready = true;
  }

  /** Hands the numbers for the next pieces over. `drift`: metres moved by the wind since the start. */
  configure(look: CloudLook, haze: number, drift: Vector2, evolution: number, eyeHeight: number): void {
    this.#cover.value = look.cover;
    this.#blanket.value = look.blanket;
    // Aircraft never reach the clouds: the map only knows how they look from below.
    this.#base.value = Math.max(look.cloudBase, eyeHeight + 500);
    this.#depth.value = look.cloudDepth;
    this.#cirrus.value = look.cirrus;
    this.#haze.value = haze;
    this.#drift.value.set(drift.x, evolution, drift.y);
  }

  /** Paints what is due. `all` repaints everything now, for jumps in time or weather. */
  render(renderer: WebGPURenderer, dt: number, drift: Vector2, sunFlatSlope: Vector2, strength: number, centre: Vector2, all: boolean): void {
    if (!this.#ready) return;
    this.#credit = all ? 0 : Math.min(2, this.#credit + (dt / PERIOD) * TILES * TILES);
    if (all) {
      this.#next = 0;
      this.#paintTile(renderer, true, drift, sunFlatSlope, centre);
      this.#finish();
      // The painting before the jump shows another sky: do not fade from it.
      this.#older = 1;
      this.#mapA.value = this.#mapB.value;
    } else if (this.#credit >= 1) {
      this.#credit -= 1;
      this.#paintTile(renderer, false, drift, sunFlatSlope, centre);
      if (++this.#next === TILES * TILES) this.#finish();
    }
    this.#fade.value = this.#next / (TILES * TILES);
    this.#shiftA.value.copy(drift).sub(this.#driftAt[this.#older]!);
    this.#shiftB.value.copy(drift).sub(this.#driftAt[1]!);
    // The map was painted for the sun of that moment. Until the next one its shadows move on with the sun, otherwise they would leap by
    // fifty metres every time.
    const height = this.#base.value + this.#depth.value / 2;
    this.#shadowShift.value.copy(this.#paintSlope.value).sub(sunFlatSlope).multiplyScalar(height).add(drift).sub(this.#shadowDriftAt);
    this.#shadowStrength.value = strength;
    this.#slope.value.copy(sunFlatSlope);
  }

  #paintTile(renderer: WebGPURenderer, whole: boolean, drift: Vector2, slope: Vector2, centre: Vector2): void {
    const target = this.#targets[2]!;
    if (whole || this.#next === 0) this.#driftAt[2]!.copy(drift);
    // All pieces of one painting must show the same moment.
    this.#drift.value.x = this.#driftAt[2]!.x;
    this.#drift.value.z = this.#driftAt[2]!.y;
    const old = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    renderer.autoClear = false;
    if (whole) this.#tile.value.set(1, 1, 0, 0);
    else {
      const s = 1 / TILES, x = this.#next % TILES, y = Math.floor(this.#next / TILES);
      this.#tile.value.set(s, s, (2 * x + 1) * s - 1, (2 * y + 1) * s - 1);
    }
    this.#mesh.material = this.#skyMaterial;
    renderer.setRenderTarget(target);
    renderer.render(this.#mesh, this.#camera);
    if (whole || this.#next === 0) {
      this.#shadowDriftAt.copy(this.#driftAt[2]!);
      this.#paintSlope.value.copy(slope);
      this.#paintCentre.value.copy(centre);
      this.#shadowCentre.value.copy(centre);
      this.#mesh.material = this.#shadowMaterial;
      renderer.setRenderTarget(this.#shadowTarget);
      renderer.render(this.#mesh, this.#camera);
    }
    renderer.setRenderTarget(old);
    renderer.autoClear = autoClear;
  }

  /** The finished map becomes the newest one, the oldest is painted next. */
  #finish(): void {
    this.#next = this.#older = 0;
    this.#targets.push(this.#targets.shift()!);
    this.#driftAt.push(this.#driftAt.shift()!);
    this.#mapA.value = this.#targets[0]!.texture;
    this.#mapB.value = this.#targets[1]!.texture;
  }

  /** rgb = light of the clouds, a = share of the sky behind them that stays visible. */
  readonly over = Fn(([direction]: [Node<'vec3'>]) => {
    const y = direction.y.max(0);
    const height = this.#base.mul(1.15);
    const point = direction.xz.mul(layerDistance(y, height));
    const read = (map: ReturnType<typeof texture>, shift: Node<'vec2'>): Node<'vec4'> => {
      const p = point.sub(shift);
      const d = vec3(p.x, height.sub(dot(p, p).div(2 * PLANET)), p.y).normalize();
      const r = float(1).sub(d.y.clamp(0, 1).asin().div(Math.PI / 2).pow(FOLD));
      return map.sample(d.xz.div(d.xz.length().max(1e-5)).mul(r).mul(0.5).add(0.5)).level(float(0)) as unknown as Node<'vec4'>;
    };
    const a = read(this.#mapA, this.#shiftA), b = read(this.#mapB, this.#shiftB);
    return mix(vec4(0, 0, 0, 1), mix(a, b, this.#fade), smoothstep(0, 0.012, direction.y));
  });

  /** Sunlight that reaches a point on the ground through the clouds. */
  readonly shadow = Fn(([position]: [Node<'vec3'>]) => {
    // Follow the sun ray from the point down to sea level: the map is made for y = 0.
    const ground = position.xz.sub(this.#slope.mul(position.y)).sub(this.#shadowShift).sub(this.#shadowCentre);
    const at = ground.div(SHADOW_REACH * 2).add(0.5);
    const edge = fadeOut(0.42, 0.5, at.sub(0.5).abs().x.max(at.sub(0.5).abs().y));
    return mix(float(1), texture(this.#shadowTarget.texture, at).level(float(0)).a, edge.mul(this.#shadowStrength));
  });

  /** Density 0..1 at a point given by its horizontal position and its share of the layer's height. */
  #density(p: Node<'vec2'>, share: Node<'float'>, detail: boolean): Node<'float'> {
    const q = p.sub(this.#drift.xz);
    const rise = share.mul(this.#depth);
    // A very large pattern makes some parts of the sky busier than others.
    const region = texture3D(this.noise, vec3(q.x.div(41000), this.#drift.y.mul(0.05), q.y.div(41000))).level(float(0)).a;
    const cover = clamp(this.#cover.mul(1.18).sub(0.06).add(region.sub(0.5).mul(float(1).sub(this.#blanket)).mul(0.75)), 0, 1.1);
    const base = texture3D(this.noise, vec3(q.x.div(5600), rise.div(4200).add(this.#drift.y), q.y.div(5600))).level(float(0));
    // Heaps are flat at the bottom and round at the top; a blanket is even.
    const heap = smoothstep(0, 0.1, share).mul(float(1).sub(share.oneMinus().max(0).oneMinus().pow(2.2)));
    const sheet = smoothstep(0, 0.12, share).mul(fadeOut(0.7, 1, share));
    const shape = base.r.mul(mix(heap.mul(0.55).add(0.45), float(1), this.#blanket)).mul(mix(heap, sheet, this.#blanket).min(0.35).div(0.35));
    const threshold = float(1).sub(cover);
    let density = clamp(shape.sub(threshold).div(cover.max(0.08)), 0, 1).mul(smoothstep(0, 0.12, cover));
    if (detail) {
      const fine = texture3D(this.noise, vec3(q.x.div(1150), rise.div(1000).sub(this.#drift.y.mul(2)), q.y.div(1150))).level(float(0));
      const erosion = fine.g.mul(0.65).add(fine.b.mul(0.35)).oneMinus();
      density = clamp(density.sub(erosion.mul(0.36).add(0.1).mul(density.oneMinus())).div(0.8), 0, 1);
    }
    return density;
  }

  #paint(steps: number): Node<'vec4'> {
    return Fn(() => {
      // Each piece paints its own part of the disc, so its place comes from the piece and not from `uv`.
      const at = varying(positionGeometry.xy.mul(this.#tile.xy).add(this.#tile.zw)).toVar();
      const r = at.length().toVar();
      const result = vec4(0, 0, 0, 1).toVar();
      If(r.lessThan(1.01), () => {
        const elevation = float(1).sub(r).clamp(0, 1).pow(1 / FOLD).mul(Math.PI / 2);
        const direction = vec3(at.x.div(r.max(1e-5)).mul(elevation.cos()), elevation.sin(), at.y.div(r.max(1e-5)).mul(elevation.cos())).toVar();
        const cosKey = dot(direction, this.key).toVar();

        // High ice clouds: torn streaks, thin enough to be one flat layer.
        const far = layerDistance(direction.y, CIRRUS_HEIGHT);
        const c = direction.xz.mul(far).sub(this.#drift.xz.mul(1.6));
        const warp = texture3D(this.noise, vec3(c.x.div(31000), float(0.37), c.y.div(31000))).level(float(0)).a.sub(0.5);
        const along = c.x.mul(0.42).add(c.y.mul(0.91)).add(warp.mul(5200)), across = c.x.mul(0.91).sub(c.y.mul(0.42)).add(warp.mul(4600));
        const broad = texture3D(this.noise, vec3(across.div(26000), float(0.71), along.div(74000))).level(float(0)).a;
        const streaks = texture3D(this.noise, vec3(across.div(5200), float(0.13), along.div(30000))).level(float(0));
        const fibres = streaks.g.mul(0.5).add(streaks.a.mul(0.5));
        const ice = smoothstep(float(0.86).sub(this.#cirrus.mul(0.46)), 1.05, broad.mul(0.72).add(fibres.mul(0.42))).mul(this.#cirrus.min(1)).mul(0.62);
        const iceHaze = exp(this.#haze.mul(far.min(1200 / 0.02).min(float(1200).div(direction.y.max(0.02)))).negate());
        const iceAlpha = ice.mul(iceHaze);
        const icePhase = phase(cosKey, 0.6).mul(3.2).add(0.55);
        const iceColor = this.cirrusColor.mul(icePhase).mul(0.085).add(this.topLight.mul(0.9));
        result.assign(vec4(iceColor.mul(iceAlpha), iceAlpha.oneMinus()));

        const near = layerDistance(direction.y, this.#base).toVar();
        const end = layerDistance(direction.y, this.#base.add(this.#depth)).toVar();
        // Flat rays would cross hundreds of kilometres; what lies behind the haze needs no detail.
        const length = end.sub(near).min(26000).toVar();
        const step = length.div(steps).toVar();
        const jitter = fract(dot(at, vec2(731.31, 417.77)).sin().mul(43758.547));
        const t = near.add(step.mul(jitter)).toVar();
        const light = vec3(0).toVar(), through = float(1).toVar(), depthSum = float(0).toVar(), weight = float(0).toVar();
        const extinction = mix(0.03, 0.012, this.#blanket).toVar();
        // Several rounds of scattering, each one weaker, wider and deeper (Wrenninge).
        const p0 = phase(cosKey, 0.75).mul(0.45).add(phase(cosKey, 0.2).mul(0.55)).toVar(), p1 = phase(cosKey, 0.35).toVar(), p2 = phase(cosKey, 0.12).toVar();
        // A closed sky is lit from above and has no edges, only thicker and thinner parts.
        const bottom = direction.xz.mul(near).sub(this.#drift.xz).toVar();
        const wide = texture3D(this.noise, vec3(bottom.x.div(17000), float(0.55), bottom.y.div(12500))).level(float(0)).a;
        const rolls = texture3D(this.noise, vec3(bottom.x.div(6100), this.#drift.y.add(0.23), bottom.y.div(4300))).level(float(0)).r;
        const relief = smoothstep(0.3, 0.74, wide.mul(0.62).add(rolls.mul(0.38))).toVar();
        // Storm clouds hang in dark bags; a rain blanket is almost even.
        const contrast = this.#blanket.mul(-1.15).add(1.7);
        const grey = this.grey.mul(relief.sub(0.52).mul(contrast).add(1).max(0.25)).mul(phase(cosKey, 0.5).add(0.94)).toVar();
        // Below a closed sky nothing is lit by the sun directly.
        const closed = this.#blanket.oneMinus().pow(2.5).oneMinus().toVar();
        Loop(steps, () => {
          const height = heightAt(direction.y, t);
          const share = height.sub(this.#base).div(this.#depth).clamp(0, 1).toVar();
          const p = direction.xz.mul(t).toVar();
          const density = this.#density(p, share, true).toVar();
          If(density.greaterThan(0.004), () => {
            const depth = float(0).toVar();
            let reach = 0;
            for (const length of [70, 150, 280, 520]) {
              const middle = reach + length / 2;
              reach += length;
              const above = share.add(this.key.y.mul(middle).div(this.#depth));
              depth.addAssign(this.#density(p.add(this.key.xz.mul(middle)), above.clamp(0, 1), false).mul(fadeOut(0.98, 1.02, above)).mul(length));
            }
            const optical = depth.mul(extinction).toVar();
            const sun = p0.mul(exp(optical.negate())).add(p1.mul(0.55).mul(exp(optical.mul(-0.35)))).add(p2.mul(0.34).mul(exp(optical.mul(-0.1))));
            const powder = float(1).sub(exp(density.mul(-6)).mul(0.45));
            const ambient = mix(this.bottomLight, this.topLight, share.mul(0.75).add(0.12)).mul(density.mul(0.55).oneMinus());
            const source = this.keyColor.mul(sun).mul(powder).mul(2.6).add(ambient);
            const passed = exp(density.mul(extinction).mul(step).negate()).toVar();
            const w = through.mul(passed.oneMinus()).toVar();
            light.addAssign(mix(source, grey, closed).mul(w));
            depthSum.addAssign(t.mul(w));
            weight.addAssign(w);
            through.mulAssign(passed);
          });
          If(through.lessThan(0.012), () => {
            Break();
          });
          t.addAssign(step);
        });
        // Haze in front of the clouds hides them again; the sky behind the map supplies its colour.
        const distance = depthSum.div(weight.max(1e-4));
        const clear = exp(this.#haze.mul(distance.min(float(1200).div(direction.y.max(0.004)))).mul(0.8).add(distance.mul(6e-6)).negate());
        const alpha = through.oneMinus().mul(clear);
        result.assign(vec4(result.rgb.mul(alpha.oneMinus()).add(light.mul(clear)), result.a.mul(alpha.oneMinus())));
      });
      return result;
    })();
  }

  #paintShadow(): Node<'vec4'> {
    return Fn(() => {
      const ground = uv().sub(0.5).mul(SHADOW_REACH * 2).add(this.#paintCentre);
      const depth = float(0).toVar();
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const share = (i + 0.5) / steps;
        const height = this.#base.add(this.#depth.mul(share));
        depth.addAssign(this.#density(ground.add(this.#paintSlope.mul(height)), float(share), false));
      }
      const light = exp(depth.mul(this.#depth.div(steps)).mul(-0.012));
      return vec4(0, 0, 0, light);
    })();
  }

  dispose(): void {
    for (const t of [...this.#targets, this.#shadowTarget]) t.dispose();
    this.noise.dispose();
    this.#skyMaterial.dispose();
    this.#shadowMaterial.dispose();
    this.#mesh.geometry.dispose();
  }
}

/** Height above the ground of a point on a ray, with the curve of the planet. */
function heightAt(y: Node<'float'>, t: Node<'float'>): Node<'float'> {
  return y.mul(t).add(t.mul(t).mul(float(1).sub(y.mul(y))).div(2 * PLANET));
}

function phase(cosine: Node<'float'>, g: number): Node<'float'> {
  return float(0.0795775 * (1 - g * g)).div(float(1 + g * g).sub(cosine.mul(2 * g)).max(1e-4).pow(1.5));
}

function createTarget(size: number, name: string): RenderTarget {
  const target = new RenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter });
  target.texture.name = name;
  return target;
}
