# content/characters — kinds of people

One folder per archetype: a simit seller, a tourist, a policeman. Not one person: `look(rng)` gives another one for every seed.

```mermaid
flowchart LR
  W[kit/person/wardrobe.ts<br/>citizen, skin, hair, cloth colours] --> P["&lt;id&gt;/index.ts<br/>CharacterArchetype"]
  P --> C[modules/engine/characters<br/>randomLook] --> N[pedestrians, shops, missions]
```

| Folder | Who |
| --- | --- |
| `local-man`, `local-woman` | the people of the street, all ages but children |
| `student` | backpack, hoodie, jeans |
| `tourist` | sun hat, shorts, camera, colours of everywhere |
| `simit-seller` | apron and cap, a simit in the hand |
| `police` | uniform and cap |
| `elder-man` | Cap, waistcoat, hands behind the back; knows every bench of the quarter. |
| `elder-woman` | Back from the market or on the bench in front of the door, with an opinion on everything. |
| `child` | Seven to twelve years old, in the colours the grown-ups do not dare to wear. |
| `musician` | Plays the saz at the tram stop and on the ferry: long hair, beard, waistcoat, cap. |
| `worker` | From the building site or the road works: safety vest, hard hat, dusty shoes. |
| `shopkeeper` | In front of the shop with a glass of tea: knitted waistcoat, pressed trousers, no hat. |
| `office-worker` | Between the metro and the tower in Levent, always on the telephone. |
| `waiter` | White shirt, black trousers, black apron or waistcoat; never walks slowly. |
| `tea-seller` | Carries the hanging tray with the tulip glasses from shop to shop and does not spill a drop. |
| `fisherman` | Stands on the Galata Bridge from before sunrise: old jacket, woollen hat, patience. |
| `street-sweeper` | Green overalls, orange vest and a broom; the city wakes up behind them. |
| `jogger` | Along the shore of Caddebostan and Bebek, early and late. |
| `chestnut-seller` | Behind the smoking pan on İstiklal, dressed for the winter wind. |
| `captain` | Brings the ferry to the pier of Kadıköy with one hand on the wheel and a tea in the other. |
| `gardener` | Looks after the tulips of Emirgan and the lawns of Gülhane. |
| `cook` | White jacket, white hat, well fed: the best advertisement for the kitchen. |
| `businessman` | Dark suit, briefcase, one deal further. |
| `fan` | On the way to the stadium in the shirt of an invented club, orange and navy. |
| `baker` | White from the cap to the shoes: flour does not show. |
| `fishmonger` | Loud, wet apron, yellow boots, the red trays of the fish market behind him. |
| `barber` | Knows everything about everybody; his own beard is the shop window. |
| `doctor` | White coat, glasses, not enough sleep. |
| `nurse` | Green or blue scrubs, white shoes, always on the move. |
| `carpet-dealer` | Apple tea first, then the carpets, then the price, then more tea. |
| `bath-attendant` | Strong arms, bath cloth around the hips, a kese in the hand. |

## A new kind

1. `export default { ... } satisfies CharacterArchetype` in `<id>/index.ts`; nothing else to register. (A dev server that runs without file watching finds the new folder after `touch src/modules/engine/characters/index.ts`.)
2. Start `look` with `citizen(rng, { sex, age, cold, visitor })` and change only what makes this kind special. All randomness comes from `rng`.
3. `lines` are short things people really say in Istanbul, Turkish first; the English one says the same, not word for word. No brands, no names of real people.
4. Look at twenty of them: `npm run -s shot -- page src/modules/engine/characters/dev/crowd.html --query "show=sheet&kind=<id>" --size 1800x900`.

`walkSpeed` in metres per second (a stroll 1.0, in a hurry 1.6), `courage` 0 flees at once, 1 fights back, `carries` = a prop for the right hand (`src/kit/props/README.md`).

Who works in the open air wears `uniform` (safety vest) or has the tag `seller`: the season of the npcs module leaves those clothes alone. Tags: `worker`, `seller`, `police` do not ride on trains.
`characters.test.ts` checks every kind: words for greeting, bumping, fear, anger and idling, valid colours, a prop that exists.
