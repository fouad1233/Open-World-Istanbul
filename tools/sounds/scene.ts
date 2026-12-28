/**
 * The drive that proves the mix: get in, start, idle, through the gears to 90 km/h, cruise, brake hard, horn, stop, get out.
 * It runs the real stage and the real vehicle voices of the audio module in an `OfflineAudioContext`; `drive.mjs` calls it in a browser.
 */
import type { Vehicle } from '@contracts';
import { Cabin } from '@modules/engine/audio/mix/cabin.ts';
import { Stage } from '@modules/engine/audio/mix/stage.ts';
import { VehicleVoices } from '@modules/engine/audio/wiring/vehicle-voices.ts';
import { toWav } from '../../dev/audio-render.ts';

/** What happens when, in seconds. The meter looks at these windows. */
export const PARTS = { idle: [4, 14], full: [14.5, 24], cruise: [26, 36], brake: [36, 39], horn: [41, 42], end: [44, 46] } as const;
const STEP = 1 / 30, TOP = 25, GEARS = [3.6, 2.1, 1.4, 1.05, 0.82], WHEEL = 0.31, FINAL = 4.1;

export interface Drive { engine: string; class?: string; kind?: string; redline?: number; idle?: number; /** The windows are up. */ cabin?: boolean; /** Play this sound every so many seconds instead. */ play?: string; every?: number; /** Hold one state for this many seconds instead of the whole drive. */ hold?: { seconds: number; speed: number; rpm: number; load: number; horn?: boolean; skid?: number } }

/** An `OfflineAudioContext` that tells the stage it is running. */
class Offline extends OfflineAudioContext {
  constructor() {
    super(2, Math.round(Offline.seconds * 48000), 48000);
    Offline.last = this;
  }
  static seconds = 46;
  static last: Offline;
  override get state(): AudioContextState {
    return 'running';
  }
  override resume(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    return Promise.resolve();
  }
}

export async function render(o: Drive): Promise<string> {
  const real = globalThis.AudioContext, hold = o.hold;
  Offline.seconds = hold?.seconds ?? 46;
  globalThis.AudioContext = Offline as unknown as typeof AudioContext;
  const log = { info() {}, warn: console.warn, error: console.error, debug() {} } as never;
  const stage = new Stage(log), voices = new VehicleVoices(stage);
  stage.unlock();
  globalThis.AudioContext = real;
  const ctx = Offline.last, idle = o.idle ?? 800, redline = o.redline ?? 6500;
  const v = {
    id: 1, mode: 'driven', engineOn: false, speed: 0, rpm: 0, gear: 1, load: 0, yaw: 0, skid: 0, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
    controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, horn: false, boost: 0, collective: 0 },
    def: { class: o.class ?? 'sedan', kind: o.kind ?? 'car', tags: [], sound: { engine: o.engine, horn: 'car' }, physics: { type: o.kind === 'bike' || o.kind === 'boat' ? o.kind : 'car', gears: GEARS, redlineRpm: redline, topSpeedKmh: 180 } },
  };
  let next = 0.4;
  const said = new Set<string>(), once = (name: string, f: () => void): void => void (said.has(name) || (said.add(name), f()));
  const tick = (t: number): void => {
    const c = v.controls;
    if (o.play && t >= next) {
      stage.play(o.play);
      next = t + (o.every ?? Infinity);
    }
    if (hold) Object.assign(v, { engineOn: true, speed: hold.speed, rpm: hold.rpm, load: hold.load, gear: 3, skid: hold.skid ?? 0 }), (c.horn = !!hold.horn), (c.throttle = hold.load);
    else {
      if (t > 0.5) once('open', () => stage.play('vehicle.door-open'));
      if (t > 1.6) once('close', () => stage.play('vehicle.door-close', { position: v.position }));
      if (t > 2.5) v.engineOn = true;
      const full = t > 14 && t < 25 && v.speed < TOP, braking = t > 36 && v.speed > 0;
      c.throttle = full ? 1 : t > 14 && t < 36 ? 0.3 : 0;
      c.brake = braking ? 1 : 0;
      v.load = c.throttle;
      if (full) v.speed += (4.2 - v.speed * 0.07) * STEP;
      else if (braking) v.speed = Math.max(0, v.speed - 8.5 * STEP);
      v.skid = braking && v.speed > 4 ? 0.6 : 0;
      const at = (g: number): number => (v.speed / WHEEL) * GEARS[g - 1]! * FINAL * (30 / Math.PI);
      if (full && at(v.gear) > redline * 0.88 && v.gear < 5) v.gear++;
      if (!full && !braking && v.gear < 5 && at(v.gear) > redline * 0.42) v.gear++;
      if (braking && v.gear > 1 && at(v.gear) < idle * 1.6) v.gear--;
      v.rpm = v.engineOn ? Math.max(idle, at(v.gear)) : 0;
      c.horn = t > 41 && t < 41.8;
      if (t > 43) v.engineOn = false;
      if (t > 44) once('out', () => stage.play('vehicle.door-close', { position: v.position }));
    }
    voices.update(STEP, [v as unknown as Vehicle], stage.ear, { own: v as unknown as Vehicle, closed: o.cabin });
    if (o.cabin) (stage.muffle ??= new Cabin()), (stage.muffle as Cabin).update(STEP, false);
    stage.update(STEP);
  };
  for (let t = 0; t < Offline.seconds - 0.05; t += STEP) {
    void ctx.suspend(t).then(async () => {
      tick(t);
      // Files and drawn sounds arrive while the clock stands still.
      if (t < 5) await new Promise((r) => setTimeout(r, t < 0.05 ? 1500 : 10));
      await OfflineAudioContext.prototype.resume.call(ctx);
    });
  }
  const bytes = new Uint8Array(toWav(await ctx.startRendering()));
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}
