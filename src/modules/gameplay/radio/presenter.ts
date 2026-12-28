/** Shows the presenter's lines as subtitles and lets the browser speak them if it has a Turkish voice. */
import type { GameContext, LocalText } from '@contracts';
import type { OnAir } from '@contracts/ext/radio.ts';

export class Presenter {
  private readonly ctx: GameContext;
  /** Called when a voice is really heard, and when it is silent again: a subtitle alone must not turn the music down. */
  private readonly duck: (on: boolean) => void;
  private item = '';
  private said = 0;
  /** Seconds after which a voice that never reported its end counts as silent. */
  private quietAt = 0;

  constructor(ctx: GameContext, duck: (on: boolean) => void) {
    this.ctx = ctx;
    this.duck = duck;
  }

  update(station: string, dj: LocalText, now: OnAir | null, dt: number): void {
    if (this.quietAt > 0 && this.quietAt - dt <= 0) this.silence();
    else this.quietAt -= dt;
    if (!now) return;
    const key = `${station}:${now.kind}:${now.seconds}:${now.title}:${now.lines[0]?.text.tr ?? ''}`;
    if (key !== this.item) {
      this.item = key;
      // Tuning in halfway through a sentence shows nothing.
      this.said = now.lines.filter((l) => l.at < now.elapsed - 1).length;
    }
    const line = now.lines[this.said];
    if (!line || now.elapsed < line.at) return;
    this.said++;
    const seconds = Math.min(9, Math.max(3, line.text.tr.length / 14));
    this.ctx.events.emit('ui:subtitle', { speaker: this.ctx.settings.get('language') === 'en' ? dj.en : dj.tr, text: line.text, seconds });
    this.speak(line.text.tr, seconds);
  }

  hush(): void {
    this.item = '';
    this.silence();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  private silence(): void {
    if (this.quietAt > 0) this.duck(false);
    this.quietAt = 0;
  }

  /** The station is Turkish whatever the language of the menus; the subtitle translates. */
  private speak(text: string, seconds: number): void {
    if (typeof speechSynthesis === 'undefined' || this.ctx.settings.get('radioVoice') === false) return;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('tr') && v.localService);
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(text.replace('nokta', ' nokta '));
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 1.05;
    u.volume = Math.min(1, this.ctx.settings.get('masterVolume') * this.ctx.settings.get('musicVolume') * 1.6);
    u.onstart = () => {
      this.duck(true);
      this.quietAt = seconds * 2;
    };
    u.onend = u.onerror = () => this.silence();
    // A line that still waits behind another would come too late for its subtitle.
    if (speechSynthesis.pending) speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
}
