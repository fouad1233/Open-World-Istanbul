import type { ModelBuilderApi } from '@contracts';

/** `count` copies along x, evenly spaced and centred on the frame (`b.repeat` starts at the frame and runs to one side). */
export function row(b: ModelBuilderApi, count: number, pitch: number, fn: (i: number) => void): void {
  b.at({ x: (-(count - 1) * pitch) / 2 }, () => void b.repeat(count, [pitch, 0, 0], (_, i) => fn(i)));
}
