import type { RenderClass } from '@contracts';

/**
 * Pure data: every surface in the city. No three.js import, so builders can use it in workers and in Node.
 *
 * `texture` names a layer of the shared texture array (`@kit/render` surface-textures.ts); `metres` is the
 * real-world size of one texture repeat. Default tints are sRGB. Tintable layers have a mean albedo of 1, so the
 * tint is the average colour of the finished surface.
 */
export interface MaterialDef {
  id: string;
  index: number;
  renderClass: RenderClass;
  texture: TextureId;
  metres: number;
  tint: string;
  roughness: number;
  metalness: number;
  /** Normal map strength. */
  bump: number;
  /** 0..1 glow; `night` glows after sunset only. */
  emissive: number;
  glow: 'always' | 'night';
  /** Share of panes that are lit at night; 1 = no choice, all of them (see `glowSeeds`). */
  lit: number;
  /** Part of the tint that reflects light. A lit pane is dark glass by day: its tint is the colour of the lamp behind it. */
  shade: number;
  /** 0..1 part of the sunlight that comes out on the other side: cloth. */
  thin: number;
}

/** Layers of the texture array, in order. The array is built from CC0 sources by `tools/textures`. */
export const TEXTURE_IDS = [
  'flat', 'plaster', 'plaster-worn', 'concrete', 'limestone', 'ashlar-rough', 'marble', 'brick-red',
  'brick-byzantine', 'brick-old', 'roof-tile', 'lead-sheet', 'copper-patina', 'wood-siding', 'wood-dark', 'wood-deck',
  'metal-brushed', 'metal-rust', 'corrugated', 'asphalt', 'asphalt-worn', 'cobble', 'paving-slab', 'paving-interlock',
  'granite-slab', 'grass', 'dirt', 'gravel', 'sand', 'rock', 'iznik', 'mosaic',
  'fabric', 'leather', 'carpet', 'tile-white', 'parquet', 'curtain-wall', 'hedge', 'bark',
  'rubble', 'roof-tile-marseille', 'bark-plane', 'terrazzo', 'travertine', 'facade-mosaic', 'metal-plate', 'leaf-broad',
  'leaf-plane', 'leaf-cypress', 'leaf-pine', 'leaf-blossom', 'leaf-ivy', 'leaf-palm', 'grass-blades', 'stained-glass', 'kilim',
] as const;
export type TextureId = (typeof TEXTURE_IDS)[number];

/** Layers whose height channel is an opacity mask; only the `foliage` class cuts it out. */
export const MASK_TEXTURES: ReadonlySet<TextureId> = new Set<TextureId>(['leaf-broad', 'leaf-plane', 'leaf-cypress', 'leaf-pine', 'leaf-blossom', 'leaf-ivy', 'leaf-palm', 'grass-blades']);

/** Layers without joints or courses: a second, turned copy may be blended in to hide the repetition. */
export const LOOSE_TEXTURES: ReadonlySet<TextureId> = new Set<TextureId>(['plaster', 'plaster-worn', 'concrete', 'marble', 'asphalt', 'asphalt-worn', 'grass', 'dirt', 'gravel', 'sand', 'rock', 'hedge', 'terrazzo']);

/** Panes per texture repeat (u, v) of layers that show whole rows of windows; each pane lights up by itself. */
export const TEXTURE_PANES: Partial<Record<TextureId, readonly [number, number]>> = { 'curtain-wall': [4, 2] };

type Row = [id: string, texture: TextureId, metres: number, tint: string, roughness: number, metalness: number, bump: number, extra?: { cls?: RenderClass; emissive?: number; glow?: 'always' | 'night'; lit?: number; shade?: number; thin?: number }];

