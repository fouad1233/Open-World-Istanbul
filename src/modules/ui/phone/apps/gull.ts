import { drawGull } from '../gull/draw.ts';
import { GullSim } from '../gull/sim.ts';
import { ICONS } from '../icons.ts';
import { button, el, say, text, type AppMaker } from '../kit.ts';

export default ((kit) => ({
  id: 'gull', order: 16, color: '#d9693f', icon: ICONS.gull, title: text('Simit Kapan', 'Simit Snatcher'),
  open(host) {
    const { ui, ctx, store } = kit, canvas = el('canvas', 'pn-game'), score = el('b', 'pn-score ui-number', '0'), lives = el('span', 'pn-lives'), card = el('div', 'pn-game-card'), g = canvas.getContext('2d')!;
    let sim = new GullSim(ctx.rng('gull/0'), 1), climb = false, playing = false, last = performance.now(), frame = 0, round = 0;
    host.classList.add('pn-game-host');
    host.append(canvas, score, lives, card);
    const start = (): void => {
      card.hidden = playing = true;
      sim = new GullSim(ctx.rng(`gull/${++round}/${Math.floor(performance.now())}`), canvas.clientWidth / Math.max(1, canvas.clientHeight));
      climb = false;
    };
    const ready = (over: boolean): void => {
      playing = card.hidden = false;
      const best = store.gull ?? 0;
      card.replaceChildren(
        say(ui, 'h3', 'ui-name', over ? (sim.score >= best && sim.score > 0 ? text('Yeni rekor!', 'New record!') : text('Karnın doymadı', 'Still hungry')) : text('Simit Kapan', 'Simit Snatcher')),
        say(ui, 'p', '', over ? text(`${sim.score} puan · rekor ${best}`, `${sim.score} points · best ${best}`) : text('Basılı tut yüksel, bırak süzül. Simitleri kap, kargalardan kaç.', 'Hold to climb, let go to glide. Snatch the simits, dodge the crows.')),
        button(ui, 'main', over ? text('Bir daha', 'Again') : text('Uç bakalım', 'Take off'), start),
      );
    };
    const step = (now: number): void => {
      frame = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - last) / 1000), w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, devicePixelRatio || 1);
      last = now;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * k)) Object.assign(canvas, { width: Math.round(w * k), height: Math.round(h * k) });
      if (playing) {
        const met = sim.step(dt, climb), audio = ctx.services.tryGet('audio');
        if (met === 'simit' || met === 'tea') audio?.play('ui.pickup', { bus: 'ui', volume: 0.5, rate: 1 + Math.min(0.6, sim.combo * 0.05) });
        else if (met) audio?.play('ui.error', { bus: 'ui', volume: 0.6 });
        score.textContent = String(sim.score);
        lives.textContent = '●'.repeat(Math.max(0, sim.lives));
        if (sim.over) {
          store.gull = Math.max(store.gull ?? 0, sim.score);
          ready(true);
        }
      } else if (!sim.over) sim.time += dt;
      g.setTransform(k, 0, 0, k, 0, 0);
      drawGull(g, w, h, sim, climb);
    };
    const hold = (on: boolean) => (e: Event): void => {
      if (playing && e.cancelable) e.preventDefault();
      climb = on;
    };
    canvas.addEventListener('pointerdown', hold(true));
    canvas.addEventListener('pointerup', hold(false));
    canvas.addEventListener('pointercancel', hold(false));
    const key = (e: KeyboardEvent): void => {
      if (e.code === 'Space' && playing) hold(e.type === 'keydown')(e);
    };
    addEventListener('keydown', key, true);
    addEventListener('keyup', key, true);
    ready(false);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('keydown', key, true);
      removeEventListener('keyup', key, true);
      host.classList.remove('pn-game-host');
    };
  },
})) satisfies AppMaker;
