import type { BlipIcon, GameContext, Interactable, MissionDef, Point3, Unsubscribe } from '@contracts';
import '@contracts/ext/interaction.ts';
import type { Missions } from './missions.ts';
import { Places } from './run/places.ts';
import type { Mark, StageView } from './view/stage-view.ts';

const ICONS: Record<MissionDef['kind'], BlipIcon> = { tutorial: 'mission', story: 'mission', job: 'job', race: 'race', challenge: 'mission' };
const COLORS: Record<MissionDef['kind'], string> = { tutorial: '#ffcf4a', story: '#ffcf4a', job: '#63d67a', race: '#4ad7ff', challenge: '#ff8a4a' };
/** Metres from which the glow in the street is drawn. */
const VISIBLE = 220;

interface Point {
  def: MissionDef;
  position: Point3;
  mark: Mark | null;
  off: Unsubscribe[];
}

/** Where missions begin: a glow on the ground, a blip, a prompt. Hidden while a mission runs. */
export class StartPoints {
  readonly #ctx: GameContext;
  readonly #missions: Missions;
  readonly #view: StageView;
  readonly #places: Places;
  readonly #points = new Map<string, Point>();
  #next = 0;

  constructor(ctx: GameContext, missions: Missions, view: StageView) {
    this.#ctx = ctx;
    this.#missions = missions;
    this.#view = view;
    this.#places = new Places(ctx);
  }

  get count(): number {
    return this.#points.size;
  }

  tick(dt: number): void {
    if ((this.#next -= dt) > 0) return;
    this.#next = 0.5;
    const { all, active } = this.#missions, inside = !!this.#ctx.services.tryGet('interiors')?.current;
    for (const def of all.values()) {
      const wanted = !!def.start && !active && !inside && this.#missions.open(def), point = this.#points.get(def.id);
      if (wanted && !point) this.#open(def);
      else if (!wanted && point) this.#close(point);
    }
    const p = this.#ctx.services.tryGet('player')?.position;
    for (const point of this.#points.values()) if (p) this.#near(point, p);
  }

  #open(def: MissionDef): void {
    const { services } = this.#ctx, [x, y, z] = this.#places.point(def.start!.at), position = { x, y, z };
    const item: Interactable = { id: `mission-start-${def.id}`, position, radius: 2.6, priority: 5, modes: ['foot', 'vehicle'], prompt: def.start!.prompt, detail: def.about, enabled: () => !this.#missions.active, use: () => void this.#missions.start(def.id) };
    const point: Point = { def, position, mark: null, off: [] };
    const blip = services.tryGet('map')?.addBlip({ position, icon: ICONS[def.kind], color: COLORS[def.kind], label: def.name });
    if (blip) point.off.push(blip);
    const offer = services.tryGet('interaction')?.add(item);
    if (offer) point.off.push(offer);
    this.#points.set(def.id, point);
  }

  #near(point: Point, p: Point3): void {
    const near = Math.hypot(p.x - point.position.x, p.z - point.position.z) < VISIBLE;
    if (near) {
      point.mark ??= this.#view.mark(point.position, 'start', 1.3);
      // The ground is exact only when its tile has arrived.
      const [x, y, z] = this.#places.point(point.def.start!.at);
      Object.assign(point.position, { x, y, z });
      Object.assign(point.mark.position, { x, y, z });
    } else if (point.mark) {
      point.mark.remove();
      point.mark = null;
    }
  }

  #close(point: Point): void {
    for (const off of point.off) off();
    point.mark?.remove();
    this.#points.delete(point.def.id);
  }

  clear(): void {
    for (const p of [...this.#points.values()]) this.#close(p);
  }
}
