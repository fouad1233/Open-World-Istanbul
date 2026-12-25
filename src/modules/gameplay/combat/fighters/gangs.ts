import type { CombatService, GameContext, LocalText, Npc, Vec3 } from '@contracts';
import type { Fighter } from '@contracts/ext/combat.ts';

const EVERY = [150, 330] as const, NEAR = 45, FAR = 95, GONE = 170;
const QUARREL: ReadonlyArray<readonly [LocalText, LocalText]> = [
  [{ tr: 'Bu sokak bizden sorulur birader!', en: 'This street answers to us, brother!' }, { tr: 'Tapusunu göster o zaman.', en: 'Show me the title deed, then.' }],
  [{ tr: 'Geçen haftaki tavla parası ne oldu?', en: 'What about last week’s backgammon money?' }, { tr: 'Zar tutuyordun, ne parası!', en: 'You were loading the dice, what money!' }],
  [{ tr: 'Arabayı kapımın önüne koymayacaktın.', en: 'You should not have parked in front of my door.' }, { tr: 'Dubayı çeken sendin!', en: 'You are the one who moved the bollard!' }],
  [{ tr: 'Bizim takıma laf etmişsin.', en: 'I heard you talked about our team.' }, { tr: 'Az bile söyledim!', en: 'Not half enough!' }],
];
const TOOLS = [undefined, undefined, 'oklava', 'bat', 'kirlangic'] as const;

/** Now and then two pairs settle something in a back street. Nobody asks the player to take part. */
export class Gangs {
  readonly #ctx: GameContext;
  readonly #combat: CombatService;
  readonly #rng;
  #wait: number;
  #talk = -1;
  #pair: readonly [LocalText, LocalText] = QUARREL[0]!;
  readonly #people: Npc[] = [];
  #fights: Fighter[] = [];

  constructor(ctx: GameContext, combat: CombatService) {
    this.#ctx = ctx;
    this.#combat = combat;
    this.#rng = ctx.rng('gangs');
    this.#wait = this.#rng.range(...EVERY) * 0.6;
  }

  get count(): number {
    return this.#people.length;
  }

  update(dt: number): void {
    const me = this.#ctx.services.get('player');
    if (!this.#people.length) {
      if ((this.#wait -= dt) > 0) return;
      this.#wait = this.#rng.range(...EVERY);
      const night = this.#ctx.services.tryGet('environment')?.night ?? 0;
      if ((this.#ctx.services.tryGet('wanted')?.level ?? 0) === 0 && me.mode !== 'dead' && this.#rng.chance(0.25 + night * 0.6)) this.begin();
      return;
    }
    const [a, , c] = this.#people;
    if (this.#talk >= 0) {
      const before = this.#talk;
      this.#talk += dt;
      if (before < 1.5 && this.#talk >= 1.5) a?.say(this.#pair[0], 3);
      if (before < 4.8 && this.#talk >= 4.8) c?.say(this.#pair[1], 3);
      if (this.#talk > 7.5) this.#start();
    }
    const alive = this.#people.filter((p) => p.alive), left = alive.filter((p) => this.#people.indexOf(p) < 2).length, away = Math.hypot((a?.position.x ?? 0) - me.position.x, (a?.position.z ?? 0) - me.position.z);
    if (away < GONE && left && left < alive.length) return;
    // One side is gone, or the player is.
    for (const f of this.#fights) f.release();
    this.#fights = [];
    if (away > GONE) this.#clear();
    else if (this.#talk < -40) this.#clear();
    else this.#talk = Math.min(this.#talk, -1) - dt;
  }

  /** Two against two on the pavement of the nearest quiet street. False = no such street. */
  begin(): boolean {
    const { services } = this.#ctx, npcs = services.tryGet('npcs'), roads = services.tryGet('roads'), me = services.get('player').position;
    if (!npcs || !roads || this.#people.length) return false;
    const quiet = roads.edgesNear(me.x, me.z, FAR).map((id) => roads.edge(id)).filter((e) => ['residential', 'living', 'service', 'pedestrian'].includes(e.class) && e.length > 12 && !e.tunnel);
    const spots = quiet.map((e) => e.points[Math.floor(e.points.length / 2)]!).filter(([x, , z]) => Math.hypot(x - me.x, z - me.z) > NEAR);
    if (!spots.length) return false;
    const [x, y, z] = this.#rng.pick(spots), at = (dx: number, dz: number): Vec3 => [x + dx, services.tryGet('world')?.surfaceHeight(x + dx, z + dz, y + 3) ?? y, z + dz];
    for (let i = 0; i < 4; i++) this.#people.push(npcs.spawn({ archetype: 'local-man', position: at(i < 2 ? -1.1 : 1.1, (i % 2) * 1.5), yaw: i < 2 ? -Math.PI / 2 : Math.PI / 2, persistent: true, tags: ['gang', 'fighter'] }));
    this.#pair = this.#rng.pick(QUARREL);
    this.#talk = 0;
    return true;
  }

  #start(): void {
    this.#talk = -1;
    const p = this.#people;
    this.#fights = p.map((npc, i) => {
      const target = p[(i + 2) % 4]!, weapon = this.#rng.pick(TOOLS);
      if (weapon) (npc.tags as Set<string>).add(`weapon:${weapon}`);
      return this.#combat.engage!(npc, { target, weapon, skill: 0.25, distance: 9 });
    });
  }

  #clear(): void {
    for (const p of this.#people) if (p.alive) this.#ctx.services.tryGet('npcs')?.despawn(p);
    this.#people.length = 0;
    this.#talk = -1;
  }

  dispose(): void {
    for (const f of this.#fights) f.release();
    this.#clear();
  }
}
