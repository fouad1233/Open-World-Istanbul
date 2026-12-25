/** The `ambience` module: its bake job and the hook for the call to prayer. */
declare module '../jobs.ts' {
  interface JobMap {
    /** Computes one variant of one ambience sound. */
    'ambience/bake': { in: { name: string; variant: number }; out: { samples: Float32Array<ArrayBuffer>; rate: number } };
  }
}

export {};
