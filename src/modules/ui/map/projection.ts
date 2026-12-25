/** Map tiles and the view that looks at them. World metres, x east, z south; screen CSS pixels from the top left. */
export const TILE_PX = 512;
/** Level 0 shows 64 m per pixel, every level doubles the scale; level 6 = 1 m, its tiles are the 512 m tiles of the world. */
export const LEVELS = 9;
export const levelScale = (level: number): number => 64 / 2 ** level;
export const tileMetres = (level: number): number => TILE_PX * levelScale(level);

export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface TileId { level: number; x: number; y: number }

/** Coarsest level that is still sharp: up to a third of enlargement is not visible. */
export function levelFor(metresPerPixel: number): number {
  return Math.min(LEVELS - 1, Math.max(0, Math.ceil(Math.log2(64 / metresPerPixel) - 0.42)));
}

export class MapView {
  /** What is in the middle, or at `anchor`. */
  x = 0;
  z = 0;
  /** Metres per CSS pixel. */
  scale = 8;
  /** Direction that points up on the screen, `rotation.y` convention: 0 = north. */
  yaw = 0;
  width = 1;
  height = 1;
  /** Place of (x, z) on the screen as a share of the height: the radar shows more of what lies ahead. */
  anchor = 0.5;

  toScreen(x: number, z: number, out: { x: number; y: number }): { x: number; y: number } {
    const dx = (x - this.x) / this.scale, dz = (z - this.z) / this.scale, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    out.x = this.width / 2 + dx * c - dz * s;
    out.y = this.height * this.anchor + dx * s + dz * c;
    return out;
  }

  toWorld(sx: number, sy: number): { x: number; z: number } {
    const dx = (sx - this.width / 2) * this.scale, dy = (sy - this.height * this.anchor) * this.scale, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { x: this.x + dx * c + dy * s, z: this.z - dx * s + dy * c };
  }

  /** Changes the scale and keeps the world point under (sx, sy) where it is. */
  zoomAt(sx: number, sy: number, scale: number): void {
    const before = this.toWorld(sx, sy);
    this.scale = scale;
    const after = this.toWorld(sx, sy);
    this.x += before.x - after.x;
    this.z += before.z - after.z;
  }

  /** Box around everything on the screen. */
  bounds(out: Rect): Rect {
    out.x0 = out.z0 = Infinity;
    out.x1 = out.z1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      const p = this.toWorld(i & 1 ? this.width : 0, i & 2 ? this.height : 0);
      out.x0 = Math.min(out.x0, p.x);
      out.x1 = Math.max(out.x1, p.x);
      out.z0 = Math.min(out.z0, p.z);
      out.z1 = Math.max(out.z1, p.z);
    }
    return out;
  }
}

/** Tiles of a level that touch the box, inside the world, nearest to the middle first. */
export function tilesIn(box: Rect, level: number, world: Rect): TileId[] {
  const size = tileMetres(level), out: TileId[] = [];
  const x0 = Math.floor(Math.max(box.x0, world.x0) / size), x1 = Math.ceil(Math.min(box.x1, world.x1) / size);
  const y0 = Math.floor(Math.max(box.z0, world.z0) / size), y1 = Math.ceil(Math.min(box.z1, world.z1) / size);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out.push({ level, x, y });
  const cx = (box.x0 + box.x1) / 2 / size - 0.5, cy = (box.z0 + box.z1) / 2 / size - 0.5;
  return out.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
}

/** Where a straight line from the middle leaves a rounded box; points inside stay. `r` = corner radius. Returns true when moved. */
export function clampToRim(p: { x: number; y: number }, cx: number, cy: number, width: number, height: number, inset: number, r: number): boolean {
  const dx = p.x - cx, dy = p.y - cy;
  const inside = (x: number, y: number): boolean => {
    const qx = Math.abs(x - width / 2) - (width / 2 - inset - r), qy = Math.abs(y - height / 2) - (height / 2 - inset - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) <= r;
  };
  if (inside(p.x, p.y)) return false;
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) {
    const t = (lo + hi) / 2;
    if (inside(cx + dx * t, cy + dy * t)) lo = t;
    else hi = t;
  }
  p.x = cx + dx * lo;
  p.y = cy + dy * lo;
  return true;
}
