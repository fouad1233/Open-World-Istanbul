/** Where the sun, the moon and the stars stand over Istanbul. Low-precision series (Meeus), good to about 0.2 degrees. */

export const LATITUDE = 41.02;
export const LONGITUDE = 28.98;
/** Turkey stays on UTC+3 all year, so the sun is highest at about 13:00. */
const UTC_OFFSET = 3;

const RAD = Math.PI / 180;
const wrap = (degrees: number): number => ((degrees % 360) + 360) % 360;
const sin = (degrees: number): number => Math.sin(degrees * RAD);
const cos = (degrees: number): number => Math.cos(degrees * RAD);

export interface Vector {
  x: number;
  y: number;
  z: number;
}

export interface SkyState {
  /** Unit vectors in world axes: x east, y up, z south. */
  sun: Vector;
  moon: Vector;
  /** 0 = new moon, 1 = full moon. */
  moonLit: number;
  /** Local sidereal time in radians: turns the star sphere. */
  sidereal: number;
}

/** Days since J2000 for a calendar day and a local clock hour. */
export function julianDays(year: number, month: number, day: number, localHours: number): number {
  return Date.UTC(year, month - 1, day) / 86400000 - 10957.5 + (localHours - UTC_OFFSET) / 24;
}

/** Equatorial coordinates (degrees) to a world direction. */
export function equatorialToWorld(rightAscension: number, declination: number, siderealDegrees: number, out: Vector): Vector {
  const hour = siderealDegrees - rightAscension;
  const cd = cos(declination), sd = sin(declination), cl = cos(LATITUDE), sl = sin(LATITUDE);
  out.x = -cd * sin(hour);
  out.y = sl * sd + cl * cd * cos(hour);
  out.z = -(cl * sd - sl * cd * cos(hour));
  return out;
}

function eclipticToEquatorial(longitude: number, latitude: number, obliquity: number): [number, number] {
  const sl = sin(longitude), cb = cos(latitude), sb = sin(latitude), ce = cos(obliquity), se = sin(obliquity);
  return [Math.atan2(sl * cb * ce - sb * se, cos(longitude) * cb) / RAD, Math.asin(sb * ce + cb * se * sl) / RAD];
}

export function computeSky(days: number, out: SkyState): SkyState {
  const obliquity = 23.439 - 4e-7 * days;
  const sidereal = wrap(280.46062 + 360.98564737 * days + LONGITUDE);

  const g = 357.529 + 0.98560028 * days;
  const sunLongitude = 280.459 + 0.98564736 * days + 1.915 * sin(g) + 0.02 * sin(2 * g);
  const [sunRa, sunDec] = eclipticToEquatorial(sunLongitude, 0, obliquity);
  equatorialToWorld(sunRa, sunDec, sidereal, out.sun);

  // The largest terms of the lunar theory.
  const l = 218.316 + 13.176396 * days, m = 134.963 + 13.064993 * days, f = 93.272 + 13.22935 * days, d = 297.85 + 12.190749 * days;
  const moonLongitude = l + 6.289 * sin(m) + 1.274 * sin(2 * d - m) + 0.658 * sin(2 * d) - 0.186 * sin(g);
  const moonLatitude = 5.128 * sin(f) + 0.28 * sin(m + f) - 0.28 * sin(f - m);
  const [moonRa, moonDec] = eclipticToEquatorial(moonLongitude, moonLatitude, obliquity);
  equatorialToWorld(moonRa, moonDec, sidereal, out.moon);

  out.moonLit = (1 - cos(moonLongitude - sunLongitude) * cos(moonLatitude)) / 2;
  out.sidereal = sidereal * RAD;
  return out;
}

export function emptySky(): SkyState {
  return { sun: { x: 0, y: 1, z: 0 }, moon: { x: 0, y: -1, z: 0 }, moonLit: 0, sidereal: 0 };
}
