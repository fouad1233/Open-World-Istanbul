import type { InputContext, InputService, Unsubscribe, Vehicle, VehicleKind } from '@contracts';

const CONTEXT: Record<VehicleKind, InputContext> = {
  car: 'car', bike: 'car', bicycle: 'car', tracked: 'car', boat: 'boat', plane: 'plane', helicopter: 'helicopter', rail: 'rail',
};

/** Hands on the wheel: writes the inputs of the player into the controls of the vehicle. A passenger touches nothing. */
export class Driving {
  readonly vehicle: Vehicle;
  readonly seat: string;
  readonly isDriver: boolean;
  readonly #input: InputService;
  readonly #release: Unsubscribe;

  constructor(input: InputService, vehicle: Vehicle, seat: string) {
    this.#input = input;
    this.vehicle = vehicle;
    this.seat = seat;
    this.isDriver = vehicle.def.seats.find((s) => s.id === seat)?.role === 'driver';
    this.#release = input.push(CONTEXT[vehicle.def.kind]);
  }

  /** In every fixed step. `free` = false while something locks the player. */
  write(free: boolean): void {
    if (!this.isDriver) return;
    const { controls: c } = this.vehicle, input = this.#input;
    const axis = (id: Parameters<InputService['axis']>[0]): number => (free ? input.axis(id) : 0);
    c.throttle = Math.max(0, axis('throttle'));
    c.brake = Math.max(0, axis('brake'));
    c.steer = axis('steer');
    c.handbrake = free && input.down('handbrake') ? 1 : 0;
    c.pitch = axis('pitch');
    c.roll = axis('roll');
    c.yaw = axis('yaw');
    c.collective = axis('collective');
    c.boost = free && input.down('boost') ? 1 : 0;
    c.horn = free && input.down('horn');
  }

  /** Once per frame: switches on the dashboard. */
  switches(): void {
    const { vehicle: v } = this, input = this.#input;
    if (!this.isDriver) return;
    if (input.pressed('lights')) v.lights = v.lights === 'off' ? 'low' : v.lights === 'low' ? 'high' : 'off';
    if (input.pressed('siren') && v.def.sound.siren) v.siren = !v.siren;
  }

  end(): void {
    if (this.isDriver) Object.assign(this.vehicle.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, pitch: 0, roll: 0, yaw: 0, collective: 0, boost: 0, horn: false });
    this.#release();
  }
}
