import './interaction.css';
import type { GameContext, GameModule, Interactable, InteractionService, PlayerService } from '@contracts';
import type { Viewer } from './choose.ts';
import { DialogQueue } from './dialog-queue.ts';
import { dialogView } from './dialog-view.ts';
import { Interactables } from './interactables.ts';
import { Marker } from './marker.ts';
import { PromptView } from './prompt-view.ts';
import { SpotRegistry } from './spot-registry.ts';
import { UsePress } from './use-press.ts';

let ctx: GameContext;
let items: Interactables;
let dialog: DialogQueue;
let press: UsePress;
let prompt: PromptView | null = null;
let marker: Marker | null = null;
let current: Interactable | null = null;
let searchMs = 0;
let offs: Array<() => void> = [];
/** Things whose `use` has not finished yet: a shop counter while its window is open. */
const busy = new Set<Interactable>();
const viewer: Viewer = { x: 0, y: 0, z: 0, bodyYaw: 0, viewYaw: 0, mode: 'foot' };

function look(player: PlayerService): Viewer {
  const { x, y, z } = player.position;
  viewer.x = x;
  viewer.y = y;
  viewer.z = z;
  viewer.bodyYaw = player.yaw;
  viewer.viewYaw = ctx.services.tryGet('camera')?.yaw ?? player.yaw;
  viewer.mode = player.mode;
  return viewer;
}

async function use(item: Interactable): Promise<void> {
  busy.add(item);
  try {
    await item.use(ctx);
  } catch (error) {
    ctx.log('interaction').error(`"${item.id}" failed:`, error);
  } finally {
    busy.delete(item);
  }
}

export default {
  init(context) {
    ctx = context;
    items = new Interactables();
    press = new UsePress();
    dialog = new DialogQueue(dialogView(ctx));
    const entities = ctx.services.tryGet('entities');
    const spots = new SpotRegistry((who) => who.kind !== 'player' && entities !== undefined && entities.get(who.id) !== who);
    ctx.services.provide('interaction', {
      add: (item) => items.add(item),
      get current() {
        return current;
      },
    } satisfies InteractionService);
    ctx.services.provide('spots', spots);
    ctx.services.provide('dialog', dialog);
    offs = [
      ctx.events.on('player:died', () => dialog.closeAll()),
      ctx.debug.value('Interaction', 'things', () => items.size),
      ctx.debug.value('Interaction', 'spots / taken', () => `${spots.size} / ${spots.claimed}`),
      ctx.debug.value('Interaction', 'current', () => current?.id ?? '-'),
      ctx.debug.value('Interaction', 'search', () => `${searchMs.toFixed(3)} ms`),
    ];
  },

  start() {
    const ui = ctx.services.tryGet('ui');
    if (!ui) return;
    prompt = new PromptView(ctx, ui);
    marker = new Marker(ctx, ui);
  },

  update(dt) {
    const player = ctx.services.tryGet('player'), input = ctx.services.tryGet('input'), ui = ctx.services.tryGet('ui');
    const t = performance.now();
    items.refresh();
    const free = player && player.alive && !dialog.open && !ui?.menuOpen;
    const best = free ? items.best(look(player), current) : null;
    current = best && busy.has(best) ? null : best;
    searchMs += (performance.now() - t - searchMs) * 0.05;
    const target = current;
    const used = input && !target?.key ? press.update(dt, target, target?.hold ?? 0, input.down('interact'), input.pressed('interact')) : false;
    prompt?.update(dt, target, press.progress);
    if (used && target) void use(target);
  },

  lateUpdate() {
    marker?.update(current);
  },

  dispose() {
    dialog.closeAll();
    prompt?.dispose();
    marker?.dispose();
    prompt = marker = current = null;
    for (const off of offs) off();
    busy.clear();
  },
} satisfies GameModule;
