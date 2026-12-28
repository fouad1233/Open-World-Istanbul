import type { LocalText, Point3 } from '@contracts';
import type { TransitPassage, Traveller } from '@contracts/ext/boarding.ts';
import type { SpotPlace } from '@contracts/ext/spots.ts';
import type { Port } from '../port.ts';
import { rotate, type Vessel } from './vessel.ts';

/** Metres to the gangway from which the key counts; metres it may be above or below the feet. */
const REACH = 8, LEVEL = 2.2;
/** Metres from the hull in which a ship without a gangway still answers. */
const BESIDE = 9;
/** Seconds the ship waits for somebody on the gangway: more than it needs to cast off. */
const WAITS = 4;

const ON: LocalText = { tr: 'Vapura bin', en: 'Board the ferry' }, OFF: LocalText = { tr: 'Vapurdan in', en: 'Get off the ferry' };
const SAILING: LocalText = { tr: 'Vapur kalktı. Bir sonrakine binersin.', en: 'The ferry has left. Take the next one.' };

/** On and off over the gangway with one key. Null when no ferry is within reach. */
export function gangwayOf(port: Port, who: Traveller): TransitPassage | null {
  const aboard = port.vesselUnder(who.carrier), p = who.position;
  if (aboard) return aboard.sailor.line ? ashore(port, aboard, p) : null;
  let best: Vessel | null = null, least = REACH;
  for (const v of port.vessels.values()) {
    if (!v.sailor.line || v.voyage.taken) continue;
    const g = port.gangway(v), a = g ? v.toWorld(...g.outer, P) : null, d = a ? Math.hypot(a.x - p.x, a.z - p.z) : beside(v, p) < BESIDE ? REACH - 0.1 : Infinity;
    if (d < least && Math.abs((a?.y ?? p.y) - p.y) < LEVEL) [best, least] = [v, d];
  }
  if (!best) return null;
  const v = best, g = port.gangway(v), start = { ...p }, inside = g ? port.room(v) : null;
  return {
    label: ON, detail: port.bound(v), into: true, distance: least, refusal: g ? null : SAILING, corners: g ? 4 : 2,
    corner: (i, out) => {
      if (!i || !g) return Object.assign(out, start);
      v.toWorld(...(i === 1 ? g.outer : i === 2 ? g.inner : inside!), out);
      return look(v, g.outer, g.inner, out);
    },
    keep: () => wait(v),
  };
}

function ashore(port: Port, v: Vessel, p: Readonly<Point3>): TransitPassage {
  const g = port.gangway(v), { turn = v.turn } = v.platform, o = v.platform.position, start = rotate({ x: -turn.x, y: -turn.y, z: -turn.z, w: turn.w }, p.x - o.x, p.y - o.y, p.z - o.z, { x: 0, y: 0, z: 0 });
  const end = g ? v.toWorld(...g.outer, { x: 0, y: 0, z: 0 }) : { ...p };
  return {
    label: OFF, into: false, distance: 0, corners: g ? 3 : 2,
    refusal: g ? null : port.bound(v, true),
    corner: (i, out) => {
      if (!i) v.toWorld(start.x, start.y, start.z, out);
      else if (i === 1 && g) v.toWorld(...g.inner, out);
      else Object.assign(out, end);
      return g ? look(v, g.inner, g.outer, out) : out;
    },
    keep: () => wait(v),
  };
}

function wait(v: Vessel): boolean {
  v.voyage.wait = Math.max(v.voyage.wait, WAITS);
  return true;
}

function look(v: Vessel, from: readonly number[], to: readonly number[], out: SpotPlace): SpotPlace {
  out.yaw = v.yaw + Math.atan2(-(to[0]! - from[0]!), -(to[2]! - from[2]!));
  return out;
}

/** Metres from the hull. */
function beside(v: Vessel, p: Readonly<Point3>): number {
  const dx = p.x - v.position.x, dz = p.z - v.position.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - v.sailor.beam / 2), Math.max(0, Math.abs(dx * s + dz * c) - v.sailor.length / 2));
}

const P: Point3 = { x: 0, y: 0, z: 0 };
