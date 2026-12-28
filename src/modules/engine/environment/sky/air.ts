import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector2, Vector3, type Node } from 'three/webgpu';
import { abs, cameraPosition, dot, exp, float, Fn, If, mix, output, positionWorld, renderGroup, select, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { HAZE_HEIGHT, HAZE_LOBES, hazePhase, SKY_H, SKY_W, type Atmosphere } from './atmosphere.ts';

const RAYLEIGH_HEIGHT = 8000;
/** Columns of the ready-made air light. They are even in the angle around the zenith near the sun, where the haze glows. */
const FOG_W = 64;
/** The picture of the table: air light, haze glow without its phase function, and both together as distance paints them; side by side. */
const TABLE_W = SKY_W * 2 + FOG_W;

/** `renderGroup` uploads a uniform once per picture instead of once per object. */
const shared = {
  vec3: (x = 0, y = 0, z = 0) => uniform(new Vector3(x, y, z)).setGroup(renderGroup),
  vec2: (x = 0, y = 0) => uniform(new Vector2(x, y)).setGroup(renderGroup),
  float: (v = 0) => uniform(v).setGroup(renderGroup),
};
export { shared as sharedUniform };

/** 1 below `from`, 0 above `to`. WGSL leaves a `smoothstep` with swapped edges undefined, so it gets its own name. */
export function fadeOut(from: number, to: number, value: Node<'float'>): Node<'float'> {
  return smoothstep(from, to, value).oneMinus();
}

/** Forward-throwing light of haze; the CPU version is `hazePhase`. */
export function hazePhaseNode(cosine: Node<'float'>): Node<'float'> {
  const lobe = (g: number): Node<'float'> => float(0.0795775 * (1 - g * g)).div(float(1 + g * g).sub(cosine.mul(2 * g)).max(1e-4).pow(1.5));
  return lobe(HAZE_LOBES.tight).mul(HAZE_LOBES.share).add(lobe(HAZE_LOBES.wide).mul(1 - HAZE_LOBES.share));
}

/**
 * The air as the shaders see it: colour of the empty sky in every direction, and what distance does to a surface.
 * Sky dome and fog read the same table, so a far hill always fades into exactly the sky behind it.
 */
export class Air {
  readonly table: DataTexture;
  readonly sun = shared.vec3(0, 1, 0);
  /** Horizontal direction towards the sun. */
  readonly sunFlat = shared.vec2(0, 1);
  /** Extinction per metre at sea level: air per colour, haze, mist. */
  readonly rayleigh = shared.vec3(5.8e-6, 13.6e-6, 33.1e-6);
  readonly haze = shared.float(8e-5);
  readonly mist = shared.float(0);
  readonly mistHeight = shared.float(1000);
  readonly mistColor = shared.vec3();
  /** Sunlight glowing through the mist. */
  readonly mistGlow = shared.vec3();
  /** Added everywhere in the sky for the moment of a lightning flash. */
  readonly flash = shared.vec3();

  readonly #half = new Uint16Array(TABLE_W * SKY_H * 4);

  constructor() {
    this.table = new DataTexture(this.#half, TABLE_W, SKY_H, RGBAFormat, HalfFloatType);
    this.table.minFilter = this.table.magFilter = LinearFilter;
    this.table.wrapS = this.table.wrapT = ClampToEdgeWrapping;
    this.table.name = 'environment / sky table';
  }

  upload(atmosphere: Atmosphere): void {
    const half = this.#half, { base, glow, sunY } = atmosphere, across = Math.sqrt(1 - sunY * sunY);
    for (let j = 0; j < SKY_H; j++) {
      const row = j * TABLE_W * 4, from = j * SKY_W * 4, y = (j / (SKY_H - 1)) ** 2, flat = Math.sqrt(1 - y * y);
      for (let i = 0; i < SKY_W * 4; i++) {
        half[row + i] = DataUtils.toHalfFloat(base[from + i]!);
        half[row + SKY_W * 4 + i] = DataUtils.toHalfFloat(glow[from + i]!);
      }
      for (let i = 0; i < FOG_W; i++) {
        const u = (i / (FOG_W - 1)) ** 2, at = u * (SKY_W - 1), k = Math.min(SKY_W - 2, Math.floor(at)), f = at - k, phase = hazePhase((1 - 2 * u) * flat * across + y * sunY);
        for (let c = 0; c < 3; c++) {
          const a = from + k * 4 + c, b = a + 4;
          half[row + (SKY_W * 2 + i) * 4 + c] = DataUtils.toHalfFloat(base[a]! + (base[b]! - base[a]!) * f + (glow[a]! + (glow[b]! - glow[a]!) * f) * phase);
        }
      }
    }
    this.table.needsUpdate = true;
  }

  /** Radiance of the sky without clouds, sun disc and stars. Directions below the horizon get the horizon. */
  readonly light = Fn(([direction]: [Node<'vec3'>]) => {
    const y = direction.y.max(0);
    const flat = direction.xz.length().max(1e-5);
    const cosAzimuth = dot(direction.xz, this.sunFlat).div(flat);
    const u = cosAzimuth.mul(-0.5).add(0.5).mul((SKY_W - 1) / TABLE_W).add(0.5 / TABLE_W);
    const v = y.sqrt().mul((SKY_H - 1) / SKY_H).add(0.5 / SKY_H);
    const base = texture(this.table, vec2(u, v)).level(float(0)).rgb;
    const glow = texture(this.table, vec2(u.add(SKY_W / TABLE_W), v)).level(float(0)).rgb;
    const cosSun = dot(vec3(direction.x, y, direction.z).normalize(), this.sun);
    return base.add(glow.mul(hazePhaseNode(cosSun)));
  });

  readonly mistLight = Fn(([direction]: [Node<'vec3'>]) => this.mistColor.add(this.mistGlow.mul(hazePhaseNode(dot(direction, this.sun).min(0.97)))));

  /** Metres of sea-level air along the way to a point, for a substance that thins out with height. */
  #column(position: Node<'vec3'>, distance: Node<'float'>, height: Node<'float'> | number): Node<'float'> {
    const from = exp(cameraPosition.y.max(0).div(height).negate()), to = exp(position.y.max(0).div(height).negate());
    const climb = position.y.max(0).sub(cameraPosition.y.max(0)).div(height);
    const safe = select(abs(climb).lessThan(0.01), float(1), climb);
    return distance.mul(select(abs(climb).lessThan(0.01), from.add(to).mul(0.5), from.sub(to).div(safe)));
  }

  /** Share of light that arrives from a world position: rgb = through the air, a = through the mist. */
  readonly transmittance = Fn(([position]: [Node<'vec3'>]) => {
    const distance = position.sub(cameraPosition).length();
    const air = this.rayleigh.mul(this.#column(position, distance, RAYLEIGH_HEIGHT)).add(this.haze.mul(this.#column(position, distance, HAZE_HEIGHT)));
    const mist = this.mist.mul(this.#column(position, distance, this.mistHeight));
    return vec4(exp(air.negate()), exp(mist.negate()));
  });

  /** The same mist in front of the endless sky. */
  readonly mistToSky = Fn(([direction]: [Node<'vec3'>]) => {
    const column = this.mistHeight.mul(exp(cameraPosition.y.max(0).div(this.mistHeight).negate())).div(direction.y.max(1e-4));
    return exp(this.mist.mul(column).negate());
  });

  /** `scene.fogNode`: every material of the game goes through this. */
  readonly fog = Fn(() => {
    const way = positionWorld.sub(cameraPosition).toConst(), distance = way.length().toConst(), from = cameraPosition.y.max(0), to = positionWorld.y.max(0), middle = from.add(to).mul(0.5).toConst();
    // Air of the height half way, exact to one percent up to four kilometres; haze thins out faster and gets the next two terms of the row sinh(x) / x.
    const x = to.sub(from).div(HAZE_HEIGHT).toConst(), xx = x.mul(x).toConst(), density = exp(middle.div(RAYLEIGH_HEIGHT).negate()), haze = exp(middle.div(HAZE_HEIGHT).negate()).mul(xx.mul(xx.div(1920).add(1 / 24)).add(1));
    const through = exp(this.rayleigh.mul(density).add(this.haze.mul(haze)).mul(distance.negate()));
    // The table has the haze already in it: one read, and no power of 1.5.
    const flat = way.xz.length().max(1e-5), aside = dot(way.xz, this.sunFlat).div(flat).mul(-0.5).add(0.5).clamp().sqrt(), up = way.y.div(distance.max(1e-5)).clamp().sqrt();
    const light = texture(this.table, vec2(aside.mul((FOG_W - 1) / TABLE_W).add((SKY_W * 2 + 0.5) / TABLE_W), up.mul((SKY_H - 1) / SKY_H).add(0.5 / SKY_H))).level(float(0)).rgb;
    const seen = mix(light, output.rgb, through).toVar();
    If(this.mist.greaterThan(0), () => {
      const share = exp(this.mist.mul(this.#column(positionWorld as Node<'vec3'>, distance as Node<'float'>, this.mistHeight)).negate());
      seen.assign(mix(this.mistLight(way.div(distance.max(1e-5))), seen, share));
    });
    return vec4(seen, output.a);
  })();

  dispose(): void {
    this.table.dispose();
  }
}
