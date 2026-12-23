import { dishOf, type Stock } from './dishes.ts';
import { coldHob, heatWhileAway, type Hob } from './heat.ts';
import { drawTea, emptyTeapot, type Teapot } from './tea.ts';

/** Food on the table. */
export interface Served {
  dish: string;
  quality: number;
  servings: number;
}

/** Everything a home remembers. Lives in `InteriorRoom.state`, so it must stay plain JSON. */
export interface HomeState {
  version: 1;
  fridge: Stock;
  oven: Hob;
  pan: Hob;
  tea: Teapot;
  served: Served | null;
  /** 0..1 fill of the rubbish bag. */
  rubbish: number;
  dirtyPlates: number;
  /** Switch name -> on. */
  lamps: Record<string, boolean>;
  tv: number | null;
  /** Game clock (`GameClock.elapsed` summed over sessions) when the player left; -1 = is here. */
  leftAt: number;
}

export function newHome(stock: Readonly<Stock> = {}): HomeState {
  return {
    version: 1, fridge: { ...stock }, oven: coldHob(), pan: { ...coldHob(), set: 160 }, tea: emptyTeapot(),
    served: null, rubbish: 0.2, dirtyPlates: 0, lamps: {}, tv: null, leftAt: -1,
  };
}

/** Accepts anything a save may contain; missing or broken parts start fresh. */
export function readHome(state: Record<string, unknown>, stock: Readonly<Stock> = {}): HomeState {
  const fresh = newHome(stock), old = state as Partial<HomeState>;
  if (old.version !== 1) return Object.assign(state, fresh) as unknown as HomeState;
  for (const key of Object.keys(fresh) as Array<keyof HomeState>) {
    const want = fresh[key], have = old[key];
    if (have === undefined || (want !== null && typeof have !== typeof want)) (state as Record<string, unknown>)[key] = want;
    else if (want && have && typeof want === 'object' && key !== 'fridge' && key !== 'lamps') (state as Record<string, unknown>)[key] = { ...want, ...(have as object) };
  }
  if (old.oven && !dishOf(old.oven.dish)) old.oven.dish = null;
  if (old.pan && !dishOf(old.pan.dish)) old.pan.dish = null;
  if (old.served && !dishOf(old.served.dish)) old.served = null;
  return state as unknown as HomeState;
}

/** The oven does not wait for the player. */
export function catchUp(home: HomeState, now: number): void {
  if (home.leftAt < 0) return;
  const away = Math.max(0, now - home.leftAt);
  home.leftAt = -1;
  heatWhileAway(home.oven, dishOf(home.oven.dish), away);
  heatWhileAway(home.pan, dishOf(home.pan.dish), away);
  drawTea(home.tea, Math.min(away, 1200));
}

/** Kitchen work makes rubbish; returns true when the bag has just become full. */
export function addRubbish(home: HomeState, amount: number): boolean {
  const before = home.rubbish;
  home.rubbish = Math.min(1, before + amount);
  return before < 1 && home.rubbish >= 1;
}
