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

## A new kind

1. `export default { ... } satisfies CharacterArchetype` in `<id>/index.ts`; nothing else to register.
2. Start `look` with `citizen(rng, { sex, age, cold, visitor })` and change only what makes this kind special. All randomness comes from `rng`.
3. `lines` are short things people really say in Istanbul, Turkish first; the English one says the same, not word for word. No brands, no names of real people.
4. Look at twenty of them: `npm run -s shot -- page src/modules/engine/characters/dev/crowd.html --query "show=sheet&kind=<id>" --size 1800x900`.

`walkSpeed` in metres per second (a stroll 1.0, in a hurry 1.6), `courage` 0 flees at once, 1 fights back, `carries` = a prop for the right hand (`src/kit/props/README.md`).
