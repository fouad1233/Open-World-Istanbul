import type { CheatDef, LocalText, ServiceName } from '@contracts';

/** What is missing, in the words of the player. */
const MISSING: Partial<Record<ServiceName, LocalText>> = {
  characters: { tr: 'İnsanlar', en: 'The people' },
  npcs: { tr: 'Sokaktaki insanlar', en: 'The people in the streets' },
  wanted: { tr: 'Polis', en: 'The police' },
  combat: { tr: 'Silahlar', en: 'Weapons' },
  rails: { tr: 'Raylar', en: 'The rails' },
  roads: { tr: 'Trafik', en: 'Traffic' },
  map: { tr: 'Harita', en: 'The map' },
  inventory: { tr: 'Çanta', en: 'The backpack' },
  animals: { tr: 'Hayvanlar', en: 'The animals' },
  vehicles: { tr: 'Araçlar', en: 'Vehicles' },
  environment: { tr: 'Hava durumu', en: 'The weather' },
};

export function missingText(service: ServiceName): LocalText {
  const what = MISSING[service] ?? { tr: 'Bunun için gereken şey', en: 'What this needs' };
  return { tr: `Hile doğru ama ${what.tr.toLocaleLowerCase('tr')} henüz şehre gelmedi.`, en: `The code is right. ${what.en}: not in town yet.` };
}

export const CATEGORIES: ReadonlyArray<{ id: CheatDef['category']; name: LocalText }> = [
  { id: 'player', name: { tr: 'Oyuncu', en: 'Player' } },
  { id: 'vehicle', name: { tr: 'Araçlar', en: 'Vehicles' } },
  { id: 'world', name: { tr: 'Hava ve zaman', en: 'Weather and time' } },
  { id: 'people', name: { tr: 'İnsanlar', en: 'People' } },
  { id: 'police', name: { tr: 'Polis', en: 'Police' } },
  { id: 'weapon', name: { tr: 'Silahlar', en: 'Weapons' } },
  { id: 'fun', name: { tr: 'Eğlence', en: 'Fun' } },
];
