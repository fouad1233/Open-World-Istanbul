# karera-9 — the rear-engined coupé

Round lamps on high wings, one roof line down to the tail, light bar from side to side, engine under the rear lid ("Porto Karera", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + spec"] --> D
  P["round lamps, day lights,<br/>engine slats, tail lettering"] --> S
  D --> V[VehicleDef]
```

- `belt` lies above `spine` in front: that makes the wings stand up over the bonnet. Keep the lamp discs under the shoulder line, or they get cut.
- `engine: 'rear'` puts the luggage tub under the front lid; the slats are drawn on the lid in `bootExtra`.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look: `npm run -s shot -- model src/content/vehicles/karera-9/index.ts --views front-right,back-left`.
