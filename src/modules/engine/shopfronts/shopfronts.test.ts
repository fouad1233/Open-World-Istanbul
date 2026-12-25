import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gunzip } from '@core/index.ts';
import type { MeshStandardNodeMaterial, Node, TextureNode } from 'three/webgpu';
import type { ModelSign, ShopType, WorldIndex } from '@contracts';
import '@contracts/ext/shops.ts';
import type { PaintedTexts, ShopfrontInput, SignText } from '@contracts/ext/shopfronts.ts';
import { styleBook } from '@kit/facade/index.ts';
import { decodeTile } from '@kit/world/index.ts';
import { upper } from './build/boards.ts';
import { buildCell, cellOf, shopsOf } from './build/cells.ts';
import { FRONT_STRIDE, frontRows } from './build/fronts.ts';
import { layoutOf } from './build/layout.ts';
import { shopSignMaterial, signMesh } from './sign-mesh.ts';
import { isOpen } from './sign-ring.ts';
import { pickTrade, quarterOf } from './street/mix.ts';
import { LOOKS, STREET_TRADES } from './street/trades.ts';
import { TextAtlas } from './text-atlas.ts';

const TYPES = Object.values(import.meta.glob<ShopType>('/src/content/shops/*/index.ts', { eager: true, import: 'default' }));
const index = JSON.parse(readFileSync('public/worlds/istanbul/index.json', 'utf8')) as WorldIndex;

async function tileAt(key: string): Promise<{ tile: Awaited<ReturnType<typeof decodeTile>>; input: ShopfrontInput }> {
  const raw = readFileSync(`public/worlds/istanbul/tiles/${key}.owt`), tile = decodeTile(await gunzip(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), index.poiTypes), b = tile.buildings;
  const kinds = new Map(TYPES.flatMap((t) => t.poiTypes.map((p) => [p, t] as const))), places = Object.fromEntries([...new Set(b.neighbourhood)].map((n) => [n, `${index.neighbourhoods[n]!.municipality}/${index.neighbourhoods[n]!.name}`]));
  const cards = TYPES.filter((t) => t.poiTypes.length).map(({ id, names, sign, opens, closes, outdoorSeats }) => ({ id, names, sign, opens, closes, terrace: outdoorSeats ?? false }));
  const mapped = tile.pois.flatMap((p, poi) => (p.building >= 0 && kinds.has(p.type) ? [{ poi, type: kinds.get(p.type)!.id, name: `Dükkân ${poi}` }] : []));
  return { tile, input: { source: { overrides: {}, clears: [] } as never, styles: styleBook(b, {}, index.neighbourhoods), places, cards, mapped } };
}

describe('street', () => {
  it('has a look for every kind of shop with a door', () => {
    expect(TYPES.filter((t) => t.poiTypes.length && !LOOKS[t.id] && t.id !== 'petrol-station').map((t) => t.id)).toEqual([]);
    const ids = new Set([...TYPES.map((t) => t.id), ...STREET_TRADES.map((t) => t.id)]);
    for (const q of ['bazaar', 'tourist', 'night', 'chic', 'market', 'workshop', 'everyday']) for (let r = 0; r < 1; r += 0.01) expect(ids).toContain(pickTrade(q, r, new Set()));
  });

  it('knows the character of the quarters', () => {
    expect(quarterOf('Fatih/Rüstempaşa Mahallesi')).toBe('bazaar');
    expect(quarterOf('Fatih/Alemdar Mahallesi')).toBe('tourist');
    expect(quarterOf('Şişli/Teşvikiye Mahallesi')).toBe('chic');
    expect(quarterOf('Bağcılar/Fevzi Çakmak Mahallesi')).toBe('everyday');
  });

  it('writes Turkish capitals and keeps opening hours over midnight', () => {
    expect(upper('Fırıncı Yakup İğdır ızgara')).toBe('FIRINCI YAKUP İĞDIR IZGARA');
    expect([isOpen(23, 16, 3), isOpen(2, 16, 3), isOpen(12, 16, 3), isOpen(5, 0, 24)]).toEqual([true, true, false, true]);
  });
});

