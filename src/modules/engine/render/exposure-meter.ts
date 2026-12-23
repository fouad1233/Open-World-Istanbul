import { NodeMaterial, QuadMesh, RenderTarget, UnsignedByteType, type Node, type Texture, type WebGPURenderer } from 'three/webgpu';
import { Fn, log2, luminance, max, texture, uv, vec2, vec4 } from 'three/tsl';

const W = 32, H = 18;
/** Range of the 8-bit logarithm in the metering picture, in stops. */
const STOPS_MIN = -14, STOPS_MAX = 6;
/** Seconds between two readings. */
const INTERVAL = 0.2;

/**
 * Exposure as a photographer sets it. The base follows the hour: 1 by day, more at night so streets stay readable while the
 * night still looks like night. A small metering picture then corrects it for tunnels, rooms, snow and low sun.
 */
export class ExposureMeter {
  /** Player or photo-mode correction, 1 = none. */
  bias = 1;
  /** Mean brightness of the last reading, scene units. */
  measured = 0;
  automatic = true;
  readonly #renderer: WebGPURenderer;
  readonly #target = new RenderTarget(W, H, { depthBuffer: false, type: UnsignedByteType });
  readonly #material = new NodeMaterial();
  readonly #quad = new QuadMesh(this.#material);
  #wait = 0;
  #busy = false;

  constructor(renderer: WebGPURenderer) {
    this.#renderer = renderer;
    this.#target.texture.name = 'exposure meter';
    this.#quad.name = 'Exposure meter';
  }

  set source(map: Texture) {
    // 16 taps per cell: enough that a street lamp does not flicker in and out of the measurement.
    this.#material.fragmentNode = Fn(() => {
      const sum = vec2(0).toVar();
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const l = luminance(texture(map, uv().add(vec2((x - 1.5) / 4 / W, (y - 1.5) / 4 / H))).rgb);
        sum.x.addAssign(log2(max(l, 2 ** STOPS_MIN)));
      }
      return vec4(sum.x.div(16).sub(STOPS_MIN).div(STOPS_MAX - STOPS_MIN).clamp(0, 1), 0, 0, 1);
    })() as unknown as Node;
    this.#material.needsUpdate = true;
  }

  /** After the picture was drawn. `night` 0..1. With `instant` the eye adapts at once (screenshots). */
  update(dt: number, night: number, instant: boolean): void {
    this.#wait -= dt;
    if (this.automatic && !this.#busy && (this.#wait <= 0 || instant)) {
      this.#wait = INTERVAL;
      this.#read();
    }
    const goal = exposureFor(this.measured, night) * this.bias, now = this.#renderer.toneMappingExposure;
    // Eyes get used to light quickly and to darkness slowly.
    const rate = instant ? 1 : 1 - Math.exp(-dt / (goal < now ? 0.45 : 1.3));
    this.#renderer.toneMappingExposure = now * (goal / now) ** rate;
  }

  dispose(): void {
    this.#target.dispose();
    this.#material.dispose();
  }

  #read(): void {
    const r = this.#renderer, before = r.getRenderTarget();
    r.setRenderTarget(this.#target);
    this.#quad.render(r);
    r.setRenderTarget(before);
    this.#busy = true;
    r.readRenderTargetPixelsAsync(this.#target, 0, 0, W, H).then((px) => {
      this.measured = meanBrightness(px as Uint8Array);
    }, () => {
      // Lost device or resized target: keep the last value.
    }).finally(() => (this.#busy = false));
  }
}

/** Logarithmic mean, the middle counts more than the edges. */
export function meanBrightness(pixels: Uint8Array): number {
  let sum = 0, weights = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5) / W - 0.5, dy = (y + 0.5) / H - 0.5;
    const w = 1.3 - 2 * (dx * dx + dy * dy);
    sum += w * pixels[(y * W + x) * 4]!;
    weights += w;
  }
  return 2 ** (STOPS_MIN + (sum / weights / 255) * (STOPS_MAX - STOPS_MIN));
}

/** Exposure for a measured mean brightness (0 = unknown). Follows the light only half way: bright places stay bright, dark ones dark. */
export function exposureFor(measured: number, night: number): number {
  const base = 1 + 1.6 * night;
  if (measured <= 0) return base;
  const key = 0.22 * (1 - night) + 0.045 * night;
  const correction = (key / (measured * base)) ** 0.5;
  return base * Math.min(night > 0.5 ? 1.9 : 2.2, Math.max(0.7, correction));
}
