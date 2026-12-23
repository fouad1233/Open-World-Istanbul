# metro-hall: ticket hall, escalators, platform

Stairs from the street, card machines, kiosk and musician, turnstiles, two running escalators, and 4.4 m below a platform with screen doors where a train calls every 43 seconds.

```mermaid
flowchart LR
  I[index.ts<br/>plan, signs, people, gates, boarding] --> H[hall.ts<br/>gates, tripod, cardMachine, kiosk, streetStairs]
  I --> P[platform.ts<br/>screen, tunnel, train, mural]
  I --> X[escalator.ts<br/>drawing, steps, slabs that carry the player]
  I --> T[timetable.ts<br/>trainAt, destinations]
  I -->|stops| S[transit service]
  I -->|teleport| Y[player]
```

| | |
| --- | --- |
| Gates | lanes 0 and 1 have a removable bar (`physics.addStatic`); paying takes it away until the player is through. Lanes 2 and 3 only lead out |
| Escalators | two kinematic slabs per lane, one step apart; the walker of the player follows any kinematic body it stands on |
| Train | node `track` moves, `screen.*` and `train.*` are the leaves. Boarding asks for one of four stations of the `transit` service and comes out there |
| Door | the fixture stands inside the map column beside the stairs; one can also go up the stairs |

Debugging: `?interior=metro-hall&room=-3.9,1.65,-10.5,190,-6` (hall), `room=0,-2.7,6.5,180,0` (platform).
