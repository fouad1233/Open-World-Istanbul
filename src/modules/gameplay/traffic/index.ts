import { Frustum, Matrix4, Sphere } from 'three/webgpu';
import type { GameContext, GameModule, Unsubscribe, Vehicle } from '@contracts';
import '@contracts/ext/roads.ts';
import '@contracts/ext/traffic.ts';
import { damp } from '@core';
import { Aftermath } from './fleet/aftermath.ts';
import { Fleet } from './fleet/fleet.ts';
import type { Ground } from './fleet/mix.ts';
import { Sea } from './fleet/sea.ts';
import { Spawner, type Scene } from './fleet/spawner.ts';
import { StreetMarks } from './fleet/street-marks.ts';
import { groundAt } from './fleet/wealth.ts';
import { Net } from './net/net.ts';
import { Drivers } from './pilot/drivers.ts';
import { TrafficSim } from './sim/traffic-sim.ts';

/** Metres the player may jump in one frame before the streets are filled anew. */
const JUMP = 150;

let ctx: GameContext;
let net: Net;
let sim: TrafficSim;
let marks: StreetMarks;
let spawner: Spawner;
let fleet: Fleet;
let drivers: Drivers;
let aftermath: Aftermath;
let sea: Sea | null = null;
let ready = false;
let off: Unsubscribe[] = [];
let ground: Ground = { wealth: 0, industry: false, hour: 12 };
let second = 0;
const cost = { frame: 0 };
const frustum = new Frustum(), matrix = new Matrix4(), ball = new Sphere(undefined, 3.5);
const scene: Scene = { x: NaN, z: NaN, vx: 0, vz: 0, hour: 12, setting: 1, cap: 45, life: () => 1, sees: () => false, taken: (x, y, z) => ctx.services.get('entities').nearest({ x, y, z }, 14, (e) => e.kind === 'vehicle' || e.kind === 'player') !== null };

export default {
  init(context) {
    ctx = context;
    const { services, debug } = ctx, roads = services.get('roads'), signals = services.tryGet('signals');
    net = new Net(roads, signals);
    sim = new TrafficSim(net, ctx.rng('traffic'));
    marks = new StreetMarks(roads, signals);
    spawner = new Spawner(net, sim, ctx.rng('traffic-places'));
    fleet = new Fleet(ctx, net, sim, spawner, marks);
    drivers = new Drivers({ ctx, net, sim, fleet });
    aftermath = new Aftermath(ctx, net, fleet, drivers);
    services.provide('drivers', drivers);
    const world = services.tryGet('world');
    if (world) {
      off.push(world.addLayer(marks.layer));
      sea = new Sea(ctx, world, fleet.people);
    }
    listen();
    debug.value('Traffic', 'moving / wanted', () => `${fleet.rides.size} / ${spawner.wanted}, radius ${spawner.radius.toFixed(0)} m`);
    debug.value('Traffic', 'hired, crashed, boats', () => `${drivers.count}, ${aftermath.count}, ${sea?.count ?? 0}`);
    debug.value('Traffic', 'first hired', () => drivers.note);
    debug.value('Traffic', 'mean km/h, standing', () => {
      let v = 0, still = 0;
      for (const a of sim.agents) [v, still] = [v + a.v, still + (a.still > 1 ? 1 : 0)];
      return `${((v / Math.max(1, sim.agents.size)) * 3.6).toFixed(0)}, ${still}`;
    });
    debug.value('Traffic', 'zebras and stops', () => marks.count);
    debug.value('Traffic', 'ms per frame', () => cost.frame.toFixed(2));
    debug.action('Traffic', 'panic around me', () => fleet.scare(scene.x, scene.z, 120));
  },

  start() {
    ready = true;
  },

  fixedUpdate(dt) {
    if (!ready) return;
    drivers.fixedUpdate(dt);
    aftermath.fixedUpdate(dt);
  },

  update(dt) {
    if (!ready) return;
    const t = performance.now();
    look();
    marks.work();
    if ((second -= dt) <= 0) everySecond();
    fleet.populate(dt, scene, ground);
    // Long frames in two or three pieces, or cars would jump through each other.
    for (let left = Math.min(dt, 0.2); left > 1e-4; left -= 0.05) sim.step(Math.min(left, 0.05));
    fleet.show(dt, scene);
    aftermath.update(dt, scene);
    sea?.update(dt, scene);
    cost.frame = damp(cost.frame, performance.now() - t, 1, dt);
  },

  dispose() {
    for (const undo of off) undo();
    off = [];
    sea?.dispose();
    sea = null;
    fleet?.dispose();
    ready = false;
    scene.x = scene.z = NaN;
  },
} satisfies GameModule;

