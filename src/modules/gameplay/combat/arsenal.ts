import type { WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';

export interface Rounds { magazine: number; ammo: number }
export const KINDS: ReadonlyArray<WeaponDef['kind']> = ['melee', 'pistol', 'smg', 'shotgun', 'rifle', 'launcher', 'thrown'];
/** Reserve magazines a pocket can hold. */
const POCKET = 12, PIECES = 30;

/** What the player owns and how many rounds are left. No engine. */
export class Arsenal {
  readonly catalogue: ReadonlyMap<string, WeaponDef>;
  readonly owned = new Map<string, Rounds>();
  /** In the hand, or null. */
  hand: string | null = null;
  /** Comes back with the holster key. */
  last: string | null = null;

  constructor(defs: Iterable<WeaponDef>) {
    this.catalogue = new Map([...defs].map((d) => [d.id, d]));
  }

  get def(): WeaponDef | null {
    return this.hand === null ? null : (this.catalogue.get(this.hand) ?? null);
  }

  get rounds(): Rounds | null {
    return this.hand === null ? null : (this.owned.get(this.hand) ?? null);
  }

  /** `ammo` are spare rounds, for thrown things pieces. A new gun comes loaded. False = no such weapon. */
  give(id: string, ammo?: number): boolean {
    const def = this.catalogue.get(id);
    if (!def) return false;
    const had = this.owned.get(id), r = had ?? { magazine: def.kind === 'thrown' ? 0 : def.magazine, ammo: 0 };
    if (def.kind === 'thrown') r.ammo = Math.min(PIECES, r.ammo + r.magazine + (ammo ?? def.magazine)), (r.magazine = 0), load(def, r);
    else if (def.magazine) r.ammo = Math.min(def.magazine * POCKET, r.ammo + (ammo ?? def.magazine));
    this.owned.set(id, r);
    this.last ??= id;
    return true;
  }

  select(id: string | null): boolean {
    if (id !== null && !this.owned.has(id)) return false;
    if (id !== null) this.last = id;
    this.hand = id;
    return true;
  }

  /** Owned weapons in the order of the wheel. */
  list(kind?: WeaponDef['kind']): WeaponDef[] {
    const out: WeaponDef[] = [];
    for (const k of kind ? [kind] : KINDS) for (const def of this.catalogue.values()) if (def.kind === k && this.owned.has(def.id)) out.push(def);
    return out;
  }

  /** Next one with empty hands in between, so nobody stays armed by accident. */
  cycle(step: 1 | -1, only: (def: WeaponDef) => boolean = () => true): string | null {
    const ids = [null, ...this.list().filter(only).map((d) => d.id)], i = ids.indexOf(this.hand);
    this.select(ids[(i + step + ids.length) % ids.length] ?? null);
    return this.hand;
  }

  /** Takes one round out of the magazine. */
  spend(): boolean {
    const { def, rounds: r } = this;
    if (!def || !r) return false;
    if (def.kind === 'melee') return true;
    if (r.magazine <= 0) return false;
    r.magazine--;
    if (def.kind === 'thrown') {
      load(def, r);
      if (r.magazine <= 0) {
        this.owned.delete(def.id);
        if (this.last === def.id) this.last = null;
        this.hand = null;
      }
    }
    return true;
  }

  get canReload(): boolean {
    const { def, rounds: r } = this;
    return Boolean(def && r && def.kind !== 'melee' && def.kind !== 'thrown' && r.magazine < def.magazine && r.ammo > 0);
  }

  reload(): void {
    const { def, rounds } = this;
    if (def && rounds) load(def, rounds);
  }

  confiscate(): number {
    const n = this.owned.size;
    this.owned.clear();
    this.hand = this.last = null;
    return n;
  }

  save(): unknown {
    return { owned: [...this.owned].map(([id, r]) => [id, r.magazine, r.ammo]), last: this.last };
  }

  load(data: unknown): void {
    this.confiscate();
    const d = data as { owned?: unknown; last?: unknown } | null;
    for (const row of Array.isArray(d?.owned) ? (d.owned as unknown[]) : []) {
      if (!Array.isArray(row)) continue;
      const [id, magazine, ammo] = row as unknown[], def = this.catalogue.get(String(id));
      if (def) this.owned.set(def.id, { magazine: whole(magazine, def.kind === 'thrown' ? 1 : def.magazine), ammo: whole(ammo, 999) });
    }
    if (typeof d?.last === 'string' && this.owned.has(d.last)) this.last = d.last;
  }
}

function load(def: WeaponDef, r: Rounds): void {
  const n = Math.min((def.kind === 'thrown' ? 1 : def.magazine) - r.magazine, r.ammo);
  r.magazine += n;
  r.ammo -= n;
}

const whole = (v: unknown, most: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, Math.floor(v))) : 0);
