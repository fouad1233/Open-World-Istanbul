# bulldozer

Crawler dozer: two tracks, blade with push arms and rams on the node `blade`, glazed cab, engine hood with grille and stack, rear ripper on the node `ripper`. The four `wheel.*` nodes are the sprockets and idlers that turn on the outer face of the tracks.

Tracked controller: turns on the spot. Track links are still.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: crawlerTracks, dozerBlade, workCab"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/bulldozer/index.ts --views front-right,back-left,right,front`.
