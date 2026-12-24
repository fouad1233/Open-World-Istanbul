import type { CharacterHandle, GameContext, GameModule, ModelInstance, Unsubscribe, Vec3 } from '@contracts';
import { headingToYaw } from '@core';
import { buildModel } from '@kit';
import { buildCanopy } from './look/canopy.ts';
import { Figure, FIRST_LOOK, Ghost } from './look/figure.ts';
import { Player } from './player.ts';

let ctx: GameContext;
let player: Player;
let figure: Figure | null = null;
let canopy: ModelInstance | null = null;
const off: Unsubscribe[] = [];

function createBody(): CharacterHandle {
  const { services } = ctx, characters = services.tryGet('characters'), models = services.tryGet('models'), render = services.tryGet('render');
  if (characters) return characters.create(FIRST_LOOK, { detail: 'hero' });
  if (models && render) return (figure = new Figure(models, render.scene, FIRST_LOOK));
  return new Ghost(FIRST_LOOK);
}

/** The parachute hangs over the shoulders and leans into the curve. */
function drawCanopy(): void {
  const { glider } = player;
  if (glider && !canopy) {
    const models = ctx.services.tryGet('models'), scene = ctx.services.tryGet('render')?.scene;
    if (!models || !scene) return;
    canopy = models.instantiate('player/canopy', () => buildModel(buildCanopy));
    canopy.root.rotation.order = 'YXZ';
    scene.add(canopy.root);
  }
  if (!canopy) return;
  canopy.root.visible = glider !== null;
  if (!glider) return;
  const { x, y, z } = player.position, k = glider.open;
  canopy.root.position.set(x, y + 1.42, z);
  canopy.root.rotation.set(0, glider.yaw, glider.bank);
  canopy.root.scale.set(0.15 + 0.85 * k, 0.6 + 0.4 * k, 0.3 + 0.7 * k);
}

export default {
  init(context) {
    ctx = context;
    const { services, events, debug } = ctx, physics = services.get('physics');
    player = new Player(ctx, physics, services.get('input'), createBody());
    services.tryGet('entities')?.add(player);
    services.provide('player', player);

    off.push(
      physics.onContact(({ a, b, impulse }) => {
        const other = a === player ? b : b === player ? a : null;
        if (other?.kind === 'vehicle' || other?.kind === 'train') player.hitBy(other, impulse);
      }),
      events.on('vehicle:thrown', ({ who, velocity }) => {
        if (who === player) player.knock(velocity);
      }),
      events.on('vehicle:exploded', ({ vehicle }) => {
        if (vehicle === player.vehicle) player.damage({ amount: 1000, type: 'explosion', source: vehicle });
      }),
      // The C in the middle of a code is also the key for crouching.
      events.on('cheat:used', () => player.standUp()),
    );
    debug.value('Player', 'mode', () => `${player.mode}${player.grounded ? ' on the ground' : ''}`);
    debug.value('Player', 'position', () => [player.position.x, player.position.y, player.position.z].map((v) => v.toFixed(2)).join('  '));
    debug.value('Player', 'speed', () => `${Math.hypot(player.velocity.x, player.velocity.z).toFixed(1)} m/s`);
    debug.value('Player', 'hunger', () => `${Math.round(player.hunger * 100)} %`);
    debug.toggle('Player', 'invincible', { get: () => player.invincible, set: (on) => (player.invincible = on) });
    debug.action('Player', '300 m up', () => {
      const { x, y, z } = player.position;
      void player.teleport([x, y + 300, z]);
    });
  },

  async start() {
    const world = ctx.services.tryGet('world'), spawn = world?.pack.spawn;
    const at = world && spawn ? world.toLocal(spawn.at) : { x: 0, z: 0 };
    await player.teleport(at, headingToYaw(spawn?.headingDeg ?? 0));
    const { x, y, z } = player.position;
    ctx.events.emit('player:spawned', { position: [x, y, z] });

    const save = ctx.services.tryGet('save');
    if (save) off.push(save.section('player', {
      save: () => ({ at: [player.position.x, player.position.y, player.position.z], yaw: player.yaw, health: player.health, armor: player.armor, hunger: player.hunger }),
      load: (data) => {
        const d = data as { at?: Vec3; yaw?: number; health?: number; armor?: number; hunger?: number } | null;
        if (!d) return;
        player.health = Math.max(10, d.health ?? 100);
        player.armor = d.armor ?? 0;
        player.hunger = d.hunger ?? 0;
        if (d.at?.every(Number.isFinite)) void player.teleport(d.at, d.yaw);
      },
    }));
  },

  fixedUpdate: (dt) => player.fixedUpdate(dt),
  postFixedUpdate: (dt) => player.postFixedUpdate(dt),
  update(dt) {
    player.update(dt);
    figure?.update(dt);
    drawCanopy();
  },

  dispose() {
    for (const f of off.splice(0)) f();
    ctx.services.tryGet('entities')?.remove(player);
    player.dispose();
    canopy?.dispose();
    figure = canopy = null;
  },
} satisfies GameModule;
