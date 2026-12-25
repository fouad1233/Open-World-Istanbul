# bridge-15-july/landmarks/parts

```mermaid
flowchart LR
  axis[axis.ts<br/>road lines from the map] --> models[landmarks]
  deck[deck-parts.ts<br/>railings, lookouts, border signs] --> models
  hours[light-hours.ts<br/>which light program at which hour] --> models
  strips[light-strips.ts<br/>glowing hangers, cables, tower edges] --> models
  dome[star-dome.ts<br/>geodesic bars, arches, stars] --> models
  test[parts.test.ts] -. checks .-> axis & hours & strips & dome
```

`axis.ts` holds numbers only. They were read from the road graph with both carriageways averaged and thinned to 5 cm.
