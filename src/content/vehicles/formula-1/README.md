# formula-1 — the single-seater

"Boğaz GP F26", an invented team with Ottoman tulips in its livery. 5.2 m long, 3.4 m wheelbase, 850 kg with driver, 735 kW, 352 km/h, slick tyres with a yellow ring.

```mermaid
flowchart LR
  M[vehicle.json] --> I[index.ts]
  P["plan.ts<br/>axles, seat, hulls"] --> I
  B["body.ts<br/>cell, side pods, airbox, floor"] --> I
  W["wings.ts<br/>blade from stations"] --> I
  A["parts.ts<br/>wheels, suspension, halo,<br/>mirrors, lamps"] --> I
  L["livery.ts<br/>tulip, numbers"] --> I
  P --> A
  P --> B
  I --> V[VehicleDef]
```

- Nothing here comes from `car()`: the body is one `loft` with an open cockpit band and soft `pod`s.
- A blade is a list of stations (leading edge, chord, tilt) along the half span.
- The tulip is drawn flat on y = 0 and looks to -Z; `sides` puts it on fin and end plates. It has to lie outside the engine cover, which hides everything of the fin below y = 0.7 m in front.
- Real cars have no headlamps. The two strips beside the nose are there because the city is dark at night.
- The driver sits upright like everybody in the game, so the head stands higher than in a real car.
