import type { AxisId, GameContext, GameModule, InputService, PlayerService, Unsubscribe, Vehicle } from '@contracts';
import '@contracts/ext/input.ts';
import '@contracts/ext/vehicles.ts';
import { GeoFrame } from '@core/math/index.ts';
import { BoatController } from './boat-controller.ts';
import { BoatEffects } from './boat-effects.ts';
import { BoatParts } from './boat-parts.ts';
import { Berths } from './berths.ts';
import { BosphorusCurrent } from './bosphorus.ts';
import { HelmPanel, type HelmReadout, type HelmState } from './helm-panel.ts';
import { SeaView } from './sea-view.ts';
import istanbul from '../../../../worlds/istanbul/world.json' with { type: 'json' };

/** Metres from the player within which a boat throws drops. */
const SPRAY_RANGE = 250;

let ctx: GameContext;
let sea: SeaView;
let player: PlayerService | undefined;
let panel: HelmPanel | null = null;
let berths: Berths;
let explained = false;
let off: Unsubscribe[] = [];
const controllers = new Map<Vehicle, BoatController>();
const effects = new Map<Vehicle, BoatEffects>();
const parts = new Map<Vehicle, { model: Vehicle['model']; parts: BoatParts }>();

export default {
  init(context) {
    ctx = context;
    explained = false;
    sea = new SeaView();
    const physics = ctx.services.tryGet('physics');
    berths = new Berths((at, radius) => (physics?.overlapSphere(at, radius, ['static', 'terrain']).length ?? 0) > 0);
    const geo = new GeoFrame({ ...istanbul, origin: [istanbul.origin[0]!, istanbul.origin[1]!] });
    sea.currents = new BosphorusCurrent((at) => geo.toLocal(at), () => sea.wind);
    ctx.services.provide('currents', sea.currents);
    ctx.services.get('vehicles').registerController('boat', (vehicle) => {
      const controller = new BoatController(vehicle, sea);
      controllers.set(vehicle, controller);
      return controller;
    });
    off = [
      ctx.events.on('vehicle:spawned', ({ vehicle }) => {
        if (vehicle.def.kind === 'boat') effects.set(vehicle, new BoatEffects(vehicle));
      }),
      ctx.events.on('vehicle:despawned', ({ vehicle }) => {
        effects.get(vehicle)?.dispose();
        effects.delete(vehicle);
        controllers.delete(vehicle);
        parts.delete(vehicle);
      }),
      ctx.events.on('vehicle:crash', ({ vehicle, other }) => {
        if (!other && vehicle.def.kind === 'boat') berths.pushed(vehicle);
      }),
      ctx.events.on('vehicle:entered', ({ vehicle, who, seat }) => {
        if (who.kind === 'player' && vehicle.def.kind === 'boat' && isHelm(vehicle, seat)) explain();
      }),
    ];
  },

  start() {
    const { services } = ctx;
    sea.water = services.tryGet('water');
    sea.world = services.tryGet('world');
    sea.environment = services.tryGet('environment');
    player = services.tryGet('player');
    const ui = services.tryGet('ui');
    if (ui) panel = new HelmPanel(ui);
    ctx.debug.value('Boats', 'boats / with physics', () => `${effects.size} / ${controllers.size}`);
    ctx.debug.value('Boats', 'under way', () => {
      const boat = player?.vehicle && controllers.get(player.vehicle);
      if (!boat) return '–';
      const { dynamics: d, frame } = boat;
      return `${(d.speed * 1.944).toFixed(1)} kn in water, wet ${d.wet.toFixed(2)}, bow ${(frame.pitch * 57.3).toFixed(1)}°, flood ${d.flood.toFixed(2)}`;
    });
  },

  update(dt) {
    const vfx = ctx.services.tryGet('vfx'), eye = player?.position;
    if (eye && sea.water) berths.update(dt, effects.keys(), eye);
    for (const [vehicle, e] of effects) {
      const boat = controllers.get(vehicle), p = vehicle.position;
      const near = !eye || (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 < SPRAY_RANGE ** 2;
      const slam = boat?.dynamics.slam ?? 0;
      e.update(sea.water, vfx, slam, near);
      if (boat) {
        boat.dynamics.slam = 0;
        if (near && vehicle.mode === 'dynamic') partsOf(vehicle).update(boat, dt);
      }
      if (slam > 4 && vehicle === player?.vehicle) ctx.services.tryGet('camera')?.shake(Math.min(0.5, slam / 25), 0.25);
    }
    const mine = player?.vehicle ? controllers.get(player.vehicle) : undefined;
    panel?.update(mine ? readout(mine) : null);
  },

  dispose() {
    for (const undo of off) undo();
    for (const e of effects.values()) e.dispose();
    effects.clear();
    controllers.clear();
    parts.clear();
    panel?.dispose();
    panel = null;
    off = [];
  },
} satisfies GameModule;

/** The far and near model of a vehicle are different objects. */
function partsOf(vehicle: Vehicle): BoatParts {
  let entry = parts.get(vehicle);
  if (entry?.model !== vehicle.model) parts.set(vehicle, (entry = { model: vehicle.model, parts: new BoatParts(vehicle) }));
  return entry.parts;
}

const shown: HelmReadout = { speed: 0, yaw: 0, depth: 0, draft: 0, lever: 0, steer: 0, wind: { x: 0, y: 0, z: 0 }, current: { x: 0, y: 0, z: 0 }, state: null };

function readout(boat: BoatController): HelmReadout {
  const { vehicle, dynamics: d, hull, mooring } = boat, { x, z } = vehicle.position;
  shown.speed = vehicle.speed;
  shown.yaw = vehicle.yaw;
  shown.depth = sea.world?.waterDepth(x, z) ?? 0;
  shown.draft = hull.draft;
  shown.lever = d.engine.lever;
  shown.steer = vehicle.controls.steer;
  shown.wind = sea.wind;
  shown.current = d.current;
  shown.state = stateOf(d, mooring.kind);
  return shown;
}

function stateOf(d: BoatController['dynamics'], tied: 'quay' | 'anchor' | null): HelmState | null {
  if (d.capsized) return 'capsized';
  if (d.flood >= 1) return 'sinking';
  if (d.flood > 0.1) return 'flooding';
  if (d.aground) return 'aground';
  return tied;
}

function isHelm(vehicle: Vehicle, seat: string): boolean {
  return vehicle.def.seats.some((s) => s.id === seat && s.role === 'driver');
}

/** Keys for the first time at the helm. */
function explain(): void {
  if (explained) return;
  explained = true;
  const input = ctx.services.tryGet('input');
  const [ahead, astern, right, left] = [key(input, 'throttle', '+'), key(input, 'brake', '+'), key(input, 'steer', '+'), key(input, 'steer', '-')];
  // A stick is one name for both directions.
  const wheel = (and: string): string => (left === right ? left : `${left} ${and} ${right}`);
  ctx.events.emit('ui:help', {
    text: input?.device === 'touch'
      ? { tr: 'Dümen solda, gaz sağda. Durmak için tornistan ver, tekne fren tutmaz.', en: 'Wheel on the left, throttle on the right. Go astern to stop: a boat has no brakes.' }
      : {
        tr: `${ahead} ileri, ${astern} tornistan, ${wheel('ve')} dümen. Yavaşlayınca {handbrake} basılı tut: demir atarsın. Rıhtımda bırakırsan tekne kendiliğinden bağlanır.`,
        en: `${ahead} ahead, ${astern} astern, ${wheel('and')} to steer. Hold {handbrake} at low speed to drop the anchor. Left at a quay, the boat ties itself up.`,
      },
    seconds: 10,
  });
}

/** Name of the key that moves an axis one way, on the device in use. */
function key(input: InputService | undefined, axis: AxisId, sign: '+' | '-'): string {
  const pad = input?.device === 'gamepad', keys = input?.bindings()[axis] ?? [];
  const found = keys.find((k) => k.startsWith(sign) && k.slice(1).startsWith('Pad') === pad) ?? keys.find((k) => k.slice(1).startsWith('Pad') === pad);
  return found ? (input?.keyLabel?.(found.slice(1)) ?? found.slice(1)) : '?';
}
