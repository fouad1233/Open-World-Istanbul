# tracks — geometry of one tile

```mermaid
flowchart LR
  R[TileRails] --> C["chains.ts<br/>pieces joined to tracks"]
  C --> B["bed.ts<br/>ballast or slab, rails, buffer stops"]
  C --> O["overhead.ts<br/>masts, arms, wires"]
  K[ropes] --> Y["ropeway.ts<br/>towers"]
  G["ground.ts<br/>where a mast can stand"] --> O & Y
  B & O & Y --> P["pen.ts → vertex buffers"]
```

| Kind | Bed | Wires |
| --- | --- | --- |
| railway | ballast, concrete sleepers (some of wood) | cable and contact wire, lattice masts, portals from three tracks on |
| metro | slab with two plinths | the same, or a live rail under a yellow cover |
| tram | two grooved rails, flush with the street | contact wire on cross wires between poles or houses |
| cable car | — | ropes over towers |

- Tile-local metres. `u` is metres to the right of a track, `v` above its bed. All sizes that a train has to match: `sizes.ts`.
- A mast never stands within 2 m of a track (trams 1.8 m); where there is no place, it moves up to 12 m along the line or is left out.
