/** Additions of the `render` module. */
import type { Node } from 'three/webgpu';

/**
 * Something another module paints over the finished light of the scene, such as light in the air. The render module paints it small,
 * smooths it along the surfaces and brings it back to full size without bleeding over silhouettes.
 */
export interface PostEffect {
  readonly name: string;
  /** Size of the small picture as a share of the scene, along one side. */
  readonly share: number;
  /** Asked before every picture. `false` = there is nothing to see right now, and nothing is painted. */
  readonly active: boolean;
  /**
   * One pixel of the small picture. Asked once for every chain of effects. `uv` from the upper left corner, `metres` = depth of the nearest
   * surface along the axis of the camera. Black must mean "no effect": that is what the picture holds until the shader is there.
   */
  paint(at: { uv: Node<'vec2'>; metres: Node<'float'> }): Node<'vec3'>;
  /** Puts the small picture, now in full size, on the light of the scene. */
  blend(light: Node<'vec3'>, layer: Node<'vec3'>): Node<'vec3'>;
}

export type MotionBlur = 'off' | 'light' | 'strong';
/** `natural` = the film curve alone, `cinema` = follows hour and weather, `vivid` = the same with more colour. */
export type GradeLook = 'natural' | 'cinema' | 'vivid';

/** What counts while the player has not chosen: none on phones and for people who asked their system for less motion. */
export function usualMotionBlur(): MotionBlur {
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'light';
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** Blur of fast travel; absent = `usualMotionBlur()`. */
    motionBlur?: MotionBlur;
    /** Colours of the finished picture; absent = cinema. */
    grade?: GradeLook;
  }
}

declare module '../render.ts' {
  interface RenderService {
    /** Shaders of visible things that are not built yet. Such a thing is left out of the picture until its shader is there. */
    readonly compiling: number;
    /** The picture is not fit to be shown: shaders are being built, or the right quality for this machine is still being looked for. */
    readonly busy: boolean;
    /** `false` = the smoothing over time still collects pictures of this view; another one would look a little better. */
    readonly settled?: boolean;
    /** Pixels in which the scene is drawn before it is enlarged to the canvas. */
    readonly sceneSize?: readonly [width: number, height: number];
    /** Adds an effect to the picture and returns what takes it away again. Both build the chain of effects anew. */
    addPostEffect?(effect: PostEffect): () => void;
  }
}
