import { RAIL_FLAGS } from '@kit/world/index.ts';
import { spotAt, type Chain, type Spot } from './chains.ts';
import type { Ground } from './ground.ts';
import { Pen, skin, type P3, type Skin } from './pen.ts';
import { HEAD, SPAN, WIRE } from './sizes.ts';

const GALVANISED = skin('metal-painted', '#8f979b'), GREEN = skin('metal-painted', '#38443f'), INSULATOR = skin('plastic', '#6b3a22'), FOOT = skin('concrete', '#a5a198');
/** Radius of the wires. */
const CONTACT = 0.0065, CARRIER = 0.006, STAY = 0.004;
/** The carrying cable hangs this far above the contact wire at a mast, and at least `LOW` between two. */
const HIGH = 1.25, LOW = 0.3;

interface Support { s: number }
interface Side { u: number; y: number; wall: boolean }

/** Metres above the rails at which a mast starts at most: beside a cut the ground may lie above the wire, and the mast stands at its foot. */
const IN_CUT = 1.5;

/** Wires and what holds them. Tracks beside each other share their masts. */
export class Overhead {
  readonly wires: number[] = [];
  /** x, y, z, radius, height. */
  readonly masts: number[] = [];
  readonly #chains: readonly Chain[];
  readonly #supports: Support[][];
  readonly #ground: Ground;
  readonly #solid: Pen;
  readonly #detail: Pen;

