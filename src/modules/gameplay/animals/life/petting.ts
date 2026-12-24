import type { GameContext, Interactable, LocalText, SoundHandle } from '@contracts';
import '@contracts/ext/animals.ts';
import '@contracts/ext/characters.ts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/player.ts';
import { angleDelta, damp, dampAngle } from '@core';
import { Session, type Floor } from '../touch/session.ts';
import type { Creature } from './creature.ts';
import { likes } from './food.ts';
import { GAITS, wander } from './moving.ts';
import type { Picture } from './picture.ts';
import type { Surroundings } from './surroundings.ts';

/** The end of an activity steps this far forward; see `Player.beginActivity`. */
const STEP_OUT = 0.6;
/** Metres behind the shoulder while a hand is on an animal, and where the camera turns: to the right of the person, a little down. */
const CLOSE = 1.7, BESIDE = 1.15, DOWNWARDS = { cat: -0.38, dog: -0.27 } as const;
const NAMES = { cat: { en: 'cat', object: 'Kediyi', dative: 'Kediye' }, dog: { en: 'dog', object: 'Köpeği', dative: 'Köpeğe' } } as const;

interface Running { session: Session; body: { end(): void }; purr: SoundHandle | undefined; clip: Session['clip'] | null; letGo: boolean; view: number; distance: number | undefined; fed: string | null }

/** One prompt that follows the nearest friend on four legs: stroke it, or give it something it likes. Runs the `Session` that follows. */
export class Petting {
  readonly #ctx: GameContext;
  readonly #position = { x: 0, y: -1000, z: 0 };
  readonly #offs: Array<() => void> = [];
  readonly #world: Surroundings;
  readonly #animals: Iterable<Creature>;
  readonly #picture: () => Picture | null;
  readonly #floor: Floor;
  #near: Creature | null = null;
  #item: string | null = null;
  #wait = 0;
  #run: Running | null = null;

