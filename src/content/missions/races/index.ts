import type { MissionDef } from '@contracts';
import '@contracts/ext/missions.ts';
import { t } from '../words.ts';
import { RACES, type RaceEntry } from './courses.ts';

const PLACES = [t('birinci', 'first'), t('ikinci', 'second'), t('üçüncü', 'third')];

const mission = ({ name, about, course, money, hour, talk, requires, start }: RaceEntry): MissionDef => ({
  id: course.id, name, about, course, kind: 'race', requires,
  start: { at: start ?? [course.via[0]![0], course.via[0]![1]], prompt: t(`Yarış: ${name.tr}`, `Race: ${name.en}`) },
  needs: ['vehicles', 'player', ...(course.kind === 'road' ? ['roads' as const] : [])],
  async run(m) {
    const sky = m.game.services.tryGet('environment');
    if (hour !== undefined && !m.memory.hour) {
      m.memory.hour = true;
      sky?.setTime(hour);
    }
    await m.step('talk', async () => {
      for (const [who, text] of talk) await m.say(who, text);
    });
    const r = await m.race(course), trial = m.memory.trial === true, minutes = `${Math.floor(r.seconds / 60)}:${String(Math.floor(r.seconds % 60)).padStart(2, '0')}`;
    if (trial ? !r.medal : r.place > 3) m.fail(trial ? t(`${minutes} ile madalya çıkmadı.`, `${minutes} is not enough for a medal.`) : t(`${r.place}. oldun. İlk üçe girmen lazım.`, `You came in number ${r.place}. You need to be in the first three.`));
    const share = trial ? { gold: 0.6, silver: 0.4, bronze: 0.25 }[r.medal!] : [1, 0.6, 0.35][r.place - 1]!;
    m.pay(money * share, `job:${course.id}`);
    await m.say(talk[0]![0], trial ? t(`${minutes}! ${r.record ? 'Yeni rekor bu!' : 'Güzel tur attın.'}`, `${minutes}! ${r.record ? 'That is a new record!' : 'A fine run.'}`)
      : t(`${PLACES[r.place - 1]!.tr[0]!.toLocaleUpperCase('tr')}${PLACES[r.place - 1]!.tr.slice(1)} geldin, helal olsun!`, `You came in ${PLACES[r.place - 1]!.en}, well done!`));
  },
});

export default RACES.map(mission);
