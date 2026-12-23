import type { CheatDef, LocalText, MissionDef } from '@contracts';

/** Words for the events that deserve a banner or a line. Pure, so they can be read and tested in one place. */

export interface Banner {
  text: LocalText;
  subtitle?: LocalText;
  style: 'success' | 'failure' | 'plain';
  seconds: number;
}

type MissionResult = 'done' | 'failed' | 'skipped';

/** Skipped missions end quietly. `reward` is already formatted for both languages. */
export function missionBanner(mission: Pick<MissionDef, 'name' | 'kind'> | undefined, result: MissionResult, reward?: LocalText): Banner | null {
  if (result === 'skipped') return null;
  const done = result === 'done';
  const race = mission?.kind === 'race';
  const text: LocalText = done
    ? race ? { tr: 'Yarış bitti', en: 'Race finished' } : { tr: 'Görev tamam', en: 'Mission passed' }
    : race ? { tr: 'Yarış kaybedildi', en: 'Race lost' } : { tr: 'Görev başarısız', en: 'Mission failed' };
  const parts = [mission?.name, done ? reward : undefined].filter((t) => t !== undefined);
  const subtitle = parts.length ? { tr: parts.map((t) => t.tr).join('  ·  '), en: parts.map((t) => t.en).join('  ·  ') } : undefined;
  return { text, subtitle, style: done ? 'success' : 'failure', seconds: done ? 5 : 4 };
}

export function cheatBanner(cheat: Pick<CheatDef, 'name' | 'toggle'> | undefined, code: string, active: boolean): Banner {
  const text: LocalText = !cheat?.toggle ? { tr: 'Hile tuttu', en: 'Cheat used' } : active ? { tr: 'Hile açık', en: 'Cheat on' } : { tr: 'Hile kapalı', en: 'Cheat off' };
  return { text, subtitle: cheat?.name ?? { tr: code, en: code }, style: 'plain', seconds: 2.6 };
}

const FOUND: Record<string, LocalText> = {
  bead: { tr: 'Nazar boncuğu bulundu', en: 'Blue bead found' },
  photo: { tr: 'Manzara çekildi', en: 'View photographed' },
};

export function foundLine(kind: string, found: number, total: number): LocalText {
  const what = FOUND[kind] ?? { tr: 'Yeni bir şey buldun', en: 'You found something' };
  return { tr: `${what.tr}: ${found} / ${total}`, en: `${what.en}: ${found} of ${total}` };
}

export const DEATH: Banner = { text: { tr: 'Hastanelik oldun', en: 'Off to hospital' }, style: 'failure', seconds: 5 };
