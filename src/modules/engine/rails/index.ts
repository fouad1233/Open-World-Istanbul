import { Group, Mesh, type BufferGeometry, type MeshBasicNodeMaterial } from 'three/webgpu';
import type { ColliderShape, GameModule, RenderService, TileView, Unsubscribe } from '@contracts';
import type { RailTile } from '@contracts/ext/rails.ts';
import { classMaterial } from '@kit/render/index.ts';
import { meshGeometry } from '@kit/render/model-mesh.ts';
import { openRails, TILE_SIZE } from '@kit/world/index.ts';
import { RailNetwork } from './network/rail-network.ts';
import { wireGeometry, wireMaterial } from './wire-material.ts';

/** Sleepers and small parts are drawn in tiles nearer than this. */
const DETAIL = 130;
/** Lines that take their current from a rail beside the track. */
const THIRD_RAIL = ['m2'];

let render: RenderService;
let wires: MeshBasicNodeMaterial;
let off: Unsubscribe[] = [];
const small = new Set<{ x: number; z: number; mesh: Mesh }>();

function show(tile: RailTile, view: TileView): void {
  const group = new Group(), made: BufferGeometry[] = [], add = (g: BufferGeometry, mesh: Mesh): Mesh => {
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    made.push(g);
    return mesh;
  };
  if (tile.solid) {
    const g = meshGeometry(tile.solid), mesh = add(g, new Mesh(g, classMaterial('solid')));
    mesh.name = 'rails solid';
    mesh.castShadow = mesh.receiveShadow = true;
  }
  if (tile.detail) {
    const g = meshGeometry(tile.detail), mesh = add(g, new Mesh(g, classMaterial('solid'))), entry = { x: view.data.x + TILE_SIZE / 2, z: view.data.z + TILE_SIZE / 2, mesh };
    mesh.name = 'rails detail';
    mesh.receiveShadow = true;
    small.add(entry);
    view.onDispose(() => small.delete(entry));
  }
  if (tile.wires.length) {
    const g = wireGeometry(tile.wires);
    add(g, new Mesh(g, wires)).name = 'rails wires';
  }
  view.group.add(group);
  view.onDispose(() => {
    for (const g of made) g.dispose();
  });
}

function shapes({ bed, masts }: RailTile): ColliderShape[] {
  const out: ColliderShape[] = bed ? [{ shape: 'mesh', positions: bed.positions, indices: bed.indices }] : [];
  for (let i = 0; i < masts.length; i += 5) out.push({ shape: 'cylinder', center: [masts[i], masts[i + 1] + masts[i + 4] / 2, masts[i + 2]], radius: masts[i + 3], halfHeight: masts[i + 4] / 2 });
  return out;
}

export default {
  runsWhilePaused: true,
  async init({ services, debug, log }) {
    const jobs = services.get('jobs'), world = services.get('world'), print = log('rails');
    render = services.get('render');
    wires = wireMaterial();
    let network = new RailNetwork([]);
    try {
      const answer = await fetch(new URL(`worlds/${world.pack.id}/rails.owc`, document.baseURI).href);
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      network = new RailNetwork(await openRails(await answer.arrayBuffer()));
    } catch (error) {
      print.warn('no rail lines:', error instanceof Error ? error.message : error);
    }
    services.provide('rails', network);

    const ropes = [...network.lines.values()].filter((l) => l.kind === 'cable-car').map((l) => [l.id, `${l.id}:back`].map((id) => Float32Array.from(network.ways.get(id)!.points.flat())));
    const third = THIRD_RAIL.flatMap((id) => [id, `${id}:back`]).flatMap((id) => (network.ways.get(id)?.points ?? []).map((p) => [p[0], p[2]]));
    let last = 0;
    off = [
      world.addLayer({
        id: 'rails', levels: ['near'], order: 11,
        async build(view) {
          const { signal, priority, data: { x, z, rails } } = view, near = (px: number, pz: number): boolean => px > x - 30 && pz > z - 30 && px < x + TILE_SIZE + 30 && pz < z + TILE_SIZE + 30;
          const here = ropes.filter(([r]) => { for (let i = 0; i < r.length; i += 3) if (near(r[i], r[i + 2])) return true; return false; }).flat();
          if (!rails.count && !here.length) return;
          const tile = await jobs.run('rails/tile', { source: view.source, ropes: here, thirdRail: Float32Array.from(third.filter((p) => near(p[0], p[1])).flat()) }, { signal, priority });
          if (signal.aborted) return;
          last = tile.ms;
          await jobs.main(() => show(tile, view), { signal, priority });
          const physics = services.tryGet('physics'), solid = shapes(tile);
          if (physics && solid.length) await jobs.main(() => view.onDispose(physics.addStatic(solid, { position: [x, 0, z], yaw: 0 })), { signal, priority });
        },
      }),
      debug.value('World', 'rails', () => `${network.lines.size} lines, last tile ${last.toFixed(0)} ms`),
    ];
  },

  update() {
    const { position } = render.camera;
    for (const s of small) s.mesh.visible = Math.max(Math.abs(position.x - s.x), Math.abs(position.z - s.z)) < TILE_SIZE / 2 + DETAIL;
  },

  dispose() {
    for (const fn of off) fn();
    wires.dispose();
  },
} satisfies GameModule;
