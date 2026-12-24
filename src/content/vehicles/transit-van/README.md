# transit-van — Fordan Kervan

A big high-roof delivery van (5.53 x 2.06 x 2.72 m, invented make). The body is the kit's van drawing at the height of a
low roof; the tall roof is a `loft` shell on top, as on the real thing. Two seats in front of a bulkhead.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  V[vanShape, 2.3 m] --> S[spec] --> D
  S --> H["highRoof (loft)"] & SD[slidingDoor] & RD["rearDoors on the tailgate"]
  D --> R[VehicleDef]
```

- The sliding door is drawn, not moved: doors of the game only swing. Only the two front doors open.
- The two rear doors open as one tailgate (node `boot`).
