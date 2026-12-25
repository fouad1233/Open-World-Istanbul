# kiwi-720 — the light one with eye sockets

"Kiwara 720" (invented). Real measure: 4.54 x 1.93 x 1.20 m, wheelbase 2.67 m, 1420 kg, V8, rear-wheel drive.

```mermaid
flowchart LR
  S["supercarShape + spec"] --> D[carDef]
  E["extra: strip and lens<br/>inside the socket"] --> S
  J[vehicle.json] --> D --> H["@kit hinge.ts<br/>slantedDoors"] --> V[VehicleDef]
```

- Signature: lamp and air intake share one dark socket, glass canopy with a thin pillar, tail that is nearly all mesh.
- Dihedral doors: the axis in `slantedDoors` leans outwards and back, so the leaf rises forwards and away from the car.
- Look at open doors with `--nodes door.fr:0:1.2:0,door.fl:0:-1.2:0`.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
