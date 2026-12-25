import { Mesh, type Group, type Vector3 } from 'three/webgpu';
import type { JobService, ModelSign, Vec3 } from '@contracts';
import { classMaterial, signAtlas, signGeometry } from '@kit/render/index.ts';
import { slotOf } from '../shapes/kinds.ts';
import type { LiveTile, PropField } from './prop-field.ts';

const SHOW = 85, DROP = 140;

/** Texts of one square of 64 m that differ from copy to copy: street names, names of stops. One draw call. */
interface Page {
  tile: LiveTile;
  x: number;
  z: number;
  texts: Array<{ prop: number; lines: string[] }>;
  mesh: Mesh | null;
  busy: boolean;
}

/** Signs of a prop with its own lines, in the frame of the prop. */
export function filled(signs: readonly ModelSign[], lines: readonly string[] | undefined): ModelSign[] {
  if (!lines) return signs.filter((s) => slotOf(s.text) < 0);
  return signs.flatMap((s) => {
    const n = slotOf(s.text);
    return n < 0 ? [] : [{ ...s, text: lines[n] ?? '' }];
  }).filter((s) => s.text !== '');
}

/** Painting a text takes a millisecond, so names appear square by square around the player. */
export class NameSigns {
  readonly #pages = new Map<LiveTile, Page[]>();
  readonly #field: PropField;
  readonly #jobs: JobService;

  constructor(field: PropField, jobs: JobService) {
    this.#field = field;
    this.#jobs = jobs;
  }

  add(tile: LiveTile): void {
    const pages = new Map<number, Page>(), { cells, place } = tile.props;
    for (const text of tile.props.texts) {
      let c = 0;
      while (cells[c + 1]! <= text.prop) c++;
      let page = pages.get(c);
      if (!page) pages.set(c, (page = { tile, x: tile.x + ((c & 7) + 0.5) * 64, z: tile.z + ((c >> 3) + 0.5) * 64, texts: [], mesh: null, busy: false }));
      if (place.length) page.texts.push(text);
    }
    this.#pages.set(tile, [...pages.values()]);
  }

  remove(tile: LiveTile): void {
    for (const p of this.#pages.get(tile) ?? []) this.#drop(p);
    this.#pages.delete(tile);
  }

  lines(tile: LiveTile, prop: number): string[] | undefined {
    return tile.props.texts.find((t) => t.prop === prop)?.lines;
  }

  /** A prop was knocked over or came back. */
  redraw(tile: LiveTile, prop: number): void {
    const page = this.#pages.get(tile)?.find((p) => p.texts.some((t) => t.prop === prop));
    if (page?.mesh) this.#build(page);
  }

  update(eye: Vector3): void {
    for (const pages of this.#pages.values()) for (const p of pages) {
      const d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (p.mesh && d > DROP) this.#drop(p);
      else if (!p.mesh && !p.busy && d < SHOW) void this.#paint(p);
    }
  }

  /** Every text on its own, then the mesh from the painted texts. */
  async #paint(page: Page): Promise<void> {
    page.busy = true;
    const atlas = signAtlas(), held: ModelSign[] = [];
    try {
      const signs = new Map(this.#signs(page).map((s) => [s.text + s.font, s]));
      for (const s of signs.values()) await this.#jobs.main(() => {
        atlas.acquire(s.text, s.font);
        held.push(s);
      });
      if (this.#pages.has(page.tile)) await this.#jobs.main(() => this.#build(page));
    } finally {
      for (const s of held) atlas.release(s.text, s.font);
      page.busy = false;
    }
  }

  #signs({ tile, texts, x, z }: Page): ModelSign[] {
    return texts.flatMap(({ prop, lines }) => {
      const shape = this.#field.pool(tile, prop)?.shape;
      if (!shape || tile.hidden[prop]) return [];
      const o = prop * 5, { place } = tile.props, c = Math.cos(place[o + 3]!), s = Math.sin(place[o + 3]!), px = place[o]! - x, py = place[o + 1]!, pz = place[o + 2]! - z;
      const move = ([u, y, v]: Vec3): Vec3 => [px + u * c + v * s, py + y, pz - u * s + v * c];
      return filled(shape.signs, lines).map((sign) => ({ ...sign, corners: sign.corners.map(move) as ModelSign['corners'] }));
    });
  }

  #build(page: Page): void {
    const old = page.mesh, geometry = signGeometry(this.#signs(page));
    page.mesh = null;
    if (geometry) {
      const mesh = (page.mesh = new Mesh(geometry, classMaterial('sign')));
      mesh.position.set(page.x, 0, page.z);
      mesh.receiveShadow = true;
      mesh.name = 'street names';
      (this.#field.root.parent as Group | null)?.add(mesh);
    }
    if (old) {
      old.removeFromParent();
      old.geometry.dispose();
    }
  }

  #drop(page: Page): void {
    page.mesh?.removeFromParent();
    page.mesh?.geometry.dispose();
    page.mesh = null;
  }

  dispose(): void {
    for (const tile of [...this.#pages.keys()]) this.remove(tile);
  }
}
