import type { ActivityFrame, ActivityNote } from '@contracts/ext/activities.ts';

const PERFECT = 0.075, GOOD = 0.16;
/** Seconds a note is visible before it has to be played. */
const AHEAD = 1.7;
export const LANE_COLORS = ['#ec6aa8', '#74b8ea', '#f3d06b', '#7bd389'];
const ARROWS = [Math.PI, Math.PI / 2, -Math.PI / 2, 0];

export interface Beat { at: number; lane: number; state: 'open' | 'hit' | 'missed' }

/** Judges presses against the notes of a song. No picture, no sound. */
export class Judge {
  readonly beats: Beat[];
  hits = 0;
  streak = 0;
  best = 0;
  score = 0;
  /** Of the last press or miss: 2 perfect, 1 good, 0 missed. */
  last = { quality: 1, at: -9 };

  constructor(notes: readonly ActivityNote[]) {
    this.beats = notes.filter((n) => n.lane !== undefined).map((n): Beat => ({ at: n.at, lane: n.lane!, state: 'open' })).sort((a, b) => a.at - b.at);
  }

  /** Quality of the press, 0 = nothing there. */
  press(lane: number, time: number): number {
    let nearest: Beat | null = null;
    for (const b of this.beats) {
      if (b.at > time + GOOD) break;
      if (b.state === 'open' && b.lane === lane && Math.abs(b.at - time) <= GOOD && (!nearest || Math.abs(b.at - time) < Math.abs(nearest.at - time))) nearest = b;
    }
    if (!nearest) {
      this.streak = 0;
      return 0;
    }
    const quality = Math.abs(nearest.at - time) <= PERFECT ? 2 : 1;
    nearest.state = 'hit';
    this.hits++;
    this.best = Math.max(this.best, ++this.streak);
    this.score += quality * 50 * (1 + Math.min(3, Math.floor(this.streak / 10)));
    this.last = { quality, at: time };
    return quality;
  }

  /** True when a note went by unplayed. */
  pass(time: number): boolean {
    let missed = false;
    for (const b of this.beats) {
      if (b.at > time - GOOD) break;
      if (b.state !== 'open') continue;
      b.state = 'missed';
      this.streak = 0;
      this.last = { quality: 0, at: time };
      missed = true;
    }
    return missed;
  }
}

/** Left edge and width of the four lanes on the picture. */
export function laneBox(f: ActivityFrame): { x: number; y: number; w: number; h: number; lane: number } {
  const lane = Math.min(92, f.free.w / 4.4, f.free.h / 5), w = lane * 4;
  // Beside the scene on wide screens, in the middle on phones.
  const x = f.w > f.h * 1.2 ? f.free.x + f.free.w - w - f.w * 0.03 : (f.w - w) / 2;
  return { x, y: f.free.y, w, h: f.free.h, lane };
}

export function paintRhythm(f: ActivityFrame, judge: Judge, time: number, pressed: readonly number[]): void {
  const { g } = f, box = laneBox(f), goal = box.y + box.h - box.lane * 0.65, speed = (goal - box.y) / AHEAD;
  f.plate(box.x - 8, box.y, box.w + 16, box.h, 'rgb(12 18 25 / .62)', 14);
  g.save();
  g.beginPath();
  g.rect(box.x - 8, box.y, box.w + 16, box.h);
  g.clip();
  const arrow = (lane: number, y: number, r: number, fill: string, line: string | null): void => {
    g.save();
    g.translate(box.x + (lane + 0.5) * box.lane, y);
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (line) {
      g.strokeStyle = line;
      g.lineWidth = 3;
      g.stroke();
    }
    g.rotate(ARROWS[lane]!);
    g.beginPath();
    g.moveTo(r * 0.5, 0);
    g.lineTo(-r * 0.2, -r * 0.46);
    g.lineTo(-r * 0.2, r * 0.46);
    g.fillStyle = line ?? '#1b0712';
    g.fill();
    g.restore();
  };
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgb(247 241 230 / .05)';
    if (i % 2) g.fillRect(box.x + i * box.lane, box.y, box.lane, box.h);
    const glow = Math.max(0, 1 - (time - pressed[i]!) * 5);
    arrow(i, goal, box.lane * (0.36 + 0.05 * glow), `rgb(247 241 230 / ${0.08 + glow * 0.4})`, LANE_COLORS[i]!);
  }
  for (const b of judge.beats) {
    if (b.state === 'hit' || b.at < time - 0.4) continue;
    if (b.at > time + AHEAD) break;
    g.globalAlpha = b.state === 'missed' ? 0.25 : 1;
    arrow(b.lane, goal - (b.at - time) * speed, box.lane * 0.33, LANE_COLORS[b.lane]!, null);
  }
  g.globalAlpha = 1;
  g.restore();
  const age = time - judge.last.at, middle = box.x + box.w / 2;
  if (age < 0.6) f.text([{ tr: 'Kaçtı', en: 'Missed' }, { tr: 'Güzel', en: 'Good' }, { tr: 'Tam üstüne!', en: 'Spot on!' }][judge.last.quality]!, middle, goal - box.lane * 1.1 - age * 24, { size: 26, weight: 800, color: ['#ff6a5c', '#f7f1e6', '#f3d06b'][judge.last.quality]! });
  f.text(String(judge.score), middle, box.y + 24, { size: 26, weight: 800 });
  if (judge.streak > 4) f.text(`× ${judge.streak}`, middle, box.y + 50, { size: 17, color: '#f3d06b' });
}
