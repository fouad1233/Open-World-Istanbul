/**
 * Names of all services: `ctx.services.get('physics')`. Add your own by declaration merging in
 * `src/contracts/ext/<module>.ts`.
 */
import type { AudioService, RadioService } from './audio.ts';
import type { CharacterService, NpcService } from './characters.ts';
import type { EntityService } from './entities.ts';
import type { CheatService, CombatService, EconomyService, InteractionService, InteriorService, InventoryService, MissionService, SaveService, WantedService } from './life.ts';
import type { JobService } from './jobs.ts';
import type { PhysicsService } from './physics.ts';
import type { CameraService, InputService, PlayerService } from './player.ts';
import type { EnvironmentService, LightService, ModelService, RenderService, VfxService, WaterService } from './render.ts';
import type { MapService, UiService } from './ui.ts';
import type { VehicleService } from './vehicles.ts';
import type { RailService, RoadGraphService, WorldService } from './world.ts';

export interface ServiceMap {
  jobs: JobService;
  render: RenderService;
  environment: EnvironmentService;
  water: WaterService;
  models: ModelService;
  lights: LightService;
  vfx: VfxService;
  world: WorldService;
  roads: RoadGraphService;
  rails: RailService;
  physics: PhysicsService;
  entities: EntityService;
  input: InputService;
  camera: CameraService;
  audio: AudioService;
  radio: RadioService;
  characters: CharacterService;
  npcs: NpcService;
  player: PlayerService;
  vehicles: VehicleService;
  interaction: InteractionService;
  inventory: InventoryService;
  economy: EconomyService;
  interiors: InteriorService;
  wanted: WantedService;
  combat: CombatService;
  cheats: CheatService;
  missions: MissionService;
  save: SaveService;
  ui: UiService;
  map: MapService;
}

export type ServiceName = keyof ServiceMap;
