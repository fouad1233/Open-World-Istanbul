import type { ClearZone, DistrictManifest, FarData, LatLon } from '@contracts';
import { circleOf, inZone } from '@kit/world/index.ts';

/**
 * Takes the buildings that landmarks replace out of the coarse city: their boxes get height 0. The world module does the
 * same for loaded tiles; without this a grey box would stand in every silhouette. Returns the number of boxes.
 */
export function clearFarBoxes(boxes: FarData['buildings'], manifests: Iterable<DistrictManifest>, toLocal: (at: LatLon) => { x: number; z: number }): number {
  const ids = new Set<number>(), areas: Array<{ circle?: [number, number, number]; polygon?: Array<[number, number]>; x: number; z: number; r: number }> = [];
  const add = (c: ClearZone): void => {
    if (c.what && !c.what.includes('buildings')) return;
    for (const id of c.osm ?? []) ids.add(id.startsWith('r') ? -Number(id.slice(1)) : Number(id.slice(1)));
    if (c.circle) {
      const { circle, radius: r } = circleOf(c), { x, z } = toLocal(circle);
      areas.push({ circle: [x, z, r], x, z, r });
    }
    if (c.polygon) {
      const polygon = c.polygon.map(toLocal).map((p): [number, number] => [p.x, p.z]), [x, z] = polygon[0]!;
      areas.push({ polygon, x, z, r: Math.max(...polygon.map((p) => Math.hypot(p[0] - x, p[1] - z))) });
    }
  };
  for (const d of manifests) for (const c of [...(d.clear ?? []), ...d.landmarks.flatMap((l) => l.clear ?? [])]) {
    try {
      add(c);
    } catch { /* a wrong entry; the world module names it in the log */ }
  }

  let n = 0;
  for (let i = 0; i < boxes.count; i++) {
    const x = boxes.xz[i * 2]!, z = boxes.xz[i * 2 + 1]!;
    if (!ids.has(boxes.osm[i]!) && !areas.some((a) => Math.abs(x - a.x) <= a.r && Math.abs(z - a.z) <= a.r && inZone(a, x, z))) continue;
    boxes.height[i] = 0;
    n++;
  }
  return n;
}
