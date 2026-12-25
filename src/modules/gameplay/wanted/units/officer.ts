import type { CharacterLook, EntityRef, GameContext, LocalText, Npc, Rng, Vec3 } from '@contracts';
import type { Fighter } from '@contracts/ext/combat.ts';
import '@contracts/ext/npcs.ts';
import { SIGHT } from '../law/rules.ts';
import { Eye, type Scene, type Unit } from '../scene.ts';

export type Badge = 'street' | 'special';
const WEAPON: Record<Badge, string> = { street: 'kirlangic', special: 'esekarisi' };
const STOP: readonly LocalText[] = [
  { tr: 'Dur! Polis!', en: 'Stop! Police!' }, { tr: 'Kaçma, terletme beni!', en: 'Do not run, do not make me sweat!' }, { tr: 'Koşma oğlum, çayım soğuyor!', en: 'Stop running, my tea is getting cold!' },
  { tr: 'Ellerini göreyim!', en: 'Let me see your hands!' }, { tr: 'Merkez, şahıs koşuyor. Evet, yine.', en: 'Control, the suspect is running. Yes, again.' }, { tr: 'Yat yere!', en: 'On the ground!' },
];
const WHERE: readonly LocalText[] = [
  { tr: 'Nereye kayboldu bu?', en: 'Where did he go?' }, { tr: 'Şu sokağa baktınız mı?', en: 'Did you check that street?' }, { tr: 'Merkez, gözden kaybettik.', en: 'Control, we have lost him.' },
  { tr: 'Simitçiye sor, o görmüştür.', en: 'Ask the simit seller, he sees everything.' },
];
const OVER: readonly LocalText[] = [{ tr: 'Neyse, çaylar benden.', en: 'Never mind. Tea is on me.' }, { tr: 'Merkez, eşkâl kayıp. Dönüyoruz.', en: 'Control, suspect gone. We are going back.' }];

/** Dark overalls, helmet, vest. */
export function specialLook(look: CharacterLook): CharacterLook {
  return { ...look, sex: 'male', build: 0.55, top: { style: 'uniform', color: '#15181d', accent: '#3a4048' }, bottom: { style: 'trousers', color: '#15181d' }, hat: { style: 'helmet', color: '#1a1d22' }, shoes: { color: '#101012' }, glasses: false };
}

/** Somebody with a badge on foot: runs after the player, lays a hand on the shoulder, or shoots when that is what it has come to. */
export class Officer implements Unit {
  readonly npc: Npc;
  readonly #ctx: GameContext;
  readonly #rng: Rng;
  readonly #badge: Badge;
  readonly #eye: Eye;
  /** The person was there before and stays when it is over. */
  readonly #borrowed: boolean;
  sees = false;
  done = false;
  #fight: Fighter | null = null;
  #order: 'none' | 'chase' | 'told' | 'search' | 'hold' | 'home' = 'none';
  #wait = 0;
  #talk: number;
  #far = 0;
  #home = false;

  constructor(ctx: GameContext, npc: Npc, badge: Badge, rng: Rng, borrowed = false) {
    this.#ctx = ctx;
    this.npc = npc;
    this.#badge = badge;
    this.#rng = rng;
    this.#borrowed = borrowed;
    this.#eye = new Eye(SIGHT.officer * (badge === 'special' ? 1.3 : 1), 1.35, rng);
    this.#talk = rng.range(0.5, 5);
    // People with this tag stand their ground when they are hit; see the README of `combat`.
    (npc.tags as Set<string>).add('fighter').add(`weapon:${WEAPON[badge]}`);
  }

  static spawn(ctx: GameContext, at: Vec3, yaw: number, badge: Badge, rng: Rng): Officer | null {
    const npcs = ctx.services.tryGet('npcs');
    if (!npcs) return null;
    const look = badge === 'special' ? ctx.services.tryGet('characters') : undefined;
    return new Officer(ctx, npcs.spawn({ archetype: 'police', position: at, yaw, persistent: true, tags: badge === 'special' ? ['special-unit'] : [], ...(look ? { look: specialLook(look.randomLook('police', rng.int(1, 1e6))) } : {}) }), badge, rng);
  }

  get position(): EntityRef['position'] {
    return this.npc.position;
  }

