# cavallo-296 — the red one with the fins

Mid-engined Italian ("Cavalletto 296 Fulmine", invented). Real measure: 4.57 x 1.96 x 1.19 m, wheelbase 2.60 m, 1600 kg wet, V6 plus electricity.

```mermaid
flowchart LR
  S["supercarShape + spec"] --> D[carDef]
  B["buttress.ts<br/>fins from roof to tail"] --> S
  W["engineWindow<br/>glass in the lid"] --> S
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Signature: upright rear window between two flying buttresses, haunches that swell over the door, one high exhaust in the middle.
- `buttress.ts`: rows of points that start under the skin of the pillar and end in the deck. Change `roofEnd` or `spine` and look at both ends of the fin.
- The engine window hangs on the lid at LOD 0 and lies on the deck at LOD 1.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
