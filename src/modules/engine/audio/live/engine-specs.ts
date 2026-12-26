import type { VehicleSound } from '@contracts';

/** One kind of piston engine: its recordings, its rev range and its place in the mix. */
export interface EngineSpec {
  /** Key of `ENGINE_TAKES`. */
  takes: string;
  idle: number;
  redline: number;
  /** Gain while idling in dB. Measured with `tools/sounds`, not chosen: a car then idles at -46 LUFS. */
  level: number;
  /** dB that the revs add up to the redline, and the load up to full throttle. */
  revs: number;
  load: number;
  /** Brightness in Hz: idle, full load at the redline. */
  open: readonly [number, number];
}

export type CombustionId = Exclude<VehicleSound['engine'], 'electric' | 'jet' | 'rotor' | 'tram' | 'train' | 'none'>;

const spec = (takes: string, idle: number, redline: number, level: number, open: readonly [number, number], load: number, revs = 5): EngineSpec => ({ takes, idle, redline, level, revs, load, open });

export const ENGINES: Record<CombustionId, EngineSpec> = {
  i3: spec('i3', 850, 6500, -23.4, [900, 3600], 10.5),
  i4: spec('i4', 800, 6500, -23.5, [900, 3600], 11.0),
  i6: spec('i6', 750, 7000, -23.7, [900, 4000], 11.0),
  v6: spec('v6', 750, 6800, -23.0, [850, 3800], 9.7),
  v8: spec('v8', 650, 6500, -22.1, [750, 3600], 10.2),
  v10: spec('v10', 900, 8500, -23.8, [1000, 4400], 11.2),
  v12: spec('v10', 850, 8700, -23.6, [1000, 4600], 11.0),
  f1: spec('v10', 4200, 18500, -19.9, [1600, 5200], 6.2),
  diesel: spec('diesel', 780, 4800, -24.1, [1000, 3200], 10.1),
  truck: spec('truck', 580, 2500, -20.2, [900, 2800], 8.9, 4),
  bus: spec('bus', 620, 2400, -22.8, [800, 2400], 10.3, 4),
  scooter: spec('scooter', 1700, 9000, -24.0, [1200, 3600], 10.1),
  moto: spec('moto', 1150, 9500, -20.3, [1000, 4000], 8.3),
  outboard: spec('outboard', 700, 6000, -18, [900, 3200], 7, 4),
  'marine-diesel': spec('marine', 270, 750, -15, [700, 1800], 5, 3),
  propeller: spec('propeller', 800, 2700, -16, [900, 3200], 7, 4),
};
/** Rotor speed hardly changes; the pitch of the blades makes the load. */
export const ROTOR: EngineSpec = spec('rotor', 300, 390, -13, [900, 2600], 7, 0);
