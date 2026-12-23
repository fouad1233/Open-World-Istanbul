import type { CharacterLook, GameContext, ShopType } from '@contracts';
import type { WearOffer } from '@contracts/ext/shops.ts';
import type { Icons } from '../panel/icons.ts';
import type { ShopCamera } from '../panel/shop-camera.ts';
import type { Desk, Offer } from './types.ts';

/** The look with this piece on, in this colour. */
export function dress(look: CharacterLook, { look: change, paint }: WearOffer, color: string | null): CharacterLook {
  const out = { ...look } as Record<string, unknown>;
  for (const [part, value] of Object.entries(change)) out[part] = typeof value === 'object' ? { ...(out[part] as object | undefined), ...value } : value;
  if (paint && color) out[paint] = { ...(out[paint] as object | undefined), color };
  const next = out as unknown as CharacterLook;
  if (next.hat && !next.hat.color) next.hat = { ...next.hat, color: '#1c1a19' };
  return next;
}

/** Clothes, shoes and hair: tried on while one looks at them, kept when paid. */
export class WearDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #type: ShopType;
  readonly #icons: Icons;
  readonly #camera: ShopCamera;
  readonly #kept: (look: CharacterLook) => void;
  #own: CharacterLook | null;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(ctx: GameContext, type: ShopType, icons: Icons, camera: ShopCamera, kept: (look: CharacterLook) => void) {
    this.#ctx = ctx;
    this.#type = type;
    this.#icons = icons;
    this.#camera = camera;
    this.#kept = kept;
    this.#own = ctx.services.tryGet('player')?.character.look ?? null;
  }

  offers(): Offer[] {
    return (this.#type.wear ?? []).map((w): Offer => ({
      id: w.id, name: w.name, svg: this.#icons.draw(w.icon), price: w.price, reason: this.#type.craft ? 'service.barber' : 'clothes', colors: w.colors,
      verb: this.#type.craft ? { tr: 'Otur koltuğa', en: 'Take the chair' } : { tr: 'Al, üstünde kalsın', en: 'Buy and keep it on' },
      show: (color) => this.#try(w, color),
      give: (_, color) => {
        const player = this.#ctx.services.tryGet('player');
        if (!player || !this.#own) return false;
        clearTimeout(this.#timer);
        this.#own = dress(this.#own, w, color);
        player.character.setLook(this.#own);
        this.#kept(this.#own);
        return true;
      },
    }));
  }

  #try(w: WearOffer, color: string | null): void {
    const player = this.#ctx.services.tryGet('player');
    if (!player || !this.#own) return;
    const { position: p, yaw } = player, head = this.#type.craft === true, own = this.#own;
    this.#camera.frame({ x: p.x, y: p.y + (head ? 1.55 : w.paint === 'shoes' ? 0.6 : 1), z: p.z }, yaw + 0.45, head ? 1.25 : w.paint === 'shoes' ? 1.9 : 3);
    clearTimeout(this.#timer);
    // Moving fast over the shelf must not rebuild the body at every step.
    this.#timer = setTimeout(() => player.character.setLook(dress(own, w, color)), 140);
  }

  close(): void {
    clearTimeout(this.#timer);
    if (this.#own) this.#ctx.services.tryGet('player')?.character.setLook(this.#own);
    this.#camera.release();
  }
}
