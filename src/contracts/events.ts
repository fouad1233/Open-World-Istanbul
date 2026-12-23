/**
 * Every message on the event bus, `domain:verb`. Add your own by declaration merging in
 * `src/contracts/ext/<module>.ts`.
 */
import type { DamageInfo, EntityRef } from './entities.ts';
import type { DistrictManifest } from './content.ts';
import type { GameSettings } from './kernel.ts';
import type { LocalText, Vec3 } from './common.ts';
import type { PlayerMode } from './player.ts';
import type { TileKey, TileLevel } from './world.ts';
import type { Vehicle } from './vehicles.ts';
import type { WeatherId, QualityPreset } from './render.ts';

export interface GameEventMap {
  'kernel:ready': { modules: readonly string[] };
  'kernel:module-failed': { id: string; phase: string; error: unknown };
  'kernel:progress': { label: LocalText; ratio: number };
  'settings:changed': { key: keyof GameSettings; value: unknown };
  'game:paused': { paused: boolean };

  'world:tile': { key: TileKey; level: TileLevel };
  'world:district': { district: DistrictManifest; previous: DistrictManifest | null };
  'world:landmark': { id: string; near: boolean };

  'render:quality': { quality: QualityPreset };
  'render:resize': { width: number; height: number };
  'env:hour': { hour: number; day: number };
  'env:weather': { weather: WeatherId };

  'player:spawned': { position: Vec3 };
  'player:mode': { mode: PlayerMode; previous: PlayerMode };
  'player:damaged': { info: DamageInfo; health: number };
  'player:died': { info: DamageInfo };
  'player:respawned': { position: Vec3 };
  'player:footstep': { surface: string; position: Vec3; running: boolean };

  'vehicle:spawned': { vehicle: Vehicle };
  'vehicle:despawned': { vehicle: Vehicle };
  'vehicle:entered': { vehicle: Vehicle; who: EntityRef; seat: string };
  'vehicle:left': { vehicle: Vehicle; who: EntityRef };
  'vehicle:stolen': { vehicle: Vehicle; from: EntityRef | null };
  'vehicle:crash': { vehicle: Vehicle; other: EntityRef | null; impulse: number; point: Vec3 };
  'vehicle:exploded': { vehicle: Vehicle };

  'entity:damaged': { entity: EntityRef; info: DamageInfo };
  'entity:died': { entity: EntityRef; info: DamageInfo };

  'wanted:changed': { level: number; previous: number };
  'economy:changed': { money: number; delta: number; reason: string };
  'inventory:changed': { item: string; count: number };
  'item:used': { item: string };
  'cheat:used': { code: string; active: boolean };
  'mission:started': { id: string };
  'mission:ended': { id: string; result: 'done' | 'failed' | 'skipped' };
  'collectible:found': { kind: string; id: string; total: number; found: number };
  'interior:entered': { id: string };
  'interior:left': { id: string };
  'radio:changed': { station: string | null };

  /** Short line in the corner. */
  'ui:toast': { text: LocalText; icon?: string; seconds?: number };
  /** Instruction box at the top left, GTA style. */
  'ui:help': { text: LocalText; seconds?: number };
  /** Large text in the middle: district names, mission results. */
  'ui:title': { text: LocalText; subtitle?: LocalText; style?: 'district' | 'vehicle' | 'success' | 'failure'; seconds?: number };
  'ui:subtitle': { speaker?: string; text: LocalText; seconds?: number };
}
