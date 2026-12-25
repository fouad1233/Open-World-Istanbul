/** Where a vehicle fits. Pure: the city is asked through `Ground`. */

export interface Ground {
  /** Height to stand on, null where nothing can stand: water, a house, somebody else, a steep slope. */
  stand(x: number, z: number, yaw: number, size: Size): number | null;
  /** Direction of the road under the point, null off the road. */
  road(x: number, z: number): number | null;
  /** Metres of water, 0 on land. */
  depth(x: number, z: number): number;
}

export interface Size { length: number; width: number }
export interface Place { x: number; y: number; z: number; yaw: number; distance: number }

/** Left and right of the line of sight, radians; what the player looks at comes first. */
const FAN = [0, 0.35, -0.35, 0.75, -0.75, 1.3, -1.3, 2.1, -2.1, Math.PI];

const near = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** In front of the player: along the road when there is one, otherwise with its side to the player, door first. */
export function placeOnLand(g: Ground, from: { x: number; z: number }, look: number, size: Size): Place | null {
  const start = 3 + size.width, most = 45 + size.length;
  let reserve = null as Place | null;
  for (let d = start; d < most; d += 1.5 + d * 0.12) {
    for (const turn of FAN) {
      const a = look + turn, x = from.x - Math.sin(a) * d, z = from.z - Math.cos(a) * d, road = g.road(x, z);
      // On the road it can drive off at once; which way matters less than not looking at the player.
      const yaws = road === null ? [look + Math.PI / 2, look] : near(road, look) <= Math.PI / 2 ? [road, road + Math.PI] : [road + Math.PI, road];
      for (const yaw of yaws) {
        // Lengthwise ahead it needs half its length more.
        if (d - Math.abs(Math.cos(yaw - a)) * (size.length / 2) < 1.6) continue;
        const y = g.stand(x, z, yaw, size);
        if (y === null) continue;
        const place = { x, y, z, yaw, distance: d };
        if (road !== null || size.length < 7) return place;
        reserve ??= place;
      }
    }
    if (reserve && d > reserve.distance + 14) return reserve;
  }
  return reserve;
}

/** The nearest water that is deep and wide enough. */
export function placeOnWater(g: Ground, from: { x: number; z: number }, look: number, size: Size, draft: number, most = 4000): Place | null {
  const deep = (x: number, z: number): boolean => g.depth(x, z) >= draft + 0.4, half = size.length / 2 + 2, side = size.width / 2 + 2;
  for (let d = 6; d < most; d *= 1.16) {
    const steps = Math.min(40, Math.max(12, Math.round(d / 12)));
    for (let i = 0; i < steps; i++) {
      const a = look + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ((2 * Math.PI) / steps), x = from.x - Math.sin(a) * d, z = from.z - Math.cos(a) * d;
      if (!deep(x, z)) continue;
      // Broadside to the player first, that is also along most quays.
      for (const turn of [Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4]) {
        const yaw = a + turn, s = Math.sin(yaw), c = Math.cos(yaw);
        const free = [-1, -0.5, 0.5, 1].every((k) => deep(x - s * half * k, z - c * half * k)) && [-1, 1].every((k) => deep(x + c * side * k, z - s * side * k));
        if (free) return { x, y: 0.2, z, yaw, distance: d };
      }
    }
  }
  return null;
}

const WINDS = [
  ['kuzeyde', 'to the north'], ['kuzeybatıda', 'to the north-west'], ['batıda', 'to the west'], ['güneybatıda', 'to the south-west'],
  ['güneyde', 'to the south'], ['güneydoğuda', 'to the south-east'], ['doğuda', 'to the east'], ['kuzeydoğuda', 'to the north-east'],
] as const;

/** Where to look for it: `120 metre ötede, batıda`. */
export function whereabouts(from: { x: number; z: number }, to: { x: number; z: number }): { tr: string; en: string } {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz), wind = WINDS[Math.round(((Math.atan2(-dx, -dz) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8]!;
  const [n, tr, en] = d < 1000 ? [Math.round(d / 10) * 10, 'metre', 'm'] : [d / 1000, 'kilometre', 'km'];
  return { tr: `${n.toLocaleString('tr', { maximumFractionDigits: 1 })} ${tr} ötede, ${wind[0]}`, en: `${n.toLocaleString('en', { maximumFractionDigits: 1 })} ${en} away, ${wind[1]}` };
}