  constructor(ctx: GameContext, animals: Iterable<Creature>, world: Surroundings, picture: () => Picture | null) {
    this.#ctx = ctx;
    this.#animals = animals;
    this.#world = world;
    this.#picture = picture;
    const ground = (x: number, z: number, from: number): number => world.top(x, z, from) ?? world.ground(x, z, from);
    this.#floor = { ground, free: (a, b) => world.walkable(b.x, b.z) > 0 && world.clear(a.x, a.z, b.x, b.z) && Math.abs(ground(b.x, b.z, b.y + 0.6) - a.y) < 0.6 };
    const start: Interactable = { id: 'animals-pet', position: this.#position, radius: 1.9, priority: 1, prompt: () => this.#prompt(), enabled: () => this.#near !== null && !this.#run && this.#picture() !== null, use: () => this.#use() };
    const more: Interactable = {
      id: 'animals-pet-more', position: this.#position, radius: 2.5, modes: ['activity'], prompt: { tr: 'Sevmeye devam et', en: 'Keep going' }, detail: { tr: 'Kalkmak için yürü', en: 'Walk to get up' },
      enabled: () => this.#run?.session.phase === 'love', use: () => this.#run?.session.goOn(),
    };
    const interaction = ctx.services.tryGet('interaction');
    if (interaction) this.#offs.push(interaction.add(start), interaction.add(more));
  }

  get session(): Session | null {
    return this.#run?.session ?? null;
  }

  update(dt: number): void {
    if (this.#run) this.#step(this.#run, dt);
    if (this.#near) Object.assign(this.#position, this.#near.position);
    if ((this.#wait -= dt) > 0) return;
    this.#wait = 0.2;
    if (this.#run) return;
    const player = this.#ctx.services.tryGet('player');
    let best = 2.6;
    this.#near = null;
    if (!player || player.vehicle || player.mode !== 'foot') return;
    for (const c of this.#animals) {
      if ((c.species !== 'cat' && c.species !== 'dog') || c.mode === 'flee' || c.mode === 'chase' || c.jump || Math.abs(c.position.y - player.position.y) > 1.35) continue;
      const d = Math.hypot(c.position.x - player.position.x, c.position.z - player.position.z);
      if (d < best) {
        best = d;
        this.#near = c;
      }
    }
    if (!this.#near) this.#position.y = -1000;
    this.#item = null;
    if (!this.#near || this.#near.full > this.#world.now) return;
    for (const { item } of this.#ctx.services.tryGet('inventory')?.list() ?? []) {
      if (item.kind !== 'food' && item.kind !== 'ingredient') continue;
      if (likes(this.#near.species, item.id)) this.#item = item.id;
    }
  }

  #prompt(): LocalText {
    const n = NAMES[this.#near?.species === 'dog' ? 'dog' : 'cat'], food = this.#item && this.#ctx.services.tryGet('inventory')?.items.get(this.#item)?.name;
    return food ? { tr: `${n.dative} elinle ver: ${food.tr}`, en: `Feed the ${n.en} from your hand: ${food.en}` } : { tr: `${n.object} sev`, en: `Pet the ${n.en}` };
  }

  #use(): void {
    const { services, events } = this.#ctx, c = this.#near, player = services.tryGet('player'), now = this.#world.now;
    if (!c || !player || this.#run) return;
    const live = this.#picture()?.body(c.species === 'dog' ? 'dog' : 'cat');
    if (!live) return;
    const item = this.#item && services.tryGet('inventory')?.remove(this.#item) ? this.#item : null;
    this.#item = null;
    // A cat decides for itself. The shy ones want to be fed first.
    if (!item && !c.house && c.species === 'cat' && c.trust < 0.18 && c.friend < now) {
      services.tryGet('animals')?.scare([player.position.x, player.position.y, player.position.z], 1.9);
      return;
    }
    c.friend = Math.max(c.friend, now + (item ? 240 : 90));
    const { x, y, z } = player.position, { yaw } = player, session = new Session(c, live, { x, y, z, yaw }, this.#floor, c.rng, { still: c.house, feeds: item !== null }), camera = services.tryGet('camera');
    c.velocity.x = c.velocity.z = 0;
    c.live = live;
    this.#run = {
      session, body: player.beginActivity('pet', { position: [x, y, z], yaw, animation: 'idle' }), clip: null, letGo: false, view: camera?.mode === 'follow' ? 2.4 : 0, distance: camera?.distance, fed: item,
      purr: c.species === 'cat' ? services.tryGet('audio')?.play('animal.cat-purr', { position: c.position, volume: 0.02, loop: true }) : undefined,
    };
    player.character.adjust?.(session.stroker.layer);
    if (camera?.mode === 'follow' && camera.distance !== undefined) camera.distance = Math.min(camera.distance, CLOSE);
    if (!item) events.emit('animal:petted', { animal: c });
  }

  #step(run: Running, dt: number): void {
    const { session: s } = run, { services, events } = this.#ctx, player = services.tryGet('player');
    // Death, a teleport, a car: somebody else has the body now.
    if (!player || player.mode !== 'activity' || !s.animal.alive) return this.#finish(run, player?.mode === 'activity');
    if (this.#leaves(run)) s.stop();
    if (services.tryGet('input')?.down('interact') && s.phase === 'love') s.goOn();
    s.update(dt);
    if (run.fed && s.phase === 'love') {
      events.emit('animal:fed', { animal: s.animal, item: run.fed });
      s.animal.full = this.#world.now + 60 + 60 * s.animal.rng.next();
      run.fed = null;
    }
    run.purr?.setVolume(0.9 * s.joy);
    const { character } = player, p = s.person;
    Object.assign(character.position, { x: p.x, y: p.y, z: p.z });
    character.yaw = p.yaw;
    if (s.clip !== run.clip) {
      run.clip = s.clip;
      if (s.clip === 'walk') character.play('walk', { fade: 0.15 });
      else if (s.clip === 'idle') character.play('idle', { fade: s.phase === 'meet' ? 0.2 : 0.55 });
      else if (character.playClip) character.playClip(s.clip, { fade: 0.6 });
      else character.play('pet', { fade: 0.6 });
    }
    this.#film(run, dt);
    if (s.phase === 'done') this.#finish(run, true);
  }

  /** Any wish to walk ends it. The key that is still held from walking up does not count. */
  #leaves(run: Running): boolean {
    const input = this.#ctx.services.tryGet('input');
    if (!input || this.#ctx.services.tryGet('ui')?.menuOpen) return false;
    const push = Math.hypot(input.axis('move-x'), input.axis('move-y'));
    if (push < 0.3) run.letGo = true;
    return (run.letGo && push > 0.45) || input.pressed('cancel');
  }

  /** The camera swings beside the shoulder, once; after that it belongs to the player again. */
  #film(run: Running, dt: number): void {
    const { services } = this.#ctx, camera = services.tryGet('camera'), look = services.tryGet('input')?.look, { session: s } = run;
    if (!camera?.lookTo || run.view <= 0) return;
    if (look && Math.abs(look.x) + Math.abs(look.y) > 0.002) {
      run.view = 0;
      return;
    }
    run.view -= dt;
    const to = s.person.yaw + BESIDE, down = DOWNWARDS[s.kind];
    if (s.phase === 'up' || Math.abs(angleDelta(camera.yaw, to)) + Math.abs(camera.pitch - down) < 0.01) return;
    camera.lookTo(dampAngle(camera.yaw, to, 3.2, dt), damp(camera.pitch, down, 3.2, dt));
  }

  #finish(run: Running, standing: boolean): void {
    const { session: s } = run, { services } = this.#ctx, player = services.tryGet('player'), camera = services.tryGet('camera'), c = s.animal;
    this.#run = null;
    run.purr?.stop(1.2);
    player?.character.adjust?.(null);
    if (camera && run.distance !== undefined && camera.distance !== undefined) camera.distance = run.distance;
    c.live = null;
    c.shut = false;
    if (c.alive && c.mode === 'petted') {
      c.enter('idle', c.rng.range(3, 6));
      // Enough is enough: it walks off with dignity.
      if (s.enough && c.perch === null && wander(c, this.#world, c.position.x, c.position.z, 3, 7)) {
        c.enter('stroll', 20);
        c.pace = GAITS.cat.walk * c.scale;
      }
    }
    if (!standing || !player) return void run.body.end();
    const { x, y, z, yaw } = s.person;
    player.beginActivity('stand-up', { position: [x + Math.sin(yaw) * STEP_OUT, y, z + Math.cos(yaw) * STEP_OUT], yaw, animation: 'idle' }).end();
  }

  dispose(): void {
    if (this.#run) this.#finish(this.#run, false);
    for (const off of this.#offs) off();
  }
}
