import { Group } from 'three/webgpu';
import type { ModelInstance } from '@contracts';
import { ModelBuilder } from '@kit/model/index.ts';
import { createModel } from '@kit/render/index.ts';
import type { Dish } from '../cooking/dishes.ts';
import type { Stage } from '../cooking/heat.ts';
import { drawDish } from '../shapes/dishes.ts';

/** Food that changes its colour while it cooks and gets less while it is eaten. A new model only when the picture changes. */
export class DishProp {
  readonly root = new Group();
  #model: ModelInstance | null = null;
  #shown = '';

  show(dish: Dish | null, stage: Stage = 'empty', left = 1): void {
    const key = dish ? `${dish.id}/${stage}/${left.toFixed(2)}` : '';
    if (key === this.#shown) return;
    this.#shown = key;
    this.#model?.dispose();
    this.#model?.root.removeFromParent();
    this.#model = null;
    if (!dish) return;
    const b = new ModelBuilder({ seed: dish.id });
    drawDish(b, { look: dish.look, stage, left });
    this.#model = createModel(b.finish());
    this.root.add(this.#model.root);
  }

  dispose(): void {
    this.show(null);
    this.root.removeFromParent();
  }
}
