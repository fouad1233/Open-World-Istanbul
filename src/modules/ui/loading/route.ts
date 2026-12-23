import type { LatLon } from '@contracts';

export type MapPoint = readonly [x: number, y: number];
export interface MapFrame { x: number; y: number; width: number; height: number }

/** Same frame as `worlds/istanbul/world.json`; the picture is a drawing of this city only. */
const ORIGIN: LatLon = [41.02, 28.975], METRES: LatLon = [111054.3, 84109.8], UNIT = 10;

export const onMap = ([lat, lon]: LatLon): MapPoint => [((lon - ORIGIN[1]) * METRES[1]) / UNIT, (-(lat - ORIGIN[0]) * METRES[0]) / UNIT];

/** Eminönü to Kadıköy around Sarayburnu: the way of the ferry, drawn while the game starts. */
const FERRY_AT: readonly LatLon[] = [[41.0172, 28.9752], [41.0203, 28.9835], [41.0203, 28.9918], [41.0138, 28.9982], [41.0032, 29.0055], [40.9944, 29.0148], [40.9921, 29.0221]];
export const FERRY: readonly MapPoint[] = FERRY_AT.map(onMap);

/** A gentle arc between two places. */
export function arc(from: MapPoint, to: MapPoint, steps = 24): MapPoint[] {
  const [ax, ay] = from, [bx, by] = to, bend = 0.18;
  const cx = (ax + bx) / 2 + (by - ay) * bend, cy = (ay + by) / 2 - (bx - ax) * bend;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, u = 1 - t;
    return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by] as const;
  });
}

/** Part of the map that shows the whole way, with the way in the upper right: the words need the lower left. */
export function frameFor(way: readonly MapPoint[], aspect: number): MapFrame {
  const xs = way.map((p) => p[0]), ys = way.map((p) => p[1]);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const wide = aspect > 1;
  const height = Math.min(2600, Math.max((bottom - top) * (wide ? 2.6 : 3.4), ((right - left) * (wide ? 2.4 : 1.7)) / aspect, 900));
  const width = height * aspect;
  return { x: (left + right) / 2 - width * (wide ? 0.62 : 0.5), y: (top + bottom) / 2 - height * 0.4, width, height };
}

/** Smooth path through the points (Catmull-Rom as cubic Béziers). */
export function smoothPath(points: readonly MapPoint[]): string {
  const f = (n: number): string => n.toFixed(1);
  let d = `M${f(points[0]![0])} ${f(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)]!, b = points[i]!, c = points[i + 1]!, e = points[Math.min(points.length - 1, i + 2)]!;
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}
