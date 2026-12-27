import type { DistrictManifest, LocalText, Unsubscribe } from '@contracts';
import '@contracts/ext/menus.ts';
import { CLASSES, SIDES } from './names.ts';
import { el, Fader, icon, type HudPart, type HudWorld } from './part.ts';

const SHOW = 5;
/** Metres in one picture that nothing drives: somebody was put somewhere else. */
const JUMP = 60;
const both = (text: string): LocalText => ({ tr: text, en: text });
const joined = (a: LocalText, b: LocalText): LocalText => ({ tr: `${a.tr} · ${b.tr}`, en: `${a.en} · ${b.en}` });

/** A name with a small line above, right-aligned like the area names in the classics. */
class NameCard {
  readonly #world: HudWorld;
  readonly #small = el('div', 'hud-card-small ui-caps');
  readonly #name = el('div', 'hud-card-name ui-name');
  readonly fader: Fader;
  #last = '';

  constructor(world: HudWorld, kind: string, order: number) {
    this.#world = world;
    this.fader = new Fader(el('div', `hud-card hud-card-${kind} ui-bare`, this.#small, this.#name));
    world.ui.dock('bottom-right', this.fader.element, order);
  }

  show(name: LocalText, small: LocalText | null, seconds = SHOW): void {
    // The world module and somebody's `ui:title` may announce the same place.
    if (name.tr === this.#last && this.fader.shown) return;
    this.#last = name.tr;
    this.#world.ui.write(this.#name, name);
    this.#small.hidden = !small;
    if (small) this.#world.ui.write(this.#small, small);
    this.fader.show(seconds);
  }

  /** The name is no longer true. */
  clear(): void {
    this.#last = '';
    this.fader.hide();
  }
}

/** Where am I and what am I driving: district, vehicle, and the street on its enamel plate. */
export class NameCards implements HudPart {
  readonly #world: HudWorld;
  readonly #district: NameCard;
  readonly #vehicle: NameCard;
  readonly #plate = el('span', 'hud-plate-text');
  readonly #street: Fader;
  readonly #off: Unsubscribe[];
  #poll = 0;
  #candidate = '';
  #shownStreet = '';
  #x = NaN;
  #z = NaN;
  readonly #announce: (d: DistrictManifest) => void;

  constructor(world: HudWorld) {
    this.#world = world;
    this.#street = new Fader(el('div', 'hud-plate', this.#plate));
    world.ui.dock('bottom-right', this.#street.element, 20);
    this.#district = new NameCard(world, 'district', 30);
    this.#vehicle = new NameCard(world, 'vehicle', 40);
    const { events } = world.ctx;
    const announce = this.#announce = (d: DistrictManifest): void => {
      const side = SIDES[d.side];
      this.#district.show(d.name, d.municipality === d.name.tr ? side : joined(both(d.municipality), side));
    };
    this.#off = [
      events.on('world:district', ({ district }) => announce(district)),
      // The first district was entered behind the start screen, where nobody could read it.
      events.on('game:started', () => {
        const at = world.player?.position, district = at && world.ctx.services.tryGet('world')?.districtAt(at.x, at.z);
        if (district) announce(district);
      }),
      events.on('vehicle:entered', ({ vehicle, who }) => {
        if (who.kind === 'player') this.#vehicle.show(both(`${vehicle.def.make} ${vehicle.def.model}`), CLASSES[vehicle.def.class] ?? null);
      }),
      events.on('ui:title', ({ text, subtitle, style, seconds }) => {
        if (style === 'district') this.#district.show(text, subtitle ?? null, seconds);
        if (style === 'vehicle') this.#vehicle.show(text, subtitle ?? null, seconds);
      }),
    ];
  }

  /** After a teleport the old names go at once and the new place is said, without waiting for the world to settle. */
  #watchJump(): void {
    const at = this.#world.player?.position;
    if (!at) return;
    const jumped = Math.hypot(at.x - this.#x, at.z - this.#z) > JUMP;
    this.#x = at.x;
    this.#z = at.z;
    if (!jumped) return;
    this.#district.clear();
    this.#street.hide();
    this.#candidate = this.#shownStreet = '';
    this.#poll = 0;
    const district = this.#world.ctx.services.tryGet('world')?.districtAt(at.x, at.z);
    if (district) this.#announce(district);
  }

  update(dt: number): void {
    this.#watchJump();
    if ((this.#poll += dt) > 0.6) {
      this.#poll = 0;
      this.#lookForStreet();
    }
    this.#street.update(dt);
    this.#district.fader.update(dt);
    this.#vehicle.fader.update(dt);
  }

  /** A street counts when two looks in a row agree, so crossings do not flicker. */
  #lookForStreet(): void {
    const { player, roads } = this.#world;
    if (!player || !roads) return;
    const { x, y, z } = player.position;
    const name = roads.nearest(x, z, { mode: player.vehicle ? 'car' : 'foot', maxDistance: 14, y })?.edge.name ?? '';
    if (name && name === this.#candidate && name !== this.#shownStreet) {
      this.#shownStreet = name;
      this.#plate.textContent = name;
      this.#street.show(SHOW);
    }
    this.#candidate = name;
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}

/** Station and song at the upper edge, for a moment. */
export class RadioCard implements HudPart {
  readonly #world: HudWorld;
  readonly #station = el('div', 'hud-radio-station ui-name');
  readonly #song = el('div', 'hud-radio-song');
  readonly #card = el('div', 'hud-radio ui-panel', icon('radio'), el('div', '', this.#station, this.#song));
  readonly #fader = new Fader(this.#card);
  readonly #off: Unsubscribe;
  #poll = 0;
  #title = '';

  constructor(world: HudWorld) {
    this.#world = world;
    world.ui.dock('top', this.#fader.element, 10);
    this.#off = world.ctx.events.on('radio:changed', ({ station }) => this.#show(station));
  }

  #show(id: string | null): void {
    const station = this.#world.radio?.stations.find((s) => s.id === id);
    this.#card.style.setProperty('--station', station?.color ?? 'var(--ui-soft)');
    this.#world.ui.write(this.#station, station ? both(station.name) : { tr: 'Radyo kapalı', en: 'Radio off' });
    this.#title = '';
    this.#song.textContent = station?.frequency ?? '';
    this.#song.hidden = !station;
    if (station) this.#readSong(station.frequency);
    this.#fader.show(station ? 5 : 2);
  }

  #readSong(frequency: string): void {
    const now = this.#world.radio?.nowPlaying();
    if (!now || now.title === this.#title) return;
    this.#title = now.title;
    this.#song.textContent = `${frequency} · ${now.artist} – ${now.title}`;
    this.#fader.show(4);
  }

  update(dt: number): void {
    this.#fader.update(dt);
    if ((this.#poll += dt) < 1) return;
    this.#poll = 0;
    const { radio } = this.#world;
    const station = radio?.current ? radio.stations.find((s) => s.id === radio.current) : null;
    if (station && this.#world.player?.vehicle) this.#readSong(station.frequency);
  }

  dispose(): void {
    this.#off();
  }
}
