/**
 * Every animal in every pose next to a 1.75 m figure:
 * `npm run -s shot -- page src/modules/gameplay/animals/dev/zoo.html --query "kind=cat&clips=sit,sleep,walk:0.3&view=60,12,3&night=1"`.
 * Without `kind`: one of each. `coats=1` shows all coats. `far=1` shows the distant model. Without `shot` everything moves.
 */
import * as THREE from 'three/webgpu';
import type { AnimalKind } from '@contracts/ext/animals.ts';
import { ANIMAL_KINDS, animalFrame, BEAST_CLIPS, BIRD_CLIPS, clipRows, coatLayer, motionRow, SPECIES, type ClipId } from '@kit/animal/index.ts';
import { globals } from '@kit/render/index.ts';
import { figure, floor, query as q, shot, stage } from './stage.ts';


interface Exhibit { kind: AnimalKind; clip: ClipId; phase: number; coat: number; x: number; z: number; turn: number }

function exhibits(): Exhibit[] {
  const kind = q.get('kind') as AnimalKind | null, turn = Number(q.get('turn') ?? 35) * Math.PI / 180;
  if (!kind) {
    let x = 0.9;
    return ANIMAL_KINDS.filter((k) => k !== 'dolphin').map((k) => {
      const flies = SPECIES[k].family === 'bird', room = k === 'horse' ? 2.4 : k === 'dog' ? 1.05 : flies ? 0.5 : 0.65;
      x += room / 2;
      const e: Exhibit = { kind: k, clip: 'stand', phase: 0, coat: 0, x, z: 0, turn };
      x += room / 2;
      return e;
    });
  }
  const family = SPECIES[kind].family, size = kind === 'horse' ? 3 : kind === 'dolphin' ? 3 : kind === 'dog' ? 1.25 : family === 'bird' ? (kind === 'pigeon' ? 0.6 : 1.1) : 0.62;
  const clips = q.get('clips')?.split(',') ?? Object.keys(family === 'beast' ? BEAST_CLIPS : BIRD_CLIPS);
  const list = q.has('coats') ? SPECIES[kind].coats.map((_, coat) => ({ clip: clips[coat % clips.length]!, coat })) : clips.map((clip, i) => ({ clip, coat: q.has('coat') ? Number(q.get('coat')) : i % SPECIES[kind].coats.length }));
  const perRow = Number(q.get('row') ?? Math.min(6, Math.ceil(Math.sqrt(list.length * 1.8))));
  return list.map(({ clip, coat }, i) => {
    const [id, phase] = clip.split(':');
    return { kind, clip: id as ClipId, phase: Number(phase ?? 0.1), coat, x: 0.55 + size / 2 + (i % perRow) * size, z: -Math.floor(i / perRow) * size * 1.15, turn };
  });
}

async function main(): Promise<void> {
  const { renderer, scene, herds, triangles, bakeMs, paintMs, settled } = await stage(64, 6);
  const list = exhibits(), box = new THREE.Box3();
  for (const e of list) box.expandByPoint(new THREE.Vector3(e.x, 0, e.z));
  box.expandByPoint(new THREE.Vector3(0, 0, 0));
  const person = figure();
  if (!q.has('nohuman')) scene.add(person);
  scene.add(herds.beast.group, herds.bird.group, floor(30, '#8b8a84', list[0]?.kind === 'dolphin' ? -1 : 0));

  // view = height of the camera, distance, look-at x,y,z
  const [cy, cd, tx, ty, tz] = (q.get('view') ?? '').split(',').filter(Boolean).map(Number);
  const centre = box.getCenter(new THREE.Vector3()), wide = Math.max(box.max.x - box.min.x + 1.2, 2.2);
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100), target = new THREE.Vector3(tx ?? centre.x, ty ?? 0.45, tz ?? centre.z);
  camera.position.set(target.x, cy ?? 1.5, target.z + (cd ?? wide * 1.05));
  camera.lookAt(target);

  const frame = animalFrame();
  const draw = (seconds: number): void => {
    globals.time.value = seconds;
    herds.beast.begin(0, 0, 0);
    herds.bird.begin(0, 0, 0);
    for (const e of list) {
      const s = SPECIES[e.kind], c = clipRows(s.family, e.clip), phase = c.loop ? (e.phase + seconds / c.seconds) % 1 : Math.min(1, e.phase + (seconds % (c.seconds + 1)) / c.seconds);
      const air = e.clip === 'flap' || e.clip === 'glide' || e.clip === 'brake';
      Object.assign(frame, { x: e.x, y: air ? 0.35 : 0, z: e.z, yaw: Math.PI + e.turn, species: s.row, row: motionRow(e.kind, e.clip, phase), oldRow: motionRow(e.kind, e.clip, phase), blend: 0, coat: coatLayer(e.kind, e.coat), eyes: e.clip === 'sleep' || e.clip === 'side' || e.clip === 'petted' ? 1 : 0, lookYaw: Number(q.get('look') ?? 0) });
      herds[s.family].add(frame, !q.has('far'));
    }
    herds.beast.end();
    herds.bird.end();
    renderer.render(scene, camera);
  };
  if (q.has('shot')) {
    draw(0);
    draw(0);
    await settled();
    shot.done = { bakeMs, paintMs, near: triangles[0], far: triangles[1], draws: renderer.info.render.drawCalls };
  } else renderer.setAnimationLoop((ms: number) => draw(ms / 1000));
}

main().catch((e: unknown) => (shot.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
