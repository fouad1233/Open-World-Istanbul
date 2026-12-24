import type { CameraMode, GameContext, LocalText, PlayerService, Vec3 } from '@contracts';
import '@contracts/ext/animals.ts';
import '@contracts/ext/player.ts';
import '@contracts/ext/ui.ts';
import type { Bins } from '../bins.ts';
import type { WorldItem, WorldItems } from '../world-items.ts';
import { ArcView } from './arc-view.ts';
import { flight, launch, lob, type Arrow, type Landing } from './ballistics.ts';

/** What gulls and pigeons fight for, and into how many pieces a hand breaks it. */
const BIRD_FOOD: Readonly<Record<string, number>> = { simit: 6, acma: 5, pogaca: 5, bread: 10 };
const GULLS_WITHIN = 45, CATCH_CHANCE = 0.75;
const SPEED = 8.5, HEAVY_SPEED = 5.5;
/** Pressing shorter than this only drops the thing in front of the feet. */
const SHORT = 0.16;
/** How far beside a bin the arc may end and still be meant for the bin. */
const HELP = 1.5, OPENING = 0.42;
const HINT: LocalText = { tr: '{reload} basılı tut, nişan al, bırak: fırlat.', en: 'Hold {reload}, aim, let go: throw.' };

interface Plan {
  from: Arrow;
  v: Arrow;
  end: Landing;
  /** Ends in a bin or at the gulls. */
  good: boolean;
}

/** Hold and aim, let go and it flies. Bins and gulls attract what is meant for them. */
export class Thrower {
  readonly #ctx: GameContext;
  readonly #player: PlayerService;
  readonly #items: WorldItems;
  readonly #bins: Bins;
  readonly #arc: ArcView | null;
  readonly #random: () => number;
  /** Asked for by the backpack. */
  #wanted: string | null = null;
  #latest: string | null = null;
  #held: string | null = null;
  #time = 0;
  #camera: CameraMode | null = null;
  #hinted = false;
  /** Pieces left of the simit in the hand. */
  #pieces: { item: string; left: number } | null = null;
  #gullWait = 0;
  #gulls = false;

  constructor(ctx: GameContext, player: PlayerService, items: WorldItems, bins: Bins) {
    this.#ctx = ctx;
    this.#player = player;
    this.#items = items;
    this.#bins = bins;
    const scene = ctx.services.tryGet('render')?.scene, rng = ctx.rng('throw');
    this.#arc = scene ? new ArcView(scene) : null;
    this.#random = () => rng.next();
  }

  get aiming(): boolean {
    return this.#held !== null;
  }

