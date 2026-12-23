# supercar-falcon — the mid-engined supercar

A low wedge with the engine behind the seats ("Zıpkın Peregrin V10", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["supercarShape + spec"] --> D
  P["scoops, wing, splitter,<br/>diffuser, louvres"] --> S
  D --> V[VehicleDef]
```

- `rear: 'engine'` = lid with a window over the engine; `engine: 'rear'` puts a luggage tub under the front lid.
- Doors are frameless; the pane fills the whole opening.
- The scoops are cut into the flank behind the door edge. Move the door and they have to move too.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
