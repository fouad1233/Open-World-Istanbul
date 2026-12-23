/** The double teapot: water boils below, tea draws above. Plain data for the save. */
export interface Teapot {
  /** Glasses of tea left. */
  glasses: number;
  on: boolean;
  /** Water, °C. */
  temp: number;
  /** 0..1 how far the tea has drawn; past 1.8 it is bitter. */
  drawn: number;
  /** The leaves have met the boiling water. */
  steeped: boolean;
}

export type TeaStage = 'empty' | 'cold' | 'heating' | 'drawing' | 'ready' | 'bitter';

export const GLASSES = 8;
const BOILS_IN = 24, DRAWS_IN = 26, COOLS = 240;
/** One glass boils away in this many seconds once the tea is ready. */
const BOILS_AWAY = 75;

export const emptyTeapot = (): Teapot => ({ glasses: 0, on: false, temp: 21, drawn: 0, steeped: false });

export function fillTeapot(t: Teapot): void {
  Object.assign(t, { glasses: GLASSES, temp: 16, drawn: 0, steeped: false, on: true });
}

/** Returns what just happened, so that the room can make the right noise. */
export function drawTea(t: Teapot, dt: number): 'boils' | 'ready' | 'dry' | null {
  let event: 'boils' | 'ready' | 'dry' | null = null;
  for (let left = dt; left > 0; left -= 0.5) {
    const step = Math.min(left, 0.5);
    if (t.on && t.glasses > 0) t.temp = Math.min(100, t.temp + (84 / BOILS_IN) * step);
    else t.temp += (21 - t.temp) * (1 - Math.exp(-step / COOLS));
    if (!t.glasses) continue;
    if (!t.steeped && t.temp >= 100) {
      t.steeped = true;
      event = 'boils';
    }
    if (!t.steeped) continue;
    const before = t.drawn;
    // Off the flame it draws on slowly.
    t.drawn = Math.min(3, t.drawn + step / (t.on ? DRAWS_IN : DRAWS_IN * 5));
    if (before < 1 && t.drawn >= 1) event = 'ready';
    if (t.on && t.drawn >= 1) t.glasses = Math.max(0, t.glasses - step / BOILS_AWAY);
    if (t.glasses === 0) {
      t.on = false;
      event = 'dry';
    }
  }
  return event;
}

export function teaStage(t: Teapot): TeaStage {
  if (t.glasses < 0.5) return 'empty';
  if (!t.steeped) return t.on ? 'heating' : 'cold';
  return t.drawn < 1 ? 'drawing' : t.drawn > 1.8 ? 'bitter' : 'ready';
}

/** False when there is nothing to pour. */
export function pourGlass(t: Teapot): boolean {
  if (t.glasses < 0.5 || !t.steeped) return false;
  t.glasses = Math.max(0, t.glasses - 1);
  if (t.glasses < 0.5) Object.assign(t, emptyTeapot());
  return true;
}
