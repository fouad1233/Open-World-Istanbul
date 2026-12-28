import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial, Object3D, Scene } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { exposureFor, meanBrightness } from './exposure-meter.ts';
import { drawsInTiles, Occluders, turnOf } from './occluders.ts';
import { filmOf } from './look.ts';
import { updateMatrices } from './matrices.ts';

describe('exposure', () => {
  it('is about 1 by day, brighter at night, and stays inside its limits', () => {
    expect(exposureFor(0.19, 0)).toBeCloseTo(1);
    expect(exposureFor(0.02, 1)).toBeGreaterThan(2);
    // Tunnel by day, snow field by day, a dark forest at night.
    expect(exposureFor(0.001, 0)).toBeCloseTo(2.2);
    expect(exposureFor(5, 0)).toBeCloseTo(0.7);
    expect(exposureFor(1e-5, 1)).toBeLessThan(5);
    expect(exposureFor(0, 0)).toBe(1);
  });

  it('reads the logarithmic picture back', () => {
    const grey = Math.round(((Math.log2(0.18) + 14) / 20) * 255);
    expect(meanBrightness(new Uint8Array(32 * 18 * 4).fill(grey))).toBeCloseTo(0.18, 1);
  });
});

describe('film', () => {
  it('has real blacks, a middle and a soft shoulder', () => {
    expect(filmOf(0)).toBe(0);
    expect(filmOf(0.02)).toBeLessThan(0.14);
    expect(filmOf(0.18)).toBeCloseTo(0.52, 1);
    expect(filmOf(1.2)).toBeLessThan(0.93);
    for (let x = 0.001; x < 4; x *= 1.2) expect(filmOf(x * 1.2)).toBeGreaterThan(filmOf(x));
  });
});

describe('updateMatrices', () => {
  it('moves what moves and skips frozen groups', () => {
    const scene = new Scene(), car = new Group(), wheel = new Object3D(), tiles = new Group(), tile = new Group(), house = new Object3D();
    scene.add(car, tiles);
    car.add(wheel);
    tiles.add(tile);
    tile.add(house);
    wheel.position.x = 1;
    house.position.x = 5;
    updateMatrices(scene);
    expect(house.matrixWorld.elements[12]).toBe(5);

    tile.matrixWorldAutoUpdate = false;
    let visits = 0;
    house.updateMatrixWorld = () => void visits++;
    car.position.x = 10;
    updateMatrices(scene);
    expect(wheel.matrixWorld.elements[12]).toBe(11);
    expect(visits).toBe(0);
  });
});

describe('drawing order', () => {
  it('ground after houses, people before them', () => {
    expect(turnOf('vegetation')).toBe(0);
    expect(turnOf('vegetation', true)).toBeGreaterThan(turnOf('terrain-tiles', true));
    expect(turnOf('people')).toBeLessThan(turnOf('walls'));
    expect(turnOf('walls')).toBeLessThan(turnOf('streets ground'));
    expect(turnOf('streets ground')).toBeLessThan(turnOf('terrain-tiles'));
  });

  it('gives every wall one twin that writes depth only, and leaves with it', () => {
    const scene = new Scene(), tile = new Group(), wall = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()), order = new Occluders(scene);
    wall.name = 'walls';
    scene.add(tile.add(wall));
    order.update(1);
    order.update(2);
    expect(wall.children).toHaveLength(1);
    const twin = wall.children[0] as Mesh;
    expect(twin.geometry).toBe(wall.geometry);
    expect(twin.matrixWorld).toBe(wall.matrixWorld);
    expect((twin.material as MeshStandardNodeMaterial).colorWrite).toBe(false);
  });
});

it('only cards that draw in tiles go without the depth of the walls', () => {
  for (const name of ['apple metal-3', 'ANGLE (ARM, Mali-G720, OpenGL ES 3.2)', 'arm valhall', 'Adreno (TM) 830']) expect(drawsInTiles(name)).toBe(true);
  for (const name of ['nvidia lovelace', 'ANGLE (Samsung Electronics Co., Ltd., ANGLE (Samsung Xclipse 960))', 'amd rdna-3', '']) expect(drawsInTiles(name)).toBe(false);
});
