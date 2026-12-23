# seating/dev — playground

Every kind of seat, a bin and a doll that moves with the real motion clips, without the city.

```mermaid
flowchart LR
  furniture.ts -->|models, colliders, spots| playground.ts
  doll.ts -->|characters| playground.ts
  modules[player, interaction, seating, litter, ...] --> playground.ts --> window.playground
```

| File | Purpose |
| --- | --- |
| `playground.ts` | starts the kernel with the modules it needs; `sit`, `stand`, `press`, `look`, `run` for pictures and tests |
| `furniture.ts` | the pieces, their colliders and spots: an example of how a district announces its seats |
| `doll.ts` | stand-in for the `characters` module |

`npm run -s shot -- page src/modules/gameplay/seating/dev/index.html -o out.png`
