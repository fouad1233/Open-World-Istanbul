import type { GameContext, GameModule, RadioStation, Unsubscribe } from '@contracts';
import { Broadcast } from './broadcast.ts';
import { hasRadio } from './choice.ts';
import { Presenter } from './presenter.ts';
import { Receiver } from './receiver.ts';
import { Speakers } from './speakers.ts';
import { Street, type Surroundings } from './street.ts';
import { Tuner } from './tuner.ts';

const files = import.meta.glob<RadioStation>('/src/content/radio/*/index.ts', { eager: true, import: 'default' });

let game: GameContext;
let broadcast: Broadcast;
let receiver: Receiver;
let tuner: Tuner;
let street: Street;
let presenter: Presenter;
let song = '';
let off: Unsubscribe[] = [];

export default {
  init(ctx) {
    game = ctx;
    const audio = ctx.services.get('audio');
    const stations = new Map(Object.values(files).map((s) => [s.id, s]));
    // Talk radio writes its bulletins for the hour and the sky of the game.
    for (const s of stations.values()) s.watchScene?.(() => { const env = ctx.services.tryGet('environment'); return env ? { hour: env.timeOfDay, weather: env.weather } : null; });
    // Every visit gets other songs; within one visit all radios agree.
    broadcast = new Broadcast(stations, Date.now() % 1e9);
    receiver = new Receiver(audio, broadcast);
    const speakers = new Speakers(audio, broadcast);
    tuner = new Tuner(ctx, stations.values(), receiver, speakers);
    street = new Street(speakers);
    presenter = new Presenter(ctx, (on) => audio.speaking?.(on));
    ctx.services.provide('radio', tuner);

    const isPlayer = (who: { kind: string }): boolean => who.kind === 'player';
    off = [
      ctx.events.on('vehicle:entered', ({ vehicle, who }) => {
        if (isPlayer(who) && hasRadio(vehicle)) tuner.enter(vehicle.id);
      }),
      ctx.events.on('vehicle:left', ({ who }) => {
        if (isPlayer(who)) tuner.leave();
      }),
      ctx.events.on('vehicle:despawned', ({ vehicle }) => tuner.forget(vehicle.id)),
      ctx.events.on('game:paused', ({ paused }) => {
        if (paused) presenter.hush();
      }),
      ctx.debug.value('Radio', 'station', () => tuner.current ?? 'off'),
      ctx.debug.value('Radio', 'on air', () => {
        const now = receiver.onAir;
        return now ? `${now.kind} ${now.artist} – ${now.title} ${now.elapsed.toFixed(0)}/${now.seconds.toFixed(0)} s` : '–';
      }),
      ctx.debug.value('Radio', 'running / street', () => `${broadcast.running.length} / ${street.count}`),
      ctx.debug.action('Radio', 'next station', () => tuner.next()),
    ];
  },

  start() {
    // A station waits 2.5 s for its recorded notes and plays computed ones instead, which sound worse: they should lie in the cache by then.
    fetch(new URL(`${import.meta.env.BASE_URL}music/bank.bin`, document.baseURI), { priority: 'low' }).then((a) => a.arrayBuffer()).catch(() => {});
  },

  update(dt) {
    const input = game.services.tryGet('input');
    const vehicle = game.services.tryGet('player')?.vehicle;
    if (input && vehicle && hasRadio(vehicle)) {
      if (input.pressed('radio-next')) tuner.next(1);
      if (input.pressed('radio-prev')) tuner.next(-1);
    }
    receiver.update();
    street.update(dt, look);
    broadcast.update(game.services.get('audio').context?.currentTime ?? 0);

    const id = tuner.current;
    const station = tuner.stations.find((s) => s.id === id);
    if (!id || !station) {
      if (song) presenter.hush();
      song = '';
      return;
    }
    const now = receiver.onAir;
    presenter.update(id, station.dj, now, dt);
    const key = now ? `${id}|${now.kind}|${now.title}|${now.artist}` : '';
    if (now && key !== song) {
      song = key;
      game.events.emit('radio:song', { station: id, title: now.title, artist: now.artist });
    }
  },

  dispose() {
    for (const f of off) f();
    presenter.hush();
    street.clear();
    receiver.dispose();
    broadcast.dispose();
  },
} satisfies GameModule;

function look(): Surroundings | null {
  const { services } = game;
  const player = services.tryGet('player');
  if (!player || !services.get('audio').context) return null;
  const world = services.tryGet('world');
  return {
    ear: player.position,
    own: player.vehicle,
    vehicles: services.tryGet('vehicles')?.all ?? [],
    pois: (x, z, r, types) => world?.poisNear(x, z, r, types) ?? [],
    ground: (x, z) => world?.groundHeight(x, z) ?? player.position.y,
    hour: services.tryGet('environment')?.timeOfDay ?? 12,
    indoors: !!services.tryGet('interiors')?.current,
    stations: tuner.ids,
    memory: (id) => tuner.remembered(id),
  };
}
