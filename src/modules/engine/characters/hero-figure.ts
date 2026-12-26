/** Draws the player close by: 30,000 triangles instead of 6,500. One mesh, one draw call; everything about movement comes from the person. */
import { BufferAttribute, BufferGeometry, Group, Mesh, type DataArrayTexture } from 'three/webgpu';
import type { CharacterLook, JobService, Logger } from '@contracts';
import '@contracts/ext/characters.ts';
import { heroPictures } from '@kit/person/hero-look.ts';
import { scalpOf } from '@kit/person/hero.ts';
import { heroPictureUrl, heroSkinTextures, heroSkinUrl, heroUrl, peopleUrl, type HeroSkinTextures } from '@kit/person/index.ts';
import type { BodyClass } from './body-class.ts';
import { ROW } from './format.ts';
import { heroMaterial, HeroUniforms } from './hero-material.ts';
import type { LiveBody } from './live-body.ts';
import type { Person } from './person.ts';
import type { Tables } from './tables.ts';

/** Bone above the joint; the one below follows it: elbows, knees. */
const BENDS = [7, 13, 18, 22] as const;
const SIN = Math.sin((35 * Math.PI) / 180), COS = Math.cos((35 * Math.PI) / 180);

export class HeroFigure {
  readonly root = new Group();
  readonly #tables: Tables;
  readonly #jobs: JobService;
  readonly #log: Logger;
  readonly #size: number;
  readonly #u = new HeroUniforms();
  #mesh: Mesh | null = null;
  #pictures: DataArrayTexture | null = null;
  #skin: HeroSkinTextures | null = null;
  #names = '';
  /** Who wears the body, and the look it was made for. */
  #owner: Person | null = null;
  #look: CharacterLook | null = null;
  /** The look that is on its way. */
  #wish: CharacterLook | null = null;
  #body: BodyClass | null = null;
  #height = 1.75;
  /** Pictures since somebody was shown. */
  #alone = 0;
  #closed = false;

  /** `size` = edge of the pictures in texels. */
  constructor(tables: Tables, jobs: JobService, log: Logger, size: number) {
    this.#tables = tables;
    this.#jobs = jobs;
    this.#log = log;
    this.#size = size;
    this.root.name = 'hero';
  }

  begin(): void {
    // Whoever is gone for a while leaves the body to the next one.
    if (this.root.visible) this.#alone = 0;
    else if (++this.#alone > 60) this.#owner = null;
    this.root.visible = false;
  }

  /** False = the fine body is not ready or belongs to somebody else: draw the ordinary one. The place is relative to the parent of `root`. */
  show(p: Person, live: LiveBody, x: number, y: number, z: number): boolean {
    this.#owner ??= p;
    if (this.#owner !== p) return false;
    if (this.#wish !== p.look) {
      this.#wish = p.look;
      void this.#load(p.look);
    }
    if (this.#look !== p.look || !this.#mesh) return false;
    const u = this.#u;
    u.place.value.set(x, y, z, p.look.height / this.#height);
    u.turn.value.set(Math.sin(p.yaw), Math.cos(p.yaw), p.row, live.line);
    u.share.value = p.appear < 1 ? p.appear : 1.5;
    if (this.#body !== live.body) this.#embody(live.body);
    this.#bend(live.line * ROW);
    return (this.root.visible = true);
  }

  #embody(body: BodyClass): void {
    this.#body = body;
    BENDS.forEach((bone, i) => {
      const o = (bone + 1) * 3, x = body.origins[o]!, y = body.origins[o + 1]!, side = Math.sign(x);
      // Arms hang here as in `hanging` of the kit.
      this.#u.joints[i]!.value.set(i < 2 ? x * COS + y * side * SIN : x, i < 2 ? y * COS - x * side * SIN : y, body.origins[o + 2]!);
    });
  }

  /** Angle between the two halves of a limb, compared with the bind pose. */
  #bend(row: number): void {
    const m = this.#tables.liveData, out = this.#u.bend.value;
    BENDS.forEach((bone, i) => {
      const a = row + bone * 12, b = a + 12;
      let trace = 0;
      for (let r = 0; r < 12; r += 4) for (let c = 0; c < 3; c++) trace += m[a + r + c]! * m[b + r + c]!;
      out.setComponent(i, Math.min(1, Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) / 1.7));
    });
  }

  async #load(look: CharacterLook): Promise<void> {
    try {
      const body = await this.#jobs.run('characters/hero', { look: structuredClone(look), people: peopleUrl(), fine: heroUrl() }, { priority: 30 }), names = body.pictures.join();
      const texels = names === this.#names ? null : await this.#jobs.run('characters/hero-picture', { urls: [...body.pictures, 'small'].map((n) => n && heroPictureUrl(n)), size: this.#size }, { priority: 30 });
      const scale = this.#size < 1024 ? 0.5 : 1, skin = this.#skin ? null : await this.#jobs.run('characters/hero-skin', { url: heroSkinUrl(), scale }, { priority: 30 });
      await this.#jobs.main(() => {
        // Somebody who changes clothes quickly is ahead of us.
        if (this.#closed || this.#wish !== look) return;
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(body.position, 3));
        g.setAttribute('normal', new BufferAttribute(body.normal, 4, true));
        g.setAttribute('uv', new BufferAttribute(body.uv, 2));
        g.setAttribute('color', new BufferAttribute(body.color, 4, true));
        g.setAttribute('skinIndex', new BufferAttribute(body.joint, 4));
        g.setAttribute('skinWeight', new BufferAttribute(body.weight, 4, true));
        g.setIndex(new BufferAttribute(body.index, 1));
        if (texels) {
          this.#pictures?.dispose();
          this.#pictures = heroPictures(texels, this.#size);
          this.#names = names;
        }
        if (skin) this.#skin ??= heroSkinTextures(skin, scale);
        const old = this.#mesh, material = texels || !old ? heroMaterial(this.#tables, this.#u, this.#pictures!, this.#skin!) : old.material;
        this.#drop(material !== old?.material);
        this.#mesh = new Mesh(g, material);
        this.#mesh.name = 'hero';
        // Culled as a person in `Picture.draw`.
        this.#mesh.frustumCulled = false;
        this.#mesh.receiveShadow = true;
        this.root.add(this.#mesh);
        this.#u.scalp.value = scalpOf(look);
        this.#height = body.height;
        this.#look = look;
      }, { priority: 30 });
    } catch (e) {
      if (!this.#closed) this.#log.error('fine body of the player', e);
    }
  }

  #drop(material: boolean): void {
    this.#mesh?.removeFromParent();
    this.#mesh?.geometry.dispose();
    if (material) (this.#mesh?.material as { dispose(): void } | undefined)?.dispose();
    this.#mesh = null;
  }

  dispose(): void {
    this.#closed = true;
    this.#drop(true);
    this.#pictures?.dispose();
    this.#skin?.detail.dispose();
    this.#skin?.soft.dispose();
  }
}
