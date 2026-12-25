import type { GameContext, ModelData, Point3, Unsubscribe, Vec3 } from '@contracts';
import type { TrackScene } from '@contracts/ext/trains.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import type { Line } from '../line/line.ts';
import { near2, sceneOf, trackPoints, type Platform } from './stations.ts';

/** Metres around the player: platforms above ground, halls and tubes below. */
const ABOVE = 420, BELOW = 230, PIECE = 48;

interface Piece { state: 'building' | 'there'; off: Unsubscribe[]; wanted: boolean; solid: boolean }

/** Where the player is under the ground: a line and a place on it. */
export interface Below { line: Line; leg: number; u: number }

/** Builds platforms, station halls and tunnels around the player and takes them away again. */
export class Surroundings {
  readonly #ctx: GameContext;
  readonly #platforms: readonly Platform[];
  readonly #pieces = new Map<string, Piece>();
  #ground: readonly Platform[] = [];
  #sorted = { x: Infinity, z: Infinity };

  constructor(ctx: GameContext, platforms: readonly Platform[]) {
    this.#ctx = ctx;
    this.#platforms = platforms;
  }

  get count(): number {
    return this.#pieces.size;
  }

  /** A few times per second. */
  update(at: Readonly<Point3>, below: Below | null): void {
    if (near2(at, this.#sorted.x, this.#sorted.z) > 60 ** 2) {
      this.#sorted = { x: at.x, z: at.z };
      this.#ground = this.#platforms.filter((p) => !p.under && near2(at, p.position[0], p.position[2]) < (ABOVE + 90) ** 2);
    }
    for (const p of this.#pieces.values()) p.wanted = false;
    for (const p of this.#ground) if (near2(at, p.position[0], p.position[2]) < ABOVE ** 2) this.#platform(p);
    if (below) this.#under(at, below);
    for (const [key, p] of this.#pieces) if (!p.wanted && p.state === 'there') {
      for (const off of p.off) off();
      this.#pieces.delete(key);
    }
  }

  /** Resolves when the hall can be walked on. */
  async hall(p: Platform): Promise<void> {
    this.#platform(p);
    for (let i = 0; i < 400 && this.#pieces.get(p.id)?.state !== 'there'; i++) await new Promise((r) => setTimeout(r, 25));
  }

  #platform(p: Platform): void {
    if (this.#keep(p.id)) return;
    const s = sceneOf(p);
    if (s) this.#build(p.id, s.scene, s.origin);
  }

  #keep(key: string): boolean {
    const known = this.#pieces.get(key);
    if (known) known.wanted = true;
    return known !== undefined;
  }

  #under(at: Readonly<Point3>, { line, leg, u }: Below): void {
    const { circuit } = line, halls = this.#platforms.filter((p) => p.line === line && p.under && near2(at, p.position[0], p.position[2]) < (BELOW + circuit.half) ** 2);
    for (const p of halls) this.#platform(p);
    const g = circuit.legs[leg]!, reach = circuit.half + 6, own = halls.filter((p) => p.leg === leg);
    for (let k = Math.floor((u - BELOW) / PIECE); k * PIECE < u + BELOW; k++) {
      // Cut out what a hall covers.
      let from = Math.max(k * PIECE, g.u0 - 60), to = Math.min((k + 1) * PIECE, g.u1 + 60);
      const spans: Array<[number, number]> = [[from, to]];
      for (const h of own) for (let i = spans.length - 1; i >= 0; i--) {
        const [a, b] = spans[i]!;
        if (b <= h.u - reach || a >= h.u + reach) continue;
        spans.splice(i, 1);
        if (a < h.u - reach - 0.5) spans.push([a, h.u - reach]);
        if (b > h.u + reach + 0.5) spans.push([h.u + reach, b]);
      }
      for ([from, to] of spans) {
        const mid = Math.min(Math.max((from + to) / 2, g.u0), g.u1 - 0.1);
        if (to - from < 1 || !circuit.inTunnel(mid)) continue;
        const key = `${line.id}/${leg}/${k}/${from.toFixed(0)}`;
        if (this.#keep(key)) continue;
        const { origin, points } = trackPoints(line, leg, from, to), other = g.beside?.at(g.s0 + mid - g.u0) ?? Number.NaN, twin = Math.abs(other) < 5.4 && Math.abs(other) > 0.6 ? other : 0;
        this.#build(key, { kind: 'tunnel', points, side: 1, height: 0, width: 0, open: false, twin, name: '', line: '', towards: '', color: '#ffffff' }, origin);
      }
    }
  }

  #build(key: string, scene: TrackScene, origin: Vec3): void {
    const { services } = this.#ctx, jobs = services.tryGet('jobs'), piece: Piece = { state: 'building', off: [], wanted: true, solid: false };
    this.#pieces.set(key, piece);
    if (!jobs) return void (piece.state = 'there');
    jobs.run('trains/scene', scene, { priority: 1 }).then((data) => jobs.main(() => this.#show(key, piece, data, origin), { priority: 1 })).catch((error: unknown) => {
      piece.state = 'there';
      this.#ctx.log('trains').warn(`${key}:`, error);
    });
  }

  #show(key: string, piece: Piece, data: ModelData, origin: Vec3): void {
    const { services } = this.#ctx, models = services.tryGet('models'), render = services.tryGet('render'), physics = services.get('physics'), spots = services.tryGet('spots');
    if (models && render) {
      const m = models.instantiate(`trains/${key}`, data);
      m.root.position.set(...origin);
      render.scene.add(m.root);
      piece.off.push(() => {
        m.root.removeFromParent();
        m.dispose();
      });
    }
    piece.off.push(physics.addStatic(data.colliders, { position: origin, yaw: 0 }, key.includes('/') ? 'tunnel' : 'static'));
    const seats = data.anchors.filter((a) => a.name.startsWith('seat.')).map((a): WorldSpot => ({ kind: 'seat', position: [a.position[0] + origin[0], a.position[1] + origin[1], a.position[2] + origin[2]], yaw: a.yaw, tags: ['bench', 'transit-stop'] }));
    if (seats.length && spots) piece.off.push(spots.add(seats));
    piece.state = 'there';
  }

  dispose(): void {
    for (const p of this.#pieces.values()) for (const off of p.off) off();
    this.#pieces.clear();
  }
}
