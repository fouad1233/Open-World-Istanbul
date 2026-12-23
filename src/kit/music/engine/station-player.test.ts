import { describe, expect, it } from 'vitest';
import type { Chunk, ToWorker } from './protocol.ts';
import { StationPlayer } from './station-player.ts';

/** Audio clock and worker by hand. */
function setup(): { ctx: { currentTime: number }; worker: { onmessage: ((e: { data: Chunk }) => void) | null }; sent: ToWorker[]; starts: Array<[at: number, skip: number]>; player: StationPlayer; answer(seconds: number): void } {
  const sent: ToWorker[] = [];
  const starts: Array<[number, number]> = [];
  const worker = { onmessage: null as ((e: { data: Chunk }) => void) | null, postMessage: (m: ToWorker) => sent.push(m), terminate: () => {} };
  const ctx = {
    currentTime: 0, sampleRate: 1000,
    createBuffer: (_c: number, length: number, rate: number) => ({ duration: length / rate, copyToChannel: () => {} }),
    createBufferSource: () => ({ buffer: null, onended: null, connect: () => {}, disconnect: () => {}, stop: () => {}, start: (at: number, skip: number) => starts.push([at, skip]) }),
  };
  const player = new StationPlayer(worker as unknown as Worker, ctx as unknown as AudioContext, {} as AudioNode, 1, 'x');
  let time = 0;
  let run = -1;
  const answer = (seconds: number): void => {
    const seek = sent.findLast((m) => m.type === 'seek')!;
    if (seek.type === 'seek' && seek.run !== run) ({ time, run } = seek);
    const n = seconds * 1000;
    worker.onmessage!({ data: { type: 'chunk', run, time, left: new Float32Array(n), right: new Float32Array(n), item: { start: 0, seconds: 1e4, kind: 'song', title: 'T', artist: 'A', lines: [] } } });
    time += seconds;
  };
  return { ctx, worker, sent, starts, player, answer };
}

describe('StationPlayer', () => {
  it('is on the air when the first chunk sounds, not when it arrives', () => {
    const { ctx, player, answer } = setup();
    answer(1);
    expect(player.onAir()).toBeNull();
    ctx.currentTime = 0.7;
    expect(player.onAir()?.title).toBe('T');
  });

  it('lines chunks up without a gap and stops asking when enough is ready', () => {
    const { sent, starts, answer } = setup();
    for (let i = 0; i < 12 && sent.filter((m) => m.type === 'more').length >= i; i++) answer(1);
    for (let i = 1; i < starts.length; i++) expect(starts[i]![0] - starts[i - 1]![0]).toBeCloseTo(1, 3);
    expect(sent.filter((m) => m.type === 'more').length).toBeLessThan(12);
  });

  it('jumps to the present, further ahead each time, when a chunk comes too late', () => {
    const { ctx, sent, starts, answer } = setup();
    ctx.currentTime = 5;
    answer(1);
    ctx.currentTime = 10;
    answer(1);
    expect(starts).toEqual([]);
    const seeks = sent.flatMap((m) => (m.type === 'seek' ? [m.time] : []));
    expect(seeks.length).toBe(3);
    expect(seeks[1]! - seeks[0]!).toBeGreaterThan(5);
    expect(seeks[2]! - seeks[1]!).toBeGreaterThan(5);
  });
});
