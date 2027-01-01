import { describe, expect, test } from 'vitest';
// @ts-expect-error plain JavaScript, run by node
import { layersOf, partsOf } from './timeline.mjs';

const cut = { seconds: 10, fps: 30, parts: [{ at: 0, clip: 'a' }, { at: 2.51, clip: 'b', from: 0.2 }, { at: 7, piece: 'c.mp4' }] };

describe('the order of the film', () => {
  test('parts follow each other without a gap, in whole pictures', () => {
    const parts = partsOf(cut);
    expect(parts.map((p: { start: number; frames: number; first: number }) => [p.start, p.frames, p.first])).toEqual([[0, 75, 0], [75, 135, 6], [210, 90, 0]]);
  });
  test('a part without length is a fault of cut.json', () => {
    expect(() => partsOf({ ...cut, parts: [{ at: 1, clip: 'a' }, { at: 1.01, clip: 'b' }] })).toThrow(/no length/);
  });
  test('what lies over a cut goes on in the next part where it has stopped', async () => {
    const [a, b] = partsOf(cut), over = [{ at: 2, piece: 'x' }], length = async () => 60;
    expect(await layersOf(a, over, 30, length)).toEqual([{ at: 2, piece: 'x', wait: 60, first: 0, show: 60 }]);
    expect(await layersOf(b, over, 30, length)).toEqual([{ at: 2, piece: 'x', wait: 0, first: 15, show: 45 }]);
  });
  test('`until` ends a word with the cut', async () => {
    const [a, b] = partsOf(cut), over = [{ at: 2, until: 2.51, piece: 'x' }], length = async () => 60;
    expect((await layersOf(a, over, 30, length))[0]).toMatchObject({ wait: 60, show: 15 });
    expect(await layersOf(b, over, 30, length)).toEqual([]);
  });
  test('what has ended before a part is not in it', async () => {
    expect(await layersOf(partsOf(cut)[2], [{ at: 2, piece: 'x' }], 30, async () => 60)).toEqual([]);
  });
});