  /** Rubbish that has just come into the backpack is the first thing one wants to get rid of. */
  gained(item: string): void {
    if (this.#ctx.services.tryGet('inventory')?.items.get(item)?.kind === 'trash') this.#latest = item;
  }

  prepare(item: string): boolean {
    if (!this.#ctx.services.tryGet('inventory')?.count(item)) return false;
    this.#wanted = item;
    this.#hint();
    return true;
  }

  #hint(): void {
    if (this.#hinted) return;
    this.#hinted = true;
    this.#ctx.events.emit('ui:help', { text: HINT, seconds: 6 });
  }

  /** What would fly now: asked for, bread when gulls are around, the last wrapper, any rubbish. */
  get choice(): string | null {
    const inventory = this.#ctx.services.tryGet('inventory');
    if (this.#pieces && this.#gulls) return this.#pieces.item;
    if (!inventory) return null;
    if (this.#wanted && inventory.count(this.#wanted)) return this.#wanted;
    if (this.#gulls) for (const id of Object.keys(BIRD_FOOD)) if (inventory.count(id)) return id;
    if (this.#latest && inventory.count(this.#latest)) return this.#latest;
    for (const { item, count } of inventory.list()) if (item.kind === 'trash' && count) return item.id;
    return null;
  }

  get gullsNear(): boolean {
    return this.#gulls;
  }

  feeds(item: string): boolean {
    return item in BIRD_FOOD;
  }

  /** Both hands free, on foot, nothing else that wants the same button. */
  get ready(): boolean {
    const { services } = this.#ctx;
    return this.#player.mode === 'foot' && !services.tryGet('combat')?.current && !services.tryGet('ui')?.menuOpen && !services.tryGet('dialog')?.open && !services.tryGet('inventory')?.busy;
  }

  update(dt: number): void {
    this.#lookForGulls(dt);
    const input = this.#ctx.services.tryGet('input');
    if (!input) return;
    if (!this.#held) {
      // On a gamepad the same button uses things: what lies in front of the player comes first.
      if (!input.pressed('reload') || !this.ready || (input.device === 'gamepad' && this.#ctx.services.get('interaction').current)) return;
      this.#held = this.choice;
      this.#time = 0;
      if (this.#held) this.#player.character.hold(this.#ctx.services.tryGet('inventory')?.items.get(this.#held)?.prop ?? null, 'right');
      return;
    }
    this.#time += dt;
    if (!this.ready || input.pressed('cancel') || input.pressed('aim')) return this.#lower();
    if (input.down('reload')) {
      if (this.#time > SHORT) this.#aim();
      return;
    }
    const plan = this.#time > SHORT ? this.#plan() : null, item = this.#held;
    this.#lower();
    this.#throw(item, plan);
  }

  #aim(): void {
    const camera = this.#ctx.services.tryGet('camera');
    if (camera && this.#camera === null) {
      this.#camera = camera.mode;
      if (camera.mode === 'follow') camera.mode = 'aim';
      this.#player.faceCamera?.(true);
    }
    const plan = this.#plan();
    this.#arc?.show(plan.from, plan.v, plan.end, plan.good);
  }

  #lower(): void {
    const camera = this.#ctx.services.tryGet('camera');
    if (camera && this.#camera !== null && camera.mode === 'aim') camera.mode = this.#camera;
    if (this.#camera !== null) this.#player.faceCamera?.(false);
    this.#camera = null;
    this.#held = null;
    this.#arc?.hide();
    this.#player.character.hold(null, 'right');
  }

  #hand(): Arrow {
    const { position, yaw } = this.#player, s = Math.sin(yaw), c = Math.cos(yaw);
    return { x: position.x - s * 0.35 + c * 0.28, y: position.y + 1.62, z: position.z - c * 0.35 - s * 0.28 };
  }

  #plan(): Plan {
    const camera = this.#ctx.services.tryGet('camera'), from = this.#hand(), item = this.#held!;
    const speed = item === 'garbage-bag' ? HEAVY_SPEED : SPEED;
    const v = launch(camera?.yaw ?? this.#player.yaw, camera?.pitch ?? 0, speed), end = flight(from, v, this.#blocked);
    if (BIRD_FOOD[item]) return { from, v, end, good: this.#gulls };
    const mouth = this.#bins.mouthNear(end.x, end.z, HELP, item);
    if (!mouth) return { from, v, end, good: false };
    const help = lob(from, mouth, speed);
    // `t` of the lob is where it reaches the height of the opening again.
    const t = Math.hypot(mouth.x - from.x, mouth.z - from.z) / Math.max(0.1, Math.hypot(help.x, help.z));
    return { from, v: help, end: { ...mouth, t }, good: true };
  }

  readonly #blocked = (a: Arrow, b: Arrow): Arrow | null => {
    const { services } = this.#ctx, world = services.tryGet('world'), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    const hit = services.tryGet('physics')?.raycast(a, { x: dx / l, y: dy / l, z: dz / l }, l, { ignore: this.#player });
    if (hit) return { x: hit.point[0], y: hit.point[1], z: hit.point[2] };
    const floor = Math.max(world?.surfaceHeight(b.x, b.z, a.y + 0.5) ?? 0, world?.isWater(b.x, b.z) ? 0 : -Infinity);
    return b.y <= floor ? { x: b.x, y: floor, z: b.z } : null;
  };

  #throw(item: string, plan: Plan | null): void {
    const { services } = this.#ctx, inventory = services.tryGet('inventory'), feed = BIRD_FOOD[item];
    if (feed) {
      if (!this.#pieces || this.#pieces.item !== item) {
        if (!inventory?.remove(item)) return;
        this.#pieces = { item, left: feed };
      }
      if (--this.#pieces.left <= 0) this.#pieces = null;
    } else if (!inventory?.remove(item)) return;
    if (this.#wanted === item && !inventory?.count(item)) this.#wanted = null;
    this.#player.character.play('throw', { once: true, upperBody: true });
    services.tryGet('audio')?.play('body.cloth', { position: this.#player.position, volume: 0.5 });
    const from = plan?.from ?? this.#hand(), v = plan?.v ?? launch(this.#player.yaw, 0, 2.2);
    const thrown = this.#items.put({ item: feed ? 'crumb' : item, position: [from.x, from.y, from.z], velocity: [v.x, v.y, v.z], from: this.#player, ...(feed ? { lifetime: 40 } : {}) });
    thrown.watch = feed ? this.#gullWatch(item) : this.#binWatch();
    this.#hinted = true;
  }

  /** Into the opening of a bin, or it ends as litter on the street. */
  #binWatch(): (item: WorldItem) => boolean {
    let told = false;
    const tell = (item: WorldItem, tidy: boolean): void => {
      told = true;
      const position: Vec3 = [item.x, item.y, item.z];
      if (tidy) this.#ctx.services.tryGet('audio')?.play('home.bin', { position: item });
      this.#ctx.events.emit('litter:thrown', { item: item.item, tidy, position });
    };
    return (item) => {
      if (told || !item.trash) return false;
      const mouth = this.#bins.mouthNear(item.x, item.z, item.item === 'garbage-bag' ? 0.8 : OPENING, item.item);
      if (mouth && item.velocity.y < 0.5 && Math.abs(item.y - mouth.y) < 0.4) {
        tell(item, true);
        return true;
      }
      const world = this.#ctx.services.tryGet('world');
      if (item.calm > 0.2 || item.age > 6 || (item.y < 0 && world?.isWater(item.x, item.z))) tell(item, false);
      return false;
    };
  }

  /** A gull takes the piece out of the air, or it falls and the birds come down to it. */
  #gullWatch(food: string): (item: WorldItem) => boolean {
    const caught = this.#gulls && this.#random() < CATCH_CHANCE, when = 0.45 + this.#random() * 0.4;
    let fed = false;
    return (item) => {
      const animals = this.#ctx.services.tryGet('animals');
      if (caught && item.age > when && item.velocity.y < 0) {
        animals?.feed([item.x, item.y, item.z], food);
        this.#ctx.services.tryGet('audio')?.play('animal.gull', { position: item });
        return true;
      }
      if (!fed && (item.calm > 0.1 || item.y < 0.2)) {
        fed = true;
        animals?.feed([item.x, item.y, item.z], food);
      }
      return false;
    };
  }

  #lookForGulls(dt: number): void {
    if ((this.#gullWait -= dt) > 0) return;
    this.#gullWait = 0.7;
    this.#gulls = false;
    // Rooms float high above their door: gulls of the street are out of reach there.
    const { x, y, z } = this.#player.position;
    for (const animal of this.#ctx.services.tryGet('animals')?.all ?? []) {
      if (animal.species !== 'gull' || Math.abs(animal.position.y - y) > GULLS_WITHIN || (animal.position.x - x) ** 2 + (animal.position.z - z) ** 2 > GULLS_WITHIN ** 2) continue;
      this.#gulls = true;
      return;
    }
  }

  dispose(): void {
    if (this.#held) this.#lower();
    this.#arc?.dispose();
  }
}
