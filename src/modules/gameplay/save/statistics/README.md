# save/statistics — what the player did

```mermaid
flowchart LR
  P["player<br/>position, 4 times a second"] --> T[tracker.ts<br/>six kinds of way, counters, districts]
  E[events: item:used, economy:changed,<br/>crash, litter, missions...] --> T
  X["other modules: statistics.add('fish-caught')"] --> T
  T --> S[(save section)]
  T --> G[statistics-page.ts] --- C[comparison.ts<br/>İstiklal, Bosphorus, Ankara]
```

- Whoever drives is `driven`, `sailed` or `flown`; passengers and people on the deck of a ferry are `ridden`.
- More than 420 m/s between two samples is a teleport and does not count.
- Counters: `item:<id>`, `spent`, `earned`, `missions`, `deaths`, `crashes`, `stolen`, `bin`, `street`, `collectibles`, `cheats`. Money from cheats is not counted.
