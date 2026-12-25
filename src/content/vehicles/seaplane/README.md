# seaplane

Yelkovan Karabatak 450: bush aeroplane with a seven-cylinder round engine on two floats, 9.6 m long, 14.8 m wide. Takes off from the Golden Horn.
Parts from [`kit/aircraft`](../../../kit/aircraft/README.md), lines of its own.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts<br/>liveries, physics, colliders] --> D[VehicleDef]
  M["model.ts: body, engine, wings, floats, cabin"] --> I
  K["kit/aircraft: fuselage, wing, radialEngine, floats"] --> M
  D --> F[gameplay/aircraft flies it and lets it swim]
  D --> N["nodes: prop, prop.blur, door.l/r, door.rear.l/r, flap.*, aileron.*, elevator.*, rudder"]
```

- y = 0 is the waterline, the keels lie 0.42 m below it. `height` counts from the waterline: the centre of mass follows from it, and a taller value lets the nose dig in. The lowest collider tells `gameplay/aircraft` where the keels are.
- Liveries: `halic` (default, primary paint all over), `ada` (cream, belt in the primary paint).
- 2.25 t, 7.6 kN of pull at rest, stall 92 km/h, top 240 km/h.
