import type { GameSettings, QualityLevel, QualityPreset } from '@contracts';
import type { GpuInfo } from './gpu.ts';

/** `maxPixels` of the scene, `canvasPixels` of the picture it is enlarged to. */
type PresetTable = Record<QualityLevel, Readonly<QualityPreset & { maxPixels: number; canvasPixels: number }>>;

/** Below this the streets turn to mush, however well the picture is enlarged. */
const LEAST_PIXELS = 0.65e6;
/** On a screen with small pixels the scene gets this share of its budget: two thirds of the canvas along each side, what FSR calls "quality". */
const DENSE = 0.8, DENSE_FROM = 1.5;

/**
 * Share of the pixels per side that a preset gives, in steps too small to be seen one by one. Above 1 only for a card that is too weak for the next preset
 * and has room left (`calibration.ts`): then its scene may grow up to the pixels of the screen.
 */
export const SCALES = [0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.1, 1.2, 1.3, 1.4, 1.5] as const;

/** Everything a visual system needs to know to stay inside the frame budget. Radii and distances in metres. */
export const PRESETS: PresetTable = {
  low: {
    level: 'low', renderScale: 0.8, maxPixels: 0.95e6, canvasPixels: 2.1e6, shadowMapSize: 1024, shadowDistance: 90, shadowCascades: 1,
    nearRadius: 220, midRadius: 900, farRadius: 14000, density: 0.35, maxLights: 8,
    ambientOcclusion: false, bloom: false, antialias: 'traa', reflections: 'sky', maxVehicles: 24, maxPedestrians: 24,
  },
  medium: {
    level: 'medium', renderScale: 1, maxPixels: 2.1e6, canvasPixels: 3.7e6, shadowMapSize: 1536, shadowDistance: 160, shadowCascades: 2,
    nearRadius: 320, midRadius: 1500, farRadius: 28000, density: 0.65, maxLights: 16,
    ambientOcclusion: true, bloom: true, antialias: 'traa', reflections: 'sky', maxVehicles: 45, maxPedestrians: 50,
  },
  high: {
    level: 'high', renderScale: 1, maxPixels: 3.7e6, canvasPixels: 5.2e6, shadowMapSize: 2048, shadowDistance: 260, shadowCascades: 3,
    nearRadius: 450, midRadius: 2200, farRadius: 45000, density: 1, maxLights: 32,
    ambientOcclusion: true, bloom: true, antialias: 'traa', reflections: 'sky', maxVehicles: 70, maxPedestrians: 90,
  },
  ultra: {
    level: 'ultra', renderScale: 1, maxPixels: 8.3e6, canvasPixels: 8.3e6, shadowMapSize: 3072, shadowDistance: 400, shadowCascades: 4,
    nearRadius: 650, midRadius: 3200, farRadius: 60000, density: 1, maxLights: 32,
    ambientOcclusion: true, bloom: true, antialias: 'traa', reflections: 'ssr', maxVehicles: 100, maxPedestrians: 140,
  },
};

export const LEVELS: readonly QualityLevel[] = ['low', 'medium', 'high', 'ultra'];

/**
 * What a phone leaves out of everything above `low`. Its screen is small and it has no fan: fewer pixels under the same sharp enlargement
 * and one shadow map are the difference between warm and hot.
 */
const HANDHELD = {
  maxPixels: 0.75e6, canvasPixels: 2.1e6, shadowMapSize: 1024, shadowDistance: 100, shadowCascades: 1, nearRadius: 260, midRadius: 1100, farRadius: 16000,
  density: 0.45, maxLights: 8, ambientOcclusion: false, bloom: false, antialias: 'traa', reflections: 'sky', maxVehicles: 30, maxPedestrians: 32,
} as const;

const preset = (level: QualityLevel, handheld: boolean): PresetTable[QualityLevel] => (handheld && level !== 'low' ? { ...PRESETS[level], ...HANDHELD } : PRESETS[level]);

/** The preset with the player's own settings on top. Shadows off means zero cascades. */
export function presetFor(level: QualityLevel, settings: Pick<GameSettings, 'viewDistance' | 'shadows'>, handheld = false): QualityPreset {
  const { maxPixels: _scene, canvasPixels: _canvas, ...p } = preset(level, handheld);
  const v = settings.viewDistance;
  return {
    ...p, nearRadius: p.nearRadius * v, midRadius: p.midRadius * v, farRadius: p.farRadius * v,
    ...(settings.shadows ? {} : { shadowMapSize: 0, shadowDistance: 0, shadowCascades: 0 }),
  };
}

