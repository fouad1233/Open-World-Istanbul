# istiklal/landmarks/parts

```mermaid
flowchart LR
  O[plan, storeys, axes] --> P[palazzo.ts] --> S[storey by storey: walls, shops, windows, balconies] --> G[giant order, bays] --> C[cornice, lead roof, tiles or terrace]
  P --> V[vault of a passage] & K[cellar, colliders]
```

`palazzo(site, { plan, fronts, axes, storeys, ... })` draws a house of the Grande Rue de Péra on any plan and returns the height of its roof line; call it inside `onSite`.
`plan` starts at the left end of the front, seen from outside. `attic` is the curved gable in the middle of a roof line.
The CPU views show no painted signs; look at a `shot` for those.

`antuan-front.ts` is the west front of St Anthony (wheel windows, arched friezes, portals, turrets) and holds the brick and stone colours that its court shares.
