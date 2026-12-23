# corner-shop: bakkal

4.8 x 6.6 m, shelves to the ceiling, crisps, newspapers, credit book, a cat on the floor.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people, offers] --> P[parts.ts<br/>stock, shelves, counter, papers, produce]
  I --> S[kit/rooms sell<br/>dialog, money, backpack]
```

`shelves(b, width, height, rows)` fills a wall; `stock` draws eight kinds of invented goods without any writing on them.
