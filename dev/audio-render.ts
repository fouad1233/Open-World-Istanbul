/** Renders one sound faster than real time, for measuring and for WAV files. */
import type { SoundId } from '@contracts/ext/audio.ts';
import { soundInfo } from '@modules/engine/audio/catalogue.ts';
import { Clips } from '@modules/engine/audio/dsp/clips.ts';
import { clipVoice } from '@modules/engine/audio/live/clip-voice.ts';
import { live, prepare } from '@modules/engine/audio/live/index.ts';

export interface RenderOptions {
  /** Default: the length of the sound, 3 s for endless ones. */
  seconds?: number;
  variant?: number;
  params?: Record<string, number>;
  /** Parameter changes: `[seconds, name, value]`; name `stop` ends the sound, `rate` sets the Doppler rate. */
  score?: ReadonlyArray<readonly [number, string, number]>;
  sampleRate?: number;
}

export async function renderSound(id: string, o: RenderOptions = {}): Promise<AudioBuffer> {
  const info = soundInfo(id), rate = o.sampleRate ?? 48000;
  const ctx = new OfflineAudioContext(2, Math.round((o.seconds ?? (info.seconds || 3)) * rate), rate);
  const make = live[id as SoundId];
  await prepare(ctx, id);
  const voice = make ? make(ctx, ctx.destination) : clipVoice(ctx, ctx.destination, await new Clips(ctx).load(id, o.variant ?? 0), info.loop, 1);
  for (const [name, value] of Object.entries(o.params ?? {})) voice.setParam?.(name, value);
  const moments = new Map<number, Array<readonly [number, string, number]>>();
  for (const step of o.score ?? []) moments.set(step[0], [...(moments.get(step[0]) ?? []), step]);
  for (const [at, steps] of moments) {
    void ctx.suspend(at).then(() => {
      for (const [, name, value] of steps) {
        if (name === 'stop') voice.stop(ctx.currentTime);
        else if (name === 'rate') voice.setRate?.(value);
        else voice.setParam?.(name, value);
      }
      void ctx.resume();
    });
  }
  return ctx.startRendering();
}

/** 16-bit WAV. */
export function toWav(b: AudioBuffer): ArrayBuffer {
  const channels = b.numberOfChannels, n = b.length * channels, out = new DataView(new ArrayBuffer(44 + n * 2));
  const text = (at: number, s: string): void => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  out.setUint32(4, 36 + n * 2, true);
  text(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, channels, true);
  out.setUint32(24, b.sampleRate, true);
  out.setUint32(28, b.sampleRate * channels * 2, true);
  out.setUint16(32, channels * 2, true);
  out.setUint16(34, 16, true);
  text(36, 'data');
  out.setUint32(40, n * 2, true);
  const data = Array.from({ length: channels }, (_, c) => b.getChannelData(c));
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i % channels]![Math.floor(i / channels)]!)) * 32767, true);
  return out.buffer;
}
