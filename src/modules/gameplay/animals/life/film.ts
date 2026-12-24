import { Quaternion, Vector3, Euler } from 'three/webgpu';
import type { CameraService, GameContext } from '@contracts';
import '@contracts/ext/input.ts';
import '@contracts/ext/player.ts';
import { clamp, damp, smoothstep } from '@core';
import type { Session } from '../touch/session.ts';

/** Where the camera is: to the right of the person, a little above the hand. Radians, metres. */
const VIEW = { cat: { beside: 1.2, pitch: -0.3, distance: 1.35, up: 0.5 }, dog: { beside: 1.2, pitch: -0.2, distance: 1.8, up: 0.68 } } as const;
/** The view over the shoulder of somebody who walks, as the camera module has it: height, side, share of the pitch in the height. */
const SHOULDER = { height: 1.58, side: 0.42, rise: 0.12 };
const COMING = 1.3, GOING = 0.7;

const euler = new Euler(0, 0, 0, 'YXZ'), place = new Vector3(), turn = new Quaternion(), focus = new Vector3(), back = new Vector3();

/** The camera of a stroke: comes down beside the shoulder, looks at hand and animal, turns with the mouse, goes back. */
export class Film {
  readonly #ctx: GameContext;
  readonly #from = new Vector3();
  readonly #fromTurn = new Quaternion();
  readonly #eye = new Vector3();
  #yaw: number;
  #pitch: number;
  #free = false;
  #share = 0;
  #leaves = false;
  #reach = 3;

  /** Null when the camera is somebody else's business: through the eyes, free flight, a cutscene. */
  static start(ctx: GameContext, session: Session): Film | null {
    const camera = ctx.services.tryGet('camera');
    return camera?.mode === 'follow' && camera.lookTo ? new Film(ctx, camera, session) : null;
  }

  private constructor(ctx: GameContext, camera: CameraService, session: Session) {
    this.#ctx = ctx;
    const { person: p } = session;
    this.#yaw = camera.yaw;
    this.#pitch = camera.pitch;
    this.#eye.set(p.x, p.y + 1, p.z);
    camera.mode = 'scripted';
    this.#mark();
  }

  #mark(): void {
    const { camera } = this.#ctx.services.get('render');
    this.#from.copy(camera.position);
    this.#fromTurn.copy(camera.quaternion);
    this.#share = 0;
  }

  /** After everything has moved. */
  update(session: Session, dt: number): void {
    const { services } = this.#ctx, { camera } = services.get('render'), look = services.tryGet('input')?.look, { person: p, kind, stroker } = session, v = VIEW[kind];
    if (look && Math.abs(look.x) + Math.abs(look.y) > 0.0005) {
      this.#free = true;
      this.#yaw -= look.x;
      this.#pitch = clamp(this.#pitch + look.y, -1.1, 0.25);
    }
    if (session.phase === 'up' && !this.#leaves) {
      this.#leaves = true;
      this.#mark();
    }
    this.#share = Math.min(1, this.#share + dt / (this.#leaves ? GOING : COMING));
    if (this.#leaves) this.#shoulder(p);
    else {
      if (!this.#free) {
        // One swing to the side of the stroking arm; the person may still be turning.
        const to = p.yaw + v.beside;
        this.#yaw += Math.atan2(Math.sin(to - this.#yaw), Math.cos(to - this.#yaw)) * (1 - Math.exp(-4 * dt));
        this.#pitch = damp(this.#pitch, v.pitch, 4, dt);
      }
      // Between the face and what the eyes rest on.
      const { x, y, z } = stroker.look, soft = 1 - Math.exp(-3 * dt), low = y || p.y;
      this.#eye.x += (p.x * 0.45 + (x || p.x) * 0.55 - this.#eye.x) * soft;
      this.#eye.y += ((low + p.y + v.up * 1.5) / 2 - this.#eye.y) * soft;
      this.#eye.z += (p.z * 0.45 + (z || p.z) * 0.55 - this.#eye.z) * soft;
      this.#aim(this.#yaw, this.#pitch);
      this.#behind(this.#eye, v.distance);
    }
    const k = smoothstep(0, 1, this.#share);
    camera.position.lerpVectors(this.#from, place, k);
    camera.quaternion.slerpQuaternions(this.#fromTurn, turn, k);
  }

  #aim(yaw: number, pitch: number): void {
    turn.setFromEuler(euler.set(pitch, yaw, 0, 'YXZ'));
    back.set(0, 0, 1).applyQuaternion(turn);
  }

  /** Backwards from the middle of the picture until a wall. */
  #behind(from: Vector3, distance: number): void {
    const hit = this.#ctx.services.tryGet('physics')?.raycast(from, back, distance + 0.2, { layers: ['static', 'terrain', 'vehicle'] });
    const free = hit ? Math.max(0.5, hit.distance - 0.2) : distance;
    this.#reach = free < this.#reach ? free : this.#reach + (free - this.#reach) * 0.08;
    place.copy(from).addScaledVector(back, Math.min(this.#reach, distance));
  }

  #shoulder(p: Session['person']): void {
    this.#aim(this.#yaw, this.#pitch);
    focus.set(p.x + Math.cos(this.#yaw) * SHOULDER.side, p.y + SHOULDER.height + clamp(-this.#pitch, 0, 1) * SHOULDER.rise, p.z - Math.sin(this.#yaw) * SHOULDER.side);
    this.#reach = Math.max(this.#reach, 1);
    this.#behind(focus, this.#ctx.services.tryGet('camera')?.distance ?? 3.1);
  }

  /** The camera module takes over in the direction we look. */
  stop(): void {
    const camera = this.#ctx.services.tryGet('camera');
    if (camera?.mode !== 'scripted') return;
    camera.mode = 'follow';
    camera.lookTo?.(this.#yaw, this.#pitch);
  }
}
