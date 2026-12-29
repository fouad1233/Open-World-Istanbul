import { GPUTimer, NodeMaterial, QuadMesh, RenderTarget, type WebGPURenderer } from 'three/webgpu';
import { Fn, fract, Loop, screenCoordinate, sin, uniform, vec4 } from 'three/tsl';

/** Milliseconds of the card. In WebGL only `delta` is known. */
export type Told = Awaited<ReturnType<GPUTimer['end']>>;

const SIZE = 256;
/** Milliseconds the ballast lasts beyond the time in which the processor orders the picture. */
const LONGER = 10;
/** The most by which it may grow from one picture to the next: its speed on this card is not known yet. */
const GROWTH = 4;
/** So many in a row that are not slower than the best and no longer get faster: the card has reached its highest clock. */
const AGREE = 5, NEAR = 0.06;

/**
 * Work without use that lies before every picture while the card is measured. It leaves the card no pause, so that it runs at its highest
 * clock, and it lasts until the whole picture is ordered, so that the card never waits for the processor in the middle of it.
 */
export class Ballast {
  /** The card runs at full speed. */
  steady = false;
  readonly #renderer: WebGPURenderer;
  readonly #timer: GPUTimer;
  readonly #target = new RenderTarget(SIZE, SIZE, { depthBuffer: false });
  readonly #material = new NodeMaterial();
  readonly #quad = new QuadMesh(this.#material);
  readonly #rounds = uniform(256, 'int');
  /** When the card had finished the last picture, by its own clock. */
  #end = 0;
  /** Milliseconds per round: the best, and the last few. */
  #best = Infinity;
  readonly #last: number[] = [];

  constructor(renderer: WebGPURenderer) {
    this.#renderer = renderer;
    this.#timer = new GPUTimer(renderer);
    this.#material.name = 'ballast';
    this.#material.depthTest = this.#material.depthWrite = false;
    this.#material.fragmentNode = Fn(() => {
      const v = screenCoordinate.xy.mul(0.001).toVar();
      Loop({ start: 0, end: this.#rounds, type: 'int', condition: '<' }, () => {
        v.assign(fract(sin(v.yx.mul(12.9898).add(0.1)).mul(437.585)).add(v.mul(0.5)));
      });
      return vec4(v, 0, 1);
    })();
  }

  pour(): { rounds: number; told: Promise<Told> } {
    const renderer = this.#renderer, before = renderer.getRenderTarget(), rounds = this.#rounds.value;
    this.#timer.begin();
    renderer.setRenderTarget(this.#target);
    this.#quad.render(renderer);
    renderer.setRenderTarget(before);
    return { rounds, told: this.#timer.end() };
  }

  /** What the picture after a ballast has cost. `ordering` = milliseconds the processor needed for it. */
  weigh(rounds: number, ballast: Told, picture: NonNullable<Told>, ordering: number): number {
    if (!ballast) return picture.delta;
    let own = ballast.delta, cost = picture.delta;
    if (ballast.start !== null && ballast.end !== null && picture.start !== null && picture.end !== null) {
      // A card may begin with the corners of the next work while it still paints the last one.
      own = ballast.end - Math.max(ballast.start, this.#end);
      cost = picture.end - Math.max(picture.start, ballast.end);
      this.#end = picture.end;
    }
    this.#fit(own / rounds, rounds, ordering);
    return cost;
  }

  #fit(each: number, rounds: number, ordering: number): void {
    const last = this.#last;
    this.#best = Math.min(this.#best, each || Infinity);
    this.steady = last.length === AGREE && each < this.#best * (1 + NEAR) && each > last[0]! * (1 - NEAR);
    last.push(each);
    if (last.length > AGREE) last.shift();
    this.#rounds.value = Math.round(Math.max(1, Math.min(rounds * GROWTH, (LONGER + ordering * 1.2) / Math.max(each, 1e-6))));
  }

  dispose(): void {
    this.#target.dispose();
    this.#material.dispose();
  }
}
