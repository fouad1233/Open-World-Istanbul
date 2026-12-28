/** Out of the water: onto a quay, over its railing, up a rocky bank, onto a pier whose deck hangs above the head. */
import type { Point3 } from '@contracts';
import type { Ledge } from './ledge.ts';
import { STEP_UP, type Walker } from './walker.ts';

/**
 * Metres above the water: any edge up to the first is taken with the arms. Only the walls of the land itself are climbed up to the second:
 * nobody shall get onto the deck of a ferry or the roof of a boathouse this way.
 */
const EDGE = 2.7, WALL = 10;
/** How far away the wall may be, and how far behind its face the hand looks for hold. */
const REACH = 0.65, HAND = 0.12;
/** Where the feet may end, metres behind the face: at the edge or behind a railing; the far ones only on a bank too steep to stand on. */
const PLACES = [HAND, 0.45, 0.8, 1.15, 1.7, 2.4, 3.2, 4.2, 5.4], LAST_LEVEL = 1.2;
/** A railing on the edge is stepped over up to this height. */
const RAILING = 1.4;
const WALKABLE = 0.68;
/** Metres between two places that count as the same level. */
const STEP = 0.25;
/** Lowest place that counts as out of the water, seen from its surface. */
const DRY = -0.1;
/** How far out of the hull the search for a quay goes, metres. Each step is shorter than `REACH`. */
const GAPS = [0, 0.5, 1, 1.5];

/** Straight ahead first; then to the sides, past a lamp or a bench that stands at the edge. */
const ASIDE = [0, 0.45, -0.45, 0.9, -0.9];
const ROUND = 16;

/** Where to look in fixed step `n` for somebody who swims towards `yaw`: one direction per step is enough and costs a fifth of a millisecond at most. */
export const besides = (yaw: number, n: number): number => yaw + ASIDE[n % ASIDE.length]!;
/** The same for somebody who only presses the button: all round within a quarter of a second, from the front to the back. */
export const around = (yaw: number, n: number): number => yaw + (n % 2 ? 1 : -1) * Math.ceil((n % ROUND) / 2) * ((2 * Math.PI) / ROUND);

/** Is anything solid within reach of the arms? One question for somebody who swims in the open sea. */
export const isNearWall = ({ probe, position: p, arms, up }: Walker): boolean => !probe.isFree(arms, p.x, p.y + up + 1, p.z);

/** The edge in this direction onto which a swimmer can pull himself. `surface` = height of the water. */
export const findWayOut = (w: Walker, yaw: number, surface: number): Ledge | null => ahead(w, w.position, -Math.sin(yaw), -Math.cos(yaw), surface);

/** The quay beside a boat. `from` = place just inside the hull, which `w.probe.accept` leaves out, feet as deep as those of a swimmer; (x, z) points away from the boat. */
export function findLanding(w: Walker, from: Readonly<Point3>, x: number, z: number, surface: number): Ledge | null {
  // Straight ahead first, however far it is.
  for (const turns of [[0], ASIDE]) for (const gap of GAPS) {
    const at = { x: from.x + x * gap, y: from.y, z: from.z + z * gap };
    if (!w.probe.isFree(w.shape, at.x, at.y + w.up, at.z)) break;
    if (w.probe.isFree(w.arms, at.x, at.y + w.up + 1, at.z)) continue;
    for (const turn of turns) {
      const c = Math.cos(turn), s = Math.sin(turn), out = ahead(w, at, x * c + z * s, z * c - x * s, surface);
      if (out) return out;
    }
  }
  return null;
}

function ahead(w: Walker, p: Readonly<Point3>, x: number, z: number, surface: number): Ledge | null {
  const { probe, shape: body, foot, up } = w, most = surface + WALL + RAILING - p.y;
  // The arms reach round a coping that hangs over: what must be free is the space a hand's breadth further out.
  const roof = probe.cast(body, p.x - x * 0.15, p.y + up, p.z - z * 0.15, 0, most, 0, 0), free = roof && roof.ny < -0.3 ? roof.t * most : most;
  let face = -1, limit = EDGE, edge = surface + DRY, solid = true;
  // The side of a pier hangs above the head: the same question again, half a metre higher each time.
  for (let lift = 0; face < 0; lift += 0.5) {
    if (lift > free || p.y + lift > surface + EDGE) return null;
    const hit = probe.cast(body, p.x, p.y + up + lift, p.z, x * REACH, 0, z * REACH, 0.01);
    if (!hit) continue;
    if (hit.nx * x + hit.nz * z > -0.35) return null;
    face = hit.t * REACH + w.radius;
    // What hangs above the head begins at the earliest where the last question ended.
    if (lift) [solid, edge] = [false, Math.max(edge, p.y + up * 2 - STEP_UP + lift - 0.95)];
    else if (hit.collider.collisionGroups() >>> 16 === probe.physics.groups('terrain') >>> 16) limit = WALL;
  }
  const hx = p.x + x * (face + HAND), hz = p.z + z * (face + HAND);
  // From the water upwards, so that a canopy above the pavement is not taken for the edge: through the wall or the deck to the first free place.
  for (; ; edge += 0.2) {
    if (edge > surface + limit) return null;
    if (!probe.isFree(foot, hx, edge + foot.radius + 0.02, hz)) solid = true;
    else if (solid) break;
  }
  let best: Ledge | null = null, steep = false;
  for (const d of PLACES) {
    if (d > LAST_LEVEL && !steep) break;
    const tx = p.x + x * (face + d), tz = p.z + z * (face + d), highest = steep ? surface + limit : edge + RAILING;
    let over = edge, across = false;
    while (d > HAND && probe.cast(foot, hx, over + foot.radius + 0.02, hz, tx - hx, 0, tz - hz, 0)) {
      across = true;
      if ((over += 0.2) > highest) return best;
    }
    const top = probe.cast(foot, tx, over + foot.radius + 0.02, tz, 0, surface - 0.5 - over, 0, 0);
    if (!top) continue;
    // The ball may rest on the edge between two stones; what one slides off is the face below the feet.
    const y = over + 0.02 + (surface - 0.5 - over) * top.t, slope = top.ny, below = probe.rayDown(tx, y + 0.4, tz, 0.8);
    if (slope < WALKABLE || (below && below.ny < WALKABLE)) {
      steep ||= !best;
      continue;
    }
    if (y < surface + DRY || over - p.y > free || !probe.isFree(body, tx, y + up + 0.03, tz)) continue;
    const better = best !== null, level = best ? y - best.to.y : 0;
    // The top of a railing or a bench a step behind the edge.
    if (level > STEP) continue;
    // The nearest place counts, unless it is the top of a railing or in front of one.
    if (better && level > -STEP && !across) continue;
    best = { to: { x: tx, y: y + 0.01, z: tz }, height: y - p.y, over: Math.max(over, y) - p.y, x, z, steep };
    if (better) break;
  }
  return best;
}
