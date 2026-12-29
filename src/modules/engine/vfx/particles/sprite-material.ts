import { AddEquation, CustomBlending, DoubleSide, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, type Node, type NodeBuilder } from 'three/webgpu';
import {
  attribute, cameraFar, cameraNear, cameraPosition, cameraWorldMatrix, cos, cross, dot, float, floor, Fn, fract, max, min, mix, normalize, perspectiveDepthToViewZ, positionGeometry, positionView, positionWorld, property, sin, smoothstep,
  texture, vec2, vec3, vec4, varyingProperty,
} from 'three/tsl';
import { fleeting } from '@kit/render/fleeting.ts';
import { LAMP_RANGE } from './color.ts';
import { pathNode } from './motion-nodes.ts';
import { cellUv, fireColor, scramble, unpackColor, unpackLight, type Shading } from './shading.ts';

/** Reads the four instance attributes that `ParticleMesh` binds. */
export function particleAttributes(shading: Shading) {
  const a = attribute<'vec4'>('pStart', 'vec4'), b = attribute<'vec4'>('pSpeed', 'vec4'), c = attribute<'vec4'>('pLook', 'vec4'), d = attribute<'vec4'>('pPlace', 'vec4');
  const index = floor(c.y).toInt().toConst() as unknown as Node<'int'>, seed = fract(c.y).toConst() as Node<'float'>;
  const row = (i: number): Node<'vec4'> => shading.style(index, i);
  const age = shading.now.sub(a.w).toConst() as Node<'float'>, share = age.div(b.w).toConst() as Node<'float'>;
  return { start: a.xyz as Node<'vec3'>, speed: b.xyz as Node<'vec3'>, size: c.x, seed, ground: c.z, color: c.w, wind: d.xy as Node<'vec2'>, light: d.z, opacity: d.w, row, age, share };
}

/** 1 while the particle lives, else 0: multiplies the size, so the dead cover no pixel. */
export function alive(age: Node<'float'>, share: Node<'float'>): Node<'float'> {
  return age.greaterThanEqual(0).and(share.lessThan(1)).select(1, 0) as unknown as Node<'float'>;
}

/**
 * Smoke, fire, water, light. Colour is stored multiplied by its cover ("premultiplied"), so one draw call holds smoke that hides,
 * flames that only add light and everything between, in the right order.
 */
export class SpriteMaterial extends NodeMaterial {
  readonly #kind: 'soft' | 'streak';
  /** Written while the surface is shaded, added after the fog. */
  readonly #emission = property('vec3', 'vfxEmission');

