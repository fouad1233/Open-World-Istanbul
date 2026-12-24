import type { Person } from './person.ts';

/** Two to six who belong together. The first one leads; the others keep their place beside or behind. */
export class Party {
  readonly kind: 'couple' | 'family' | 'friends' | 'patrol' | 'fans';
  readonly members: Person[];

  constructor(kind: Party['kind'], members: Person[]) {
    this.kind = kind;
    this.members = [...members];
    const slowest = Math.min(...members.map((m) => m.stride));
    for (const m of members) {
      m.party = this;
      m.stride = slowest;
    }
  }

  get leader(): Person {
    return this.members[0]!;
  }

  leave(p: Person): void {
    const at = this.members.indexOf(p);
    if (at >= 0) this.members.splice(at, 1);
    p.party = null;
    if (this.members.length === 1) this.members.pop()!.party = null;
  }

  /** Metres to the right of the leader and behind. Side by side where there is room, else in pairs. */
  slot(p: Person, room: number, out: { right: number; back: number }): void {
    const i = this.members.indexOf(p), close = this.kind === 'couple' ? 0.56 : 0.72, abreast = room >= 3 ? Math.min(4, this.members.length) : room >= 1 ? 2 : 1;
    const column = i % abreast, row = Math.floor(i / abreast);
    // The leader walks in the middle of the first row.
    out.right = row === 0 ? (column % 2 ? 1 : -1) * Math.ceil(column / 2) * close : (column - (abreast - 1) / 2) * close;
    out.back = row * 1.05 + (column ? 0.12 : 0);
  }
}
