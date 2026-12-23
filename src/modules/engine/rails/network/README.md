# network — the rail service

```mermaid
flowchart LR
  D[RailLineData] --> L["lift: bed to rail head,<br/>rope to its side"] --> W[Way out] & B["Way back<br/>own track or reversed"] --> S["sample, inTunnel, nearestStation"]
```

`rail-network.ts` keeps the points of a way as typed arrays; `points` as a list is made when somebody asks. `sample` finds the piece by bisection and writes into the object it is given. On a circle `s` wraps round, elsewhere it stops at the ends.
