# atmaca-tuned — the lowered, loud one

"Tofan Atmaca Modifiye", an invented make and model.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + tune"] --> L["lower(shape, DROP)"] --> C[CarSpec] --> D
  T["stickers.ts<br/>glassText, sunStrip, curtain"] --> C
  N["neon, speakers, wing"] --> C
  D --> V[VehicleDef]
```

- The drawing is the one of `atmaca-sedan`, moved down by `DROP` as a whole, with wider tyres. Content packs do not import each other, so the lines are repeated here.
- `glassText` sets letters one by one on the curved windscreen and rear window.
- The curtains are waves on the inner side of the rear side windows; the piece in the rear door swings with it.
- Under the sills lies a purple tube and a faint glowing sheet above the road. It is emissive material, not a light.
- Parts and shapes: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/atmaca-tuned/index.ts`.
