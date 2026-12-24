import type { GameContext, LatLon } from '@contracts';
import '@contracts/ext/loading.ts';
import { findPlaces, parseLatLon, type Place } from './places.ts';
import { el } from './sections.ts';

/** Goes to coordinates, a district or a landmark: with the player, or with the camera when nobody plays. */
export class TeleportBox {
  readonly root = el('form', 'dbg-teleport');
  readonly #ctx: GameContext;
  readonly #input = el('input');
  readonly #hits = el('div', 'dbg-hits');
  readonly #where = el('output', 'dbg-where');
  #shown = '';

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    Object.assign(this.#input, { type: 'search', placeholder: 'Galata, 41.0256 28.9741, map link', spellcheck: false, autocomplete: 'off' });
    const go = el('button', '', 'Go');
    this.root.append(el('div', 'dbg-row', this.#input, go), this.#hits, this.#where);
    this.#input.addEventListener('input', () => this.#suggest());
    this.root.addEventListener('submit', (e) => {
      e.preventDefault();
      const at = parseLatLon(this.#input.value);
      const place = at ? { name: at.join(', '), about: '', at } : findPlaces(this.#input.value, this.#places(), 1)[0];
      if (place) this.#go(place);
      else this.#where.textContent = 'Nothing found';
    });
    this.#where.title = 'Click to copy';
    this.#where.addEventListener('click', () => void navigator.clipboard?.writeText(this.#shown).catch(() => {}));
  }

  #places(): Place[] {
    const world = this.#ctx.services.tryGet('world');
    return [...(world?.districts.values() ?? [])].flatMap((d) => [
      { name: d.name.tr, about: d.municipality, at: d.center },
      ...(d.landmarks ?? []).map((l) => ({ name: l.name.tr, about: d.name.tr, at: l.at })),
      ...(d.places ?? []).map((p) => ({ name: p.name.tr, about: d.name.tr, at: p.at })),
    ]);
  }

  #suggest(): void {
    const hits = parseLatLon(this.#input.value) ? [] : findPlaces(this.#input.value, this.#places());
    this.#hits.replaceChildren(...hits.map((p) => {
      const button = el('button', '', p.name, el('small', '', p.about));
      button.type = 'button';
      button.addEventListener('click', () => this.#go(p));
      return button;
    }));
  }

  #go(place: Place): void {
    const { services } = this.#ctx;
    const world = services.tryGet('world'), player = services.tryGet('player'), camera = services.tryGet('render')?.camera, loading = services.tryGet('loading');
    if (!world) {
      this.#where.textContent = 'No world';
      return;
    }
    this.#hits.replaceChildren();
    const to = world.toLocal(place.at);
    const work = player ? player.teleport(to) : world.prepare(to.x, to.z, 200).then(() => void camera?.position.set(to.x, world.surfaceHeight(to.x, to.z) + 1.7, to.z));
    const title = { tr: place.name, en: place.name };
    void (loading ? loading.during(work, { title, from: this.#position() ?? undefined, to: place.at }) : work);
  }

  #position(): LatLon | null {
    const { services } = this.#ctx;
    const at = services.tryGet('player')?.position ?? services.tryGet('render')?.camera.position;
    return at ? (services.tryGet('world')?.toLatLon(at.x, at.z) ?? null) : null;
  }

  refresh(): void {
    const at = this.#position(), camera = this.#ctx.services.tryGet('camera');
    if (!at) return;
    const heading = camera ? ` · heading ${((((-camera.yaw * 180) / Math.PI % 360) + 360) % 360).toFixed(0).replace(/^360$/, '0')}` : '';
    const text = `${at[0].toFixed(5)}, ${at[1].toFixed(5)}`;
    if (text + heading === this.#where.textContent) return;
    this.#shown = text;
    this.#where.textContent = text + heading;
  }
}
