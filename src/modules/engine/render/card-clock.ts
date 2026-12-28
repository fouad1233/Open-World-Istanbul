import { GPUTimer, type WebGPURenderer } from 'three/webgpu';

interface Card { device?: GPUDevice; utils?: { _clientWaitAsync?(): Promise<void> } }

/** How long the graphics card works on one picture. */
export class CardClock {
  readonly #timer: GPUTimer;
  readonly #card: Card;

  /** The last answer came from the clock of the card, not from waiting for it. */
  exact = false;

  constructor(renderer: WebGPURenderer) {
    this.#timer = new GPUTimer(renderer);
    this.#card = renderer.backend as unknown as Card;
  }

  begin(): void {
    this.#timer.begin();
  }

  /** After the picture was ordered. Milliseconds, 0 when nothing can be learned. */
  async end(): Promise<number> {
    const from = performance.now(), told = await this.#timer.end();
    this.exact = !!told;
    if (told) return told.delta;
    // Many phones and some browsers keep their clock to themselves. The time until everything is done is a little too long, but it shows the load.
    const { device, utils } = this.#card, done = device ? device.queue.onSubmittedWorkDone() : utils?._clientWaitAsync?.();
    if (!done) return 0;
    await done;
    return performance.now() - from;
  }
}
