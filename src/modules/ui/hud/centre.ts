import type { Unsubscribe } from '@contracts';
import { screenBearing } from './numbers.ts';
import { el, type HudPart, type HudWorld } from './part.ts';

const HITS = 4, HIT_SECONDS = 1.4;

/** Middle of the picture: where shots come from, the crosshair, the red edge of danger, the grey of death. */
export class Centre implements HudPart {
  readonly #world: HudWorld;
  readonly #edge = el('div', 'hud-edge');
  readonly #death = el('div', 'hud-death');
  readonly #cross = el('div', 'hud-cross', el('i'), el('i'), el('i'), el('i'));
  readonly #mark = el('div', 'hud-mark');
  readonly #arcs = Array.from({ length: HITS }, () => ({ root: el('div', 'hud-arc'), x: 0, z: 0, left: 0, shown: NaN }));
  readonly #root = el('div', 'hud-centre', this.#death, this.#edge, ...this.#arcs.map((a) => a.root), this.#cross, this.#mark);
  readonly #off: Unsubscribe[];
  #next = 0;
  #aiming = false;

  constructor(world: HudWorld) {
    this.#world = world;
    world.ui.mount('hud', this.#root);
    // Under the corners, so no text turns grey or red.
    this.#root.parentElement?.prepend(this.#root);
    const { events } = world.ctx;
    this.#off = [
      events.on('player:damaged', ({ info }) => {
        const strength = Math.min(1, 0.25 + info.amount / 60);
        this.#edge.animate([{ opacity: strength }, { opacity: 0 }], { duration: 500 + strength * 500, easing: 'ease-out' });
        const from = info.source?.position ?? (info.point && { x: info.point[0], z: info.point[2] });
        if (!from || info.source?.kind === 'player') return;
        const arc = this.#arcs[this.#next++ % HITS]!;
        arc.x = from.x;
        arc.z = from.z;
        arc.left = HIT_SECONDS;
        arc.shown = NaN;
        arc.root.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: HIT_SECONDS * 1000 });
      }),
      events.on('player:died', () => this.#death.classList.add('on')),
      events.on('player:respawned', () => this.#death.classList.remove('on')),
      events.on('entity:damaged', ({ entity, info }) => {
        if (info.source?.kind === 'player' && entity.kind !== 'player' && this.#aiming) this.#mark.animate([{ opacity: 1, transform: 'scale(1.25)' }, { opacity: 0, transform: 'scale(1)' }], { duration: 260 });
      }),
    ];
  }

  update(dt: number): void {
    const { player, camera, combat } = this.#world;
    const kind = combat?.current?.def.kind;
    const aiming = kind !== undefined && kind !== 'melee' && (camera?.mode === 'aim' || camera?.mode === 'first-person');
    if (aiming !== this.#aiming) this.#root.classList.toggle('aiming', (this.#aiming = aiming));
    for (const arc of this.#arcs) {
      if (arc.left <= 0 || !player || !camera) continue;
      arc.left -= dt;
      const angle = Math.round(screenBearing(arc.x - player.position.x, arc.z - player.position.z, camera.yaw));
      if (angle !== arc.shown) arc.root.style.rotate = `${(arc.shown = angle)}deg`;
    }
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}
