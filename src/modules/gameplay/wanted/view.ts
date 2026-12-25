import type { Blip, GameContext, UiService, Unsubscribe } from '@contracts';
import type { PolicePhase } from '@contracts/ext/wanted.ts';
import '@contracts/ext/ui.ts';
import type { Scene, Unit } from './scene.ts';
import './wanted.css';

/** What the player sees of all this: a line under the stars, blips, the circle of the search. */
export class View {
  readonly #ctx: GameContext;
  readonly #root = document.createElement('div');
  readonly #text = document.createElement('span');
  readonly #bar = document.createElement('i');
  readonly #ui: UiService;
  readonly #off: Unsubscribe;
  readonly #blips = new Map<Unit, Unsubscribe>();
  readonly #area: Blip & { radius: number; position: { x: number; y: number; z: number } } = { position: { x: 0, y: 0, z: 0 }, radius: 0, icon: 'police', color: '#c8372d', sticky: true, show: 'both', label: { tr: 'Arama bölgesi', en: 'Search area' } };
  #areaOff: Unsubscribe | null = null;
  #said = '';

  constructor(ctx: GameContext, ui: UiService) {
    this.#ctx = ctx;
    this.#ui = ui;
    this.#root.className = 'wanted-line ui-bare';
    this.#root.append(this.#text, this.#bar);
    this.#root.hidden = true;
    this.#off = ui.dock('top-right', this.#root, 12);
  }

  update(s: Scene, units: Iterable<Unit>, arrest: number): void {
    const { file } = s, grabbed = arrest > 0.02;
    this.#say(grabbed ? 'grab' : file.phase === 'search' ? (file.known ? 'search' : 'disguise') : '');
    if (this.#said) this.#bar.style.setProperty('--part', (grabbed ? Math.min(1, arrest) : 1 - file.escape).toFixed(3));
    const map = this.#ctx.services.tryGet('map');
    if (!map) return;
    const here = new Set(file.level ? units : []);
    for (const [u, off] of this.#blips) {
      if (here.has(u) && !u.done) continue;
      off();
      this.#blips.delete(u);
    }
    let n = 0;
    for (const u of here) if (!u.done && !this.#blips.has(u)) this.#blips.set(u, map.addBlip({ position: u.position, icon: 'police', color: n++ % 2 ? '#d8362c' : '#2456d8', show: 'radar' }));
    if (file.phase === 'search') {
      Object.assign(this.#area.position, { x: file.last.x, y: s.player.position.y, z: file.last.z });
      this.#area.radius = file.radius;
      this.#areaOff ??= map.addBlip(this.#area);
    } else if (this.#areaOff) {
      this.#areaOff();
      this.#areaOff = null;
    }
  }

  #say(what: '' | 'search' | 'disguise' | 'grab'): void {
    if (what === this.#said) return;
    this.#said = what;
    this.#root.hidden = !what;
    this.#root.dataset.what = what;
    const text = { search: { tr: 'İzini kaybettiler, saklan', en: 'They lost you, hide' }, disguise: { tr: 'Seni tanıyamıyorlar', en: 'They do not recognise you' }, grab: { tr: 'Yakalanıyorsun, koş!', en: 'They have got you, run!' } };
    if (what) this.#ui.write(this.#text, text[what]);
  }

  /** The stars belong to the HUD; they blink through an attribute of the page. */
  phase(phase: PolicePhase): void {
    document.documentElement.toggleAttribute('data-police-search', phase === 'search');
  }

  dispose(): void {
    this.phase('clean');
    this.#off();
    this.#areaOff?.();
    for (const off of this.#blips.values()) off();
  }
}
