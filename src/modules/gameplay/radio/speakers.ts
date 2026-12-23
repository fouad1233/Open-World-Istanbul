/** Radios of other people: passing cars and open shop doors. Heard in space, through the sheet metal or the doorway. */
import type { AudioService, Point3, SoundHandle } from '@contracts';
import type { RadioSpeaker } from '@contracts/ext/radio.ts';
import { MOST_STATIONS, type Broadcast } from './broadcast.ts';

export type SpeakerKind = 'car' | 'shop' | 'open';

interface Box {
  /** `[type, Hz, Q, dB]` from the signal to the street. */
  filters: ReadonlyArray<readonly [BiquadFilterType, number, number, number]>;
  gain: number;
  /** Metres to half volume. */
  ref: number;
}

const BOXES: Record<SpeakerKind, Box> = {
  // Doors and glass hold back everything but the bass drum, the sheet metal hums along.
  car: { filters: [['lowpass', 420, 0.8, 0], ['peaking', 95, 1.4, 7]], gain: 0.5, ref: 3.5 },
  shop: { filters: [['highpass', 230, 0.8, 0], ['lowpass', 4200, 0.7, 0], ['peaking', 1500, 1, 4]], gain: 0.28, ref: 2.5 },
  open: { filters: [['highpass', 70, 0.7, 0], ['lowpass', 11000, 0.7, 0]], gain: 0.6, ref: 6 },
};

export class Speakers {
  private readonly audio: AudioService;
  private readonly broadcast: Broadcast;
  private readonly registered = new Set<string>();

  constructor(audio: AudioService, broadcast: Broadcast) {
    this.audio = audio;
    this.broadcast = broadcast;
  }

  /** The station somebody else hears; a new one only while few are running. */
  affordable(station: string): string {
    const { running } = this.broadcast;
    return running.includes(station) || running.length < MOST_STATIONS ? station : running[0]!;
  }

  play(station: string, at: Point3, kind: SpeakerKind): RadioSpeaker {
    const box = BOXES[kind];
    const id = `radio.${kind}.${station}`;
    if (!this.registered.has(id)) {
      this.registered.add(id);
      this.audio.register(id, (ctx, output) => this.circuit(ctx, output, station, box));
    }
    // The ambience bus belongs to the world: distance, echo of the street and the pause menu act on it.
    const handle: SoundHandle = this.audio.play(id, { position: at, bus: 'ambience', loop: true, refDistance: box.ref });
    return { setPosition: (p) => handle.setPosition(p), setVolume: (v) => handle.setVolume(v), stop: () => handle.stop(0.6) };
  }

  /** Runs whenever the desk gives this sound a voice; without a voice the station is not needed either. */
  private circuit(ctx: AudioContext, output: AudioNode, station: string, box: Box): { stop(when: number): void } {
    const signal = this.broadcast.open(ctx, station);
    const gain = ctx.createGain();
    gain.gain.value = box.gain;
    let last: AudioNode = gain;
    signal.connect(gain);
    for (const [type, hz, q, db] of box.filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      f.gain.value = db;
      last = last.connect(f);
    }
    last.connect(output);
    return {
      stop: (when) => {
        setTimeout(() => {
          signal.disconnect(gain);
          last.disconnect();
          this.broadcast.close(station, ctx.currentTime);
        }, Math.max(0, (when - ctx.currentTime) * 1000) + 100);
      },
    };
  }
}