describe.each([['Kadıköy', '8_6'], ['Eminönü', '-1_0'], ['Bağcılar', '-20_-5']])('%s', async (_, key) => {
  const { tile, input } = await tileAt(key), shops = shopsOf(tile, input);

  it('gives the shops of the map their own front', () => {
    const mapped = shops.filter((s) => s.mapped), names = new Set(shops.map((s) => s.name));
    expect(mapped.length).toBeGreaterThan(input.mapped.length * 0.45);
    expect(mapped.every((s) => names.has(s.name) && Math.abs(s.door) <= s.slot.width / 2)).toBe(true);
    // Hardly ever the same name twice in a row.
    expect(shops.filter((s, i) => i && s.span && !s.mapped && s.name && s.name === shops[i - 1]!.name).length).toBeLessThan(shops.length * 0.01);
  });

  it('keeps board and window inside the ground floor', () => {
    const rows = frontRows(tile, shops);
    expect(rows.length).toBe(shops.length * FRONT_STRIDE);
    expect(rows.every(Number.isFinite)).toBe(true);
    for (const s of shops) {
      const l = layoutOf(s);
      expect(l.glass).toBeGreaterThan(1.8);
      expect(l.board + l.boardH).toBeLessThan(s.slot.height + 0.2);
    }
  });

  it('stays within its budget', () => {
    const report: string[] = [];
    let total = 0, spent = 0, worst = 0;
    for (const cell of new Set(shops.map(cellOf))) {
      const start = process.cpuUsage(), out = buildCell(tile, { ...input, cell }), ms = process.cpuUsage(start).user / 1000, triangles = ((out.solid?.indices.length ?? 0) + (out.goods?.indices.length ?? 0)) / 3 + out.signs.length * 2;
      total += triangles;
      spent = Math.max(spent, ms);
      report.push(`${shops.filter((s) => cellOf(s) === cell).length} shops: ${Math.round((out.solid?.indices.length ?? 0) / 3)} + ${Math.round((out.goods?.indices.length ?? 0) / 3)} triangles, ${out.signs.length} signs, ${ms.toFixed(0)} ms`);
      worst = Math.max(worst, triangles);
      expect(out.lamps.length).toBeLessThan(10);
      for (const s of out.signs) expect(s.text.trim().length).toBeGreaterThan(0);
      if (out.solid) expect(out.solid.positions.every(Number.isFinite)).toBe(true);
    }
    if (process.env.OWI_LIST) console.log(_, shops.length, 'fronts', Math.round(total / 1000), 'K triangles', spent.toFixed(0), 'ms\n ', report.join('\n  '));
    expect(worst).toBeLessThan(60_000);
    expect(new Set(shops.map((s) => s.trade)).size).toBeGreaterThan(15);
  });
});

describe('texts of the signs', () => {
  const texts: SignText[] = [{ text: 'Öz Çiğköfte', font: 'sans' }, { text: 'Şükrü', font: 'serif' }];
  const painted = (n: number): PaintedTexts => ({ sizes: Uint16Array.from([20, 10, 12, 9].slice(0, n * 2)), field: new Uint8Array(n > 1 ? 308 : 200).fill(7, 0, 200).fill(9, 200) });

  it('lie in the atlas while somebody holds them', () => {
    const atlas = new TextAtlas();
    expect(atlas.hold(texts[0]!)).toBe(false);
    atlas.put(texts, painted(2));
    atlas.put(texts.slice(0, 1), painted(1));
    expect(atlas.stats.texts).toBe(2);
    const [x, y, w, h, page] = atlas.place(texts[1]!), { data, width } = atlas.texture.image as { data: Uint8Array; width: number }, at = (dx: number, dy: number): number => data[(page * width + y * width + dy) * width + x * width + dx]!;
    expect([w * width, h * width]).toEqual([12, 9]);
    expect([at(0, 0), at(11, 8), at(12, 0), at(0, 9)]).toEqual([9, 9, 0, 0]);
    atlas.release(texts[0]!);
    expect(atlas.hold(texts[0]!)).toBe(true);
    for (let i = 0; i < 2; i++) atlas.release(texts[0]!);
    expect(atlas.hold(texts[0]!)).toBe(false);
  });

  it('are given back with the mesh, whose front looks out of the wall', () => {
    const atlas = new TextAtlas(), sign: ModelSign = { ...texts[1]!, corners: [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]], color: '#fff', background: '#a00', glow: 0.5 };
    atlas.put(texts, painted(2));
    const g = signMesh([sign], atlas)!;
    for (const t of texts) atlas.release(t);
    expect(atlas.stats.texts).toBe(1);
    expect([...g.getAttribute('normal').array.slice(0, 3)]).toEqual([0, 0, 1]);
    g.dispose();
    expect(atlas.stats.texts).toBe(0);
  });

  it('replace the atlas of the kit in its material', () => {
    const atlas = new TextAtlas(), m = shopSignMaterial(atlas), seen = new Set<unknown>();
    for (const part of [m.colorNode, (m as MeshStandardNodeMaterial).emissiveNode]) (part as Node).traverse((n) => {
      if ((n as TextureNode).isTextureNode) seen.add((n as TextureNode).value);
    });
    expect([...seen]).toEqual([atlas.texture]);
  });
});
