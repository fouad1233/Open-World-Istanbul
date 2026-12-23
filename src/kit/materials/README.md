# kit/materials

The one table of every surface in the city. A modeller writes only the **name** (`b.mat('lead')`); texture and roughness come from here.

```mermaid
flowchart LR
  T[table.ts<br/>name → texture, scale, colour, roughness, metal, glow] --> B[ModelBuilder: material number per vertex]
  T --> S[kit/render: reads from the texture array]
  S --> D[one class = one material = few draw calls]
```

Often used: plaster `plaster plaster-worn stucco-white concrete` · stone `limestone ashlar-rough marble granite basalt rubble-wall` ·
brick `brick brick-byzantine brick-old` · roof `roof-tile roof-tile-old lead copper-green roof-felt` · metal `steel chrome brass gold iron-black metal-painted rust corrugated` ·
wood `wood-painted wood-weathered wood-dark wood-light wood-deck` · ground `asphalt cobble paving-slab plaza-stone kerb grass dirt gravel sand rock` ·
ornament `iznik mosaic fabric canvas-awning leather carpet tile-white parquet plastic rubber` · glass `glass glass-dark window curtain-wall stained-glass` ·
light `lamp led-white led-red led-amber led-green neon glass-lit` · vehicle `paint paint-2 headlight taillight indicator carbon` · plants `bark hedge leaves leaves-cypress leaves-judas`.

A wrong name throws an error that suggests similar ones. Full list: `table.ts`. The order is not part of any file format; add freely.
