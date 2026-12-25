import type { GameContext, ModelBuilderApi, Unsubscribe, Vec3, WorldService } from '@contracts';
import '@contracts/ext/inventory.ts';
import '@contracts/ext/spots.ts';
import { ModelBuilder } from '@kit/model/index.ts';
import { createModel } from '@kit/render/index.ts';
import type { Doorstep } from './doorstep.ts';

/** Galvanised street container with a rounded lid, 1.3 m wide. */
export function container(b: ModelBuilderApi): void {
  b.mat('metal-plate', '#7c8285').box(1.26, 0.72, 0.8, { y: 0.24, bevel: 0.03 }).box(1.34, 0.05, 0.88, { y: 0.93, bevel: 0.01 });
  for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box(0.05, 0.62, 0.02, { x, y: 0.28, z: -0.41 }).box(0.05, 0.62, 0.02, { x, y: 0.28, z: 0.41 });
  b.at({ y: 0.98, rz: Math.PI / 2, x: 0.63 }, (c) => c.mat('metal-plate', '#6d7376').cylinder(0.42, 1.26, { segments: 20 }));
  b.mat('steel').tube([[-0.5, 1.2, -0.38], [-0.5, 1.2, -0.45], [0.5, 1.2, -0.45], [0.5, 1.2, -0.38]], 0.012);
  for (const x of [-0.52, 0.52]) for (const z of [-0.32, 0.32]) b.mat('rubber').at({ x: x + 0.03, y: 0.09, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.09, 0.05, { segments: 14 })).mat('iron-black').box(0.03, 0.18, 0.08, { x, y: 0.08, z });
  b.mat('plastic', '#1d2024').sphere(0.2, { x: 0.35, y: 0.0, z: 0.72, squash: 0.8, segments: 12 }).cone(0.05, 0.1, { x: 0.35, y: 0.3, z: 0.72, segments: 6 });
  b.collideBox(1.34, 1.35, 0.9);
}

/** Where the rubbish of a home goes. Nothing is built when the street already has a container close by; its small bins refuse a bag. */
export function placeContainer(ctx: GameContext, world: WorldService, door: Doorstep): Unsubscribe {
  const { services } = ctx, spots = services.tryGet('spots');
  if (spots?.near(door.position[0], door.position[2], 35, 'bin').some((s) => s.tags?.some((t) => t === 'container' || t === 'dumpster'))) return () => {};
  const free = (x: number, z: number): boolean => !world.isWater(x, z) && [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([a, b]) => !world.isInsideBuilding(x + a!, z + b!));
  const side: Vec3 = [Math.cos(door.yaw), 0, -Math.sin(door.yaw)];
  for (const d of [5, -5, 8, -8, 12, -12]) {
    const x = door.position[0] + side[0] * d, z = door.position[2] + side[2] * d;
    if (!free(x, z)) continue;
    const y = world.surfaceHeight(x, z), b = new ModelBuilder({ seed: 'container' });
    container(b);
    const data = b.finish(), model = createModel(data), off: Unsubscribe[] = [() => model.dispose(), () => model.root.removeFromParent()];
    model.root.position.set(x, y, z);
    model.root.rotation.y = door.yaw;
    services.get('render').scene.add(model.root);
    const colliders = services.tryGet('physics')?.addStatic(data.colliders, { position: [x, y, z], yaw: door.yaw });
    const front: Vec3 = [x - Math.sin(door.yaw), y, z - Math.cos(door.yaw)];
    const bin = spots?.add([{ kind: 'bin', position: front, yaw: door.yaw + Math.PI, tags: ['container'] }]);
    const use = services.tryGet('interaction')?.add({
      id: `interiors/container/${Math.round(x)}/${Math.round(z)}`, position: { x, y: y + 1, z }, radius: 2, priority: 2,
      prompt: { tr: 'Çöp poşetini konteynere at', en: 'Throw the rubbish bag into the container' },
      enabled: () => (services.tryGet('inventory')?.count('garbage-bag') ?? 0) > 0,
      use: () => {
        services.tryGet('inventory')?.remove('garbage-bag');
        services.tryGet('audio')?.play('home.bin', { position: { x, y: y + 1, z } });
        ctx.events.emit('ui:toast', { text: { tr: 'Çöp atıldı. Mahalle sana teşekkür eder.', en: 'Rubbish gone. The neighbourhood thanks you.' } });
      },
    });
    for (const o of [colliders, bin, use]) if (o) off.push(o);
    return () => {
      for (const o of off.reverse()) o();
    };
  }
  return () => {};
}
