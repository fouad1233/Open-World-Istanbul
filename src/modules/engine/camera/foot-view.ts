import { Vector3 } from 'three/webgpu';
import type { PlayerService } from '@contracts';
import { angleDelta, clamp, damp } from '@core';
import { Follower, orient, viewDirection, type Pose } from './pose.ts';
import type { View, ViewContext } from './views.ts';

interface Frame { height: number; side: number; distance: number; fov: number }

/** Metres above the feet, to the right, behind; degrees on top of the setting. */
const WALK: Frame = { height: 1.58, side: 0.42, distance: 3.1, fov: 0 };
const SPRINT: Frame = { height: 1.5, side: 0.32, distance: 3.7, fov: 5 };
const CROUCH: Frame = { height: 1.12, side: 0.45, distance: 2.6, fov: 0 };
const AIM: Frame = { height: 1.62, side: 0.56, distance: 1.45, fov: -15 };
const SWIM: Frame = { height: 1.75, side: 0, distance: 3.9, fov: 0 };
const FALL: Frame = { height: 1.2, side: 0, distance: 5, fov: 8 };
const GLIDE: Frame = { height: 2.6, side: 0, distance: 10.5, fov: 6 };
const SIT: Frame = { height: 1.1, side: 0.3, distance: 3.2, fov: -3 };
const DEAD: Frame = { height: 0.5, side: 0, distance: 5.5, fov: -4 };

function frameFor(p: PlayerService, aiming: boolean): Frame {
  if (p.mode === 'dead') return DEAD;
  if (p.mode === 'swim') return SWIM;
  if (p.mode === 'parachute') return GLIDE;
  if (p.mode === 'activity') return SIT;
  if (aiming) return AIM;
  if (p.velocity.y < -11) return FALL;
  if (p.crouching) return CROUCH;
  const carried = p.carrier?.velocity, speed = Math.hypot(p.velocity.x - (carried?.x ?? 0), p.velocity.z - (carried?.z ?? 0));
  return speed > 5 ? SPRINT : WALK;
}

/** Over the right shoulder. */
export class FootView implements View {
  aiming = false;
  /** Wish of the player, multiplies the distance. */
  zoom = 1;
  readonly #follower = new Follower();
  readonly #now: Frame = { ...WALK };
  readonly #root = new Vector3();
  readonly #pivot = new Vector3();
  readonly #back = new Vector3();
  readonly #carried = new Vector3();
  readonly #deck = new Vector3();
  #deckYaw = 0;
  #deckOf: unknown = null;

  reset(): void {
    this.#follower.reset();
    this.#deckOf = null;
  }

