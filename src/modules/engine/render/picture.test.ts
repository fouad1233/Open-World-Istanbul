import { Group, Object3D, Scene } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { exposureFor, meanBrightness } from './exposure-meter.ts';
import { updateMatrices } from './matrices.ts';

describe('exposure', () => {
  it('is about 1 by day, brighter at night, and stays inside its limits', () => {
    expect(exposureFor(0.22, 0)).toBeCloseTo(1);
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