/** Where the player is, what they see. */
function look(): void {
  const { services, settings } = ctx, render = services.tryGet('render'), player = services.tryGet('camera')?.mode === 'scripted' ? undefined : services.tryGet('player');
  // A scripted camera (film scene, screenshot) may be far from the player: the streets fill where people look.
  const me = player?.position ?? render?.camera.position, u = player?.velocity;
  if (!me) return;
  if (!(Math.hypot(me.x - scene.x, me.z - scene.z) < JUMP)) fleet.resettle();
  scene.x = me.x;
  scene.z = me.z;
  scene.vx = u?.x ?? 0;
  scene.vz = u?.z ?? 0;
  scene.hour = services.tryGet('environment')?.timeOfDay ?? 14;
  scene.setting = settings.get('trafficDensity') ?? 1;
  scene.cap = Math.round((render?.quality.maxVehicles ?? 60) * 0.86);
  if (!render) return;
  const { camera } = render;
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  scene.sees = sees;
}

function sees(x: number, y: number, z: number): boolean {
  ball.center.set(x, y + 1, z);
  return frustum.intersectsSphere(ball);
}

function everySecond(): void {
  second = 1;
  const { services } = ctx, world = services.tryGet('world');
  if (world) {
    ground = groundAt(world, scene.x, scene.z, scene.hour);
    scene.life = (x, z) => world.districtAt(x, z)?.life.traffic ?? 1;
  }
  for (const v of services.get('vehicles').all) if (v.siren) fleet.clearWay(v);
  // The player in the way.
  const me = services.tryGet('player');
  if (!me) return;
  for (const [a, { vehicle }] of fleet.rides) {
    if (!vehicle || a.obstacle === null || a.reason !== 'obstacle' || (a.fx - me.position.x) ** 2 + (a.fz - me.position.z) ** 2 > 200) continue;
    if (a.still > 2.5) aftermath.shout('blocked', vehicle);
    else if (a.a < -5 && me.vehicle === null) aftermath.shout('crossing', vehicle);
  }
  if (me.character?.animation === 'aim') {
    const x = me.position.x - Math.sin(me.yaw) * 12, z = me.position.z - Math.cos(me.yaw) * 12;
    fleet.scare(x, z, 11);
  }
  net.trim();
}

function listen(): void {
  const { events } = ctx;
  off.push(
    events.on('vehicle:mode', ({ vehicle, mode, previous }) => {
      if (mode !== 'dynamic' || previous !== 'kinematic') return;
      const ride = fleet.of(vehicle);
      if (!ride || (!ride.hired && vehicle.driver?.kind === 'player')) return;
      if (ride.hired && drivers.shaken(vehicle)) return;
      fleet.release(ride);
      aftermath.open(vehicle);
    }),
    events.on('vehicle:entered', ({ vehicle, who, seat }) => {
      if (who.kind !== 'player' || !isWheel(vehicle, seat)) return;
      mine(vehicle);
    }),
    events.on('vehicle:left', ({ vehicle, who }) => {
      if (fleet.people.of(vehicle) !== who) return;
      const ride = fleet.of(vehicle), thief = ctx.services.tryGet('player');
      if (ride) fleet.release(ride);
      fleet.people.out(vehicle, thief ?? null);
      aftermath.orphan(vehicle);
      if (vehicle.mode === 'kinematic') vehicle.mode = 'dynamic';
    }),
    events.on('vehicle:despawned', ({ vehicle }) => {
      drivers.forget(vehicle);
      aftermath.forget(vehicle);
      sea?.forget(vehicle);
      const ride = fleet.of(vehicle);
      if (ride) fleet.release(ride);
      fleet.people.drop(vehicle);
    }),
    events.on('vehicle:crash', ({ vehicle, other, impulse }) => aftermath.crash(vehicle, other, impulse)),
    events.on('vehicle:exploded', ({ vehicle }) => fleet.scare(vehicle.position.x, vehicle.position.z, 90)),
    events.on('entity:damaged', ({ entity, info }) => {
      if (info.type === 'bullet' || info.type === 'explosion') fleet.scare(entity.position.x, entity.position.z, 60);
    }),
  );
}

function isWheel(vehicle: Vehicle, seat: string): boolean {
  return vehicle.def.seats.some((s) => s.id === seat && s.role === 'driver');
}

/** The player took it: nobody else drives it any more. */
function mine(vehicle: Vehicle): void {
  drivers.forget(vehicle);
  const ride = fleet.of(vehicle);
  if (ride) fleet.release(ride);
  if (vehicle.tags.has('traffic')) aftermath.orphan(vehicle);
}
