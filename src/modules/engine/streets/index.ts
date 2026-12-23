import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import type { ColliderShape, GameModule, PhysicsService, RoadGraphService, TileView, Unsubscribe } from '@contracts';
import type { BridgeWay, StreetCell, StreetMesh, StreetTile } from '@contracts/ext/streets.ts';
import { classMaterial } from '@kit/render/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { groundMaterial } from './ground-material.ts';
import { marksMaterial } from './marks-material.ts';
import { disposeNoise, wear } from './noise.ts';
import { screensMaterial } from './screens-material.ts';

interface Materials { ground: Material; marks: Material; screens: Material; solid: Material }

let materials: Materials;
let off: Unsubscribe[] = [];

function geometry(m: StreetMesh): BufferGeometry {
  const g = new BufferGeometry(), count = m.positions.length / 3;
  g.setAttribute('position', new BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new BufferAttribute(m.normals, 4, true));
  g.setAttribute('uv', new BufferAttribute(m.uvs, 2));
  if (m.materials) {
    g.setAttribute('color', new BufferAttribute(m.data, 4, true));
    g.setAttribute('material', new BufferAttribute(m.materials, 1));
  } else g.setAttribute('data', new BufferAttribute(m.data, 4, true));
  g.setIndex(new BufferAttribute(count < 65536 ? new Uint16Array(m.indices) : m.indices, 1));
  return g;
}

/** Four meshes per tile at most. The ground casts shadows too: bridges and kerbs need them. */
function show(tile: StreetTile, view: TileView): void {
  const group = new Group(), made: BufferGeometry[] = [];
  const add = (mesh: StreetMesh | null, name: keyof Materials, order: number): void => {
    if (!mesh) return;
    const g = geometry(mesh), o = new Mesh(g, materials[name]);
    o.name = `streets ${name}`;
    o.castShadow = name === 'solid' || (name === 'ground' && view.data.decks.length > 0);
    o.receiveShadow = true;
    o.renderOrder = order;
    o.matrixAutoUpdate = false;
    group.add(o);
    made.push(g);
  };
  add(tile.ground, 'ground', 0);
  add(tile.solid, 'solid', 0);
  // Before water and glass: they lie behind everything else that is see-through.
  add(tile.marks, 'marks', -2);
  add(tile.screens, 'screens', -1);
  view.group.add(group);
  view.onDispose(() => {
    for (const g of made) g.dispose();
  });
}

function shapes(cell: StreetCell): ColliderShape[] {
  const out: ColliderShape[] = [], b = cell.boxes;
  for (let i = 0; i < b.length; i += 9) out.push({ shape: 'box', center: [b[i], b[i + 1], b[i + 2]], halfExtents: [b[i + 3], b[i + 4], b[i + 5]], rotation: turned(b[i + 6], b[i + 7]) });
  if (cell.indices.length) out.push({ shape: 'mesh', positions: cell.positions, indices: cell.indices });
  return out;
}

/** Pitch first, then yaw, as Euler angles in the order x, y, z that colliders use. */
function turned(pitch: number, yaw: number): [number, number, number] {
  // R = Ry(yaw) · Rx(pitch), written as Rx(a) · Ry(b) · Rz(c).
  const [sp, cp, sy, cy] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];
  const r02 = sy * cp, r12 = -sp, r22 = cy * cp, r01 = sy * sp, r00 = cy;
  return [Math.atan2(-r12, r22), Math.asin(Math.min(1, Math.max(-1, r02))), Math.atan2(-r01, r00)];
}

async function collide(tile: StreetTile, view: TileView, physics: PhysicsService, main: <T>(task: () => T) => Promise<T>): Promise<void> {
  const { x, z } = view.data;
  await Promise.all(tile.cells.map((cell) => main(() => {
    if (!view.signal.aborted) view.onDispose(physics.addStatic(shapes(cell), { position: [x, 0, z], yaw: 0 }, 'static'));
  })));
}

/** Bridge streets near a tile, for lanes and sidewalks on decks. */
function bridgeWays(roads: RoadGraphService | undefined, view: TileView): BridgeWay[] {
  if (!roads || !view.data.decks.length) return [];
  const { x, z } = view.data, out: BridgeWay[] = [];
  for (const id of roads.edgesNear(x + TILE_SIZE / 2, z + TILE_SIZE / 2, TILE_SIZE * 0.75)) {
    const e = roads.edge(id);
    if (!e.bridge || e.class === 'footway' || e.class === 'steps' || e.class === 'cycleway') continue;
    out.push({ points: Float32Array.from(e.points.flat()), width: e.width, forward: e.lanesForward, backward: e.lanesBackward, fast: e.class === 'motorway' || e.class === 'trunk' });
  }
  return out;
}

export default {
  runsWhilePaused: true,
  init({ services, debug }) {
    const jobs = services.get('jobs'), world = services.get('world');
    materials = { ground: groundMaterial(), marks: marksMaterial(), screens: screensMaterial(), solid: classMaterial('solid') };
    let last = 0, triangles = 0;
    off = [
      world.addLayer({
        id: 'streets', levels: ['near'], order: 10, required: true,
        async build(view) {
          const { signal, priority } = view, physics = services.tryGet('physics');
          const tile = await jobs.run('streets/tile', { source: view.source, bridges: bridgeWays(services.tryGet('roads'), view) }, { signal, priority });
          if (signal.aborted) return;
          await jobs.main(() => show(tile, view), { signal, priority });
          last = tile.ms;
          triangles = [tile.ground, tile.marks, tile.solid, tile.screens].reduce((n, m) => n + (m ? m.indices.length / 3 : 0), 0);
          if (physics) await collide(tile, view, physics, (task) => jobs.main(task, { signal, priority }));
        },
      }),
      debug.value('World', 'streets, last tile', () => `${last.toFixed(0)} ms, ${(triangles / 1000).toFixed(0)} K triangles`),
      debug.slider('World', 'street wear', { min: 0, max: 1.4, get: () => wear.value, set: (v) => void (wear.value = v) }),
    ];
  },

  dispose() {
    for (const fn of off) fn();
    materials.ground.dispose();
    materials.marks.dispose();
    materials.screens.dispose();
    disposeNoise();
  },
} satisfies GameModule;
