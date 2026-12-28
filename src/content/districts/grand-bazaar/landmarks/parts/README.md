# Parts of the Grand Bazaar

```mermaid
flowchart LR
  S[streets.ts<br/>street plan and gates] --> P[bays.ts<br/>bays, depth of the shops, places of the goods]
  P --> B[bazaar.ts<br/>one quarter: vaults, windows, roofs]
  W[wares.ts] -->|farGoods, coarse, always| B
  W -->|WARES: 15 sets of 1.2 m| N[near.ts<br/>copies within 17 m of the camera]
  P -->|setsOf| N --> B
  H[hanfar.ts<br/>a han from far away]
```

| File | What |
| --- | --- |
| `streets.ts` | covered streets and gates, cut from the compiled map |
| `bays.ts` | quarters, bays along a street, how deep a shop may be, where sets of fine goods stand |
| `bazaar.ts` | vaults, show windows, roofs, bedestens, gates; `live` starts the fine goods |
| `wares.ts` | goods by trade: gold, carpets, cloth, lamps and ceramics, leather |
| `near.ts` | shows and removes the fine goods as the camera moves; the Spice Bazaar has the same file, because districts never import each other |
| `hanfar.ts` | level 2 of the two hans, whose kit preset is over the budget there |

A show window is a carcass with a lit back and coarse goods (part of the landmark, inside its budget). Near the camera a set of fine goods
stands in front of them and hides them. A set has at most 3600 triangles and one draw call per piece of street; it casts no shadow.
New goods: a function in `wares.ts`, at most 1.2 m wide, front to −Z, and its place in `WARES`; `wares.test.ts` checks size and budget.
