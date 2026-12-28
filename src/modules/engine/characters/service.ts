/** `characters`: makes people, chooses who gets a skeleton of their own, and draws everybody. */
import type { CharacterArchetype, CharacterHandle, CharacterLook, CharacterService, GameContext, QualityLevel, RenderService } from '@contracts';
import { hash32, SeededRng } from '@core';
import { citizen } from '@kit/person/index.ts';
import type { ClipId } from '@kit/person/motion/index.ts';
import { layout } from './format.ts';
import { HeroFigure } from './hero-figure.ts';
import { Motions } from './motions.ts';
import { Person, type Company } from './person.ts';
import { Picture } from './picture.ts';
import { Shapes } from './shapes.ts';
import { Tables, type Sizes } from './tables.ts';
import { Things } from './things.ts';

/** People with a skeleton of their own, at most. */
const LIVE: Readonly<Record<QualityLevel, number>> = { low: 8, medium: 12, high: 16, ultra: 24 };
/** Layers of the tables: room for the bodies of 200 and of 400 different people. A graphics card need not have more than 256 layers. */
const SMALL: Sizes = { vertices: 56, pieces: 72, rows: 176 }, LARGE: Sizes = { vertices: 96, pieces: 128, rows: 256 };
/** Phones and tablets: a small screen shows half of the texels. */
const HAND = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** Nobody further away needs a gaze and soft changes. */
const LIVE_REACH = 14;
/** Movements the player needs at once; baked while the game loads. */
const PLAYER: readonly ClipId[] = [
  'crouch', 'crouch.walk', 'jump', 'fall', 'land', 'swim', 'tread', 'climb', 'enter-car', 'exit-car', 'sit-drive', 'sit-ride', 'sit', 'punch', 'kick', 'hit', 'knockdown', 'get-up', 'die',
  'aim', 'shoot', 'reload', 'throw', 'pickup', 'wave', 'phone', 'drink', 'stand-eat', 'sit-tea', 'hold.level', 'hold.high', 'selfie', 'talk', 'dance', 'swing', 'sit-eat', 'hands-up', 'fish',
];

export class Characters implements CharacterService {
  readonly archetypes: ReadonlyMap<string, CharacterArchetype>;
  readonly people = new Set<Person>();
  readonly tables: Tables;
  readonly shapes: Shapes;
  readonly motions: Motions;
  readonly picture: Picture;
  /** Milliseconds of the last frames, smoothed. */
  ms = 0;
  readonly #render: RenderService;
  readonly #things: Things;
  readonly #company: Company;
  readonly #near: Person[] = [];
  readonly #warmed = new Set<string>();
  #wait = 0;

  constructor({ services, log }: Pick<GameContext, 'services' | 'log'>, archetypes: ReadonlyMap<string, CharacterArchetype>) {
    const jobs = services.get('jobs'), render = services.get('render'), logger = log('characters'), { level } = render.quality;
    this.archetypes = archetypes;
    this.#render = render;
    this.tables = new Tables(level === 'high' || level === 'ultra' ? LARGE : SMALL);
    this.shapes = new Shapes(this.tables, jobs, logger);
    this.motions = new Motions(this.tables, jobs, logger);
    this.#things = new Things(this.tables, jobs, logger);
    this.picture = new Picture(this.tables, 12000, new HeroFigure(this.tables, jobs, logger, level === 'low' || level === 'medium' || HAND ? 512 : 1024));
    render.scene.add(this.picture.root);
    const world = services.tryGet('world');
    this.#company = {
      tables: this.tables, shapes: this.shapes, motions: this.motions, things: this.#things, scene: render.scene,
      ground: world ? (x, z, top) => world.surfaceHeight(x, z, top) : null,
      lines: Array.from({ length: layout.live.height }, (_, i) => i), leave: (p) => void this.people.delete(p),
    };
  }

  create(look: CharacterLook, opts?: { detail?: 'hero' | 'crowd' }): CharacterHandle {
    const person = new Person(this.#company, look, opts?.detail === 'hero');
    this.people.add(person);
    return person;
  }

  /** Kinds that nobody has written yet still give somebody who fits the name: `elder-woman`, `child`. */
  randomLook(archetype: string, seed: number): CharacterLook {
    const rng = new SeededRng(hash32(`${archetype}/${seed}`)), kind = this.archetypes.get(archetype);
    if (kind) return kind.look(rng);
    return citizen(rng, { sex: /woman/.test(archetype) ? 'female' : /man\b/.test(archetype) ? 'male' : undefined, age: /elder/.test(archetype) ? 'elder' : /child/.test(archetype) ? 'child' : undefined });
  }

  /** True as soon as everybody who is close can be seen. */
  get ready(): boolean {
    for (const p of this.people) if (p.visible && p.distance < 30 && !p.appear) return false;
    return true;
  }

  /** The nearest people get skeletons of their own; who has one keeps it a little longer. */
  #choose(): void {
    const near = this.#near, most = LIVE[this.#render.quality.level];
    near.length = 0;
    for (const p of this.people) {
      if (p.visible && p.distance < (p.hero ? 120 : LIVE_REACH) * (p.live ? 1.2 : 1)) near.push(p);
      else if (p.live && !p.hero) p.demote();
    }
    const rank = (p: Person): number => (p.hero ? 0 : p.live ? p.distance * 0.8 : p.distance);
    near.sort((a, b) => rank(a) - rank(b));
    for (let i = most; i < near.length; i++) near[i]!.demote();
    for (let i = 0; i < Math.min(most, near.length); i++) near[i]!.promote();
  }

  /** The player should not wait for a jump. */
  #warm(): void {
    for (const p of this.people) {
      const body = p.shape?.body;
      if (!p.hero || !body || this.#warmed.has(body.key)) continue;
      this.#warmed.add(body.key);
      for (const id of PLAYER) this.motions.near(body, id, 20);
    }
  }

  #turn = 0;

  /** `dt` = 0 while the game is paused; `real` goes on, so that new clothes show up in the wardrobe. */
  update(dt: number, real: number): void {
    const t = performance.now();
    this.motions.now += real;
    for (const p of this.people) p.follow();
    if ((this.#wait -= real) <= 0) {
      this.#wait = 0.12;
      this.#choose();
      this.#warm();
    }
    this.#turn++;
    let i = 0;
    for (const p of this.people) {
      // Beyond 30 m legs move 30 times a second, beyond 80 m 15 times; long pictures are not put off any further.
      p.owed += dt;
      if (!p.live && (this.#turn + i++) & (dt > 0.03 || p.distance < 30 ? 0 : p.distance < 80 ? 1 : 3)) continue;
      p.tick(p.owed);
      p.owed = 0;
    }
    const { camera, quality } = this.#render;
    this.picture.draw(this.people, camera, real, quality.shadowDistance);
    for (const p of this.people) if (p.live || p.models[0] || p.models[1]) p.carry(p.visible && p.distance < 8);
    this.ms += (performance.now() - t - this.ms) * 0.05;
  }

  dispose(): void {
    for (const p of [...this.people]) p.dispose();
    this.picture.dispose();
    this.#things.dispose();
    this.motions.dispose();
    this.shapes.dispose();
    this.tables.dispose();
  }
}
