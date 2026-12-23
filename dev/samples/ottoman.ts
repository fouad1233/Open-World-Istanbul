import type { ModelBuilderApi } from '@contracts';
import { drum, leadDome, littleDome, pendentiveMass, semiDome, weightTower } from '../../src/kit/ottoman/domes.ts';
import { imperialMosque } from '../../src/kit/ottoman/mosques/imperial.ts';
import { IMPERIAL_MOSQUES } from '../../src/kit/ottoman/mosques/presets.ts';
import { minaret } from '../../src/kit/ottoman/minaret.ts';
import { facade } from '../../src/kit/ottoman/windows.ts';

export function a(b: ModelBuilderApi): void {
  pendentiveMass(b, { span: 27, h: 18, drumR: 12.4, tympana: [true, false, false, false] });
  b.at(0, 18, 0, () => { drum(b, { r: 12.4, h: 4, windows: 28 }); b.at(0, 4, 0, () => leadDome(b, { r: 12.2 })); });
  for (const x of [-13, 13]) for (const z of [-13, 13]) b.at(x, 0, z, () => weightTower(b, { r: 2.3, h: 17 }));
  b.at({ x: -13.5, ry: Math.PI / 2, y: 6 }, () => semiDome(b, { r: 11.5, drum: 2.8, rise: 9 }));
  b.at(26, 0, -8, () => littleDome(b, 2.5));
}
export function c(b: ModelBuilderApi): void {
  (['classical', 'fluted', 'baroque', 'empire', 'brick'] as const).forEach((style, i) => b.at((i - 2) * -8, 0, 0, () => minaret(b, { height: [64, 60, 52, 42, 32][i]!, style })));
}
export function d(b: ModelBuilderApi): void {
  facade(b, { length: 24, h: 12, rows: [{ kind: 'grille', w: 1.6, h: 2.4, y: 1.2, count: 5 }, { kind: 'lattice', w: 1.4, h: 2.8, y: 7, count: 7 }] });
  b.at(-26, 0, 0, () => facade(b, { length: 24, h: 12, rows: [{ kind: 'tall', w: 1.8, h: 5, y: 1.2, count: 5 }, { kind: 'round', w: 1.4, h: 1.4, y: 8, count: 5 }] }));
}

export const suleymaniye = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.suleymaniye);
export const sultanahmet = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.sultanahmet);
export const yeniCami = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.yeniCami);
export const fatih = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.fatih);
export const sehzade = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.sehzade);
export const mihrimah = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.mihrimahEdirnekapi);
export const mihrimahUskudar = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.mihrimahUskudar);
export const nuruosmaniye = (b: ModelBuilderApi): void => imperialMosque(b, IMPERIAL_MOSQUES.nuruosmaniye);
