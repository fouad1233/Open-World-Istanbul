import { GPUTimer, type WebGPURenderer } from 'three/webgpu';
import { Ballast } from './ballast.ts';

interface Card { hasTimestamp?: boolean; device?: GPUDevice; gl?: WebGL2RenderingContext }

/** How long the graphics card works on one picture. */
export class CardClock {
  readonly #renderer: WebGPURenderer;
  readonly #timer: GPUTimer;
  readonly #card: Card;
  #ballast: Ballast | undefined;
  #poured: ReturnType<Ballast['pour']> | undefined;
  #begun = 0;

  /** The last answer came from the clock of the card, not from waiting for it. */
  exact = false;

  constructor(renderer: WebGPURenderer) {
    this.#renderer = renderer;
    this.#timer = new GPUTimer(renderer);
    this.#card = renderer.backend as unknown as Card;
  }

  /** The card has a clock of its own. */
  get own(): boolean {
    return this.#card.hasTimestamp === true;
  }

  /** With ballast: the card has reached its full speed. */
  get full(): boolean {
    return this.#ballast?.steady ?? false;
  }

  /** `ballast`: the card shall have no pause, and the answer is what the picture costs at full speed. */
  begin(ballast = false): void {
    this.#poured = ballast && this.own ? (this.#ballast ??= new Ballast(this.#renderer)).pour() : undefined;
    this.#begun = performance.now();
    this.#timer.begin();
  }

  /** After the picture was ordered. Milliseconds, 0 when nothing can be learned. */
  async end(): Promise<number> {
    const from = performance.now(), poured = this.#poured, ordering = from - this.#begun, told = await this.#timer.end();
    this.exact = !!told;
    if (poured) return told ? this.#ballast?.weigh(poured.rounds, await poured.told, told, ordering) ?? 0 : 0;
    if (told) return told.delta;
    // Many phones and some browsers keep their clock to themselves. The time until everything is done is a little too long, but it shows the load.
    const { device, gl } = this.#card;
    if (device) await device.queue.onSubmittedWorkDone();
    else if (gl) await finished(gl);
    else return 0;
    return performance.now() - from;
  }

  /** The measuring is over. */
  unload(): void {
    this.#ballast?.dispose();
    this.#ballast = undefined;
  }
}

/** three.js looks once per refresh, which makes 16 ms of 5. */
function finished(gl: WebGL2RenderingContext): Promise<void> {
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((done) => {
    const look = (): void => {
      if (sync && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(look, 1);
      gl.deleteSync(sync);
      done();
    };
    look();
  });
}
