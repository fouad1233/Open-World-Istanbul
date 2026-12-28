import type { LandmarkBuilder } from '@contracts';
import { signpost } from './parts/signpost.ts';

/** Direction sign inside the main gate. Origin: middle; -Z faces those who arrive. */
export default { build: (b) => signpost(b, [['ÖĞRENCİ İŞLERİ', 'ahead'], ['REKTÖRLÜK', 'ahead'], ['MİMARLIK FAKÜLTESİ', 'right'], ['İŞLETME FAKÜLTESİ', 'ahead'], ['KÜTÜPHANE', 'left'], ['MARMARAY', 'left']]) } satisfies LandmarkBuilder;
