# content/missions — what there is to do

A pack is a folder whose `index.ts` exports `MissionDef[]` as default. It is found by folder scan.

```mermaid
flowchart LR
  T[tutorial/<br/>First Morning] & J[jobs/<br/>11 jobs] & R[races/<br/>10 road, 4 boat, 3 air] & C[challenges/<br/>6 jumps, 4 parachutes, 2 in the coffee house] --> M[(missions service)]
```

```ts
{ id: 'job-tea', kind: 'job', name: t('Çaycı', 'Tea boy'), start: { at: [41.03, 28.98], prompt: t('...', '...') }, needs: ['player'],
  async run(m) {
    await m.step('tray', () => m.use([41.0301, 28.9802], t('Tepsiyi al', 'Take the tray')));   // left out after "try again"
    await m.goTo([41.031, 28.981], { text: t('Dükkâna götür', 'Take it to the shop') });
    m.pay(80, 'job:tea');
  } }
```

- What a script can ask for: `MissionContext` in `src/contracts/life.ts` and `src/contracts/ext/missions.ts`.
- Vehicles and people are asked for **outside** of steps, because a retry leaves finished steps out.
- Every character is invented. Turkish as it is spoken, English beside it. No politics, no brands.
- After a change: `npx vitest run src/modules/gameplay/missions`. It plays every mission and looks at every place on the real map.
