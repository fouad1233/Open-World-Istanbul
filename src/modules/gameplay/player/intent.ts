import type { CameraService, GameContext, InputService } from '@contracts';

const JUMP_MEMORY = 0.13;
/** A longer press of the crouch key means "while I hold it". */
const HOLD = 0.35;

/** What the player wants, read once per frame and kept until a fixed step has used it. */
export class Intent {
  /** Unit direction in the world times 0..1. */
  x = 0;
  z = 0;
  /** The same seen from the camera: right, forward. */
  right = 0;
  forward = 0;
  sprint = false;
  crouch = false;
  jumpHeld = false;
  diveHeld = false;
  board = false;
  /** Fresh movement this frame, to break off something automatic. */
  moved = false;
  #jump = 0;
  #frame = -1;
  #crouchTime = 0;
  #padSprint = false;
  readonly #ctx: GameContext;
  readonly #input: InputService;

  constructor(ctx: GameContext, input: InputService) {
    this.#ctx = ctx;
    this.#input = input;
  }

  get camera(): CameraService | undefined {
    return this.#ctx.services.tryGet('camera');
  }

  /** Call from every hook; only the first one of a frame does something. */
  read(dt: number, locked: boolean, bodyYaw: number): void {
    const { time } = this.#ctx, input = this.#input;
    if (time.frame === this.#frame) return;
    this.#frame = time.frame;
    if (locked) return this.clear();
    const right = input.axis('move-x'), forward = input.axis('move-y'), l = Math.hypot(right, forward), k = l > 1 ? 1 / l : 1;
    this.moved = l > 0.4 && Math.hypot(this.right, this.forward) <= 0.4;
    this.right = right * k;
    this.forward = forward * k;
    // Without a camera forward is where the body looks.
    const yaw = this.camera?.yaw ?? bodyYaw, c = Math.cos(yaw), s = Math.sin(yaw);
    this.x = this.right * c - this.forward * s;
    this.z = -this.right * s - this.forward * c;

    // A stick click cannot be held while running: on a gamepad it switches until the stick comes back.
    if (input.device === 'gamepad') {
      if (input.pressed('sprint')) this.#padSprint = true;
      if (l < 0.5) this.#padSprint = false;
      this.sprint = this.#padSprint;
    } else this.sprint = input.down('sprint');

    this.#jump = input.pressed('jump') ? JUMP_MEMORY : Math.max(0, this.#jump - dt);
    this.jumpHeld = input.down('jump');
    this.diveHeld = input.down('crouch');
    this.board ||= input.pressed('enter-exit');
    if (input.pressed('crouch')) {
      this.crouch = !this.crouch;
      this.#crouchTime = 0;
    } else if (input.down('crouch')) this.#crouchTime += dt;
    if (input.released('crouch') && this.#crouchTime > HOLD) this.crouch = false;
  }

  /** The key was pressed a moment ago and nobody has used it yet. */
  takeJump(): boolean {
    const now = this.#jump > 0;
    this.#jump = 0;
    return now;
  }

  get wantsJump(): boolean {
    return this.#jump > 0;
  }

  takeBoard(): boolean {
    const now = this.board;
    this.board = false;
    return now;
  }

  clear(): void {
    this.x = this.z = this.right = this.forward = this.#jump = 0;
    this.sprint = this.jumpHeld = this.diveHeld = this.board = this.moved = this.#padSprint = false;
  }
}
