# vehicle — a train as something to see and to stand on

```mermaid
flowchart LR
  D[RailVehicleDef] --> C["coach.ts<br/>floors, doorways, seats per car"] --> T["train.ts<br/>car poses, doors, picture"]
  Run --> T --> N[nodes car.N of the model]
  T --> K["deck.ts<br/>kinematic body per car"] --> P[player, camera]
```

- The vehicle rides with its leading car: driver, lamps and camera are exact there. The other cars are nodes that are put where they belong in the frame of the picture.
- `Deck.position` and `turn` are asked for at any moment of a frame, so they are computed on demand (`Train.shown`).
- Turned cars (`car.turned`) are converted once in `coach.ts`; everything else counts in the frame of the train.
