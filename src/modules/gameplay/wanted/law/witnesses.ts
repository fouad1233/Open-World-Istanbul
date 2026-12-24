import type { EntityRef, GameContext, Npc, Point3, Rng, Unsubscribe } from '@contracts';
import '@contracts/ext/npcs.ts';
import type { Incident } from './incidents.ts';

const HEARS = 28, BADGE = 40;
const CALLS = [
  { tr: 'Alo, 155 mi? Çabuk gelin!', en: 'Hello, police? Come quickly!' },
  { tr: 'Polis mi? Burada bir manyak var!', en: 'Police? There is a maniac here!' },
  { tr: 'Alo polis, tarif ediyorum, yazın…', en: 'Police? I will describe him, write this down…' },
];

/** Somebody at the telephone. Until he has finished nobody knows anything. */
interface Call { who: Npc; about: Incident; left: number; off: Unsubscribe | undefined }

/** Who saw it: an officer reports at once, a passer-by needs his telephone and a few seconds. */
export class Witnesses {
  readonly #ctx: GameContext;
  readonly #report: (incident: Incident, by: EntityRef | null) => void;
  readonly #rng: Rng;
  readonly #calls: Call[] = [];
  #explained = false;

  constructor(ctx: GameContext, report: (incident: Incident, by: EntityRef | null) => void) {
    this.#ctx = ctx;
    this.#report = report;
    this.#rng = ctx.rng('wanted/witnesses');
  }

  get count(): number {
    return this.#calls.length;
  }

  /** `watched` = the police have the player in sight anyway. */
  look(incident: Incident, watched: boolean): void {
    const { services } = this.#ctx, npcs = services.tryGet('npcs'), loud = incident.kind === 'explosion' || incident.kind === 'weapon';
    const badge = watched ? null : services.get('entities').nearest(incident, BADGE, (e) => e.kind === 'npc' && e.alive && e.tags.has('police') && this.#clear(e.position, incident));
    if (watched || badge) return this.#report(incident, badge);
    if (this.#calls.length >= 3) return;
    const seen = (npcs?.witnesses?.(incident, loud ? HEARS * 1.6 : HEARS) ?? []).filter((p) => p.alive && p.id !== incident.victim && !p.tags.has('child') && !p.tags.has('gang') && !this.#calls.some((c) => c.who === p));
    const who = seen[Math.floor(this.#rng.next() * Math.min(3, seen.length))];
    if (!who) return;
    const off = services.tryGet('map')?.addBlip({ position: who.position, icon: 'enemy', color: '#e0a020', show: 'radar', label: { tr: 'Polisi arıyor', en: 'Calling the police' } });
    this.#calls.push({ who, about: incident, left: this.#rng.range(5.5, 9), off });
    if (this.#explained) return;
    this.#explained = true;
    this.#ctx.events.emit('ui:help', { text: { tr: 'Biri gördü, polisi arıyor. Telefon bitmeden toz ol; seni bulamayan polis bir süre sonra vazgeçer.', en: 'Somebody saw it and is calling the police. Be gone before the call ends; police who cannot find you give up after a while.' }, seconds: 9 });
  }

  update(dt: number): void {
    for (let i = this.#calls.length - 1; i >= 0; i--) {
      const c = this.#calls[i]!, before = c.left;
      c.left -= dt;
      const over = !c.who.alive || c.about.reported;
      if (before > 3.5 && c.left <= 3.5 && !over) {
        c.who.handle.play('phone', { upperBody: true });
        c.who.say(this.#rng.pick(CALLS), 3.2);
      }
      if (c.left > 0 && !over) continue;
      c.off?.();
      this.#calls.splice(i, 1);
      if (c.who.alive) c.who.handle.play('idle', { upperBody: true });
      if (!over) this.#report(c.about, c.who);
    }
  }

  #clear(from: Readonly<Point3>, to: Point3): boolean {
    const o = { x: from.x, y: from.y + 1.6, z: from.z }, dx = to.x - o.x, dy = to.y + 1.2 - o.y, dz = to.z - o.z, l = Math.hypot(dx, dy, dz);
    return l < 2 || !this.#ctx.services.get('physics').raycast(o, { x: dx / l, y: dy / l, z: dz / l }, l - 0.6, { layers: ['terrain', 'static'] });
  }

  clear(): void {
    for (const c of this.#calls) c.off?.();
    this.#calls.length = 0;
  }
}
