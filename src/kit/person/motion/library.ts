/** Baked clips of one body, made when somebody first needs them. */
import { bakeClip, type Clip } from './clip.ts';
import { CLIPS, type ClipId } from './clips/index.ts';
import type { Rig } from './rig.ts';

/**
 * One library serves everybody of similar proportions: the `Animator` scales the hips to the body it moves.
 * Child, woman and man are enough for a city.
 */
export class ClipLibrary {
  readonly rig: Rig;
  readonly #clips = new Map<ClipId, Clip>();

  constructor(rig: Rig) {
    this.rig = rig;
  }

  get(id: ClipId): Clip {
    let clip = this.#clips.get(id);
    if (!clip) this.#clips.set(id, (clip = bakeClip(id, CLIPS[id], this.rig)));
    return clip;
  }

  has(id: ClipId): boolean {
    return this.#clips.has(id);
  }

  /** Clip baked elsewhere, for example in a worker. */
  add(clip: Clip): void {
    this.#clips.set(clip.id as ClipId, clip);
  }

  /** Bakes ahead until `milliseconds` have passed; true = all of `ids` are ready. Call it once a frame while loading. */
  warm(ids: Iterable<ClipId>, milliseconds: number): boolean {
    const end = performance.now() + milliseconds;
    for (const id of ids) {
      if (this.#clips.has(id)) continue;
      if (performance.now() >= end) return false;
      this.get(id);
    }
    return true;
  }
}
