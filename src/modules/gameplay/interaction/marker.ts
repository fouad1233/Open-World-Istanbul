import type { GameContext, Interactable, UiService, Unsubscribe } from '@contracts';
import { Vector3 } from 'three/webgpu';

/** Small ring on the thing the prompt talks about: in a crowded shop it says which one of ten is meant. */
export class Marker {
  readonly #ctx: GameContext;
  readonly #dot = document.createElement('div');
  readonly #off: Unsubscribe;
  readonly #v = new Vector3();
  #on = false;

  constructor(ctx: GameContext, ui: UiService) {
    this.#ctx = ctx;
    this.#dot.className = 'ix-marker';
    this.#off = ui.mount('world', this.#dot);
  }

  /** After the camera has moved. */
  update(item: Interactable | null): void {
    // What one does with oneself (order a tea while sitting) has no place in the world.
    const own = item?.position === this.#ctx.services.tryGet('player')?.position, render = item && !own && this.#ctx.services.tryGet('render');
    let on = false;
    if (item && render) {
      // The camera has just been moved; the renderer would refresh its matrices only later.
      render.camera.updateMatrixWorld();
      const v = this.#v.set(item.position.x, item.position.y, item.position.z).project(render.camera);
      on = v.z > 0 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      if (on) this.#dot.style.transform = `translate(${((v.x + 1) * 50).toFixed(2)}vw, ${((1 - v.y) * 50).toFixed(2)}vh)`;
    }
    if (on !== this.#on) this.#dot.toggleAttribute('data-on', (this.#on = on));
  }

  dispose(): void {
    this.#off();
  }
}
