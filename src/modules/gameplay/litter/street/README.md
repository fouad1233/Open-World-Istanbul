# litter/street

```mermaid
flowchart LR
  tile[TileData] --> doorsteps.ts --> evening-bags.ts
  clock[time of day] --> schedule.ts --> evening-bags.ts
  event((litter:thrown)) --> manners.ts --> say[npc.say, economy.earn]
  old[litter older than 75 s] --> cleaner.ts
  died((entity:died)) --> remains.ts --> drop[worldItems.drop]
```

| File | Purpose |
| --- | --- |
| `doorsteps.ts` | pure: three doors in ten have a place for bags |
| `schedule.ts` | pure: when bags are out |
| `evening-bags.ts` | draws the bags within 110 m; none appears or vanishes closer than 28 m |
| `cleaner.ts` | litter beyond 90 m vanishes; nearby a person with `clean` or `sweep` in the archetype or tags sweeps it |
| `manners.ts` | a kind word or a scolding from who stands near, now and then the price of a tea |
| `remains.ts` | what dead people leave |
