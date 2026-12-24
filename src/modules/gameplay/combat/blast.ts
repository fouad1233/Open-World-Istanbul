import type { EntityRef, GameContext, Point3, Vehicle } from '@contracts';
import { untouchable } from './shots/bodies.ts';
import type { Harm } from './shots/gunshot.ts';
import type { Tyres } from './tyres.ts';

/** Share of a blast that arrives behind a wall. */
const SHADE = 0.25;
/** Newton-seconds per kilogram at the centre. */
const LIFT = { person: 9, vehicle: 5, thing: 7 };

/** 1 at the centre, 0 at the edge; harm falls with its square. */
export const blastShare = (metres: number, radius: number): number => Math.max(0, 1 - metres / radius);

/** Pressure wave: people, vehicles and loose things around a point. */
export function blast(ctx: GameContext, harm: Harm, tyres: Tyres, at: Point3, radius: number, damage: number, cause: EntityRef | null, weapon: string): void {
  const { services, events } = ctx, physics = services.get('physics'), vehicle = cause?.kind === 'vehicle' ? (cause as Vehicle) : null, vfx = services.tryGet('vfx');
  const by = vehicle ? (tyres.guilty(vehicle) ?? vehicle) : cause, eye = { x: at.x, y: at.y + 0.6, z: at.z }, to = { x: 0, y: 0, z: 0 };
  // A vehicle that blows up brings its own fire and noise.
  if (!vehicle) {
    vfx?.burst('explosion', at, { scale: radius / 7 });
    const floor = services.tryGet('world')?.surfaceHeight(at.x, at.z, at.y + 1) ?? -Infinity;
    if (at.y - floor < 2.5) vfx?.decal('scorch', { x: at.x, y: floor + 0.02, z: at.z }, { x: 0, y: 1, z: 0 }, radius * 0.6);
    services.tryGet('audio')?.play('weapon.explosion', { position: at });
    services.tryGet('npcs')?.panic(at, 70, by ?? undefined);
  }
  const me = services.get('player').position, far = Math.hypot(me.x - at.x, me.z - at.z);
  if (far < radius * 9) services.tryGet('camera')?.shake(0.9 * (1 - far / (radius * 9)) ** 2, 0.7);
  for (const e of [...services.get('entities').near(at, radius + 4)]) {
    if (e === cause || !e.damage || untouchable(e)) continue;
    const vehicleHit = e.kind === 'vehicle', dx = e.position.x - at.x, dy = e.position.y + (vehicleHit ? 0.7 : 1) - at.y, dz = e.position.z - at.z, l = Math.hypot(dx, dy, dz) || 1;
    let share = blastShare(Math.max(0, l - e.radius * 0.6), radius);
    if (share <= 0) continue;
    to.x = dx / l;
    to.y = (e.position.y + 1 - eye.y) / l;
    to.z = dz / l;
    if (l > 1.5 && physics.raycast(eye, to, l - e.radius, { layers: ['terrain', 'static'] })) share *= SHADE;
    const k = share * (vehicleHit ? (e as Vehicle).def.physics.mass * LIFT.vehicle : 80 * LIFT.person);
    if (vehicleHit && by) tyres.blame(e, by);
    harm(e, { amount: damage * share * share, type: 'explosion', point: [at.x, at.y, at.z], impulse: [(dx / l) * k, (Math.max(0, dy / l) + 0.5) * k, (dz / l) * k] }, by, weapon);
    if (e.kind === 'player' && share > 0.3 && e.alive) services.get('player').knock?.([(dx / l) * 9 * share, 5 * share, (dz / l) * 9 * share]);
  }
  for (const c of physics.overlapSphere(at, radius, ['prop'])) {
    const body = c.parent();
    if (!body?.isDynamic()) continue;
    const p = body.translation(), dx = p.x - at.x, dy = p.y - at.y, dz = p.z - at.z, l = Math.hypot(dx, dy, dz) || 1, k = blastShare(l, radius) * body.mass() * LIFT.thing;
    body.applyImpulse({ x: (dx / l) * k, y: (Math.abs(dy / l) + 0.6) * k, z: (dz / l) * k }, true);
  }
  events.emit('combat:explosion', { at: [at.x, at.y, at.z], radius, cause: by });
}