const ROWS: Row[] = [
  // plaster, concrete
  ['plaster', 'plaster', 3, '#e6d9c0', 0.92, 0, 0.6],
  ['plaster-worn', 'plaster-worn', 3, '#d8c8a8', 0.95, 0, 0.9],
  ['stucco-white', 'plaster', 3, '#f3efe6', 0.9, 0, 0.4],
  ['concrete', 'concrete', 3, '#b9b5ac', 0.9, 0, 0.6],
  ['concrete-dark', 'concrete', 3, '#7d7a74', 0.9, 0, 0.6],
  // stone
  ['limestone', 'limestone', 1.9, '#cfc5ad', 0.88, 0, 0.8],
  ['limestone-pale', 'limestone', 1.9, '#e2dac6', 0.86, 0, 0.7],
  ['limestone-smooth', 'concrete', 4, '#d6ccb4', 0.8, 0, 0.3],
  ['ashlar-rough', 'ashlar-rough', 2.4, '#a89a7e', 0.95, 0, 1.2],
  ['rubble-wall', 'rubble', 2, '#9a8c74', 0.97, 0, 1.4],
  ['marble', 'marble', 3, '#efece6', 0.35, 0, 0.2],
  ['marble-grey', 'marble', 3, '#c9c9c8', 0.35, 0, 0.2],
  ['marble-red', 'marble', 2, '#9c5a4c', 0.35, 0, 0.2],
  ['granite', 'granite-slab', 2, '#8d8a86', 0.55, 0, 0.4],
  ['basalt', 'granite-slab', 2, '#4b4a49', 0.6, 0, 0.4],
  // brick
  ['brick', 'brick-red', 1.6, '#a5553d', 0.92, 0, 1],
  ['brick-pink', 'brick-red', 1.6, '#c4765f', 0.92, 0, 0.8],
  ['brick-byzantine', 'brick-byzantine', 3, '#b98f6d', 0.93, 0, 1.1],
  ['brick-old', 'brick-old', 2.2, '#8f5a45', 0.95, 0, 1.2],
  // roofs
  ['roof-tile', 'roof-tile', 2.4, '#b4553a', 0.85, 0, 1.3],
  ['roof-tile-old', 'roof-tile', 2.4, '#8d5442', 0.92, 0, 1.4],
  ['roof-tile-marseille', 'roof-tile-marseille', 2.2, '#ad5b41', 0.88, 0, 1.2],
  ['lead', 'lead-sheet', 3, '#8b959c', 0.55, 0.35, 0.8],
  ['lead-dark', 'lead-sheet', 3, '#6a757c', 0.6, 0.35, 0.8],
  ['copper-green', 'copper-patina', 3, '#6fa38c', 0.65, 0.2, 0.5],
  ['roof-felt', 'concrete', 4, '#6d6a66', 0.96, 0, 0.5],
  // metal
  ['gold', 'metal-brushed', 1, '#e3b94a', 0.28, 1, 0.1],
  ['brass', 'metal-brushed', 1, '#b98d3e', 0.35, 1, 0.2],
  ['steel', 'metal-brushed', 1, '#b7bcc0', 0.38, 0.9, 0.2],
  ['chrome', 'flat', 1, '#dfe3e6', 0.08, 1, 0],
  ['metal-painted', 'flat', 1, '#5a6268', 0.5, 0.25, 0],
  ['iron-black', 'flat', 1, '#24262a', 0.55, 0.5, 0],
  ['rust', 'metal-rust', 2, '#94583a', 0.9, 0.4, 1],
  ['corrugated', 'corrugated', 2, '#9aa3a8', 0.55, 0.5, 1],
  ['metal-plate', 'metal-plate', 0.6, '#8b9196', 0.45, 0.7, 0.8],
  // wood
  ['wood-painted', 'wood-siding', 2.6, '#e8e0cf', 0.75, 0, 0.8],
  ['wood-weathered', 'wood-siding', 2.6, '#8d7a64', 0.92, 0, 1.1],
  ['wood-dark', 'wood-dark', 1.2, '#5c3d28', 0.65, 0, 0.7],
  ['wood-light', 'wood-dark', 1.2, '#b98d5e', 0.65, 0, 0.6],
  ['wood-deck', 'wood-deck', 1.2, '#8a745c', 0.85, 0, 0.9],
  // ground
  ['asphalt', 'asphalt', 4, '#4a4a4d', 0.92, 0, 0.6],
  ['asphalt-worn', 'asphalt-worn', 5, '#5a5957', 0.94, 0, 0.7],
  ['cobble', 'cobble', 1.8, '#77736d', 0.88, 0, 1.4],
  ['paving-slab', 'paving-slab', 2.8, '#a7a299', 0.9, 0, 0.8],
  ['paving-interlock', 'paving-interlock', 1.5, '#9c8f84', 0.92, 0, 1],
  ['plaza-stone', 'granite-slab', 3, '#b5afa4', 0.75, 0, 0.5],
  ['kerb', 'concrete', 2, '#a9a69f', 0.88, 0, 0.5],
  ['grass', 'grass', 2, '#6d8a43', 0.98, 0, 1],
  ['dirt', 'dirt', 3, '#8a7355', 0.98, 0, 1],
  ['gravel', 'gravel', 2, '#8d8881', 0.97, 0, 1.4],
  ['sand', 'sand', 3, '#d3bf94', 0.97, 0, 0.7],
  ['rock', 'rock', 5, '#8b8478', 0.95, 0, 1.4],
  ['line-white', 'flat', 1, '#e9e8e2', 0.75, 0, 0],
  ['line-yellow', 'flat', 1, '#e2b32c', 0.75, 0, 0],
  // decoration
  ['iznik', 'iznik', 1, '#ffffff', 0.25, 0, 0.3],
  ['mosaic', 'mosaic', 1, '#ffffff', 0.4, 0, 0.5],
  ['fabric', 'fabric', 1, '#c94f3d', 0.95, 0, 0.6, { thin: 0.35 }],
  ['canvas-awning', 'fabric', 1.5, '#b23a2e', 0.9, 0, 0.4, { thin: 0.6 }],
  ['leather', 'leather', 1, '#5b3a29', 0.55, 0, 0.6],
  ['carpet', 'carpet', 2, '#a03028', 0.98, 0, 0.7],
  ['kilim', 'kilim', 1.6, '#ffffff', 0.98, 0, 0.6],
  ['tile-white', 'tile-white', 1.2, '#eef0ee', 0.2, 0, 0.5],
  ['terrazzo', 'terrazzo', 1, '#d8d4ca', 0.4, 0, 0.1],
  ['travertine', 'travertine', 2.4, '#d9cbb0', 0.6, 0, 0.4],
  ['facade-mosaic', 'facade-mosaic', 0.6, '#c9bfa6', 0.35, 0, 0.5],
  ['parquet', 'parquet', 1.4, '#a9763f', 0.45, 0, 0.4],
  ['plastic', 'flat', 1, '#d9d9d6', 0.45, 0, 0],
  ['rubber', 'flat', 1, '#1b1b1d', 0.95, 0, 0],
  ['paper', 'flat', 1, '#f1ead8', 0.95, 0, 0],
  ['skin', 'flat', 1, '#d9a27e', 0.6, 0, 0],
  ['food', 'flat', 1, '#c98a45', 0.7, 0, 0],
  ['black', 'flat', 1, '#101113', 0.85, 0, 0],
  ['white', 'flat', 1, '#f4f4f2', 0.7, 0, 0],
  // plants
  ['bark', 'bark', 1, '#6b5a48', 0.97, 0, 1.2],
  ['hedge', 'hedge', 1.5, '#4c6b34', 0.97, 0, 1.2],
  ['bark-plane', 'bark-plane', 1.4, '#a59c80', 0.9, 0, 0.7],
  ['leaves', 'leaf-broad', 1.4, '#5d7d3a', 0.75, 0, 0.8, { cls: 'foliage' }],
  ['leaves-plane', 'leaf-plane', 1.6, '#6b8a3c', 0.75, 0, 0.8, { cls: 'foliage' }],
  ['leaves-cypress', 'leaf-cypress', 1, '#35502f', 0.85, 0, 0.8, { cls: 'foliage' }],
  ['leaves-pine', 'leaf-pine', 1, '#48683a', 0.8, 0, 0.8, { cls: 'foliage' }],
  ['leaves-judas', 'leaf-blossom', 1, '#c2578f', 0.8, 0, 0.6, { cls: 'foliage' }],
  ['leaves-ivy', 'leaf-ivy', 1.2, '#4d6b33', 0.6, 0, 0.8, { cls: 'foliage' }],
  ['leaves-palm', 'leaf-palm', 1.6, '#64803f', 0.6, 0, 0.8, { cls: 'foliage' }],
  ['grass-blades', 'grass-blades', 0.6, '#6d8a43', 0.8, 0, 0.6, { cls: 'foliage' }],
  // glass and light
  ['glass', 'flat', 1, '#8fa9b5', 0.06, 0, 0, { cls: 'glass' }],
  ['glass-dark', 'flat', 1, '#2b3740', 0.08, 0, 0, { cls: 'glass' }],
  ['glass-lit', 'flat', 1, '#ffd9a0', 0.1, 0, 0, { emissive: 0.9, glow: 'night', shade: 0.12 }],
  ['window', 'flat', 1, '#38464f', 0.08, 0.3, 0, { emissive: 0.25, glow: 'night', lit: 0.5 }],
  ['curtain-wall', 'curtain-wall', 6, '#6d8ea3', 0.12, 0.55, 0.3, { emissive: 0.2, glow: 'night', lit: 0.3 }],
  ['stained-glass', 'stained-glass', 0.8, '#ffffff', 0.15, 0, 0, { emissive: 0.7, glow: 'night', shade: 0.4 }],
  ['lamp', 'flat', 1, '#fff1d0', 0.4, 0, 0, { emissive: 1, glow: 'night' }],
  ['led-white', 'flat', 1, '#ffffff', 0.4, 0, 0, { emissive: 0.5, glow: 'always', shade: 0.2 }],
  ['led-red', 'flat', 1, '#ff2a1c', 0.4, 0, 0, { emissive: 0.5, glow: 'always', shade: 0.2 }],
  ['led-amber', 'flat', 1, '#ff9a1c', 0.4, 0, 0, { emissive: 0.5, glow: 'always', shade: 0.2 }],
  ['led-green', 'flat', 1, '#28e070', 0.4, 0, 0, { emissive: 0.5, glow: 'always', shade: 0.2 }],
  ['led-blue', 'flat', 1, '#2c6bff', 0.4, 0, 0, { emissive: 0.5, glow: 'always', shade: 0.2 }],
  ['neon', 'flat', 1, '#ff4fa0', 0.4, 0, 0, { emissive: 0.7, glow: 'night' }],
  // vehicles
  ['paint', 'flat', 1, '#ffffff', 0.32, 0.1, 0, { cls: 'paint' }],
  ['paint-2', 'flat', 1, '#ffffff', 0.32, 0.1, 0, { cls: 'paint' }],
  ['headlight', 'flat', 1, '#eef4ff', 0.12, 0, 0, { emissive: 0.5, glow: 'night' }],
  ['taillight', 'flat', 1, '#a3120c', 0.2, 0, 0, { emissive: 0.35, glow: 'night' }],
  ['indicator', 'flat', 1, '#e07a10', 0.2, 0, 0],
  ['carbon', 'fabric', 0.3, '#1d1e20', 0.35, 0.2, 0.3],
];

export const MATERIALS: readonly MaterialDef[] = ROWS.map(([id, texture, metres, tint, roughness, metalness, bump, extra], index) => ({
  id, index, texture, metres, tint, roughness, metalness, bump,
  renderClass: extra?.cls ?? 'solid', emissive: extra?.emissive ?? 0, glow: extra?.glow ?? 'always', lit: extra?.lit ?? 1, shade: extra?.shade ?? 1, thin: extra?.thin ?? 0,
}));

const BY_ID = new Map(MATERIALS.map((m) => [m.id, m]));

export function material(id: string): MaterialDef {
  const m = BY_ID.get(id);
  if (m) return m;
  const near = MATERIALS.map((x) => x.id).filter((x) => x.includes(id.slice(0, 4)) || id.includes(x.slice(0, 4)));
  throw new Error(`Unknown material "${id}". ${near.length ? `Did you mean: ${near.join(', ')}?` : `Available: ${MATERIALS.map((x) => x.id).join(', ')}`}`);
}
