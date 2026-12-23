import type { QualityLevel, QualityPreset } from '@contracts';

/** Everything a visual system needs to know to stay inside the frame budget. Radii and distances in metres. */
export const PRESETS: Record<QualityLevel, Readonly<QualityPreset>> = {
  low: {
    level: 'low', renderScale: 0.75, shadowMapSize: 1024, shadowDistance: 90, shadowCascades: 1,
    nearRadius: 220, midRadius: 900, farRadius: 12000, density: 0.35, maxLights: 8,
    ambientOcclusion: false, bloom: false, antialias: 'fxaa', reflections: 'sky', maxVehicles: 24, maxPedestrians: 24,
  },
  medium: {
    level: 'medium', renderScale: 1, shadowMapSize: 1536, shadowDistance: 160, shadowCascades: 2,
    nearRadius: 320, midRadius: 1500, farRadius: 25000, density: 0.6, maxLights: 16,
    ambientOcclusion: false, bloom: true, antialias: 'fxaa', reflections: 'sky', maxVehicles: 45, maxPedestrians: 50,
  },
  high: {
    level: 'high', renderScale: 1, shadowMapSize: 2048, shadowDistance: 260, shadowCascades: 3,
    nearRadius: 450, midRadius: 2200, farRadius: 45000, density: 1, maxLights: 32,
    ambientOcclusion: true, bloom: true, antialias: 'smaa', reflections: 'sky', maxVehicles: 70, maxPedestrians: 90,
  },
  ultra: {
    level: 'ultra', renderScale: 1, shadowMapSize: 3072, shadowDistance: 400, shadowCascades: 4,
    nearRadius: 650, midRadius: 3200, farRadius: 60000, density: 1, maxLights: 32,
    ambientOcclusion: true, bloom: true, antialias: 'traa', reflections: 'ssr', maxVehicles: 100, maxPedestrians: 140,
  },
};
