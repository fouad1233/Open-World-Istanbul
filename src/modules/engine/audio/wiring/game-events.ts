import type { AudioService, GameContext, Point3, Unsubscribe, Vec3 } from '@contracts';
import { clamp } from '@core/math/scalar.ts';
import type { PlayOptions } from '../mix/sound.ts';

const point = (v: Vec3): Point3 => ({ x: v[0], y: v[1], z: v[2] });
/** Newton-seconds where a crash starts to count, and where the car is finished. */
const CRASH = { light: 400, medium: 4000, heavy: 14000 };
/** Seconds between two crash sounds of one vehicle: a car that slides along a wall hits it every frame. */
const CRASH_GAP = 0.18;

/** The step for a ground: takes of a run where there are some, asphalt where the ground is unknown. */
export function stepSound(ground: string, running: boolean, has: (id: string) => boolean): string {
  const id = has(`step.${ground}`) ? `step.${ground}` : 'step.asphalt';
  return running && has(`${id}.run`) ? `${id}.run` : id;
}

/** Turns what happens in the game into sounds. */
export function listen(ctx: GameContext, audio: AudioService, ear: Readonly<Point3>): Unsubscribe {
  const crashed = new Map<number, number>();
  const ui = (id: string, volume = 1): void => void audio.play(id, { volume });
  const { events } = ctx, has = (id: string): boolean => audio.has(id);
  /** In a room the floor of the room counts, outside deep snow lies on everything but water. */
  const ground = (surface: string, [x, y, z]: Vec3): string => {
    const rooms = ctx.services.tryGet('interiors');
    if (rooms?.current) return rooms.underfoot?.(x, y, z) ?? surface;
    return surface !== 'water' && (ctx.services.tryGet('environment')?.snow ?? 0) > 0.35 ? 'snow' : surface;
  };
  const off = [
    events.on('player:footstep', ({ surface, position, running }) => {
      const id = stepSound(ground(surface, position), running, has), opts: PlayOptions = { position: point(position), inside: true };
      // Whoever runs treads harder; a walked take on a ground without a run is played a little faster instead.
      audio.play(id, { ...opts, volume: running ? 1.5 : 0.85, rate: running && !id.endsWith('.run') ? 1.06 : 1 });
      if (running) audio.play('body.cloth', { ...opts, volume: 0.8 });
    }),
    events.on('player:jumped', ({ position }) => audio.play('body.jump', { position: point(position) })),
    events.on('player:landed', ({ position, speed, surface }) => {
      if (speed < 2) return;
      const at = point(position), volume = clamp(speed / 6, 0.4, 1.6);
      audio.play('body.land', { position: at, volume });
      audio.play(stepSound(ground(surface, position), true, has), { position: at, volume: volume * 1.4 });
    }),
    events.on('player:water', ({ inside, position, speed }) => {
      if (inside) audio.play('body.splash', { position: point(position), volume: clamp(Math.abs(speed) / 7, 0.25, 1.4) });
      else audio.play('body.swim', { position: point(position) });
    }),
    events.on('player:parachute', ({ open }) => {
      if (open) audio.play('body.parachute');
    }),
    events.on('player:boarding', ({ phase }) => {
      if (phase === 'enter' || phase === 'steal') audio.play('vehicle.door-open');
    }),
    // The environment has already waited for the sound to arrive. Only the direction is left to us.
    events.on('env:thunder', ({ position: [x, y, z], strength }) => {
      const dx = x - ear.x, dy = y - ear.y, dz = z - ear.z, near = 25 / Math.max(1, Math.hypot(dx, dy, dz));
      audio.play('weather.thunder', { position: { x: ear.x + dx * near, y: ear.y + dy * near, z: ear.z + dz * near }, volume: strength ** 0.7, rate: 0.75 + 0.3 * strength });
    }),
    events.on('player:damaged', ({ info }) => {
      if (info.type === 'fall') audio.play('body.fall', { volume: clamp(info.amount / 40, 0.4, 1.3) });
      else if (info.type === 'melee') audio.play('body.punch');
      else if (info.type === 'bullet') audio.play('impact.body');
    }),
    events.on('player:died', () => audio.duck('ambience', 0.7, 3)),

    events.on('vehicle:crash', ({ vehicle, impulse, point: at }) => {
      const now = ctx.time.elapsed;
      if (impulse < CRASH.light || now - (crashed.get(vehicle.id) ?? -1) < CRASH_GAP) return;
      crashed.set(vehicle.id, now);
      const kind = impulse > CRASH.heavy ? 'heavy' : impulse > CRASH.medium ? 'medium' : 'light', position = point(at);
      const floor = CRASH[kind];
      audio.play(`crash.${kind}`, { position, volume: clamp(0.55 + (0.45 * impulse) / (floor * 3), 0.55, 1.2) });
      if (kind === 'heavy') audio.play('crash.glass', { position, volume: 0.7 });
    }),
    events.on('vehicle:exploded', ({ vehicle }) => {
      const p = vehicle.position;
      audio.play('weapon.explosion', { position: { x: p.x, y: p.y, z: p.z } });
    }),
    events.on('vehicle:entered', ({ vehicle }) => audio.play(door(vehicle.def.class), { position: vehicle.position })),
    events.on('vehicle:left', ({ vehicle }) => audio.play(door(vehicle.def.class), { position: vehicle.position })),

    events.on('economy:changed', ({ delta }) => {
      if (delta) ui(delta > 0 ? 'ui.money' : 'ui.spend');
    }),
    events.on('collectible:found', () => ui('ui.pickup')),
    events.on('mission:ended', ({ result }) => {
      if (result === 'skipped') return;
      ui(result === 'done' ? 'ui.mission-passed' : 'ui.mission-failed');
      audio.duck('music', 0.8, 4);
      audio.duck('ambience', 0.4, 4);
    }),
    events.on('wanted:changed', ({ level, previous }) => {
      if (level > previous) ui('ui.wanted');
    }),
    events.on('cheat:used', () => ui('ui.cheat')),
    events.on('ui:title', ({ style }) => {
      if (style === 'district') ui('ui.district', 0.7);
    }),
  ];
  return () => off.forEach((f) => f());
}

function door(kind: string): string {
  if (kind === 'bus' || kind === 'metro' || kind === 'tram' || kind === 'train') return 'vehicle.bus-door';
  if (kind === 'truck' || kind === 'minibus' || kind === 'van' || kind === 'emergency') return 'vehicle.door-heavy';
  if (['motorcycle', 'scooter', 'bicycle', 'jetski', 'fun', 'speedboat', 'fishing'].includes(kind)) return 'body.cloth';
  return 'vehicle.door-close';
}
