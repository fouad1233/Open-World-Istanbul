# hot-air-balloon

Balloon of an invented Cappadocia tour company, on `hotAirBalloon()` of the aircraft kit, flown by the helicopter controller. Liveries `dawn` (default), `nazar`, `lale`.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: hotAirBalloon()"] --> I
  E["extras: sandbags, name, flame"] --> I
  D --> F[gameplay/aircraft flies it]
```

The flame is the node `rotor.main.blur`, so it burns while the game spins the "rotor".
