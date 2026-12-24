import type { RoadGraphService, Rng } from '@contracts';
import '@contracts/ext/roads.ts';
import { Case } from '../law/case.ts';
import { BEAM, FORCE, GRAB, HOVER, PACE, REFUEL, RESPONSE, SIGHT, type UnitKind } from '../law/rules.ts';

/** How the hunted one behaves. */
export type Plan = 'stands' | 'runs' | 'drives' | 'drives and hides';
export interface Outcome { result: 'escaped' | 'arrested' | 'chased'; seconds: number; firstContact: number; searches: number }

/** Mean speed of a car in streets with bends, junctions and traffic, as a share of its top speed. */
const STREET = 0.62;
interface Mover { edge: number; direction: 1 | -1; s: number; x: number; z: number; yaw: number }
interface Hunter extends Mover { kind: UnitKind; sees: boolean; life: number; way: Array<{ edge: number; direction: 1 | -1 }>; think: number; there: boolean; walks: boolean; goal?: { x: number; z: number } }

/**
 * A whole chase on the real road net without bodies and pictures: the same rules as the game (`law/`), points instead of cars.
 * Houses are what stands between streets, so one sees along the street one is in and a little round the corner.
 */
export class Pursuit {
  readonly file = new Case();
  readonly #roads: RoadGraphService;
  readonly #rng: Rng;
  readonly #plan: Plan;
  readonly #me: Mover;
  readonly #hunters: Hunter[] = [];
  readonly #out = { x: 0, y: 0, z: 0, yaw: 0 };
  #next = 0;
  #fuel = 0;
  #hold = 0;
  #first = -1;
  #searches = 0;
  #hidden = 0;

  constructor(roads: RoadGraphService, at: { x: number; z: number }, plan: Plan, rng: Rng) {
    this.#roads = roads;
    this.#rng = rng;
    this.#plan = plan;
    const hit = roads.nearest(at.x, at.z, { mode: plan === 'stands' || plan === 'runs' ? 'foot' : 'car' })!;
    this.#me = this.#place({ edge: hit.edge.id, direction: hit.edge.lanesForward ? 1 : -1, s: hit.edge.length / 2, x: 0, z: 0, yaw: 0 });
  }

