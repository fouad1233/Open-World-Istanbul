import type { LocalText } from '@contracts';

/** What drivers shout out of the window. */
export const SHOUTS: Record<'blocked' | 'hit' | 'crossing', readonly LocalText[]> = {
  blocked: [
    { tr: 'Kardeşim çekil şu yoldan!', en: 'Get off the road, brother!' },
    { tr: 'Yolun ortasında ne dikiliyorsun?', en: 'Why are you standing in the middle of the road?' },
    { tr: 'Hadi be, akşama kadar bekleyecek miyiz?', en: 'Come on, are we to wait here till tonight?' },
    { tr: 'Abi çek şunu, trafik kilitlendi!', en: 'Move it, mate, you are blocking everyone!' },
  ],
  hit: [
    { tr: 'Kör müsün be adam! Boyam gitti!', en: 'Are you blind? Look at my paint!' },
    { tr: 'Ehliyeti bakkaldan mı aldın?', en: 'Did you get your licence at the corner shop?' },
    { tr: 'Dur kaçma, tutanak tutacağız!', en: 'Stop, don’t run off, we need a report!' },
    { tr: 'Yandı benim kasko...', en: 'There goes my insurance...' },
  ],
  crossing: [
    { tr: 'Önüne baksana!', en: 'Watch where you are going!' },
    { tr: 'Canına mı susadın?', en: 'Are you tired of living?' },
  ],
};
