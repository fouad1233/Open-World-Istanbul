import type { AnimationId, GameContext, PlayerService, Unsubscribe } from '@contracts';
import type { SpotPlace, SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import { lerp, smoothstep } from '@core';
import { chooseExit, findRim, type Exit } from './exits.ts';
import type { GroundProbe } from './ground-probe.ts';
import { inSeatFrame, openAllRound } from './offers.ts';
import { Approach, SEAT_HEIGHT, type BodyPlace, type Phase } from './path.ts';

const RISE_SECONDS = 0.38;
/** Metres; see `Player.beginActivity`. */
const STEP_OUT = 0.6;
/** Metres behind the map's shore line where the level of a quay is certain. */
const QUAY_BACK = 1.6;
const SAFE = 0.5;
/** A stick or key that is still pushed from walking up must be let go first, or pushed for so long that it is meant. */
const STUBBORN_SECONDS = 1.2;

type Local = readonly [side: number, y: number, front: number];

function local(seat: SpotPlace, p: Exit): Local {
  const { side, front } = inSeatFrame(seat, p.x, p.z);
  return [side, p.y - seat.y, front];
}

/** One rest from walking up to getting up. The seat may move all the time. */
export class Sitting {
  readonly spot: WorldSpot;
  /** `rest` = arrived; `done` = the player walks again. */
  state: 'approach' | 'rest' | 'rise' | 'done' = 'approach';
  /** Seconds at rest. */
  restSeconds = 0;

  readonly #ctx: GameContext;
  readonly #player: PlayerService;
  readonly #spots: SpotService;
  readonly #probe: GroundProbe;
  readonly #release: Unsubscribe;
  readonly #place: SpotPlace = { x: 0, y: 0, z: 0, yaw: 0 };
  /** Correction of the map position, in the world; only seats that stand still have one. */
  readonly #shift = { x: 0, y: 0, z: 0 };
  readonly #body: BodyPlace;
  readonly #from: BodyPlace;
  readonly #approach: Approach;
  readonly #pose: AnimationId;
  #phase: Phase | null = null;
  #time = 0;
  #letGo = false;
  #pushed = 0;
  /** Side, height and front in the frame of the seat: the ferry goes on while somebody gets up. */
  #riseFrom: Local = [0, 0, 0];
  #riseTo: Local = [0, 0, 0];
  #riseYaw = 0;
  #left = false;

  constructor(ctx: GameContext, player: PlayerService, spots: SpotService, probe: GroundProbe, spot: WorldSpot, release: Unsubscribe) {
    this.#ctx = ctx;
    this.#player = player;
    this.#spots = spots;
    this.#probe = probe;
    this.#release = release;
    this.spot = spot;
    const { position } = player;
    this.#from = { x: position.x, y: position.y, z: position.z, yaw: player.yaw };
    this.#body = { ...this.#from };
    this.#pose = spot.kind === 'lean' ? 'lean' : spot.pose === 'sit-tea' || spot.pose === 'sit-eat' ? 'sit' : (spot.pose ?? 'sit');
    const place = spots.place!(spot, this.#place);
    if (spot.kind === 'seat' && !spot.on && spot.tags?.includes('edge')) this.#toRim(place);
    const drop = spot.kind === 'seat' && this.#pose !== 'sit-ground' ? this.#seatDrop(place) : 0;
    this.#approach = new Approach(this.#from, this.#where(), { drop, direct: openAllRound(spot) });
    player.beginActivity(spot.kind, {
      position: [place.x, place.y - drop, place.z], yaw: place.yaw, animation: this.#pose,
    });
  }

  get pose(): AnimationId {
    return this.#pose;
  }

  /** The seat right now, with the correction. */
  #where(): SpotPlace {
    const p = this.#spots.place!(this.spot, this.#place);
    p.x += this.#shift.x;
    p.y += this.#shift.y;
    p.z += this.#shift.z;
    return p;
  }

  #toRim(place: SpotPlace): void {
    const top = (x: number, z: number): number => this.#probe.floor(x, z, place.y + 0.6) ?? -10;
    const rim = findRim(place, top, this.spot.tags?.includes('quay') ? QUAY_BACK : undefined);
    if (rim) Object.assign(this.#shift, { x: rim.x - place.x, y: rim.y - place.y, z: rim.z - place.z });
  }

  /** Some lists give the floor instead of the seat: then there is nothing to go down. */
  #seatDrop(place: SpotPlace): number {
    if (this.spot.tags?.includes('edge')) return SEAT_HEIGHT;
    const floor = this.#probe.floor(place.x, place.z, place.y + 0.2);
    return floor !== null && Math.abs(place.y - floor) < 0.12 && Math.abs(floor - this.#from.y) < 0.25 && !this.spot.on ? 0 : SEAT_HEIGHT;
  }

  /** Runs after the player module, which puts the body straight onto the seat. */
  update(dt: number): void {
    if (this.state === 'done') return;
    this.#time += dt;
    if (this.state === 'rise') return this.#rise();
    if (this.state === 'rest') this.restSeconds += dt;
    if (this.#wantsUp(dt)) return this.standUp();
    this.#phase = this.#step(this.#approach.at(this.#time, this.#where(), this.#body));
    this.#show();
  }

  #step(phase: Phase): Phase {
    if (phase === this.#phase) return phase;
    const { character } = this.#player;
    if (phase === 'walk') character.play('walk', { fade: 0.12 });
    else if (phase === 'turn' && this.#phase === 'walk') character.play('idle', { fade: 0.18 });
    else if (phase === 'down') character.play(this.#pose, { fade: 0.5 });
    else if (phase === 'there') {
      if (this.#phase !== 'down') character.play(this.#pose, { fade: 0.3 });
      this.state = 'rest';
    }
    return phase;
  }

  #wantsUp(dt: number): boolean {
    const input = this.#ctx.services.tryGet('input'), ui = this.#ctx.services.tryGet('ui');
    if (!input || ui?.menuOpen) return false;
    if (input.pressed('enter-exit') || input.pressed('jump') || input.pressed('cancel')) return true;
    const push = Math.hypot(input.axis('move-x'), input.axis('move-y'));
    if (push < 0.3) {
      this.#letGo = true;
      this.#pushed = 0;
      return false;
    }
    this.#pushed += dt;
    return push > 0.45 && (this.#letGo || this.#pushed > STUBBORN_SECONDS);
  }

  standUp(): void {
    if (this.state === 'rise' || this.state === 'done') return;
    const seat = this.#where(), walking = this.#phase === null || this.#phase === 'walk' || this.#phase === 'turn';
    const quay = this.spot.tags?.includes('quay') ?? false, level = seat.y - (this.spot.kind === 'seat' && !quay ? SEAT_HEIGHT : 0);
    const free = this.#probe.around(level), s = Math.sin(seat.yaw) * SAFE, c = Math.cos(seat.yaw) * SAFE;
    // On a quay there must be ground for one more step forward, or the key that gets you up also throws you into the sea.
    const probe = quay ? (x: number, z: number): number | null => (free(x - s, z - c) === null ? null : free(x, z)) : free;
    // Broken off on the way: the body already stands somewhere free.
    const exit = walking ? { ...this.#body } : chooseExit(seat, this.#wish(), this.#from, probe);
    this.#riseFrom = local(seat, this.#body);
    this.#riseTo = local(seat, exit);
    this.#riseYaw = this.#body.yaw - seat.yaw;
    this.#player.character.play('idle', { fade: 0.3 });
    this.state = 'rise';
    this.#time = walking ? RISE_SECONDS : 0;
    this.#rise();
  }

  /** Direction the player pushes, in the world. */
  #wish(): { x: number; z: number } {
    const input = this.#ctx.services.tryGet('input'), yaw = this.#ctx.services.tryGet('camera')?.yaw ?? this.#player.yaw;
    const right = input?.axis('move-x') ?? 0, forward = input?.axis('move-y') ?? 0, c = Math.cos(yaw), s = Math.sin(yaw);
    return { x: right * c - forward * s, z: -right * s - forward * c };
  }

  #rise(): void {
    const k = smoothstep(0, 1, this.#time / RISE_SECONDS), a = this.#riseFrom, b = this.#riseTo, seat = this.#where(), body = this.#body;
    const side = lerp(a[0], b[0], k), front = lerp(a[2], b[2], k), s = Math.sin(seat.yaw), c = Math.cos(seat.yaw);
    body.x = seat.x + side * c - front * s;
    body.y = seat.y + lerp(a[1], b[1], k);
    body.z = seat.z - side * s - front * c;
    body.yaw = seat.yaw + this.#riseYaw;
    this.#show();
    if (k >= 1) this.#leave(body);
  }

  /** Writes the body where the renderer will find it. */
  #show(): void {
    const { character } = this.#player, b = this.#body;
    character.position.x = b.x;
    character.position.y = b.y;
    character.position.z = b.z;
    character.yaw = b.yaw;
  }

  #leave(exit: Exit): void {
    if (this.#left) return;
    this.#left = true;
    this.state = 'done';
    this.#release();
    // The end of an activity steps 0.6 m forward out of its pose. The chosen exit may be somewhere else (past the table,
    // behind the wall), so the body is first put where that step ends at the exit.
    const { yaw } = this.#body, s = Math.sin(yaw) * STEP_OUT, c = Math.cos(yaw) * STEP_OUT;
    this.#player.beginActivity('stand-up', { position: [exit.x + s, exit.y, exit.z + c], yaw, animation: 'idle' }).end();
  }

  /** Somebody else has taken the body: death, a teleport, a car. */
  abandon(): void {
    if (this.#left) return;
    this.#left = true;
    this.state = 'done';
    this.#release();
  }
}
