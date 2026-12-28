import type { AudioService, GameContext, GameModule, Point3, SoundHandle, Unsubscribe } from '@contracts';
import { ADHAN_ID, ADHAN_SECONDS, adhanDue } from './adhan.ts';
import { Mixer } from './mixer.ts';
import { RULES } from './rules.ts';
import { Sense } from './sense.ts';
import { registerSounds } from './sounds/register.ts';

interface Placed { handle: SoundHandle; offset: Point3; world: Point3 }

let ctx: GameContext;
let sense: Sense;
let mixer: Mixer | null = null;
let audio: AudioService;
let offs: Unsubscribe[] = [];
let alive = false;
let since = Infinity;
let hour = -1;
let praying = 0;
let cost = 0;
/** Gain of all beds, and of all single calls: with them a busy square comes to -30 LUFS, see the README of the `audio` module. */
const BEDS = 1.48, CALLS = 1.3;
/** Voices that keep their direction while the listener walks. */
const placed = new Set<Placed>();

function follow(p: Placed): void {
  const ears = sense.ears;
  p.world.x = ears.x + p.offset.x;
  p.world.y = ears.y + p.offset.y;
  p.world.z = ears.z + p.offset.z;
  p.handle.setPosition(p.world);
}

export default {
  init(context) {
    ctx = context;
    sense = new Sense(ctx);
  },

  start() {
    audio = ctx.services.get('audio');
    alive = true;
    void registerSounds(audio, ctx.services.get('jobs'), () => alive).catch((error: unknown) => ctx.log('ambience').warn('a sound could not be baked', error));
    const rng = ctx.rng('ambience'), random = (): number => rng.next();
    const desk = new Mixer(RULES, {
      start(id, source, volume, loop) {
        if (!audio.has(id)) return null;
        const offset = sense.where(source, random), ears = sense.ears;
        const world = offset && { x: ears.x + offset.x, y: ears.y + offset.y, z: ears.z + offset.z };
        const handle = audio.play(id, { bus: 'ambience', volume: volume * (loop ? BEDS : CALLS), loop, position: world, refDistance: offset ? Math.max(10, Math.hypot(offset.x, offset.z)) : undefined, rate: loop ? 1 : 0.94 + random() * 0.12 });
        const entry = offset && world && loop ? { handle, offset, world } : null;
        if (entry) placed.add(entry);
        return { setVolume: (v) => handle.setVolume(v * (loop ? BEDS : CALLS)), stop: (fade) => { if (entry) placed.delete(entry); handle.stop(fade); } };
      },
    }, random);
    mixer = desk;
    offs = [
      ctx.debug.value('ambience', 'voices', () => desk.voices),
      ctx.debug.value('ambience', 'heard', () => desk.playing().slice(0, 6).map((v) => `${v.id.replace(/^(ambience|animal|people)\./, '')} ${v.level.toFixed(1)}`).join(', ')),
      ctx.debug.value('ambience', 'sense ms', () => cost.toFixed(2)),
    ];
  },

  update(dt) {
    if (!mixer) return;
    since += dt;
    if (since > 0.5) {
      since = 0;
      const from = performance.now();
      sense.look();
      cost = performance.now() - from;
    }
    for (const p of placed) follow(p);
    const now = ctx.services.tryGet('environment')?.timeOfDay ?? 12;
    praying = Math.max(0, praying - dt);
    if (hour >= 0 && adhanDue(hour, now) && audio.has(ADHAN_ID)) {
      const offset = sense.where('mosque', () => 0), ears = sense.ears;
      audio.play(ADHAN_ID, { bus: 'ambience', loop: false, position: offset && { x: ears.x + offset.x, y: ears.y + 25, z: ears.z + offset.z }, refDistance: 120 });
      praying = ADHAN_SECONDS;
    }
    hour = now;
    mixer.hush = praying > 0 ? 0.75 : 0;
    mixer.update(dt, sense.place);
  },

  dispose() {
    alive = false;
    mixer?.dispose();
    mixer = null;
    placed.clear();
    for (const off of offs) off();
    offs = [];
  },
} satisfies GameModule;
