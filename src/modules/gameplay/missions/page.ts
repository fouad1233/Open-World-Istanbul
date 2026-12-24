import type { GameContext, LocalText, MissionDef } from '@contracts';
import type { Medal } from '@contracts/ext/missions.ts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import '@contracts/ext/ui.ts';
import './missions.css';
import type { Missions } from './missions.ts';
import { lapTime } from './run/words.ts';

const GROUPS: ReadonlyArray<readonly [MissionDef['kind'], LocalText]> = [
  ['tutorial', { tr: 'Başlangıç', en: 'Getting started' }], ['story', { tr: 'Hikâye', en: 'Story' }], ['job', { tr: 'İşler', en: 'Jobs' }],
  ['race', { tr: 'Yarışlar', en: 'Races' }], ['challenge', { tr: 'Meydan okumalar', en: 'Challenges' }],
];
const MEDALS: Record<Medal, LocalText> = { gold: { tr: 'Altın', en: 'Gold' }, silver: { tr: 'Gümüş', en: 'Silver' }, bronze: { tr: 'Bronz', en: 'Bronze' } };

const el = (tag: string, name: string, ...children: Node[]): HTMLElement => {
  const e = document.createElement(tag);
  e.className = name;
  e.append(...children);
  return e;
};

/** All missions with medals and best results, and the way to each of them. */
export function missionPage(ctx: GameContext, missions: Missions): MenuPage {
  return {
    id: 'missions', title: { tr: 'Görevler', en: 'Missions' }, where: 'pause', order: 45,
    open(host) {
      const ui = ctx.services.get('ui'), menus = ctx.services.tryGet('menus'), map = ctx.services.tryGet('map');
      const say = (tag: string, name: string, text: LocalText): HTMLElement => {
        const e = el(tag, name);
        ui.write(e, text);
        return e;
      };
      const button = (text: LocalText, run: () => void): HTMLElement => {
        const b = say('button', 'mission-button', text);
        b.addEventListener('click', run);
        return b;
      };
      const root = el('div', 'mission-page');
      const active = missions.active;
      if (active) {
        root.append(el('div', 'mission-now', say('span', 'ui-caps', { tr: 'Şu an', en: 'Now' }), say('strong', '', active.name), button({ tr: 'Görevi bırak', en: 'Give it up' }, () => {
          missions.skip();
          menus?.close();
        })));
      }
      for (const [kind, title] of GROUPS) {
        const list = [...missions.all.values()].filter((d) => d.kind === kind && (missions.open(d) || missions.isDone(d.id)));
        if (!list.length) continue;
        const done = list.filter((d) => missions.isDone(d.id)).length;
        root.append(el('h3', 'mission-group', say('span', '', title), document.createTextNode(` ${done}/${list.length}`)));
        const grid = el('div', 'mission-grid');
        for (const def of list) {
          const record = missions.record(def.course?.id ?? def.id), card = el('div', `mission-card${missions.isDone(def.id) ? ' done' : ''}`, say('strong', '', def.name));
          if (def.about) card.append(say('p', '', def.about));
          const foot = el('div', 'mission-foot');
          if (record?.medal) foot.append(say('span', `mission-medal ${record.medal}`, MEDALS[record.medal]));
          if (record && def.kind === 'race') foot.append(document.createTextNode(lapTime(record.best)));
          if (def.start && map && missions.open(def)) {
            foot.append(button({ tr: 'Yol göster', en: 'Show the way' }, () => {
              const at = ctx.services.tryGet('world')?.toLocal(def.start!.at);
              if (at) map.setWaypoint(at);
              menus?.close();
            }));
          } else if (!def.start && !active) {
            foot.append(button({ tr: 'Başla', en: 'Start' }, () => {
              menus?.close();
              void missions.start(def.id);
            }));
          }
          card.append(foot);
          grid.append(card);
        }
        root.append(grid);
      }
      host.append(root);
    },
  };
}
