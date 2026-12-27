# kit/materials

The one table of every surface in the city. A modeller writes only the **name** (`b.mat('lead')`); texture and roughness come from here.

```mermaid
flowchart LR
  T[table.ts<br/>name → texture, scale, colour, roughness, metal, glow] --> B[ModelBuilder: material number per vertex]
  B --> W[glow-seeds.ts<br/>one number per window pane] --> S
  T --> S[kit/render: reads from the texture array]
  S --> D[one class = one material = few draw calls]
```

`thin` is the part of the sunlight that comes out on the other side: 0.6 for `canvas-awning`, 0.35 for `fabric`, which covers flags and sails too. Lamps do not shine through.

Often used: plaster `plaster plaster-worn stucco-white concrete` · stone `limestone ashlar-rough marble granite basalt rubble-wall travertine terrazzo` · facade tiles `facade-mosaic` (the BTB of the 1970s) ·
brick `brick brick-byzantine brick-old` · roof `roof-tile roof-tile-old roof-tile-marseille lead copper-green roof-felt` · metal `steel chrome brass gold iron-black metal-painted rust corrugated metal-plate` ·
wood `wood-painted wood-weathered wood-dark wood-light wood-deck` · ground `asphalt cobble paving-slab plaza-stone kerb grass dirt gravel sand rock` ·
ornament `iznik mosaic fabric canvas-awning leather carpet kilim tile-white parquet plastic rubber` · glass `glass glass-dark window curtain-wall stained-glass` ·
light `lamp led-white led-red led-amber led-green neon glass-lit` · vehicle `paint paint-2 headlight taillight indicator carbon` · plants `bark bark-plane hedge leaves leaves-plane leaves-cypress leaves-pine leaves-judas leaves-ivy leaves-palm grass-blades`.

Leaf materials cut leaves out of flat cards: about 1.5 to 2 m per card. The pattern tiles, so a leaf ends where its card ends: overlap many cards and
turn them in all directions, then nobody sees the edges. `grass-blades` and `leaves-palm` have a bottom and a top (v = 0 is the root).
Tintable textures have a mean of 1, so `b.mat('plaster', '#d9b27c')` is that colour on average; `iznik`, `mosaic`, `kilim` and `stained-glass` bring their own colours.

A wrong name throws an error that suggests similar ones. Full list: `table.ts`. The order is not part of any file format; add freely.
