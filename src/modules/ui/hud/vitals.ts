import { el, Fader, icon, type HudPart, type HudWorld } from './part.ts';

const SHOW = 6;

class Bar {
  readonly root: HTMLElement;
  readonly #fill = el('i');
  #last = -1;

  constructor(kind: string) {
    this.root = el('div', `hud-bar hud-${kind}`, this.#fill);
  }

  /** True when the visible length changed. */
  set(ratio: number): boolean {
    const now = Math.round(Math.min(1, Math.max(0, ratio)) * 200) / 200;
    if (now === this.#last) return false;
    this.#last = now;
    this.#fill.style.transform = `scaleX(${now})`;
    return true;
  }
}

/** Health and armour under the radar, stamina when it is used, and hunger as a simit that gets eaten. */
export class Vitals implements HudPart {
  readonly #world: HudWorld;
  readonly #fader: Fader;
  readonly #health = new Bar('health');
  readonly #armor = new Bar('armor');
  readonly #stamina = new Bar('stamina');
  readonly #armorCell = el('div', 'hud-vital', icon('shield'), this.#armor.root);
  readonly #simit: SVGCircleElement;
  #hunger = -1;
  #low = false;
  #hasArmor = true;
  #tired = true;

  /** `home` also holds the radar, so both move together. */
  constructor(world: HudWorld, home: HTMLElement) {
    this.#world = world;
    const simit = el('div', 'hud-simit');
    // The mask is the part that is left; the seeds lie on two rings.
    simit.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><mask id="hud-simit-left"><circle cx="12" cy="12" r="8" pathLength="100" transform="rotate(-90 12 12)" fill="none" stroke="#fff" stroke-width="8"/></mask>
      <circle cx="12" cy="12" r="8" class="crumb"/><g mask="url(#hud-simit-left)"><circle cx="12" cy="12" r="8" class="dough"/><circle cx="12" cy="12" r="9.2" class="seed"/><circle cx="12" cy="12" r="6.9" class="seed" transform="rotate(20 12 12)"/></g></svg>`;
    this.#simit = simit.querySelector('mask circle')!;
    const root = el('div', 'hud-vitals', el('div', 'hud-vital hud-main', icon('heart'), this.#health.root), this.#armorCell, simit, this.#stamina.root);
    this.#fader = new Fader(root);
    home.append(this.#fader.element);
  }

  update(dt: number, keep: boolean): void {
    const p = this.#world.player;
    if (!p) return;
    const ratio = p.health / (p.maxHealth || 100);
    let changed = this.#health.set(ratio);
    changed = this.#armor.set(p.armor / 100) || changed;
    const stamina = this.#stamina.set(p.stamina);
    const hunger = Math.round(p.hunger * 50);
    if (hunger !== this.#hunger) {
      // Hunger grows all the time: only every tenth is worth a look.
      changed ||= Math.floor(hunger / 5) !== Math.floor(this.#hunger / 5);
      this.#hunger = hunger;
      this.#simit.setAttribute('stroke-dasharray', `${100 - hunger * 2} 100`);
    }
    const low = ratio < 0.3, hasArmor = p.armor > 0, tired = p.stamina < 0.995;
    if (low !== this.#low) this.#fader.element.classList.toggle('hud-low', (this.#low = low));
    if (hasArmor !== this.#hasArmor) this.#armorCell.hidden = !(this.#hasArmor = hasArmor);
    if (tired !== this.#tired) this.#stamina.root.classList.toggle('hud-idle', !(this.#tired = tired));
    if (changed || (stamina && tired)) this.#fader.show(SHOW);
    this.#fader.update(dt, keep || low || p.hunger > 0.8);
  }
}
