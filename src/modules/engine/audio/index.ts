import type { GameContext, GameModule, Unsubscribe } from '@contracts';
import { SOUND_IDS } from './catalogue.ts';
import { Listener } from './wiring/listener.ts';
import { Stage } from './mix/stage.ts';
import { listen } from './wiring/game-events.ts';
import { isClosedCar, Surroundings } from './wiring/surroundings.ts';
import { VehicleVoices } from './wiring/vehicle-voices.ts';
import { WeatherVoices } from './wiring/weather-voices.ts';

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

let game: GameContext;
let stage: Stage;
let listener: Listener;
let surroundings: Surroundings;
let vehicles: VehicleVoices;
let weather: WeatherVoices;
let off: Unsubscribe[] = [];

const unlock = (): void => stage.unlock();
const visibility = (): void => stage.sleep(document.hidden);
/** Fingers first, also with a pen in the case: half the voices, no echo, louder. */
const isPhone = (): boolean => matchMedia('(pointer: coarse)').matches;

export default {
  /** The menu has sounds too; the world is silenced by the mixing desk. */
  runsWhilePaused: true,

  init(ctx) {
    game = ctx;
    stage = new Stage(ctx.log('audio'), ctx.services.tryGet('jobs'), isPhone());
    listener = new Listener(stage.ear);
    surroundings = new Surroundings();
    vehicles = new VehicleVoices(stage, (id) => stage.fetch(id));
    weather = new WeatherVoices(stage);
    ctx.services.provide('audio', stage);

    const volumes = (): void => {
      stage.setting('master', ctx.settings.get('masterVolume'));
      stage.setting('music', ctx.settings.get('musicVolume'));
      stage.setting('sfx', ctx.settings.get('sfxVolume'));
      stage.setting('city', ctx.settings.get('cityVolume') ?? 0.7);
    };
    volumes();
    for (const g of GESTURES) addEventListener(g, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', visibility);
    off = [
      ctx.events.on('settings:changed', volumes),
      ctx.events.on('game:paused', ({ paused }) => stage.pause(paused)),
      ctx.events.on('vehicle:despawned', ({ vehicle }) => vehicles.drop(vehicle)),
      listen(ctx, stage, stage.ear),
      ctx.debug.value('Audio', 'voices / most / sounds', () => `${stage.stats.voices} / ${stage.stats.most} / ${stage.stats.sounds}`),
      ctx.debug.value('Audio', 'breaks in the sound', () => stage.stats.breaks),
      ctx.debug.value('Audio', 'loudest', () => stage.loudest(6)),
      ctx.debug.value('Audio', 'space', () => `${stage.stats.space}${surroundings.underWater ? ', under water' : ''}`),
      ctx.debug.value('Audio', 'stored sounds (MB)', () => stage.stats.megabytes.toFixed(1)),
      ctx.debug.action('Audio', 'play a random sound', () => {
        const sound = stage.play(SOUND_IDS[Math.floor(Math.random() * SOUND_IDS.length)]!);
        setTimeout(() => sound.stop(0.3), 4000);
      }),
    ];
  },

  start() {
    stage.prepare();
  },

  lateUpdate(dt) {
    if (!stage.context) return;
    if (!game.time.paused) follow(dt);
    stage.update(dt);
  },

  dispose() {
    for (const g of GESTURES) removeEventListener(g, unlock, { capture: true });
    document.removeEventListener('visibilitychange', visibility);
    for (const f of off) f();
    vehicles.dispose();
    weather.dispose();
    stage.dispose();
  },
} satisfies GameModule;

/** Moves the ears and everything that makes noise by itself. */
function follow(dt: number): void {
  const get = game.services, player = get.tryGet('player'), world = get.tryGet('world'), environment = get.tryGet('environment');
  const around = { world, player, environment, roads: get.tryGet('roads'), water: get.tryGet('water'), interiors: get.tryGet('interiors'), camera: get.tryGet('camera') };
  if (!listener.update(dt, get.tryGet('render')?.camera, player)) return;
  const ear = stage.ear, indoors = !!around.interiors?.current;
  surroundings.update(ear, around);
  stage.setSpace(surroundings.space);
  stage.underWater(surroundings.underWater);
  stage.muffle = surroundings.muffle(dt, around, stage.radio);
  const own = player?.vehicle ?? null;
  vehicles.update(dt, get.tryGet('vehicles')?.all ?? [], ear, { world, environment, own, closed: isClosedCar(own) });
  const roof = isClosedCar(own);
  weather.update(dt, environment, { roof, indoors, underWater: surroundings.underWater, height: world ? ear.y - world.groundHeight(ear.x, ear.z) : 2, shore: surroundings.shore });
}
