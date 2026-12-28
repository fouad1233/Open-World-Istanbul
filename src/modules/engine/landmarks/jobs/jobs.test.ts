import { describe, expect, it, vi } from 'vitest';
import type { DistrictManifest } from '@contracts';
import build from './build.ts';
import silhouettes from './silhouettes.ts';

const manifests = Object.values(import.meta.glob<DistrictManifest>('/src/content/districts/*/district.json', { eager: true, import: 'default' }));
const sources = manifests.flatMap((d) => d.landmarks.slice(0, 1).map((l) => ({ file: `${d.id}/${l.file}`, id: l.id }))).slice(0, 2);
vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('landmark jobs with real district files', () => {
  it('answers for every landmark of a batch, also for one that does not exist', async () => {
    const { output, transfer } = await silhouettes([...sources, { file: 'nowhere/landmarks/ghost', id: 'ghost' }]);
    expect(output).toHaveLength(sources.length + 1);
    expect(output.at(-1)).toMatchObject({ error: expect.stringContaining('nowhere/landmarks/ghost') });
    for (const s of output.slice(0, -1)) {
      if ('error' in s) throw new Error(s.error);
      expect(s.feet.length).toBeGreaterThan(0);
      // Something as thin as a wind sock may be gone at a distance.
      expect(s.coarse.solid?.indices.length ?? 0).toBeLessThanOrEqual(s.full.solid!.indices.length);
      expect(transfer).toContain(s.full.solid!.positions.buffer);
    }
    // Every buffer moves once; a double would break the message to the main thread.
    expect(new Set(transfer).size).toBe(transfer!.length);
  });

  it.each(sources)('builds $file as one mesh per class', async ({ file, id }) => {
    const { output } = await build({ file, id, lod: 1 });
    if (!output.live) expect(output.model.nodes).toHaveLength(1);
    expect(output.model.colliders.length).toBeGreaterThan(0);
    await expect(build({ file: `${file}-ghost`, id, lod: 1 })).rejects.toThrow('ghost');
  });
});
