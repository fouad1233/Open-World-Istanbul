import type { GameContext, GameModule } from '@contracts';
import './heat-test.css';
import { HeatTest } from './heat-test.ts';

let test: HeatTest | null = null;
/** `?play&heat=60`: a test of so many seconds starts by itself. */
let wanted = 0;
let covered: (() => boolean) | null = null;

export default {
  runsWhilePaused: true,
  init(ctx) {
    test = new HeatTest(ctx);
    ctx.services.provide('heatTest', test);
    covered = () => ctx.services.tryGet('loading')?.visible === true;
    wanted = Number(ctx.params.get('heat')) || 0;
  },
  start(ctx: GameContext) {
    ctx.debug.action('Render', 'heat test, one minute', () => void test?.start(60));
  },
  update(dt: number) {
    test?.update(dt);
    if (!wanted || covered?.()) return;
    void test?.start(wanted);
    wanted = 0;
  },
  dispose() {
    test?.dispose();
    test = covered = null;
  },
} satisfies GameModule;
