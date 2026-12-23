import type { LocalText, Vehicle } from '@contracts';
import { inUnit, type SpeedUnit } from './numbers.ts';
import { el, Fader, type HudPart, type HudWorld } from './part.ts';

const UNITS: Record<SpeedUnit, LocalText> = { kmh: { tr: 'km/sa', en: 'km/h' }, mph: { tr: 'mil/sa', en: 'mph' }, knots: { tr: 'knot', en: 'knots' } };
const ALTITUDE: LocalText = { tr: 'İrtifa', en: 'Altitude' };

/** Speed, gear and engine speed; altitude in the air, knots on the water. */
export class Drive implements HudPart {
  readonly #world: HudWorld;
  readonly #speed = el('span', 'hud-speed ui-number', '0');
  readonly #unit = el('span', 'hud-unit');
  readonly #gear = el('span', 'hud-gear ui-number');
  readonly #revs = el('i');
  readonly #revBar = el('div', 'hud-revs', this.#revs);
  readonly #height = el('b', 'ui-number');
  readonly #heightLine: HTMLElement;
  readonly #fader: Fader;
  #vehicle: Vehicle | null = null;
  #unitId: SpeedUnit = 'kmh';
  #shownSpeed = -1;
  #shownGear = NaN;
  #shownRevs = -1;
  #shownHeight = NaN;

  constructor(world: HudWorld) {
    this.#world = world;
    const label = el('span', 'ui-caps');
    world.ui.write(label, ALTITUDE);
    this.#heightLine = el('div', 'hud-height', label, this.#height);
    this.#fader = new Fader(el('div', 'hud-drive ui-bare', this.#heightLine, el('div', 'hud-drive-row', this.#speed, el('div', 'hud-drive-side', this.#gear, this.#unit)), this.#revBar));
    world.ui.dock('bottom-right', this.#fader.element, 10);
  }

  refresh(): void {
    if (this.#vehicle) this.#board(this.#vehicle);
  }

  #board(vehicle: Vehicle): void {
    this.#vehicle = vehicle;
    const { kind, physics } = vehicle.def, metric = this.#world.ctx.settings.get('units') === 'kmh';
    this.#unitId = kind === 'boat' ? 'knots' : metric ? 'kmh' : 'mph';
    this.#world.ui.write(this.#unit, UNITS[this.#unitId]);
    this.#heightLine.hidden = kind !== 'plane' && kind !== 'helicopter';
    const geared = 'gears' in physics && physics.type !== 'bicycle';
    this.#gear.hidden = this.#revBar.hidden = !geared;
    this.#shownSpeed = this.#shownRevs = -1;
    this.#shownGear = this.#shownHeight = NaN;
  }

  update(dt: number): void {
    const vehicle = this.#world.player?.vehicle ?? null;
    if (vehicle && vehicle !== this.#vehicle) this.#board(vehicle);
    this.#vehicle = vehicle;
    this.#fader.update(dt, vehicle !== null);
    if (!vehicle) return;

    const speed = inUnit(vehicle.speed, this.#unitId);
    if (speed !== this.#shownSpeed) this.#speed.textContent = String((this.#shownSpeed = speed));

    if (!this.#heightLine.hidden) {
      const metric = this.#unitId === 'kmh';
      const height = Math.max(0, Math.round(vehicle.position.y * (metric ? 1 : 3.2808)));
      if (height !== this.#shownHeight) this.#height.textContent = `${(this.#shownHeight = height).toLocaleString(document.documentElement.lang)} ${metric ? 'm' : 'ft'}`;
    }
    const { physics } = vehicle.def;
    if (!('gears' in physics)) return;
    if (vehicle.gear !== this.#shownGear) {
      const gear = (this.#shownGear = vehicle.gear);
      // One ratio = electric: it drives, it has no "first gear".
      this.#gear.textContent = gear < 0 ? 'R' : gear === 0 ? 'N' : physics.gears.length === 1 ? 'D' : String(gear);
    }
    const revs = Math.round(Math.min(1, vehicle.rpm / physics.redlineRpm) * 60);
    if (revs !== this.#shownRevs) {
      this.#shownRevs = revs;
      this.#revs.style.transform = `scaleX(${revs / 60})`;
      this.#revBar.classList.toggle('red', revs >= 56);
    }
  }
}
