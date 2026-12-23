# fish-restaurant: balık lokantası

On the shore of the Bosphorus: glass towards the water, the catch on ice, charcoal grill, white cloths, nets and floats.

```mermaid
flowchart LR
  I[index.ts<br/>plan, tables, people, offers] --> P[parts.ts<br/>fish, ice display, cloth table, nets, lanterns]
  I --> S[kit/rooms sell<br/>dialog, money, backpack]
  I -->|waterLight, view strait| M[module interiors]
```

`fish(b, length, depth, back, belly)` draws every kind on the ice; add a species with one `row`.
