# toro-v12 — the wedge with scissor doors

"Toroldo Kasırga" (invented). Real measure: 4.95 x 2.03 x 1.16 m, wheelbase 2.78 m, twelve cylinders, all-wheel drive.

```mermaid
flowchart LR
  S["supercarShape + spec"] --> D[carDef]
  Y["wye: Y lamps<br/>slats, engine"] --> S
  J[vehicle.json] --> D --> H["@kit hinge.ts<br/>slantedDoors"] --> V[VehicleDef]
```

- `slantedDoors` of the kit hangs every front door on a tilted parent `hinge.fl/fr`. The game keeps turning `door.*` about its own y and the leaf goes straight up.
- Look at open doors with `--nodes door.fr:0:1.2:0,door.fl:0:-1.2:0`.
- The Y lamps are beads on the wall; a second, wider black bead under them is their frame.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
