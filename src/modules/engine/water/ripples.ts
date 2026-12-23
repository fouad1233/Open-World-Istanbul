import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, Vector2, type Node, type UniformNode } from 'three/webgpu';
import { abs, dot, float, fract, max, mix, sqrt, texture, uniform, vec2, vec3 } from 'three/tsl';
import { RIPPLE_RANGE } from './textures.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

function tiling(data: Uint8Array<ArrayBuffer>, size: number): DataTexture {
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  // Water is almost always seen at a flat angle.
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** One reading of the ripple texture. Odd angles and sizes: the sum repeats only after many kilometres. */
interface Layer {
  /** Metres per tile; the texture holds waves of a third to an eighteenth of that. */
  tile: number;
  angle: number;
  /** Direction relative to the wind and speed in m/s. */
  drift: number;
  speed: number;
  /** Share of the mean square slope. */
  share: number;
}

const LAYERS: readonly Layer[] = [
  { tile: 2.7, angle: 0.4, drift: 0.5, speed: 0.55, share: 0.24 },
  { tile: 5.3, angle: 1.9, drift: -0.6, speed: 0.9, share: 0.26 },
  { tile: 17.9, angle: 2.7, drift: 0.25, speed: 1.6, share: 0.28 },
  { tile: 71, angle: 0.9, drift: -0.2, speed: 3.1, share: 0.22 },
];
/** The layer that floats with the current. */
const CARRIED = 2;
/** Seconds until a carried patch starts again upstream; two patches overlap so this never shows. */
const CARRY = 7;

/** Tiling reads of slow noise: metres per tile and share of the wind speed they travel with. */
const GUST_BIG = { tile: 2300, speed: 0.5 };
const GUST_SMALL = { tile: 610, speed: 0.7 };

export interface RippleNodes {
  /** Slope towards x and z. */
  slope: V2;
  /** Variance of the slope per axis that is too fine for the pixel. */
  lost: F;
}

/** Everything smaller than the waves of the mesh: ripples, gusts and the noise textures for foam. */
export class Ripples {
  /** Mean square slope of the ripples in open air. */
  readonly strength: UniformNode<'float', number> = uniform(0.02);
  readonly foam;
  readonly #ripples;
  readonly #textures: DataTexture[];
  readonly #offsets = LAYERS.map(() => uniform(new Vector2()));
  readonly #gustBig = uniform(new Vector2());
  readonly #gustSmall = uniform(new Vector2());
  readonly #carry = uniform(0);
  /** Metres the noise has travelled with the wind since the start. */
  readonly #drift = LAYERS.map(() => ({ x: 0, z: 0 }));
  readonly #wind = { x: 0, z: 0 };

  constructor(size: number, data: { ripples: Uint8Array<ArrayBuffer>; foam: Uint8Array<ArrayBuffer> }) {
    this.#textures = [tiling(data.ripples, size), tiling(data.foam, size)];
    this.#ripples = texture(this.#textures[0]!);
    this.foam = texture(this.#textures[1]!);
  }

  update(dt: number, time: number, windX: number, windZ: number, originX: number, originZ: number): void {
    const wind = Math.hypot(windX, windZ), heading = Math.atan2(windZ, windX);
    // Cox and Munk measured 0.003 + 0.0051 U; the mesh waves carry a part of it.
    this.strength.value = 0.0035 + 0.0034 * Math.min(wind, 22);
    LAYERS.forEach((l, i) => {
      const d = this.#drift[i]!, speed = l.speed * (0.7 + wind * 0.05);
      d.x += Math.cos(heading + l.drift) * speed * dt;
      d.z += Math.sin(heading + l.drift) * speed * dt;
      const c = Math.cos(l.angle), s = Math.sin(l.angle), x = originX - d.x, z = originZ - d.z;
      this.#offsets[i]!.value.set(((c * x + s * z) / l.tile) % 1, ((-s * x + c * z) / l.tile) % 1);
    });
    this.#wind.x += windX * dt;
    this.#wind.z += windZ * dt;
    for (const [g, u] of [[GUST_BIG, this.#gustBig], [GUST_SMALL, this.#gustSmall]] as const) {
      u.value.set(((originX - this.#wind.x * g.speed) / g.tile) % 1, ((originZ - this.#wind.z * g.speed) / g.tile) % 1);
    }
    this.#carry.value = (time / CARRY) % 1;
  }

  /** 0..1: where a gust touches the water right now. */
  gust(p: V2): F {
    const big = this.foam.sample(p.div(GUST_BIG.tile).add(this.#gustBig)).b;
    const small = this.foam.sample(p.div(GUST_SMALL.tile).add(this.#gustSmall)).b;
    return big.mul(0.6).add(small.mul(0.4)) as unknown as F;
  }

  #read(l: Layer, i: number, p: V2, jump?: V2): Node<'vec3'> {
    const c = Math.cos(l.angle), s = Math.sin(l.angle);
    let uv = vec2(p.x.mul(c).add(p.y.mul(s)), p.y.mul(c).sub(p.x.mul(s))).div(l.tile).add(this.#offsets[i]!) as unknown as V2;
    if (jump) uv = uv.add(jump) as unknown as V2;
    const t = this.#ripples.sample(uv).toConst();
    const g = t.xy.mul(2).sub(1).toConst();
    // Back from texture axes to world axes.
    return vec3(g.x.mul(c).sub(g.y.mul(s)), g.x.mul(s).add(g.y.mul(c)), t.z) as unknown as Node<'vec3'>;
  }

  /** `current` in m/s; `amount` scales the height of the ripples. */
  nodes(p: V2, current: V2, amount: F): RippleNodes {
    let slope = vec2(0) as unknown as V2, lost = float(0) as unknown as F;
    LAYERS.forEach((l, i) => {
      // `strength` counts both axes together.
      const scale = sqrt(this.strength.mul(l.share * 0.5)).mul(RIPPLE_RANGE);
      let t: Node<'vec3'>;
      if (i === CARRIED) {
        const b = fract(this.#carry.add(0.5));
        const w = abs(this.#carry.mul(2).sub(1)).toConst();
        const one = this.#read(l, i, p.sub(current.mul(this.#carry.mul(CARRY))) as unknown as V2);
        const two = this.#read(l, i, p.sub(current.mul(b.mul(CARRY))) as unknown as V2, vec2(0.37, 0.71) as unknown as V2);
        t = mix(one, two, w).div(sqrt(w.mul(w).add(w.oneMinus().mul(w.oneMinus())))).toConst() as unknown as Node<'vec3'>;
      } else t = this.#read(l, i, p).toConst() as unknown as Node<'vec3'>;
      slope = slope.add(t.xy.mul(scale)) as unknown as V2;
      lost = lost.add(max(t.z.sub(dot(t.xy, t.xy)), 0).mul(scale).mul(scale).mul(0.5)) as unknown as F;
    });
    return { slope: slope.mul(amount).toConst() as unknown as V2, lost: lost.mul(amount).mul(amount).toConst() as unknown as F };
  }

  dispose(): void {
    for (const t of this.#textures) t.dispose();
  }
}
