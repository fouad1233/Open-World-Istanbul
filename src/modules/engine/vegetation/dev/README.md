# vegetation/dev — plants on trial

One plant under the real sky, at the size it has on the weakest preset of a laptop (1020 x 637). The levels only know the uniform `eye`: the page lets them believe that the
camera stands nearer or farther than it does, and so shows two levels, or any step between them, in exactly the same view.

```mermaid
flowchart LR
  M["measure.mjs"] -->|window.bench| L["levels.ts<br/>one plant, kernel with render, environment, lights"]
  L --> A["alone(): only the plant,<br/>linear light and a mask"] --> N["numbers(), shared():<br/>covered pixels, light, outline, holes"] --> M
  L --> C[canvas as in the game]
```

```bash
node src/modules/engine/vegetation/dev/measure.mjs                 # table of all plants
node src/modules/engine/vegetation/dev/measure.mjs --shapes 5,24 --out /tmp/plants    # some of them, with pictures of every step
```

| Column | Meaning | Wanted |
| --- | --- | --- |
| `area` | pixels covered by the level after, divided by the level before | 0.94 to 1.06 |
| `light` | the same for the mean light, seen with the sun, against it and from both sides | 0.96 to 1.04 |
| `outline` | shared part of both outlines (holes up to 6 pixels closed) | above 0.85 |
| `holes` | in the middle of the change: part of what **both** levels cover that is open | below 0.04 |

Turn at `grow` of a crown (`kit/plants`) when `area` is wrong, at `DIM` in `boughs.ts` or `picture-material.ts` when `light` is wrong. A real card can differ from software
(see "Debugging" in the README of the module): for such a doubt the page has to run on a real one.
