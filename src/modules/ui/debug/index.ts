import type { GameContext, GameModule, Unsubscribe } from '@contracts';
import { PACE } from '@contracts/ext/pace.ts';
import './debug.css';
import { el, ItemList, kernel, LogList, ModuleTable } from './sections.ts';
import { TeleportBox } from './teleport.ts';

const REFRESH = 0.2;

/** The F3 panel. Closed it costs one key check per frame. English only: it is a tool, not part of the game. */
class DebugPanel {
  readonly #ctx: GameContext;
  readonly #root = el('aside', 'dbg ui-hit');
  readonly #fps = el('output', 'dbg-fps');
  readonly #items: ItemList;
  readonly #modules = new ModuleTable();
  readonly #log = new LogList();
  readonly #teleport: TeleportBox;
  readonly #off: Unsubscribe[] = [];
  #open = false;
  #age = 0;
  #frames = 0;
  #since = performance.now();
  #slowest = 0;
  #last = performance.now();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#items = new ItemList(ctx);
    this.#teleport = new TeleportBox(ctx);
    const filter = el('input');
    Object.assign(filter, { type: 'search', placeholder: 'Filter: water, traffic, fps...', spellcheck: false });
    filter.addEventListener('input', () => (this.#items.filter = filter.value));
    const close = el('button', '', '×');
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.toggle());
    const section = (name: string, content: HTMLElement, open = true): HTMLElement => {
      const d = el('details', 'dbg-section', el('summary', '', name), content);
      d.open = open;
      return d;
    };
    this.#root.append(el('div', 'dbg-row dbg-head', filter, close), section('Teleport', this.#teleport.root), section('Modules', this.#modules.root), section('Warnings and errors', this.#log.root, false), this.#items.root);
    // Typing here must not drive the car or start a cheat.
    for (const type of ['keydown', 'keyup', 'keypress'] as const) this.#root.addEventListener(type, (e) => e.key !== 'F3' && e.stopPropagation());
    this.#root.hidden = this.#fps.hidden = true;
    const ui = ctx.services.get('ui');
    this.#off.push(ui.mount('debug', this.#root), ui.mount('debug', this.#fps));

    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'F3') return;
      e.preventDefault(); // the browser would open its search
      if (!ctx.services.tryGet('input')) this.toggle();
    };
    window.addEventListener('keydown', key);
    this.#off.push(() => window.removeEventListener('keydown', key));
    const showFps = (): void => void (this.#fps.hidden = !ctx.settings.get('showFps'));
    showFps();
    this.#off.push(ctx.events.on('settings:changed', ({ key: k }) => k === 'showFps' && showFps()));
    if (ctx.params.has('debug')) this.toggle();
  }

  toggle(): void {
    this.#open = !this.#open;
    this.#root.hidden = !this.#open;
    if (this.#open) {
      this.#ctx.services.tryGet('input')?.releasePointerLock();
      this.#refresh();
    }
  }

  #refresh(): void {
    this.#items.refresh();
    this.#modules.refresh();
    this.#log.refresh();
    this.#teleport.refresh();
  }

  update(dt: number): void {
    if (this.#ctx.services.tryGet('input')?.pressed('debug')) this.toggle();
    if (!this.#fps.hidden) this.#countFrame();
    if (!this.#open || (this.#age += dt) < REFRESH) return;
    this.#age = 0;
    this.#refresh();
  }

  /** Average and worst frame of half a second. */
  #countFrame(): void {
    const now = performance.now();
    this.#frames++;
    this.#slowest = Math.max(this.#slowest, now - this.#last);
    this.#last = now;
    const time = now - this.#since;
    if (time < 500) return;
    const r = this.#ctx.services.tryGet('render'), all = [...(kernel()?.reports?.values() ?? [])].reduce((sum, m) => sum + m.frameMs, 0), pictures = Math.round((this.#frames * 1000) / time), n = (v: number): string => v.toFixed(1);
    // What somebody can photograph and send who has no F3 key: load of processor and card, size of the scene and of the picture, amount of work.
    this.#fps.textContent = `${pictures} fps, ${this.#ctx.services.get('ui').t({ tr: 'hedef', en: 'target' })} ${Math.round(PACE.target)} · ${this.#slowest.toFixed(0)} ms${r ? ` · CPU ${n(all)} · GPU ${n(r.stats.gpuMs)} · ${r.quality.level} ${r.sceneSize?.join('×') ?? ''} → ${r.renderer.domElement.width}×${r.renderer.domElement.height} · ${r.stats.drawCalls} · ${n(r.stats.triangles / 1e6)} M · ${r.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'}` : ''}`;
    this.#frames = this.#slowest = 0;
    this.#since = now;
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}

let panel: DebugPanel | null = null;

export default {
  runsWhilePaused: true,
  start(ctx) {
    panel = new DebugPanel(ctx);
  },
  update: (dt) => panel?.update(dt),
  dispose() {
    panel?.dispose();
    panel = null;
  },
} satisfies GameModule;
