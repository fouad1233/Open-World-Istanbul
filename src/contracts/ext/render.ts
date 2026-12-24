/** Additions of the `render` module. */

declare module '../render.ts' {
  interface RenderService {
    /** Shaders of visible things that are not built yet. Such a thing is left out of the picture until its shader is there. */
    readonly compiling: number;
    /** The picture is not fit to be shown: shaders are being built, or the right quality for this machine is still being looked for. */
    readonly busy: boolean;
  }
}

export {};
