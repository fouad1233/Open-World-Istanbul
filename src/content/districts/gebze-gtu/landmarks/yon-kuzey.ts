import type { LandmarkBuilder } from '@contracts';
import { signpost } from './parts/signpost.ts';

/** Direction sign in the northern half, at the bridge over the stream. Origin: middle. */
export default { build: (b) => signpost(b, [['REKTÖRLÜK', 'left'], ['KONGRE MERKEZİ', 'ahead'], ['MÜHENDİSLİK FAKÜLTESİ', 'ahead'], ['YABANCI DİLLER', 'right'], ['ÖĞRENCİ YEMEKHANESİ', 'right'], ['CAMİ', 'left']]) } satisfies LandmarkBuilder;
