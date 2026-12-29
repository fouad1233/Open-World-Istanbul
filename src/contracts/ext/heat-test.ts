import type { QualityLevel } from '../kernel.ts';

/** A ride through the city that measures when this device gets hot. */
export interface HeatTestService {
  readonly running: boolean;
  /** Rides, shows the result and resolves when the player has closed it. A second call joins the first. `seconds`: 600 unless a developer wants less. */
  start(seconds?: number): Promise<void>;
}

declare module '../services.ts' {
  interface ServiceMap { heatTest: HeatTestService }
}

declare module '../render.ts' {
  interface RenderService {
    /** `stats.gpuMs` comes from the clock of the card. Otherwise it is the time until a picture is done, which contains waiting. */
    readonly exactClock?: boolean;
    /**
     * What the automatic quality has found for this card and so many `pictures` a second: the richest picture that leaves it enough rest.
     * `ms` = milliseconds per picture at full speed, 0 where the card has no clock. Absent = not measured, or the player has chosen a preset.
     */
    readonly fit?: Readonly<{ level: QualityLevel; scale: number; ms: number; pictures: number }>;
  }
}
