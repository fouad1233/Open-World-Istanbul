import { ClampToEdgeWrapping, DataArrayTexture, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RGBAFormat } from 'three/webgpu';
import type { JobMap } from '@contracts';
import { bayTable, STYLES, TABLE_WIDTH } from '@kit/facade/index.ts';
import { MATERIALS, TEXTURE_IDS } from '@kit/materials/table.ts';
import { uploadOnce } from '@kit/render/upload-once.ts';

export interface FacadeTextures {
  /** trim, joinery, glass, brightness. */
  paint: DataArrayTexture;
  /** normal x, normal y, occlusion, height. */
  relief: DataArrayTexture;
  /** `bayTable()`, then two rows with metres, roughness, metalness and bump of every wall surface. */
  table: DataTexture;
  dispose(): void;
}

export function facadeTextures({ size, layers, paint, relief }: JobMap['buildings/bays']['out']): FacadeTextures {
  const array = (data: Uint8Array<ArrayBuffer>, name: string): DataArrayTexture => {
    const t = new DataArrayTexture(data, size, size, layers);
    t.name = `buildings-${name}`;
    t.format = RGBAFormat;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    uploadOnce(t).needsUpdate = true;
    return t;
  };
  const bays = bayTable(), rows = STYLES.length, data = new Float32Array(TABLE_WIDTH * (rows + 2) * 4);
  data.set(bays);
  TEXTURE_IDS.forEach((id, i) => {
    const m = MATERIALS.find((x) => x.texture === id);
    if (m) data.set([m.metres, m.roughness, m.metalness, m.bump], (rows * TABLE_WIDTH + i) * 4);
  });
  const table = new DataTexture(data, TABLE_WIDTH, rows + 2, RGBAFormat, FloatType);
  table.magFilter = table.minFilter = NearestFilter;
  table.needsUpdate = true;
  const out = { paint: array(paint, 'paint'), relief: array(relief, 'relief'), table };
  return { ...out, dispose: () => { for (const t of Object.values(out)) t.dispose(); } };
}
