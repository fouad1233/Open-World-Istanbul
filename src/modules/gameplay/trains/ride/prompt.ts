import type { GameContext, Interactable, PlayerService, Unsubscribe } from '@contracts';
import type { SpotPlace } from '@contracts/ext/spots.ts';
import type { TransitPassage } from '@contracts/ext/boarding.ts';

/** Seconds between two looks for a door. */
const EVERY = 0.12;

/** Says at the door what the key for getting in and out will do, for everything that runs by a timetable. */
export class DoorPrompt {
  readonly #ctx: GameContext;
  #off: Unsubscribe | null = null;
  #shown: string | null = null;
  #passage: TransitPassage | null = null;
  #wait = 0;
  readonly #at: SpotPlace = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  update(dt: number, player: PlayerService): void {
    const { services } = this.#ctx, interaction = services.tryGet('interaction');
    if (!interaction || (this.#wait -= dt) > 0) return;
    this.#wait = EVERY;
    const found = player.mode === 'foot' ? (services.get('transit').passage?.(player) ?? null) : null, p = (this.#passage = found?.refusal ? null : found);
    const key = p && `${p.label.tr}/${p.detail?.tr ?? ''}`;
    if (p) Object.assign(this.#at, p.into ? p.corner(1, this.#at) : player.position, { y: player.position.y });
    if (key === this.#shown) return;
    this.#shown = key;
    this.#off?.();
    this.#off = null;
    if (!p) return;
    const item: Interactable = {
      id: 'transit-door', key: 'enter-exit', position: this.#at, radius: 8, prompt: p.label,
      // Inside, a free seat or the driver's place in reach is more interesting.
      priority: p.into ? 3 : -1, enabled: () => this.#passage !== null, use: () => {},
      ...(p.detail ? { detail: p.detail } : {}),
    };
    this.#off = interaction.add(item);
  }

  dispose(): void {
    this.#off?.();
  }
}