export interface Machine {
  gpu: Pick<GpuInfo, 'backend' | 'name' | 'software' | 'maxTextureSize'>;
  mobile: boolean;
  /** Gigabytes, 8 when the browser does not say. */
  memory: number;
  cores: number;
  /** The name of the chip where the card itself only says who made it (Apple, in WebGPU). */
  chip?: string;
}

/** The plain ones of Apple's chips have a quarter of the graphics cores of a Max: an M1 needs 15 to 20 ms for `low`. Safari names none of them. */
function appleLevel(chip: string): QualityLevel {
  const [, generation, kind] = /apple m(\d+)(?: (pro|max|ultra))?/i.exec(chip) ?? [];
  return kind ? 'high' : generation === '1' ? 'low' : 'medium';
}

/**
 * Chrome keeps WebGPU from Samsung's own chips (Galaxy S26 in Europe and Turkey) however strong they are, so with WebGL2 only the name tells:
 * Xclipse from the Galaxy S24 on, Adreno from the S22 on, Mali and Immortalis from 2022 on.
 */
function strongChip(name: string): boolean {
  const from: readonly (readonly [RegExp, number])[] = [[/xclipse\D*(\d+)/i, 940], [/adreno\D*(\d+)/i, 730], [/(?:mali|immortalis)-g(\d+)/i, 710]];
  return from.some(([chip, least]) => Number(chip.exec(name)?.[1] ?? 0) >= least);
}

/** First guess before anything was measured, and the highest level the measurement may climb to. */
export function guessLevel({ gpu, mobile, memory, cores, chip = gpu.name }: Machine): { level: QualityLevel; max: QualityLevel } {
  if (gpu.software) return { level: 'low', max: 'low' };
  if (mobile) {
    // The best phones of the last years draw as much as a desktop card of the middle class; 8 is the most a browser admits to.
    const strong = cores >= 8 && (gpu.backend === 'webgpu' ? gpu.maxTextureSize >= 8192 : strongChip(gpu.name));
    return { level: strong && memory >= 8 ? 'medium' : 'low', max: strong && memory >= 6 ? 'medium' : 'low' };
  }
  if (memory <= 4 || cores <= 2 || gpu.maxTextureSize < 8192) return { level: 'low', max: 'medium' };
  const n = gpu.name.toLowerCase();
  const strong = /nvidia|geforce|rtx|radeon (rx|pro)|rdna|arc|xe-?2?-?hpg|apple|metal/.test(n);
  // A guess that is too high costs most: should the measurement not come to an end behind the loading screen, the game begins with it, and every step down
  // builds all shaders anew before the eyes of the player.
  const level = /apple|metal/.test(n) ? appleLevel(chip) : strong ? 'high' : 'medium';
  // WebGL2 costs more processor time per draw call.
  if (gpu.backend === 'webgl2') return { level: strong && level !== 'low' ? 'medium' : 'low', max: 'high' };
  return { level, max: strong ? 'ultra' : 'high' };
}

/** Pixels of the scene per CSS pixel: sharp, but never more than the level can shade, and never so few that the picture is lost. */
export function pixelRatio(level: QualityLevel, width: number, height: number, deviceRatio: number, scale: number, handheld = false): number {
  const p = preset(level, handheld), area = Math.max(1, width * height), native = Math.min(deviceRatio, 2);
  const enlarged = !handheld && deviceRatio >= DENSE_FROM, most = p.maxPixels * (enlarged ? DENSE : 1);
  const wanted = Math.min(native, Math.min(native * p.renderScale, Math.sqrt(most / area)) * scale);
  return Math.max(wanted, Math.min(native, Math.sqrt(LEAST_PIXELS / area)));
}

/**
 * Pixels of the canvas per CSS pixel. The scene is enlarged to it; a canvas smaller than the screen is only stretched by the browser. Phones have 3.
 * `spare` = the scene has more pixels than usual: the canvas of the next preset, or the browser would smear them again.
 */
export function canvasRatio(level: QualityLevel, width: number, height: number, deviceRatio: number, handheld = false, spare = false): number {
  const { canvasPixels } = preset(LEVELS[Math.min(LEVELS.indexOf(level) + (spare ? 1 : 0), LEVELS.length - 1)]!, handheld);
  return Math.min(deviceRatio, 3, Math.sqrt(canvasPixels / Math.max(1, width * height)));
}