  update(v: ViewContext, out: Pose): boolean {
    const { player, angles, boom, dt } = v, p = player.character.position, now = this.#now, to = frameFor(player, this.aiming), rate = this.aiming ? 13 : 6;
    now.height = damp(now.height, to.height, rate, dt);
    now.side = damp(now.side, to.side, rate, dt);
    now.distance = damp(now.distance, to.distance * (this.aiming ? 1 : this.zoom), rate, dt);
    now.fov = damp(now.fov, to.fov, rate, dt);

    this.#ride(v);
    angles.turn(v.look, dt);
    if (player.mode === 'dead') {
      angles.yaw += 0.12 * dt;
      angles.pitch = damp(angles.pitch, -0.75, 0.8, dt);
    } else this.#assist(v);

    const at = this.#follower.follow(p, this.#deckOf ? this.#carried : null, 15, 11, 0.55, dt);
    const yaw = angles.yaw + (v.back ? Math.PI : 0), pitch = v.back ? -0.1 : angles.pitch;
    const back = viewDirection(yaw, pitch, this.#back).negate();
    // Looking up from below, the shoulder comes closer to the head.
    const height = now.height + clamp(-pitch, 0, 1) * 0.12;
    this.#root.set(p.x, p.y + Math.min(now.height, 1.45), p.z);
    this.#pivot.set(at.x + Math.cos(yaw) * now.side, at.y + height, at.z - Math.sin(yaw) * now.side);
    boom.around({ ignore: player, carrier: v.carrier, underground: isUnderground(v) });
    boom.pull(this.#root, this.#pivot);
    const reach = boom.solve(this.#pivot, back, now.distance, dt);
    out.position.copy(this.#pivot).addScaledVector(back, reach);
    orient(yaw, pitch, 0, out.quaternion);
    out.fov = v.fov + now.fov;
    return true;
  }

  /** The view turns and moves with a ferry or a train. */
  #ride({ carrier, angles }: ViewContext): void {
    if (!carrier) {
      this.#deckOf = null;
      return;
    }
    const { x, y, z } = carrier.position;
    if (this.#deckOf === carrier) {
      angles.yaw += angleDelta(this.#deckYaw, carrier.yaw);
      this.#carried.set(x - this.#deck.x, y - this.#deck.y, z - this.#deck.z);
    } else this.#carried.set(0, 0, 0);
    this.#deckOf = carrier;
    this.#deckYaw = carrier.yaw;
    this.#deck.set(x, y, z);
  }

  /** On a stick or on glass turning the view is work: it swings behind a running player by itself. A mouse is left alone. */
  #assist({ input, player, angles, dt }: ViewContext): void {
    const glides = player.mode === 'parachute';
    if ((!glides && (!input || input.device === 'keyboard')) || angles.idle < 1.4 || this.aiming) return;
    if (!glides && Math.hypot(player.velocity.x, player.velocity.z) < 2) return;
    const off = angleDelta(angles.yaw, player.yaw);
    // Running towards the camera must not make it spin.
    const strength = glides ? 1.6 : Math.abs(off) > 2.3 ? 0 : 0.9 * Math.abs(Math.sin(off));
    angles.yaw += off * strength * dt;
    angles.pitch = damp(angles.pitch, glides ? -0.35 : -0.12, 0.5, dt);
  }
}

/** Through the eyes. */
export class EyeView implements View {
  readonly hidesPlayer = true;
  readonly #follower = new Follower();
  readonly #root = new Vector3();
  #height = 1.64;
  #bob = 0;
  #way = 0;

  reset(): void {
    this.#follower.reset();
  }

  update(v: ViewContext, out: Pose): boolean {
    const { player, angles, boom, dt } = v, p = player.character.position;
    angles.turn(v.look, dt);
    const tall = player.mode === 'swim' ? 1.62 : player.mode === 'activity' ? 1.2 : player.mode === 'dead' ? 0.3 : player.crouching ? 1.02 : 1.64;
    this.#height = damp(this.#height, tall, 11, dt);
    const speed = player.grounded && !player.carrier ? Math.hypot(player.velocity.x, player.velocity.z) : 0;
    this.#way += speed * dt * (speed > 3 ? 2.5 : 4.4);
    this.#bob = damp(this.#bob, Math.min(1, speed / 5), 8, dt);
    const at = this.#follower.follow(p, null, 200, 18, 0.4, dt), yaw = angles.yaw + (v.back ? Math.PI : 0);
    this.#root.set(p.x, p.y + Math.min(1.3, this.#height), p.z);
    out.position.set(p.x - Math.sin(yaw) * 0.07, at.y + this.#height + Math.sin(this.#way) * 0.028 * this.#bob, p.z - Math.cos(yaw) * 0.07);
    boom.around({ ignore: player, carrier: v.carrier, underground: isUnderground(v) });
    boom.pull(this.#root, out.position);
    orient(yaw, angles.pitch, Math.sin(this.#way / 2) * 0.004 * this.#bob, out.quaternion);
    out.fov = v.fov + 8;
    return true;
  }
}

/** Slowly around the player: clothes shop, start screen. */
export class OrbitView implements View {
  zoom = 1;
  readonly #pivot = new Vector3();
  readonly #back = new Vector3();

  reset(): void {}

  update(v: ViewContext, out: Pose): boolean {
    const { player, angles, boom, dt } = v, at = v.vehicle?.position ?? player.character.position;
    const size = v.vehicle ? v.vehicle.def.dimensions.length : 1.8;
    angles.turn(v.look, dt);
    if (angles.idle > 2) angles.yaw += 0.22 * dt;
    this.#pivot.set(at.x, at.y + Math.min(3, size * 0.5), at.z);
    viewDirection(angles.yaw, angles.pitch, this.#back).negate();
    boom.around({ ignore: v.vehicle ?? player, carrier: v.carrier, underground: isUnderground(v) });
    out.position.copy(this.#pivot).addScaledVector(this.#back, boom.solve(this.#pivot, this.#back, (size * 1.4 + 0.8) * this.zoom, dt));
    orient(angles.yaw, angles.pitch, 0, out.quaternion);
    out.fov = v.fov - 10;
    return true;
  }
}

export function isUnderground({ ctx, player, vehicle }: ViewContext): boolean {
  const body = vehicle?.body ?? player.body;
  return body ? (ctx.services.tryGet('physics')?.isUnderground(body) ?? false) : false;
}
