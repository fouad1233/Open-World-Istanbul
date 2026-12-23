/** The radio the player listens to: dial, static, tone control, volume. Sits on the music bus. */
import type { AudioService, SoundHandle } from '@contracts';
import type { OnAir } from '@contracts/ext/radio.ts';
import type { Broadcast } from './broadcast.ts';
import { StaticNoise } from './static-noise.ts';

/** Shortest time between two stations: the ear needs the static to believe in a dial. */
const SEEK = 0.32;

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

  /** Turns the music down while somebody speaks. */
  speechDuck(on: boolean): void {
    const { rig } = this;
    rig?.volume.gain.setTargetAtTime(on ? 0.42 : 1, rig.ctx.currentTime, on ? 0.12 : 0.4);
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
    if (!this.found && now - this.since > SEEK && this.broadcast.onAir(this.wanted)) {
      this.found = true;
      rig.hiss.settle(0.35);
      rig.music.gain.setTargetAtTime(1, now, 0.12);
      // A station that is not quite tuned in sounds thin, then opens up.
      rig.tone.frequency.cancelScheduledValues(now);
      rig.tone.frequency.setValueAtTime(1600, now);
      rig.tone.frequency.exponentialRampToValueAtTime(18000, now + 0.7);
    }
  }

  dispose(): void {
    if (this.rig) this.unplug(this.rig.ctx.currentTime);
    this.handle?.stop(0);
    this.rig?.hiss.dispose();
    this.rig?.volume.disconnect();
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
