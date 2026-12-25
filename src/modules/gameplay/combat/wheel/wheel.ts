import type { GameContext, UiService, Unsubscribe, WeaponDef } from '@contracts';
import '@contracts/ext/ui.ts';
import '@contracts/ext/input.ts';
import '@contracts/ext/player.ts';
import type { Arsenal } from '../arsenal.ts';
import { FISTS } from '../melee.ts';
import { middleOf, ringPath, SLOTS, slotAt } from './sectors.ts';
import { SILHOUETTES } from './silhouettes.ts';
import './wheel.css';

const INNER = 58, OUTER = 128, SLOW = 0.22, NS = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
  parent?.append(e);
  return e;
}

/** Eight sectors round the player, time runs slowly while it is open. Mouse, stick or finger point, the attack key leafs inside a sector. */
export class Wheel {
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #arsenal: Arsenal;
  readonly #picked: (id: string | null) => void;
  readonly #root = document.createElement('div');
  readonly #name = document.createElement('b');
  readonly #facts = document.createElement('span');
  readonly #about = document.createElement('i');
  readonly #sectors: Array<{ ring: SVGPathElement; icon: SVGPathElement; count: SVGTextElement; dots: SVGTextElement }> = [];
  readonly #unmount: Unsubscribe;
  readonly #choice = new Map<string, number>();
  open = false;
  #x = 0;
  #y = 0;
  #slot = 0;
  #scale = 1;

  constructor(ctx: GameContext, ui: UiService, arsenal: Arsenal, picked: (id: string | null) => void) {
    this.#ctx = ctx;
    this.#ui = ui;
    this.#arsenal = arsenal;
    this.#picked = picked;
    const box = svg('svg', { viewBox: '-140 -140 280 280' }), label = document.createElement('div');
    SLOTS.forEach((kind, i) => {
      const g = svg('g', { 'data-slot': kind }, box), [x, y] = middleOf(i, 95), ring = svg('path', { d: ringPath(i, INNER, OUTER), class: 'ring' }, g);
      const icon = svg('path', { transform: `translate(${x - 27} ${y - 17}) scale(.84)`, class: 'icon' }, g), count = svg('text', { x, y: y + 23, class: 'count' }, g), dots = svg('text', { x, y: y - 17, class: 'dots' }, g);
      ring.addEventListener('pointermove', () => this.open && this.#point(i));
      ring.addEventListener('pointerdown', () => {
        if (this.open && this.#slot === i) this.#leaf();
        else this.#point(i);
      });
      this.#sectors.push({ ring, icon, count, dots });
    });
    label.append(this.#name, this.#facts, this.#about);
    this.#root.className = 'combat-wheel';
    this.#root.append(box, label);
    this.#root.hidden = true;
    this.#unmount = ui.mount('prompt', this.#root);
  }

  /** The weapon a sector offers. */
  #offer(slot: number): WeaponDef | null {
    const kind = SLOTS[slot]!;
    if (kind === 'fists') return FISTS;
    const list = this.#arsenal.list(kind);
    return list[(this.#choice.get(kind) ?? 0) % Math.max(1, list.length)] ?? null;
  }

  show(): void {
    if (this.open) return;
    this.open = true;
    const def = this.#arsenal.def, time = this.#ctx.time;
    this.#slot = def ? SLOTS.indexOf(def.kind) : 0;
    if (def) this.#choice.set(def.kind, this.#arsenal.list(def.kind).indexOf(def));
    this.#x = this.#y = 0;
    this.#scale = time.scale;
    time.scale = this.#scale * SLOW;
    this.#root.hidden = false;
    this.#root.classList.toggle('ui-hit', this.#ctx.services.tryGet('input')?.device === 'touch');
    this.#ctx.services.tryGet('audio')?.play('ui.open', { bus: 'ui' });
    this.#draw();
  }

  update(dt: number): void {
    const { services } = this.#ctx, input = services.tryGet('input'), camera = services.tryGet('camera'), look = input?.look;
    if (!input) return;
    if (look && camera && input.device !== 'touch') {
      // The camera will turn by the same amount in a moment; this way it stands still while the hand points.
      if (look.x || look.y) camera.lookTo?.(camera.yaw + look.x, camera.pitch - look.y);
      const stick = input.device === 'gamepad';
      this.#x = stick ? input.axis('look-x') : this.#x * (1 - dt) + look.x * 5;
      this.#y = stick ? input.axis('look-y') : this.#y * (1 - dt) + look.y * 5;
      const l = Math.hypot(this.#x, this.#y);
      if (l > 1) {
        this.#x /= l;
        this.#y /= l;
      }
      const slot = slotAt(this.#x, this.#y);
      if (slot >= 0) this.#point(slot);
    }
    if (input.pressed('attack')) this.#leaf();
  }

  #point(slot: number): void {
    if (slot === this.#slot) return;
    this.#slot = slot;
    this.#ctx.services.tryGet('audio')?.play('ui.hover', { bus: 'ui' });
    this.#draw();
  }

  /** The next weapon of the same kind. */
  #leaf(): void {
    const kind = SLOTS[this.#slot]!;
    if (kind === 'fists') return;
    this.#choice.set(kind, (this.#choice.get(kind) ?? 0) + 1);
    this.#ctx.services.tryGet('audio')?.play('ui.click', { bus: 'ui' });
    this.#draw();
  }

  #draw(): void {
    this.#sectors.forEach(({ ring, icon, count, dots }, i) => {
      const def = this.#offer(i), kind = SLOTS[i]!, r = def && this.#arsenal.owned.get(def.id), n = kind === 'fists' ? 1 : this.#arsenal.list(kind).length;
      ring.parentElement!.classList.toggle('on', i === this.#slot);
      ring.parentElement!.classList.toggle('none', !def);
      icon.setAttribute('d', SILHOUETTES[def?.id ?? kind] ?? SILHOUETTES[kind] ?? '');
      count.textContent = !r || def!.kind === 'melee' ? '' : def!.kind === 'thrown' ? `×${r.magazine + r.ammo}` : `${r.magazine} / ${r.ammo}`;
      dots.textContent = n > 1 ? '•'.repeat(n) : '';
    });
    const def = this.#offer(this.#slot);
    this.#ui.write(this.#name, def?.name ?? { tr: 'Boş', en: 'Empty' });
    this.#ui.write(this.#about, def?.about ?? { tr: 'Bundan sende yok.', en: 'You have none of these.' });
    const rate = Math.round(60 / ((def?.rate ?? 60) / 10)) / 10;
    this.#ui.write(this.#facts, def ? { tr: `Hasar ${def.damage}${def.pellets ? `×${def.pellets}` : ''}  ·  ${def.kind === 'melee' ? `${rate} sn` : `${def.range} m`}`, en: `Damage ${def.damage}${def.pellets ? `×${def.pellets}` : ''}  ·  ${def.kind === 'melee' ? `${rate} s` : `${def.range} m`}` } : { tr: '', en: '' });
  }

  close(take: boolean): void {
    if (!this.open) return;
    this.open = false;
    this.#root.hidden = true;
    this.#ctx.time.scale = this.#scale;
    if (!take) return;
    const def = this.#offer(this.#slot);
    if (def) this.#picked(def === FISTS ? null : def.id);
  }

  dispose(): void {
    this.close(false);
    this.#unmount();
  }
}
