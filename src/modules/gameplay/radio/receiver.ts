/** The radio the player listens to: dial, static, tone control, volume. Sits on the music bus. */
import type { AudioService, SoundHandle } from '@contracts';
import type { OnAir } from '@contracts/ext/radio.ts';
import type { Broadcast } from './broadcast.ts';
import { StaticNoise } from './static-noise.ts';

/** Shortest time between two stations: the ear needs the static to believe in a dial. */
const SEEK = 0.32;
/** Seconds of silence after which the radio hisses. */
const STALLED = 0.4;

interface Rig {
  ctx: AudioContext;
  /** Station signal before the volume knob. */
  music: GainNode;
  tone: BiquadFilterNode;
  volume: GainNode;
  hiss: StaticNoise;
}

export class Receiver {
  private readonly audio: AudioService;
  private readonly broadcast: Broadcast;
  private rig: Rig | null = null;
  private handle: SoundHandle | null = null;
  private wanted: string | null = null;
  private playing: { id: string; node: AudioNode } | null = null;
  /** Context time since which the dial has been moving. */
  private since = 0;
  private found = false;
  /** Context time since which a found station has been silent; 0 = it plays. */
  private silent = 0;

  constructor(audio: AudioService, broadcast: Broadcast) {
    this.audio = audio;
    this.broadcast = broadcast;
  }

  /** `null` switches off. Works before the browser allows sound; the station then starts with the first click. */
  tune(id: string | null, up = true): void {
    if (id === this.wanted) return;
    this.wanted = id;
    this.found = false;
    const rig = this.power();
    if (!rig) return;
    const now = rig.ctx.currentTime;
    this.since = now;
    rig.music.gain.cancelScheduledValues(now);
    rig.music.gain.setTargetAtTime(0, now, 0.03);
    if (id) rig.hiss.sweep(up);
    else rig.hiss.settle(0.2);
  }

  /** What the player hears; null while the dial is moving. */
  get onAir(): OnAir | null {
    return this.playing && this.found ? this.broadcast.onAir(this.playing.id) : null;
  }

  update(): void {
    const rig = this.power();
    if (!rig) return;
    const now = rig.ctx.currentTime;
    if (this.playing && this.playing.id !== this.wanted && now - this.since > 0.12) this.unplug(now);
    if (!this.wanted) {
      if (!this.playing && this.handle && now - this.since > 1) {
        this.handle.stop(0.05);
        this.handle = null;
      }
      return;
    }
    if (!this.playing) {
      const node = this.broadcast.open(rig.ctx, this.wanted);
      node.connect(rig.music);
      this.playing = { id: this.wanted, node };
    }
    if (!this.found && now - this.since > SEEK && this.broadcast.onAir(this.wanted) && this.broadcast.ready(this.wanted)) {
      this.found = true;
      this.silent = 0;
      rig.hiss.settle(0.35);
      rig.music.gain.setTargetAtTime(1, now, 0.12);
      // A station that is not quite tuned in sounds thin, then opens up.
      rig.tone.frequency.cancelScheduledValues(now);
      rig.tone.frequency.setValueAtTime(1600, now);
      rig.tone.frequency.exponentialRampToValueAtTime(18000, now + 0.7);
    } else if (this.found) this.listen(rig, now, this.broadcast.ready(this.wanted));
  }

  dispose(): void {
    if (this.rig) this.unplug(this.rig.ctx.currentTime);
    this.handle?.stop(0);
    this.rig?.hiss.dispose();
    this.rig?.volume.disconnect();
  }

  /** The line is slow: a soft hiss says that the radio is on and the song on its way. */
  private listen(rig: Rig, now: number, ready: boolean): void {
    if (!ready) {
      if (!this.silent) this.silent = now;
      else if (this.silent > 0 && now - this.silent > STALLED) {
        this.silent = -1;
        rig.hiss.wait();
      }
    } else if (this.silent) {
      if (this.silent < 0) rig.hiss.settle(0.35);
      this.silent = 0;
    }
  }

  private unplug(now: number): void {
    if (!this.playing || !this.rig) return;
    this.playing.node.disconnect(this.rig.music);
    this.broadcast.close(this.playing.id, now);
    this.playing = null;
  }

  /** Builds the circuit once there is something to hear and connects it to the desk. */
  private power(): Rig | null {
    if (!this.wanted && !this.handle) return null;
    const ctx = this.audio.context;
    if (!ctx) return null;
    if (this.rig?.ctx !== ctx) {
      const volume = ctx.createGain();
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 18000;
      const music = ctx.createGain();
      music.gain.value = 0;
      music.connect(tone).connect(volume);
      this.rig = { ctx, music, tone, volume, hiss: new StaticNoise(ctx, volume) };
      if (this.wanted) this.rig.hiss.sweep(true);
      this.since = ctx.currentTime;
      this.audio.register('radio.receiver', (_ctx, output) => {
        volume.connect(output);
        // The desk may take the voice away and give it back; the circuit stays.
        return { stop: () => setTimeout(() => volume.disconnect(output), 200) };
      });
    }
    this.handle ??= this.audio.play('radio.receiver', { bus: 'music', loop: true });
    return this.rig;
  }
}
