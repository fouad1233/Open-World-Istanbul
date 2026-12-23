/**
 * Second-order spherical harmonics: the light a matt surface receives from the whole sky, as nine colours that can be
 * renewed every moment. `project` collects radiance, `irradiance` answers for a surface normal.
 */
export class Harmonics {
  readonly values = new Float32Array(27);

  clear(): void {
    this.values.fill(0);
  }

  /** Adds radiance from a direction that stands for `solidAngle` steradians. */
  add(x: number, y: number, z: number, radiance: ArrayLike<number>, solidAngle: number): void {
    const basis = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
    for (let i = 0; i < 9; i++) for (let c = 0; c < 3; c++) this.values[i * 3 + c]! += radiance[c]! * basis[i]! * solidAngle;
  }

  /** Irradiance divided by pi: what a white matt surface shows. The shader does the same with the same constants. */
  irradiance(x: number, y: number, z: number, out: number[]): number[] {
    for (let c = 0; c < 3; c++) {
      const v = (i: number): number => this.values[i * 3 + c]!;
      out[c] = Math.max(0, (0.886227 * v(0) + 1.023328 * (v(1) * y + v(2) * z + v(3) * x)
        + 0.858086 * (v(4) * x * y + v(5) * y * z + v(7) * x * z) + v(6) * (0.743125 * z * z - 0.247708) + 0.429043 * v(8) * (x * x - y * y)) / Math.PI);
    }
    return out;
  }
}
