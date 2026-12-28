/**
 * The news desk sits between the station player and the radio: whenever a new piece of quiet music starts,
 * it writes the next segment (news, traffic, weather, a caller) for the hour and weather of that moment.
 */
import { SeededRng } from '@core/math/rng.ts';
import type { RadioScene } from '@contracts/ext/radio-scene.ts';
import type { OnAir, StationVoice } from '@contracts/ext/radio.ts';
import { segment, SEGMENTS, type Segment } from './news.ts';

export class NewsDesk implements StationVoice {
  private readonly bed: StationVoice;
  private readonly scene: () => RadioScene | null;
  private readonly seed: number;
  private key = '';
  private page: Segment | null = null;
  private count: number;

  constructor(bed: StationVoice, scene: () => RadioScene | null, seed: number) {
    this.bed = bed;
    this.scene = scene;
    this.seed = seed;
    this.count = new SeededRng(`news-34:${seed}:first`).int(0, SEGMENTS.length - 1);
  }

  onAir(): OnAir | null {
    const item = this.bed.onAir?.() ?? null;
    // Station idents and links between the segments come from the programme as they are.
    if (!item || item.kind !== 'song') return item;
    const key = `${item.seconds}|${item.title}|${item.artist}`;
    if (key !== this.key) {
      this.key = key;
      const n = this.count++;
      this.page = segment(SEGMENTS[n % SEGMENTS.length]!, this.scene(), new SeededRng(`news-34:${this.seed}:${n}`), item.seconds);
    }
    return { ...item, ...this.page! };
  }

  nowPlaying(): { title: string; artist: string } {
    const now = this.onAir();
    return { title: now?.title ?? '', artist: now?.artist ?? '' };
  }

  ready(): boolean {
    return this.bed.ready?.() ?? true;
  }

  stop(): void {
    this.bed.stop();
  }
}
