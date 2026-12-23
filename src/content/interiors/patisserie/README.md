# patisserie: pastane

Old Pera patisserie: baklava, lokum and cakes under curved glass, marble tables, mirrors, chandeliers, a wall of ribboned boxes.

```mermaid
flowchart LR
  I[index.ts<br/>plan, tables, people, offers] --> P[parts.ts<br/>glass counter, baklava, cakes, gift wall, chandelier]
  I --> S[kit/rooms sell<br/>dialog, money, backpack]
```

`glassCounter(b, width, 'sweets' | 'cakes')` fills itself; what lies in it is drawn by `baklavaTray`, `lokum`, `cake`, `pastry`.
