# topkapi-palace/landmarks/parts

```mermaid
flowchart LR
  P[plan of the map] --> range --> W[walls, cornice, lead roof with flat middle]
  range --> windows
  roofDome & haremChimney --> W
  passage --> I[interaction: through a gate that a wall of the map blocks]
  porch --> A[arcade, painted ceiling, lead eave]
```

| File | Content |
| --- | --- |
| `range.ts` | `range(b, parts, { plan, h, foot, rows, courts })` building on an irregular plan (corners from left to right as seen from outside; `foot` = depth below the court on the slope), `windows`, `roofDome`, `haremChimney`, wall materials |
| `passage.ts` | `passage(ctx, site, { outside, inside, enter, leave })` for `live`: a prompt at both ends that moves the player to the other |
| `porch.ts` | `porch(b, parts, { length, depth, bays })` colonnade; columns on z = 0, wall at z = `depth` |

**Debugging.** Walls invisible from outside: the plan runs the wrong way round.
