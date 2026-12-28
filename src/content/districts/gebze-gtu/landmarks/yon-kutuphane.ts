import type { LandmarkBuilder } from '@contracts';
import { signpost } from './parts/signpost.ts';

/** Direction sign at the crossing before the library. Origin: middle. */
export default { build: (b) => signpost(b, [['KÜTÜPHANE', 'left'], ['MERKEZİ DERSLİKLER', 'right'], ['BİLGİSAYAR MÜHENDİSLİĞİ', 'ahead'], ['ELEKTRONİK MÜHENDİSLİĞİ', 'ahead'], ['HAVACILIK VE UZAY', 'left'], ['TEMEL BİLİMLER', 'right']]) } satisfies LandmarkBuilder;