  update(dt: number, s: Scene): void {
    const { npc } = this, me = s.player.position, d = Math.hypot(me.x - npc.position.x, me.z - npc.position.z);
    this.#far = d > 190 && !this.sees ? this.#far + dt : 0;
    if (!npc.alive || !this.#ctx.services.tryGet('npcs')?.all.has(npc) || this.#far > 12) return this.#end();
    if (this.#home) return void (d > 90 && this.#end());
    this.sees = this.#eye.look(dt, s, npc.position, 1.6, npc.yaw, s.vehicle ?? undefined);
    this.#talk -= dt;
    this.#wait -= dt;
    if (s.file.phase === 'search') return this.#search(s);
    if (s.lethal && !s.gaveUp && !s.afloat) return this.#shoot(s, d);
    this.#lower();
    this.#chase(s, d, dt);
  }

  #chase(s: Scene, d: number, dt: number): void {
    const { npc } = this, seat = s.vehicle, reach = seat ? seat.def.dimensions.width / 2 + 1.7 : 1.9;
    if (this.#order !== 'chase') {
      this.#order = 'chase';
      npc.command({ type: 'follow', target: s.player, distance: seat ? 1.6 : 1.1 });
    }
    if (d < 30 && this.#talk < 0) {
      this.#talk = this.#rng.range(6, 12);
      npc.say(this.#rng.pick(STOP), 2.4);
    }
    if (d > reach || Math.abs(npc.position.y - s.player.position.y) > 2) return;
    // The clock of the hand on the shoulder is in the scene: two officers are not twice as fast.
    if (seat) s.drag = s.speed < 1.6 ? Math.max(s.drag, dt) : 0;
    else if (s.speed < 1.4) s.grab = Math.max(s.grab, dt);
  }

  #shoot(s: Scene, d: number): void {
    const combat = this.#ctx.services.tryGet('combat');
    if (!combat?.engage) {
      if (this.#order !== 'hold') this.npc.command({ type: 'attack', target: s.player });
      this.#order = 'hold';
      return;
    }
    this.#order = 'hold';
    this.#fight ??= combat.engage(this.npc, { target: s.player, weapon: WEAPON[this.#badge], skill: this.#badge === 'special' ? 0.5 : 0.4, distance: this.#badge === 'special' ? 12 : 15, mayShoot: () => s.lethal && s.player.alive });
    if (d < 25 && this.#talk < 0) {
      this.#talk = this.#rng.range(8, 15);
      this.npc.say(this.#rng.pick(STOP), 2.2);
    }
  }

  #lower(): void {
    if (!this.#fight) return;
    this.#fight.release();
    this.#fight = null;
    (this.npc.tags as Set<string>).add('fighter');
    this.#order = 'none';
  }

  /** From corner to corner of the search area. */
  #search(s: Scene): void {
    this.#lower();
    const { last, radius } = s.file, away = Math.hypot(last.x - this.npc.position.x, last.z - this.npc.position.z);
    // First at a run to the place they were told.
    const there = this.#order === 'search' || (this.#order === 'told' && away < 12);
    if (this.#wait > 0 && (this.#order === 'search' || (this.#order === 'told' && !there))) return;
    const a = this.#rng.range(0, Math.PI * 2), r = there ? Math.min(radius, 70) * Math.sqrt(this.#rng.next()) * 0.8 : 3;
    this.npc.command({ type: 'goto', to: [last.x + Math.sin(a) * r, this.npc.position.y, last.z + Math.cos(a) * r], speed: there ? 'walk' : 'run' });
    this.#order = there ? 'search' : 'told';
    this.#wait = there ? this.#rng.range(6, 11) : 9;
    if (this.#talk < 0) {
      this.#talk = this.#rng.range(9, 18);
      this.npc.say(this.#rng.pick(WHERE), 2.8);
    }
  }

  leave(): void {
    this.#lower();
    if (this.#home) return;
    this.#home = true;
    (this.npc.tags as Set<string>).delete('fighter');
    if (!this.npc.alive) return;
    if (this.#rng.chance(0.4)) this.npc.say(this.#rng.pick(OVER), 3);
    this.npc.release();
    if (this.#borrowed) this.#end();
  }

  #end(): void {
    if (this.done) return;
    this.#fight?.release();
    this.#fight = null;
    this.done = true;
    const tags = this.npc.tags as Set<string>, npcs = this.#ctx.services.tryGet('npcs');
    tags.delete('fighter');
    if (!this.#borrowed && this.npc.alive && npcs?.all.has(this.npc)) npcs.despawn(this.npc);
  }

  dispose(): void {
    this.#end();
  }
}
