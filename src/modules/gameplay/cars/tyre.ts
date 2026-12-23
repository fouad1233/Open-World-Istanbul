/** What a tyre answers when it is asked to roll, pull, brake and hold the line at the same time. */

/** Slip ratio and tangent of the slip angle where a tyre holds best. */
export const PEAK_RATIO = 0.1;
export const PEAK_ANGLE = 0.14;
/** Below this speed slip is measured against it, or it would explode at a standstill. */
const SLOW = 1;
const SUBSTEPS = 4;

/** Share of the grip at a normalised slip: 1 at slip 1, falling to `slide` when the tyre is fully sliding. */
export function gripCurve(slip: number, slide: number): number {
  if (slip < 1) return slip * (1.5 - 0.5 * slip * slip);
  const t = Math.min(1, (slip - 1) / 4);
  return 1 - (1 - slide) * t * (2 - t);
}

export interface TyreInput {
  /** Newtons on the road. */
  load: number;
  radius: number;
  /** Of the wheel and what turns with it, kg m². */
  inertia: number;
  /** Friction coefficient right now. */
  grip: number;
  /** Share of the grip that is left in a full slide. */
  slide: number;
  /** Speed of the contact point along and across the wheel; right is positive. */
  along: number;
  across: number;
  /** Newton-metres. */
  drive: number;
  brake: number;
  /** Kilograms this wheel moves along and across; keeps it from pushing back more than the speed it cancels. */
  massAlong: number;
  massAcross: number;
}

export interface TyreResult {
  /** Newtons, forwards and to the right. */
  along: number;
  across: number;
  omega: number;
  slip: number;
}

/**
 * Advances the spin of one wheel by `dt` and returns the mean force on the road. The forces are written as
 * `stiffness * sliding speed` with the stiffness of the current slip; solved that way the wheel can neither overshoot nor
 * tremble at a standstill, whatever the time step.
 */
export function rollTyre(t: TyreInput, omega: number, dt: number, out: TyreResult): TyreResult {
  const { radius: r, along: vx, across: vy } = t;
  const force = t.grip * t.load, limitX = t.massAlong / dt, limitY = t.massAcross / dt, h = dt / SUBSTEPS;
  const reference = Math.max(Math.abs(vx), SLOW);
  const ky = vy / reference / PEAK_ANGLE;
  let sumX = 0, sumY = 0, peak = 0;
  for (let i = 0; i < SUBSTEPS; i++) {
    const kx = (omega * r - vx) / Math.max(reference, Math.abs(omega * r) * 0.6) / PEAK_RATIO;
    const slip = Math.hypot(kx, ky);
    // Newtons per unit of normalised slip, the same in both directions: a wheel that spins or locks no longer steers.
    const k = slip > 1e-6 ? (force * gripCurve(slip, t.slide)) / slip : force * 1.5;
    const gx = Math.min(k / (Math.max(reference, Math.abs(omega * r) * 0.6) * PEAK_RATIO), limitX);
    const gy = Math.min(k / (reference * PEAK_ANGLE), limitY);
    const stiff = t.inertia / h + r * r * gx;
    const free = ((t.inertia * omega) / h + t.drive + r * gx * vx) / stiff;
    omega = free - Math.sign(free) * Math.min(Math.abs(free), t.brake / stiff);
    let fx = gx * (omega * r - vx), fy = -gy * vy;
    const total = Math.hypot(fx, fy);
    if (total > force * 1.02) {
      fx *= (force * 1.02) / total;
      fy *= (force * 1.02) / total;
    }
    sumX += fx;
    sumY += fy;
    if (slip > peak) peak = slip;
  }
  out.along = sumX / SUBSTEPS;
  out.across = sumY / SUBSTEPS;
  out.omega = omega;
  out.slip = peak;
  return out;
}
