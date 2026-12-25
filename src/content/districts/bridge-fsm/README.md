# Fatih Sultan Mehmet Bridge

The second Bosphorus bridge: kit preset around the road of the map, two gantries, running light strips at night.

```mermaid
flowchart LR
  R[road of the map<br/>mean line] --> S[suspensionBridge<br/>FATIH_BRIDGE] --> G[game]
  L[lightShow calm] -.-> S
```

| File | What |
| --- | --- |
| `district.json` | one landmark, clears the tower footprints |
| `landmarks/fatih-sultan-mehmet-koprusu.ts` | towers, cables, hangers, girder, signs, lights |

**Sources.** Deck: ways 23235398 and 124696545 of the road graph; dimensions: `kit/bridges` preset.

**Gaps.** The approach viaducts are what the map draws; no toll or camera portals.

**Debugging.** `landmark plan bridge-fsm/fatih-sultan-mehmet-koprusu`.
