# vessel — a ship close by

```mermaid
flowchart LR
  S[Sailor] --> V["vessel.ts<br/>vehicle, or body and model of our own"] --> D[deck to stand on]
  V --> L["landing.ts<br/>gangway, ropes"]
  L --> G["gangway.ts<br/>the way on and off for F"]
  V --> P["passengers.ts<br/>figures, seats"]
  J[ships.ts in a worker] --> V
```

`Vessel.platform` is what the player stands on: the vehicle, or the vessel itself, which then has `turn` and `position` of the picture like a vehicle.
