import type { VehicleSound } from '@contracts';

/** Crank angles and character of one kind of combustion engine. */
export interface EngineSpec {
  /** Degrees from one firing to the next, in firing order. Their sum is one working cycle (720 = four-stroke). */
  gaps: readonly number[];
  /** Loudness of each firing: unequal exhaust paths give a V8 its burble. */
  strength: readonly number[];
  /** Length of a pressure pulse in crank degrees. */
  width: number;
  idle: number;
  redline: number;
  /** Exhaust and intake resonances: `[Hz, Q, dB]`. */
  formants: ReadonlyArray<readonly [number, number, number]>;
  /** Combustion noise: centre, share while idling and under load, length in degrees (short = knocking diesel). */
  noise: { hz: number; idle: number; load: number; width: number };
  /** Brightness in Hz: idle, full load at the redline. */
  open: readonly [number, number];
  drive: number;
  /** Whistles and gears that turn with the crank: `[revolutions per crank turn, gain]`. */
  whine?: ReadonlyArray<readonly [number, number]>;
  /** Lowest frequency in Hz that is kept; below it a loudspeaker only shakes. Default 55. */
  floor?: number;
  /** Differences between firings and cycles: old single 0.2, racing engine 0.02. */
  rough: number;
}

const even = (n: number, cycle = 720): number[] => Array.from({ length: n }, () => cycle / n);
const all = (n: number): number[] => Array.from({ length: n }, () => 1);

export type CombustionId = Exclude<VehicleSound['engine'], 'electric' | 'jet' | 'rotor' | 'tram' | 'train' | 'none'>;

