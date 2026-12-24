import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { type Deck, MARTYRS_BRIDGE } from '@kit/bridges/index.ts';
import { GlowLines } from '@kit/bridges/glow-lines.ts';

const { span, top, sag, cables, tower } = MARTYRS_BRIDGE;
const HANGERS = Math.round(span / MARTYRS_BRIDGE.hangers!.step!), RADIUS = 0.035;

/** Height of the main cable over the main span; `t` 0 and 1 are the towers. */
export const cableHeight = (t: number): number => top - 4 * sag * t * (1 - t);

/**
 * Light strips on hangers, main cables and tower edges as the node `glow`, for `lightShow`: the landmark draws them as a mesh of its own,
 * because the model service merges all nodes of a model into one mesh whose material nobody may change.
 */
export function lightStrips(b: ModelBuilderApi, deck: Deck, first: number, foot: number): void {
  const lines = new GlowLines(), road = deck.at(first + span / 2)[1], color = MARTYRS_BRIDGE.glow![0]!;
  for (const k of [-1, 1] as const) {
    const cable = (s: number, down: number): Vec3 => { const p = deck.at(s, (k * cables) / 2); return [p[0], cableHeight((s - first) / span) - down, p[2]]; };
    for (let i = 1; i < HANGERS; i++) {
      const s = first + (span * i) / HANGERS, p = deck.at(s, k * (cables / 2 + 0.12), 0.6), q = cable(s, 0.5);
      if (q[1] - p[1] > 1.5) lines.add([p, q], color, RADIUS, [s, s], [p[1] - road, q[1] - road]);
    }
    const stations = Array.from({ length: 61 }, (_, i) => first + (span * i) / 60), path = stations.map((s) => cable(s, MARTYRS_BRIDGE.cableRadius! + 0.06));
    lines.add(path, color, RADIUS * 1.3, stations, path.map((p) => p[1] - road));
    for (const s of [first, first + span]) for (const z of [-1, 1]) {
      const at = (y: number, size: Vec2, spread: number): Vec3 => { const p = deck.at(s + (z * (size[1] - 1.1)) / 2, k * (spread + size[0] / 2 + 0.05)); return [p[0], foot + y, p[2]]; };
      const edge = [at(2, tower.foot, tower.spread[0]), at(top - foot - 1, tower.head, tower.spread[1])];
      lines.add(edge, color, RADIUS * 1.5, [s, s], edge.map((p) => p[1] - road));
    }
  }
  lines.flush(b);
}
