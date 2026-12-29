# tools/geo/gateways — streets that run through houses

Finds every street for cars whose middle runs through a footprint on the level of the ground and decides what happens to the house.
`../gateways.ts` reads the packed tiles and `roads.owc` and writes `gateways.json` beside them (format: [`docs/world-format.md`](../../../docs/world-format.md)).

```mermaid
flowchart LR
  R[(roads.owc)] --> S["streets.ts<br/>whole streets through a house,<br/>followed until their kerbs are clear"]
  T[(tiles)] --> S --> J{"rules.ts<br/>house on both sides?"}
  J -- yes --> G["gate<br/>opening, side walls, paving"]
  J -- no --> B["back<br/>its wall moves back to the kerb"]
  J -- "nothing left, shed, too low" --> O[out]
  T --> L["lids.ts<br/>lids over streets that do not dip"]
  G & B & O & L --> F[(gateways.json)]
```

| File | Job |
| --- | --- |
| `rules.ts` | **Change the rules here**: room beside the carriageway, smallest part of a house worth keeping, lowest gateway |
| `streets.ts` | streets by place, their lines through a house, `blocked` (houses in the way) and `collisions` (middle and wheels against walls) for tool and test |
| `lids.ts` | lids of the map that stand in the air over a level street; those of short tunnels that carry no other way (arches, gates, passages) are taken away |

The plane geometry (strips, cuts, openings) is `src/kit/world/passage.ts`. When the answer of the first look still leaves a wall in the way (streets that turn
back on themselves, courtyards), `rules.ts` tries others and takes the one with the fewest collisions.

`landmarks.city.test.ts` holds the landmark models to the same rule: no wall, pier, step or stair of a model may stand in a
street for cars. A model that fails is moved, trimmed or opened; the few streets that may stay are listed in the test with a reason.

**Debugging:** `--plans plans.json` writes old and new footprint, gates and reason of every house. `gateways.city.test.ts` fails when the map
was packed again without this tool.
