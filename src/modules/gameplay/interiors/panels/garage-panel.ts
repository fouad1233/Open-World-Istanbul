import type { GameContext, Vehicle } from '@contracts';
import type { StoredCar } from '../garage/stored-cars.ts';
import { button, el, say, SidePanel } from './dom.ts';

export interface GarageCar {
  vehicle: Vehicle;
  car: StoredCar;
}

export interface GarageWork {
  cars(): GarageCar[];
  repairPrice(v: Vehicle): number;
  paintPrice(): number;
  repair(v: Vehicle): void;
  paint(v: Vehicle, color: string): void;
}

const PAINTS = ['#0e1013', '#f3f3f0', '#9aa0a6', '#5a6068', '#7b1f22', '#c2362c', '#d98324', '#e3c34a', '#2f5e41', '#155e75', '#1f3f77', '#4a2c5e'];

/** One card for every car in the bays: condition, repair, twelve colours. */
export class GaragePanel {
  readonly #ctx: GameContext;
  readonly #side: SidePanel;
  readonly #work: GarageWork;

  constructor(ctx: GameContext, work: GarageWork) {
    this.#ctx = ctx;
    this.#work = work;
    this.#side = new SidePanel(ctx, 'garage');
  }

  open(): void {
    if (this.#side.open({ tr: 'Garaj', en: 'Garage' })) this.#draw();
  }

  dispose(): void {
    this.#side.close();
  }

  #pay(price: number, reason: string, done: () => void): void {
    const economy = this.#ctx.services.tryGet('economy');
    if (economy && price && !economy.spend(price, reason)) {
      this.#ctx.events.emit('ui:toast', { text: { tr: 'Paran yetmiyor', en: 'Not enough money' }, icon: 'money' });
      return;
    }
    done();
    this.#draw();
  }

  #draw(): void {
    const ui = this.#side.ui!, work = this.#work, cars = work.cars(), spray = work.paintPrice();
    this.#side.show(...cars.flatMap(({ vehicle, car }) => {
      const { make, model } = vehicle.def, fix = work.repairPrice(vehicle), key = `bay${car.bay}`;
      const bar = el('div', 'home-meter', el('i'));
      (bar.firstElementChild as HTMLElement).style.width = `${Math.round(vehicle.health / 10)}%`;
      const repair = button(ui, 'home-main', fix ? { tr: `Tamir et (${ui.money(fix)})`, en: `Repair (${ui.money(fix)})` } : { tr: 'Turp gibi, tamire gerek yok', en: 'Fit as a fiddle' }, () => this.#pay(fix, 'service.repair', () => work.repair(vehicle)));
      repair.disabled = !fix;
      repair.dataset.key = `${key}/repair`;
      const swatches = el('div', 'home-swatches', ...PAINTS.map((color) => {
        const b = el('button', 'home-swatch');
        b.style.setProperty('--swatch', color);
        b.dataset.key = `${key}/${color}`;
        b.setAttribute('aria-label', color);
        b.setAttribute('aria-pressed', String(car.color === color));
        b.addEventListener('click', () => car.color !== color && this.#pay(spray, 'service.respray', () => work.paint(vehicle, color)));
        return b;
      }));
      return [el('h2', '', `${make} ${model}`), bar, repair, el('div', 'home-row', say(ui, 'span', '', { tr: `Boya, ${ui.money(spray)}`, en: `Paint, ${ui.money(spray)}` }), swatches)];
    }), ...(cars.length ? [] : [say(ui, 'p', 'home-lead', { tr: 'Garaj boş. Arabanla kapıya yanaş, içeri al.', en: 'The garage is empty. Drive up to the door to bring a car in.' })]));
  }
}