  constructor(chains: readonly Chain[], ground: Ground, solid: Pen, detail: Pen) {
    this.#chains = chains;
    this.#supports = chains.map(() => []);
    this.#ground = ground;
    this.#solid = solid;
    this.#detail = detail;
    chains.forEach((c, i) => {
      const span = SPAN[c.kind], length = c.s[c.count - 1], n = Math.max(Math.round(length / span), 1);
      if (span && length > 12) for (let k = 0; k < n; k++) {
        const s = ((k + 0.5) * length) / n;
        // Where nothing can stand (a switch, a crossing, a house) a mast a little further on is just as good.
        if (this.#supports[i].every((o) => Math.abs(o.s - s) > span * 0.55)) [0, 6, -6, 12, -12].some((shift) => s + shift > 1 && s + shift < length - 1 && this.#hold(i, s + shift));
      }
    });
    chains.forEach((c, i) => SPAN[c.kind] && this.#string(c, this.#supports[i].sort((a, b) => a.s - b.s)));
  }

  #wire(a: P3, b: P3, radius: number): void {
    this.wires.push(...a, ...b, radius);
  }

  /** Another track passes less than `room` metres from the foot of a mast. */
  #onTrack(x: number, y: number, z: number, room: number): boolean {
    return this.#chains.some((c) => {
      for (let i = 0; i < c.count - 1; i++) {
        const ax = c.p[i * 3], az = c.p[i * 3 + 2], dx = c.p[i * 3 + 3] - ax, dz = c.p[i * 3 + 5] - az, t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
        if (Math.abs(x - ax - dx * t) < room && Math.hypot(x - ax - dx * t, z - az - dz * t) < room && Math.abs(c.p[i * 3 + 1] - y) < 7) return true;
      }
      return false;
    });
  }

  /** Tracks that run beside this place: metres to the right, sorted. */
  #neighbours(at: Spot, own: number): Array<{ chain: number; u: number; s: number; y: number }> {
    const out = [{ chain: own, u: 0, s: 0, y: at.y }], kind = this.#chains[own].kind;
    this.#chains.forEach((c, k) => {
      if (k === own || c.kind !== kind) return;
      for (let i = 0; i < c.count - 1; i++) {
        const ax = c.p[i * 3] - at.x, az = c.p[i * 3 + 2] - at.z, bx = c.p[i * 3 + 3] - at.x, bz = c.p[i * 3 + 5] - at.z, fa = ax * at.dx + az * at.dz, fb = bx * at.dx + bz * at.dz;
        if (fa * fb > 0 || fa === fb) continue;
        const t = fa / (fa - fb), x = ax + (bx - ax) * t, z = az + (bz - az) * t, u = -x * at.dz + z * at.dx, l = Math.hypot(bx - ax, bz - az), y = c.p[i * 3 + 1] + (c.p[i * 3 + 4] - c.p[i * 3 + 1]) * t;
        if (Math.abs(u) > 34 || Math.abs(y - at.y) > 1.5 || Math.abs(fb - fa) / l < 0.9) continue;
        out.push({ chain: k, u, s: c.s[i] + (c.s[i + 1] - c.s[i]) * t, y });
        break;
      }
    });
    out.sort((a, b) => a.u - b.u);
    // Only the group around the own track without a wide gap.
    const mine = out.findIndex((o) => o.chain === own);
    let a = mine, b = mine;
    while (a > 0 && out[a].u - out[a - 1].u < 6.6) a--;
    while (b < out.length - 1 && out[b + 1].u - out[b].u < 6.6) b++;
    return out.slice(a, b + 1);
  }

  #hold(own: number, s: number): boolean {
    const c = this.#chains[own], at = spotAt(c, s), group = this.#neighbours(at, own), tram = c.kind === 'tram' || c.kind === 'nostalgic-tram', bridge = (at.flags & RAIL_FLAGS.bridge) !== 0;
    const lo = group[0].u, hi = group[group.length - 1].u, place = (u: number, h: number, f = 0): P3 => [at.x - at.dz * u + at.dx * f, at.y + h, at.z + at.dx * u + at.dz * f];
    const top = HEAD[c.kind] + WIRE[c.kind];
    let held: boolean;
    if (tram) held = this.#street(place, at, lo, hi, group.map((g) => g.u), top, bridge, c.kind === 'nostalgic-tram');
    else {
      const free = (u: number): Side | null => {
        const [x, , z] = place(u, 0), g = this.#ground.at(x, z);
        if (this.#onTrack(x, at.y, z, 2)) return null;
        return bridge ? { u, y: at.y, wall: false } : g && g.id !== 'building' && !g.drive ? { u, y: Math.min(this.#ground.height(x, z), at.y + IN_CUT), wall: false } : null;
      };
      const beside = bridge ? 2.35 : 2.9, left = free(lo - beside), right = free(hi + beside);
      held = this.#railway(place, at, group.map((g) => g.u), left, right, top);
    }
    if (held) for (const g of group) this.#supports[g.chain].push({ s: g.chain === own ? s : g.s });
    return held;
  }

  #mast(place: (u: number, h: number, f?: number) => P3, at: Spot, side: Side, height: number, paint: Skin, tube: boolean): void {
    const [x, , z] = place(side.u, 0), y = side.y;
    if (tube) {
      this.#solid.tube([x, y - 0.1, z], [x, y + 2.4, z], 0.1, paint, 8, 0.095);
      this.#solid.tube([x, y + 2.4, z], [x, y + height, z], 0.078, paint, 8, 0.062);
      this.#detail.tube([x, y + 2.36, z], [x, y + 2.46, z], 0.115, paint, 8);
    } else {
      // Two channels with a lattice between them.
      for (const k of [-0.13, 0.13]) this.#solid.box(x - at.dz * k, z + at.dx * k, y - 0.1, y + height, at.dx, at.dz, 0.075, 0.025, paint);
      for (let h = 0.4, k = 1; h < height - 0.5; h += 0.55, k = -k) this.#detail.tube([x + at.dz * 0.13 * k, y + h, z - at.dx * 0.13 * k], [x - at.dz * 0.13 * k, y + h + 0.5, z + at.dx * 0.13 * k], 0.018, paint, 4);
      this.#solid.box(x, z, y - 0.2, y + 0.18, at.dx, at.dz, 0.35, 0.35, FOOT);
    }
    this.masts.push(x, y, z, tube ? 0.11 : 0.16, height);
  }

  /** Arm of a mast that holds the wires over one track. */
  #arm(place: (u: number, h: number, f?: number) => P3, mast: number, u: number, top: number, paint: Skin): void {
    const k = Math.sign(u - mast), foot = mast + k * 0.16;
    for (const [a, b, r] of [[place(foot, top + HIGH + 0.1), place(u + k * 0.1, top + HIGH + 0.02), 0.024], [place(foot, top + 0.35), place(u - k * 0.25, top + HIGH - 0.06), 0.028]] as Array<[P3, P3, number]>) {
      this.#solid.tube(a, b, r, paint, 5);
      const t = 0.32 / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = (f: number): P3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      this.#detail.tube(q(t * 0.25), q(t), 0.055, INSULATOR, 7);
    }
    this.#detail.tube(place(u - k * 0.9, top + HIGH * 0.52), place(u + k * 0.05, top + 0.03), 0.014, paint, 4);
  }

  #railway(place: (u: number, h: number, f?: number) => P3, at: Spot, tracks: readonly number[], left: Side | null, right: Side | null, top: number): boolean {
    const height = (side: Side): number => at.y + top + HIGH + 0.45 - side.y;
    if (tracks.length <= 2) {
      // One mast per track on the outside; when one side is taken the other one reaches over.
      const sides = [left, right].filter((x) => x !== null);
      if (!sides.length) return false;
      const used = tracks.length === 1 ? [right ?? sides[0]] : sides;
      for (const side of used) this.#mast(place, at, side, height(side), GALVANISED, false);
      for (const u of tracks) {
        const near = used.reduce((a, b) => (Math.abs(b.u - u) < Math.abs(a.u - u) ? b : a));
        this.#arm(place, near.u, u, top, GALVANISED);
      }
      return true;
    }
    if (!left || !right) return false;
    // A portal: two masts and a lattice beam above all tracks.
    const beam = top + HIGH + 0.55, lift = 0.5;
    for (const side of [left, right]) this.#mast(place, at, side, at.y + beam + lift - side.y, GALVANISED, false);
    for (const [h, f] of [[beam, -0.16], [beam, 0.16], [beam + lift, 0]]) this.#solid.tube(place(left.u, h, f), place(right.u, h, f), 0.035, GALVANISED, 4);
    const n = Math.max(Math.round((right.u - left.u) / 0.8), 2), step = (right.u - left.u) / n;
    for (let i = 0; i < n; i++) for (const f of [-0.16, 0.16]) this.#detail.tube(place(left.u + i * step, beam, f), place(left.u + (i + 0.5) * step, beam + lift), 0.014, GALVANISED, 3), this.#detail.tube(place(left.u + (i + 0.5) * step, beam + lift), place(left.u + (i + 1) * step, beam, f), 0.014, GALVANISED, 3);
    for (const u of tracks) {
      this.#solid.tube(place(u, beam), place(u, top + HIGH), 0.022, GALVANISED, 5);
      this.#detail.tube(place(u, beam - 0.28), place(u, beam - 0.04), 0.055, INSULATOR, 7);
      this.#detail.tube(place(u - 0.8, top + 0.35), place(u, top + 0.03), 0.014, GALVANISED, 4);
      this.#detail.tube(place(u - 0.8, top + 0.35), place(u - 0.8, beam), 0.018, GALVANISED, 4);
    }
    return true;
  }

  /** In a street a wire spans from side to side, tied to masts on the sidewalks or to the houses. The `old` trams use houses wherever there are some. */
  #street(place: (u: number, h: number, f?: number) => P3, at: Spot, lo: number, hi: number, tracks: readonly number[], top: number, bridge: boolean, old: boolean): boolean {
    const find = (from: number, k: 1 | -1): Side | null => {
      if (bridge) { const [x, , z] = place(from + k * 2.1, 0); return this.#onTrack(x, at.y, z, 1.8) ? null : { u: from + k * 2.1, y: at.y, wall: false }; }
      if (old) for (let d = 2.3; d < 13; d += 0.4) {
        const [x, , z] = place(from + k * d, 0);
        if (this.#ground.at(x, z)?.id === 'building') return { u: from + k * d, y: at.y, wall: true };
      }
      for (let d = 1.9; d < 12; d += 0.4) {
        const u = from + k * d, [x, , z] = place(u, 0), g = this.#ground.at(x, z);
        if (!g) return null;
        if (g.id === 'building') return d > 2.2 ? { u, y: at.y, wall: true } : null;
        if (this.#onTrack(x, at.y, z, 1.8) || g.drive || g.id === 'tram' || g.id === 'rail' || g.id === 'road' || g.id === 'road-cobble') continue;
        const next = this.#ground.at(place(u + k * 0.5, 0)[0], place(u + k * 0.5, 0)[2]);
        // Half a metre behind the kerb, unless the strip is that narrow.
        const on = next && !next.drive && next.id !== 'building' && next.id !== 'tram' && !this.#onTrack(place(u + k * 0.45, 0)[0], at.y, place(u + k * 0.45, 0)[2], 1.8) ? u + k * 0.45 : u, [mx, , mz] = place(on, 0);
        return { u: on, y: this.#ground.height(mx, mz), wall: false };
      }
      return null;
    };
    const left = find(lo, -1), right = find(hi, 1), sides = [left, right].filter((x) => x !== null), high = top + 0.75;
    if (left && right) {
      for (const side of sides) if (!side.wall) this.#mast(place, at, side, at.y + high + 0.6 - side.y, GREEN, true);
      // The cross wire sags a little and carries a short hanger over every track.
      const h = (u: number): number => { const t = (u - left.u) / (right.u - left.u); return high + 0.25 - t * (1 - t) * 1.6; };
      let last: P3 = place(left.u, h(left.u));
      for (const u of [...tracks, right.u]) { const p = place(u, h(u)); this.#wire(last, p, CARRIER); last = p; }
      for (const u of tracks) {
        this.#wire(place(u, h(u)), place(u, top), STAY);
        this.#detail.tube(place(u - 0.5, h(u) - 0.03), place(u - 0.3, h(u) - 0.03), 0.03, INSULATOR, 6);
      }
      return true;
    }
    const side = sides.find((o) => !o.wall && Math.abs(o.u - (o.u < lo ? hi : lo)) < 8);
    if (side) {
      const far = side.u < lo ? hi : lo;
      this.#mast(place, at, side, at.y + high + 0.6 - side.y, GREEN, true);
      this.#solid.tube(place(side.u, high), place(far, high + 0.1), 0.032, GREEN, 6);
      this.#wire(place(side.u, high + 0.55), place(far, high + 0.1), CARRIER);
      for (const u of tracks) this.#wire(place(u, high), place(u, top), STAY), this.#detail.tube(place(u - 0.12, high + 0.02), place(u + 0.12, high + 0.02), 0.05, INSULATOR, 7);
      return true;
    }
    const [cx, , cz] = place((lo + hi) / 2, 0);
    if (tracks.length === 2 && hi - lo > 3.1 && !this.#onTrack(cx, at.y, cz, 1.5)) {
      const mid = { u: (lo + hi) / 2, y: at.y, wall: false };
      this.#mast(place, at, mid, high + 0.5, GREEN, true);
      this.#solid.tube(place(lo, high), place(hi, high), 0.032, GREEN, 6);
      for (const u of tracks) this.#wire(place(u, high), place(u, top), STAY);
      return true;
    }
    return false;
  }

  /** Contact wire along the track; railways hang it from a cable that sags from mast to mast. */
  #string(c: Chain, supports: readonly Support[]): void {
    const top = HEAD[c.kind] + WIRE[c.kind], length = c.s[c.count - 1], spot: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 1, flags: 0 }, p = (s: number, h: number): P3 => { spotAt(c, s, spot); return [spot.x, spot.y + h, spot.z]; };
    for (let i = 1; i < c.count; i++) this.#wire([c.p[i * 3 - 3], c.p[i * 3 - 2] + top, c.p[i * 3 - 1]], [c.p[i * 3], c.p[i * 3 + 1] + top, c.p[i * 3 + 2]], CONTACT);
    if (c.kind !== 'rail' && c.kind !== 'metro') return;
    const posts = [0, ...supports.map((o) => o.s), length];
    for (let i = 1; i < posts.length; i++) {
      const a = posts[i - 1], b = posts[i], span = b - a, end = i === 1 || i === posts.length - 1;
      if (span < 1) continue;
      // Beyond the last mast the cable goes on at the height of the middle of a span: there the next tile begins.
      const sag = Math.min((HIGH - LOW) * (span / 48) ** 2, HIGH - LOW), n = Math.max(Math.round(span / 6), 2), h = (t: number): number => top + HIGH - (end ? sag * (i === 1 ? (1 - t) ** 2 : t ** 2) : sag * 4 * t * (1 - t));
      let last = p(a, h(0));
      for (let k = 1; k <= n; k++) {
        const s = a + (span * k) / n, q = p(s, h(k / n));
        this.#wire(last, q, CARRIER);
        if (k < n || end) this.#wire(q, p(s, top), STAY);
        last = q;
      }
    }
  }
}