  run(level: number, limit = 420): Outcome {
    const { file } = this, dt = 0.1;
    file.set(level, this.#me);
    // Somebody telephoned: nobody of the police is there yet.
    file.unseen = 2.5;
    let phase = file.phase;
    for (let t = 0; t < limit; t += dt) {
      this.#flee(dt);
      this.#send(dt);
      let held = false;
      for (let i = this.#hunters.length - 1; i >= 0; i--) {
        const h = this.#hunters[i]!, d = Math.hypot(h.x - this.#me.x, h.z - this.#me.z);
        if (!this.#hunt(h, d, dt) || d > 460) {
          if (h.kind === 'helicopter') this.#fuel = REFUEL;
          this.#hunters.splice(i, 1);
          continue;
        }
        if (h.sees) {
          if (this.#first < 0) this.#first = t;
          file.sighted(this.#me);
        }
        if (h.walks && d < 1.9 && this.#plan === 'stands') held = true;
      }
      this.#hold = held ? this.#hold + dt : 0;
      if (this.#hold > GRAB) return { result: 'arrested', seconds: t, firstContact: this.#first, searches: this.#searches };
      if (file.phase === 'chase') this.#hidden = 0;
      if (file.update(dt, this.#me, false, this.#hunters.some((h) => file.covers(h)))) return { result: 'escaped', seconds: t, firstContact: this.#first, searches: this.#searches };
      if (phase !== file.phase && file.phase === 'search') this.#searches++;
      phase = file.phase;
    }
    return { result: 'chased', seconds: limit, firstContact: this.#first, searches: this.#searches };
  }

  /* ---------------------------------------------------------------- the player */

  #flee(dt: number): void {
    if (this.#plan === 'stands') return;
    const foot = this.#plan === 'runs', me = this.#me;
    // Out of sight for a moment: turn into a side street and stop there.
    if (this.#plan === 'drives and hides' && this.file.phase === 'search' && (this.#hidden += dt) > 5) return;
    this.#move(me, (foot ? 5.2 : 34 * STREET) * dt, (exits) => {
      const away = exits.map((x) => {
        const p = this.#roads.sample({ edge: x.edge, direction: x.direction, lane: 0, s: Math.min(25, this.#roads.edge(x.edge).length) }, this.#out);
        const near = Math.min(400, ...this.#hunters.filter((h) => h.sees || Math.hypot(h.x - me.x, h.z - me.z) < 60).map((h) => Math.hypot(h.x - p.x, h.z - p.z)));
        return near + this.#rng.range(0, 60);
      });
      return exits[away.indexOf(Math.max(...away))]!;
    }, foot ? 'foot' : 'car');
  }

  /* ---------------------------------------------------------------- the police */

  #send(dt: number): void {
    this.#fuel -= dt;
    if ((this.#next -= dt) > 0) return;
    const { level, last } = this.file, open = (Object.entries(FORCE[level]!) as Array<[UnitKind, number]>).filter(([kind, n]) => ['car', 'bike', 'armoured', 'helicopter', ...(this.#plan === 'stands' || this.#plan === 'runs' ? ['officer'] : [])].includes(kind) && this.#hunters.filter((h) => h.kind === kind).length < n && (kind !== 'helicopter' || this.#fuel <= 0));
    this.#next = RESPONSE[level]!;
    const kind = open[0]?.[0];
    if (!kind) return;
    const ids = this.#roads.edgesNear(last.x, last.z, 230);
    for (let i = 0; i < 30; i++) {
      const e = this.#roads.edge(ids[Math.floor(this.#rng.next() * ids.length)]!), h = this.#place({ edge: e.id, direction: e.lanesForward ? 1 : -1, s: e.length / 2, x: 0, z: 0, yaw: 0 }), d = Math.hypot(h.x - last.x, h.z - last.z);
      const near = kind === 'officer' ? 38 : 110;
      if (d < near || d > near * 2.1 || !this.#roads.allows(e.id, kind === 'officer' ? 'foot' : 'car')) continue;
      this.#hunters.push({ ...h, kind, sees: false, life: kind === 'helicopter' ? HOVER : Infinity, way: [], think: 0, there: false, walks: kind === 'officer' });
      return;
    }
  }

  #hunt(h: Hunter, d: number, dt: number): boolean {
    const { file } = this, me = this.#me, { last } = file;
    if ((h.life -= dt) < 0) return false;
    if (h.kind === 'helicopter') {
      const dx = last.x - h.x, dz = last.z - h.z, l = Math.hypot(dx, dz) || 1, step = Math.min(l, 40 * dt);
      h.x += (dx / l) * step;
      h.z += (dz / l) * step;
      // From above one looks into a street from the side: houses hide it half of the time.
      if ((h.think -= dt) <= 0) {
        h.think = 0.7;
        // While it searches it finds only what its light falls on.
        const sweep = file.radius * 0.45 + BEAM, found = d < sweep ? 0.6 * (BEAM / sweep) ** 2 : 0;
        h.sees = d < SIGHT.helicopter && this.#rng.chance(file.phase === 'search' ? found : d < 45 ? 0.75 : 0.4);
      }
      return true;
    }
    if (h.walks) return this.#walk(h, d, dt);
    // Somebody on foot is looked for on foot: the car stops and two get out.
    h.walks = (this.#plan === 'stands' || this.#plan === 'runs') && Math.hypot(h.x - last.x, h.z - last.z) < 60;
    h.sees = d < SIGHT.car && (h.edge === me.edge || d < 22 || (d < 60 && this.#along(h, me)));
    if ((h.think -= dt) <= 0) {
      h.think = 1.4;
      h.there ||= file.phase === 'search' && Math.hypot(h.x - last.x, h.z - last.z) < 30;
      if (file.phase === 'chase') h.there = false;
      // First to the place they were told, then round the blocks.
      const spread = h.there ? file.radius : 0, to: [number, number] = [last.x + this.#rng.range(-spread, spread), last.z + this.#rng.range(-spread, spread)];
      if (file.phase !== 'search' || !h.way.length) h.way = [...(this.#roads.route([h.x, h.z], to)?.edges ?? [])];
      if (h.way[0]?.edge === h.edge) h.way.shift();
    }
    if (h.edge === me.edge && file.phase === 'chase' && d < 12) return true;
    this.#move(h, PACE[file.level]! * (h.there ? 0.4 : STREET) * dt, (exits) => {
      const want = h.way.shift(), found = want && exits.find((x) => x.edge === want.edge);
      if (!found) h.think = 0;
      return found ?? exits[Math.floor(this.#rng.next() * exits.length)]!;
    }, 'car');
    return true;
  }

  #walk(h: Hunter, d: number, dt: number): boolean {
    const { file } = this, chase = file.phase === 'chase';
    if ((h.think -= dt) <= 0 || !h.goal) {
      h.think = chase ? 0.7 : 8;
      const r = h.there ? Math.min(file.radius, 70) * 0.8 : 0;
      h.goal = { x: file.last.x + this.#rng.range(-r, r), z: file.last.z + this.#rng.range(-r, r) };
      h.there = !chase;
    }
    const dx = h.goal!.x - h.x, dz = h.goal!.z - h.z, l = Math.hypot(dx, dz) || 1, step = Math.min(l, 3.6 * dt);
    h.x += (dx / l) * step;
    h.z += (dz / l) * step;
    // Corners, parked vans, other people: at thirty metres one is found or missed.
    h.sees = d < 14 || (d < SIGHT.officer && (h.sees || this.#rng.chance(0.25 * dt)));
    return true;
  }

  /** The street runs on in a straight line. */
  #along(h: Mover, me: Mover): boolean {
    const way = Math.atan2(h.x - me.x, h.z - me.z), off = Math.abs(Math.sin(way - h.yaw)), theirs = Math.abs(Math.sin(way - me.yaw));
    return off < 0.17 && theirs < 0.3;
  }

  /* ---------------------------------------------------------------- the net */

  #move(m: Mover, metres: number, choose: (exits: ReadonlyArray<{ edge: number; direction: 1 | -1 }>) => { edge: number; direction: 1 | -1 }, mode: 'car' | 'foot'): void {
    m.s += metres;
    for (let i = 0; i < 6; i++) {
      const e = this.#roads.edge(m.edge);
      if (m.s <= e.length) break;
      const all = this.#roads.exits(m.direction === 1 ? e.to : e.from, mode), on = all.filter((x) => x.edge !== m.edge), exits = on.length ? on : all;
      m.s -= e.length;
      if (!exits.length) {
        // A dead end: turn round, whatever the sign says.
        m.direction = m.direction === 1 ? -1 : 1;
        continue;
      }
      const next = choose(exits);
      m.edge = next.edge;
      m.direction = next.direction;
    }
    this.#place(m);
  }

  #place(m: Mover): Mover {
    const p = this.#roads.sample({ edge: m.edge, direction: m.direction, lane: 0, s: Math.min(m.s, this.#roads.edge(m.edge).length) }, this.#out);
    m.x = p.x;
    m.z = p.z;
    m.yaw = p.yaw;
    return m;
  }
}
