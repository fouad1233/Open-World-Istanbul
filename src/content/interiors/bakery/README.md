# bakery: taş fırın

Neighbourhood bakery around a wood-fired stone oven; loaves on racks, simit under glass, dough on the table.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people, fire, offers] --> P[parts.ts<br/>oven, loaf, simit, counter, rack, table]
  I --> S[kit/rooms sell<br/>dialog, money, backpack]
```

The vault of the oven lies behind the back wall (z > 4.2): a real hole in the wall shows it. The fire is a `vfx` emitter owned by the room.