  constructor(shading: Shading, kind: 'soft' | 'streak') {
    super();
    this.#kind = kind;
    this.name = `vfx ${kind}`;
    this.transparent = true;
    this.depthWrite = false;
    this.side = DoubleSide;
    this.blending = CustomBlending;
    this.blendEquation = AddEquation;
    this.blendSrc = OneFactor;
    this.blendDst = OneMinusSrcAlphaFactor;
    if (kind === 'streak') fleeting(this);

    const v = {
      /** uv in the cell, sprite cell, share of life. */
      place: varyingProperty('vec4', 'vfxPlace'),
      /** Cosine and sine of the sprite's turn, seed, age. */
      turn: varyingProperty('vec4', 'vfxTurn'),
      /** Colour, cover. */
      color: varyingProperty('vec4', 'vfxColor'),
      /** Own light: colour, and how much of it follows the heat. */
      glow: varyingProperty('vec4', 'vfxGlow'),
      /** Sunlight and all other light on the particle. */
      sun: varyingProperty('vec4', 'vfxSun'),
      ambient: varyingProperty('vec3', 'vfxAmbient'),
      /** Heat left, erosion, soft depth, churn. */
      rest: varyingProperty('vec4', 'vfxRest'),
      right: varyingProperty('vec3', 'vfxRight'),
      up: varyingProperty('vec3', 'vfxUp'),
    };

    this.positionNode = Fn(() => {
      const p = particleAttributes(shading);
      const forces = p.row(0), growth = p.row(1), fade = p.row(2), from = p.row(3), to = p.row(4), light = p.row(5), form = p.row(6), extra = p.row(7);
      const random = scramble(p.seed).toConst();
      const path = { start: p.start, speed: p.speed, wind: p.wind, forces, hit: form.w, ground: p.ground, random };
      const at = pathNode(path, p.age).toVar();
      const toEye = cameraPosition.sub(at).toConst(), distance = toEye.length().max(1e-3).toConst(), eye = toEye.div(distance).toConst();
      const size = mix(growth.x, growth.y, p.share.max(0).pow(growth.z)).mul(p.size).mul(alive(p.age, p.share)).toVar();
      const corner = positionGeometry.xy.toConst();
      const cover = p.opacity.mul(fade.z).mul(smoothstep(0, fade.x, p.share)).mul(smoothstep(1, fade.y, p.share)).toVar();
      // Drops end where they hit the ground or the water.
      size.mulAssign(form.w.equal(-2).and(at.y.lessThan(p.ground)).select(0, 1));
      const flicker = mix(float(1), sin(p.age.mul(random.y.mul(30).add(17)).add(random.z.mul(6.283))).mul(0.5).add(0.5).mul(1.6), extra.y).toConst();

      const sideways = (cameraWorldMatrix as unknown as { element(i: number): Node<'vec4'> }).element(0).xyz.toConst();
      const right = normalize(sideways.sub(eye.mul(dot(sideways, eye)))).toVar();
      const up = cross(eye, right).toVar();
      if (kind === 'soft') {
        const angle = random.x.sub(0.5).mul(mix(float(6.283), 0.5, form.z)).add(growth.w.mul(p.age).mul(random.y.sub(0.5).mul(2))).toConst();
        const c = cos(angle).toConst(), s = sin(angle).toConst();
        v.turn.assign(vec4(c, s, p.seed, p.age));
        const local = vec2(corner.x.mul(c).sub(corner.y.mul(s)), corner.x.mul(s).add(corner.y.mul(c))).mul(size).toConst();
        // An upright sprite stands on its point instead of hanging around it.
        const lift = form.z.mul(size).mul(0.42);
        at.addAssign(right.mul(local.x).add(up.mul(local.y)).add(vec3(0, lift, 0)));
        // Nothing may fill the whole screen right in front of the eye.
        cover.mulAssign(smoothstep(0.15, 0.9, distance.div(size.max(0.2))));
        v.place.assign(vec4(corner.add(0.5), floor(random.w.mul(form.y).min(form.y.sub(0.5))).add(form.x), p.share));
      } else {
        // The body of a streak reaches from where the particle is to where it was `exposure` seconds ago.
        const tail = pathNode(path, p.age.sub(extra.x));
        const thin = shading.pixel.mul(distance).mul(1.3).toConst(), width = max(size, size.greaterThan(0).select(thin, 0)).toConst();
        const along = at.sub(tail).toConst(), length = along.length().toConst();
        const direction = length.greaterThan(1e-4).select(along.div(length.max(1e-4)), up).toConst();
        const flat = direction.sub(eye.mul(dot(direction, eye))).toConst(), seen = flat.length().toConst();
        const ahead = seen.greaterThan(0.02).select(flat.div(seen.max(0.02)), up).toConst(), side = cross(eye, ahead).toConst();
        const half = max(length.mul(seen).mul(0.5), width.mul(0.5)).toConst();
        const middle = at.sub(direction.mul(length.mul(0.5)));
        at.assign(middle.add(ahead.mul(corner.x.mul(2).mul(half.add(width.mul(0.25))))).add(side.mul(corner.y.mul(width))));
        right.assign(ahead);
        up.assign(side);
        v.turn.assign(vec4(1, 0, p.seed, p.age));
        // Thinner than a pixel: keep a pixel and dim it instead.
        cover.mulAssign(size.div(width.max(1e-5)).clamp(0.12, 1));
        v.place.assign(vec4(corner.add(0.5), form.x, p.share));
      }

      const tint = unpackColor(p.color).toConst();
      const color = mix(from.xyz, to.xyz, smoothstep(0, 0.6, p.share)).mul(mix(vec3(1), tint, to.w.oneMinus())).toConst();
      v.color.assign(vec4(color, cover));
      const cooled = p.share.oneMinus().max(0).pow(light.y).toConst();
      const strength = light.x.mul(flicker).toConst();
      v.glow.assign(vec4(mix(color, vec3(1), to.w).mul(strength).mul(mix(cooled, float(1), to.w)).mul(shading.transmittance(at)), to.w));
      const { lamps, sun } = unpackLight(p.light, LAMP_RANGE);
      v.sun.assign(vec4(shading.sun.mul(sun).mul(from.w), fade.w));
      v.ambient.assign(shading.skyLight().add(lamps).mul(from.w));
      v.rest.assign(vec4(cooled, light.z, light.w, extra.z));
      v.right.assign(right);
      v.up.assign(up);
      return at;
    })();

    this.colorNode = Fn(() => {
      const uv = v.place.xy.toVar(), life = v.place.w, erosion = v.rest.y;
      const wave = texture(shading.noise, uv.mul(0.45).add(v.turn.z.mul(vec2(37, 91))).sub(vec2(0, v.turn.w.mul(v.rest.w)))).toConst();
      if (kind === 'soft') uv.addAssign(wave.xy.sub(0.5).mul(erosion).mul(life.mul(0.25).add(0.1)));
      const s = texture(shading.sprites, cellUv(v.place.z, uv)).toConst();
      // Holes grow from the thin places inwards.
      const density = kind === 'soft'
        ? smoothstep(0, 1, s.r.sub(wave.z.mul(erosion).mul(life.mul(0.8).add(0.12))).max(0).mul(1.15)).mul(smoothstep(0, 0.55, s.r)).toVar()
        : s.r.toVar();
      const sceneZ = perspectiveDepthToViewZ(shading.depth.r, cameraNear, cameraFar);
      const cover = density.mul(v.color.a).mul(positionView.z.sub(sceneZ).div(v.rest.z).clamp(0, 1)).toConst();

      const n = s.ba.mul(2).sub(1).toConst(), c = v.turn.x, i = v.turn.y;
      const nx = n.x.mul(c).sub(n.y.mul(i)), ny = n.x.mul(i).add(n.y.mul(c));
      const eye = normalize(cameraPosition.sub(positionWorld)).toConst();
      const normal = normalize(v.right.mul(nx).add(v.up.mul(ny)).add(eye.mul(dot(n, n).oneMinus().max(0.04).sqrt()))).toConst();
      const facing = dot(normal, shading.sunDirection).toConst();
      // Light goes far into smoke, so its dark side is not black; thin edges shine when the sun stands behind them.
      const wrapped = facing.mul(0.6).add(0.4).max(0.06).mul(s.g.mul(0.35).add(0.72));
      const behind = dot(eye, shading.sunDirection).negate().max(0).pow(6).mul(density.oneMinus()).mul(1.6);
      const lit = v.color.rgb.mul(v.sun.rgb.mul(wrapped.add(behind)).add(v.ambient.mul(normal.y.mul(0.38).add(0.66)).mul(s.g.mul(0.6).add(0.5))));

      const heat = s.g.mul(1.25).sub(wave.z.sub(0.35).mul(0.55)).mul(v.rest.x).toConst();
      this.#emission.assign(mix(vec3(density.add(s.g)), fireColor(min(heat, 1)), v.glow.a).mul(v.glow.rgb).mul(cover));
      return vec4(lit, cover.mul(v.sun.a));
    })();
  }

  override setupOutput(builder: NodeBuilder, output: Node<'vec4'>): Node<'vec4'> {
    const fogged = this.setupFog(builder, output) as Node<'vec4'>;
    // A spark is only light and covers nothing; a little of that it needs to be seen as fleeting.
    const light = this.#emission, cover = this.#kind === 'streak' ? fogged.a.max(light.r.max(light.g).max(light.b).min(0.08)) : fogged.a;
    return vec4(fogged.rgb.mul(fogged.a).add(light), cover) as unknown as Node<'vec4'>;
  }
}
