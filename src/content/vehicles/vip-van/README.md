# vip-van — Merkur Vito VIP

A black people carrier (5.14 x 1.93 x 1.9 m, invented make) with chrome trim, two sliding side doors, a partition with a
screen and four captain seats in cream leather. Six seats.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  V[vanShape, long raked screen] --> S[spec] --> D
  S --> SD[slidingDoors] & SA["salon<br/>partition, wood, captain seats"]
  K["carSeats + four rear seats"] --> D
  D --> R[VehicleDef]
```

- The sliding doors are drawn, not moved, so the rear seats name no door.
- `SEAT_X`, `SEAT_Y` and `ROWS` place both the drawn chairs and the seats people take.