export const ENGINES: Record<CombustionId, EngineSpec> = {
  i3: { gaps: even(3), strength: [1, 0.86, 0.94], width: 95, idle: 850, redline: 6500, rough: 0.1, drive: 0.35, open: [850, 5200],
    formants: [[118, 1.6, 7], [310, 1.8, 6], [780, 2, 3], [2100, 1.4, -3]], noise: { hz: 1900, idle: 0.1, load: 0.22, width: 80 } },
  i4: { gaps: even(4), strength: [1, 0.92, 0.95, 0.9], width: 100, idle: 800, redline: 6500, rough: 0.07, drive: 0.35, open: [800, 5500],
    formants: [[105, 1.6, 7], [265, 1.8, 7], [640, 2.2, 4], [1650, 1.5, 1]], noise: { hz: 2200, idle: 0.08, load: 0.2, width: 90 } },
  i6: { gaps: even(6), strength: [1, 0.97, 0.98, 0.96, 1, 0.97], width: 85, idle: 750, redline: 7000, rough: 0.035, drive: 0.4, open: [900, 6500],
    formants: [[130, 1.4, 6], [340, 2, 7], [880, 2.4, 6], [2300, 1.6, 2]], noise: { hz: 2600, idle: 0.05, load: 0.18, width: 70 } },
  v6: { gaps: even(6), strength: [1, 0.72, 1, 0.72, 1, 0.72], width: 85, idle: 750, redline: 6800, rough: 0.05, drive: 0.45, open: [850, 6000],
    formants: [[112, 1.6, 7], [245, 1.8, 6], [560, 2, 6], [1450, 1.6, 3]], noise: { hz: 2100, idle: 0.07, load: 0.2, width: 80 } },
  // Cross-plane crank: bank order L R L L R L R R, so each pipe gets uneven pulses.
  v8: { gaps: even(8), strength: [1, 0.52, 1, 0.95, 0.5, 1, 0.55, 0.5], width: 110, idle: 650, redline: 6500, rough: 0.09, drive: 0.55, open: [650, 5000],
    formants: [[72, 1.4, 9], [165, 1.6, 7], [390, 1.8, 5], [1150, 1.5, 3]], noise: { hz: 1500, idle: 0.08, load: 0.24, width: 90 } },
  v10: { gaps: [54, 90, 54, 90, 54, 90, 54, 90, 54, 90], strength: [1, 0.85, 1, 0.85, 1, 0.85, 1, 0.85, 1, 0.85], width: 58, idle: 900, redline: 8500, rough: 0.03, drive: 0.5, open: [1100, 8500],
    formants: [[190, 1.4, 5], [520, 2, 8], [1350, 2.4, 8], [3300, 1.8, 4]], noise: { hz: 3000, idle: 0.06, load: 0.2, width: 55 } },
  v12: { gaps: even(12), strength: all(12), width: 46, idle: 850, redline: 8700, rough: 0.02, drive: 0.45, open: [1200, 9000],
    formants: [[230, 1.4, 5], [620, 2.2, 7], [1600, 2.6, 8], [3900, 2, 4]], noise: { hz: 3400, idle: 0.05, load: 0.16, width: 45 } },
  f1: { gaps: even(10), strength: all(10), width: 40, idle: 4200, redline: 18500, rough: 0.012, drive: 0.7, open: [4000, 14000],
    formants: [[420, 1.2, 3], [1500, 1.8, 8], [2900, 2.2, 9], [5600, 1.6, 6]], noise: { hz: 5200, idle: 0.08, load: 0.16, width: 40 }, whine: [[6.7, 0.02], [11.3, 0.012]] },
  diesel: { gaps: even(4), strength: [1, 0.88, 0.95, 0.86], width: 78, idle: 780, redline: 4800, rough: 0.1, drive: 0.4, open: [1100, 4200],
    formants: [[92, 1.6, 7], [215, 1.8, 5], [620, 1.6, 3], [1850, 1.8, 6]], noise: { hz: 1850, idle: 0.42, load: 0.5, width: 26 }, whine: [[9.3, 0.006]] },
  truck: { gaps: even(6), strength: [1, 0.9, 0.96, 0.88, 0.98, 0.9], width: 88, idle: 580, redline: 2500, rough: 0.09, drive: 0.55, open: [900, 3300],
    formants: [[58, 1.4, 9], [135, 1.6, 7], [380, 1.6, 4], [1400, 1.6, 5]], noise: { hz: 1350, idle: 0.42, load: 0.55, width: 24 }, whine: [[31, 0.014], [13.5, 0.008]] },
  // Rear engine behind a silencer and a cooling fan.
  bus: { gaps: even(6), strength: [1, 0.94, 0.97, 0.92, 0.98, 0.95], width: 100, idle: 620, redline: 2400, rough: 0.06, drive: 0.35, open: [620, 2200],
    formants: [[66, 1.6, 8], [150, 1.8, 6], [430, 2, 5], [1050, 1.5, 2]], noise: { hz: 950, idle: 0.3, load: 0.42, width: 34 }, whine: [[19, 0.012], [26, 0.007]] },
  // 125 cc four-stroke single with a small, tinny silencer.
  scooter: { gaps: [720], strength: [1], width: 120, idle: 1700, redline: 9000, rough: 0.14, drive: 0.5, open: [1700, 6200],
    formants: [[195, 2.2, 7], [560, 2.6, 8], [1350, 2.2, 6], [3100, 1.6, 2]], noise: { hz: 2700, idle: 0.22, load: 0.32, width: 100 }, whine: [[4.1, 0.01]] },
  // Parallel twin with a 270 degree crank: the lopsided beat of a big motorcycle.
  moto: { gaps: [270, 450], strength: [1, 0.9], width: 105, idle: 1150, redline: 9500, rough: 0.07, drive: 0.6, open: [1200, 7500],
    formants: [[125, 1.6, 7], [330, 2, 8], [920, 2.2, 7], [2500, 1.6, 4]], noise: { hz: 2600, idle: 0.12, load: 0.24, width: 90 } },
  outboard: { gaps: even(4), strength: [1, 0.85, 0.95, 0.82], width: 110, idle: 700, redline: 6000, rough: 0.12, drive: 0.35, open: [650, 3600],
    formants: [[125, 1.8, 6], [370, 2, 7], [900, 1.6, 4], [2300, 1.4, 1]], noise: { hz: 900, idle: 0.35, load: 0.4, width: 160 }, whine: [[5.3, 0.012]] },
  // Six slow cylinders under the deck of a city ferry.
  'marine-diesel': { gaps: even(6), strength: [1, 0.84, 0.95, 0.8, 0.98, 0.86], width: 80, idle: 270, redline: 750, rough: 0.07, drive: 0.4, open: [420, 1500],
    formants: [[38, 1.4, 6], [84, 1.8, 8], [190, 1.8, 6], [520, 1.6, 4]], noise: { hz: 620, idle: 0.3, load: 0.4, width: 40 }, whine: [[41, 0.012]] },
  propeller: { gaps: even(6), strength: [1, 0.85, 0.95, 0.82, 1, 0.88], width: 95, idle: 800, redline: 2700, rough: 0.05, drive: 0.5, open: [900, 3800],
    formants: [[85, 1.4, 6], [180, 1.6, 6], [470, 1.8, 5], [1500, 1.6, 3]], noise: { hz: 1200, idle: 0.2, load: 0.3, width: 90 } },
};

/** Firing frequency. For an even engine this is the pitch you hear: cylinders x rpm / 120. */
export const firingHz = (spec: EngineSpec, rpm: number): number => (spec.gaps.length * rpm) / (spec.gaps.reduce((a, b) => a + b, 0) / 6);
