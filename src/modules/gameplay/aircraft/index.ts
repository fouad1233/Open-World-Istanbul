import type { GameContext, GameModule, PlayerService, Unsubscribe, Vehicle } from '@contracts';
import '@contracts/ext/flight.ts';
import '@contracts/ext/vehicles.ts';
import { AircraftEffects } from './aircraft-effects.ts';
import { CockpitPanel } from './cockpit-panel.ts';
import { HelicopterController } from './helicopter-controller.ts';
import { lesson } from './lesson.ts';
import { MovingParts } from './moving-parts.ts';
import { PlaneController } from './plane-controller.ts';
import { emptyReadout, read } from './readout.ts';
import { WorldSky } from './sky.ts';

type Craft = PlaneController | HelicopterController;

/** Metres from the player within which rotors stir up dust. */
const EFFECT_RANGE = 400;
const FLAP_STEPS = 4;

let ctx: GameContext;
let sky: WorldSky;
let player: PlayerService | undefined;
let panel: CockpitPanel | null = null;
let off: Unsubscribe[] = [];
/** Seconds until the next shake of the camera. */
let rattle = 0;
const explained = new Set<string>();
const fleet = new Map<Vehicle, { craft: Craft; effects: AircraftEffects; parts: MovingParts; model: Vehicle['model'] }>();
const shown = emptyReadout();
const asked = emptyReadout();

export default {
  init(context) {
    ctx = context;
    sky = new WorldSky();
    const { services, events } = ctx, vehicles = services.get('vehicles');
    const take = <T extends Craft>(vehicle: Vehicle, craft: T): T => {
      fleet.set(vehicle, { craft, effects: new AircraftEffects(vehicle), parts: new MovingParts(vehicle), model: vehicle.model });
      return craft;
    };
    vehicles.registerController('plane', (vehicle) => take(vehicle, new PlaneController(vehicle, sky)));
    vehicles.registerController('helicopter', (vehicle) => take(vehicle, new HelicopterController(vehicle, sky)));
    services.provide('flight', {
      readout(vehicle) {
        const own = fleet.get(vehicle);
        return own ? read(own.craft, asked) : null;
      },
    });
    off = [
      events.on('vehicle:despawned', ({ vehicle }) => {
        fleet.get(vehicle)?.effects.dispose();
        fleet.delete(vehicle);
      }),
      events.on('vehicle:crash', ({ vehicle, impulse, point }) => fleet.get(vehicle)?.craft.strike(point, impulse)),
      events.on('vehicle:entered', ({ vehicle, who, seat }) => {
        const { kind, physics, seats } = vehicle.def;
        if (who.kind !== 'player' || (kind !== 'plane' && kind !== 'helicopter') || explained.has(kind)) return;
        if (!seats.some((s) => s.id === seat && s.role === 'driver')) return;
        explained.add(kind);
        const text = lesson(kind, physics.type === 'plane' && physics.floats, vehicle.def.tags?.includes('retractable') ?? false, services.tryGet('input'));
        events.emit('ui:help', { text, seconds: 14 });
      }),
    ];
  },

  start() {
    const { services, debug } = ctx;
    sky.physics = services.tryGet('physics');
    sky.world = services.tryGet('world');
    sky.environment = services.tryGet('environment');
    sky.sea = services.tryGet('water');
    player = services.tryGet('player');
    const ui = services.tryGet('ui');
    if (ui) panel = new CockpitPanel(ui);
    off.push(
      debug.value('Aircraft', 'in the game', () => fleet.size),
      debug.value('Aircraft', 'mine', () => {
        const craft = mine();
        if (!craft) return '–';
        if (craft instanceof HelicopterController) return `rotor ${craft.rotor.toFixed(2)}, power ${craft.power.toFixed(2)}, ${craft.height.toFixed(1)} m up`;
        const { dynamics: d, height } = craft;
        return `${(d.flow.speed * 3.6).toFixed(0)} km/h, angle ${(d.flow.angle * 57.3).toFixed(1)}°, stall ${d.stall.toFixed(2)}, ${height.toFixed(1)} m up`;
      }),
      debug.action('Aircraft', 'Assistance on / off', () => ctx.settings.set('flightAssist', ctx.settings.get('flightAssist') === false)),
    );
  },

  update(dt) {
    const vfx = ctx.services.tryGet('vfx'), eye = player?.position, own = mine();
    if (own) steer(own);
    for (const [vehicle, entry] of fleet) {
      const p = vehicle.position, near = !eye || (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 < EFFECT_RANGE ** 2;
      if (vehicle.model !== entry.model) {
        entry.model = vehicle.model;
        entry.parts = new MovingParts(vehicle);
      }
      if (vehicle.mode !== 'parked') entry.parts.update(entry.craft, dt);
      entry.effects.update(entry.craft, vfx, sky.sea, near && sky.water(p.x, p.z) > -Infinity, near && vehicle.mode === 'dynamic');
    }
    panel?.update(own ? read(own, shown) : null, ctx.settings.get('units'));

    const shaking = own instanceof PlaneController ? shown.buffet : 0;
    rattle -= dt;
    if (shaking > 0.05 && rattle <= 0) {
      ctx.services.tryGet('camera')?.shake(0.06 + 0.16 * shaking, 0.2);
      rattle = 0.12;
    }
  },

  dispose() {
    for (const undo of off) undo();
    for (const { effects } of fleet.values()) effects.dispose();
    fleet.clear();
    explained.clear();
    panel?.dispose();
    panel = null;
    off = [];
  },
} satisfies GameModule;

function mine(): Craft | null {
  return (player?.vehicle && fleet.get(player.vehicle)?.craft) ?? null;
}

/** Switches in the hand of the player; the axes arrive through `vehicle.controls`. */
function steer(craft: Craft): void {
  craft.assisted = ctx.settings.get('flightAssist') !== false;
  const input = ctx.services.tryGet('input');
  if (!input || craft.vehicle.driver?.kind !== 'player' || !(craft instanceof PlaneController)) return;
  if (input.pressed('flaps')) craft.dynamics.flaps = (craft.dynamics.flaps + 1) % FLAP_STEPS;
  if (input.pressed('gear') && craft.retractable && !craft.grounded) craft.gearDown = !craft.gearDown;
}
