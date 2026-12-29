import { GPUTimer, NodeMaterial, QuadMesh, RenderTarget, type WebGPURenderer } from 'three/webgpu';
import { Fn, fract, Loop, screenCoordinate, sin, uniform, vec4 } from 'three/tsl';

/** Milliseconds of the card. In WebGL only `delta` is known. */
export type Told = Awaited<ReturnType<GPUTimer['end']>>;

const SIZE = 256;
/** Milliseconds the ballast lasts beyond the time in which the processor orders the picture. */
const LONGER = 10;
/**
 * A card that gets work for seconds in one piece is taken for hung, and the browser takes it away from the page. So the ballast grows by GROWTH at most from one answer
 * to the next, not at all while the page sees a picture take longer than SLOW milliseconds, whatever the clock of the card says, and never beyond MOST rounds. An
 * ordering that builds shaders takes much longer than usual: more than ORDERING milliseconds of it are not covered.
 */
const GROWTH = 4, SLOW = 100, MOST = 1e5, ORDERING = 25;
/** Milliseconds: a shorter ballast has not covered the ordering, so the picture after it says nothing, unless it is a very slow one. */
const COVERS = 4, SLOW_PICTURE = 30;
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
  /** When the last answer came, by the clock of the page. */
  #heard = 0;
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

  /** What the picture after a ballast has cost, 0 = not known. `ordering` = milliseconds the processor needed for it. */
  weigh(rounds: number, ballast: Told, picture: NonNullable<Told>, ordering: number): number {
    if (!ballast) return picture.delta;
    let own = ballast.delta, cost = picture.delta;
    if (ballast.start !== null && ballast.end !== null && picture.start !== null && picture.end !== null) {
      // A card may begin with the corners of the next work while it still paints the last one.
      own = ballast.end - Math.max(ballast.start, this.#end);
      cost = picture.end - Math.max(picture.start, ballast.end);
      this.#end = picture.end;
    }
    const now = performance.now();
    this.#fit(own / rounds, rounds, ordering, now - this.#heard);
    this.#heard = now;
    return own < COVERS && cost < SLOW_PICTURE ? 0 : cost;
  }

  #fit(each: number, rounds: number, ordering: number, interval: number): void {
    const last = this.#last;
    this.#best = Math.min(this.#best, each || Infinity);
    this.steady = last.length === AGREE && each < this.#best * (1 + NEAR) && each > last[0]! * (1 - NEAR);
    last.push(each);
    if (last.length > AGREE) last.shift();
    this.#rounds.value = roundsFor(each, rounds, ordering, interval);
  }

  dispose(): void {
    this.#target.dispose();
    this.#material.dispose();
  }
}

/** Rounds of the next ballast. `each` = milliseconds one round took when there were `rounds` of them, `interval` = milliseconds since the answer before. */
export function roundsFor(each: number, rounds: number, ordering: number, interval: number): number {
  const wish = (LONGER + Math.min(ordering, ORDERING) * 1.2) / Math.max(each, 1e-6);
  return Math.round(Math.max(1, Math.min(wish, MOST, interval > SLOW ? rounds : rounds * GROWTH)));
}
