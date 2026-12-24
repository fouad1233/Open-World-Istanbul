# npcs/life — who is there

```mermaid
flowchart LR
  C[city.ts<br/>services behind Street] --> CR[crowd.ts<br/>NpcService, blows, alarms]
  DE[density.ts<br/>people per square] --> PO[population.ts] --> CR
  CA[cast.ts<br/>who, dressed how, carrying what] --> PO & CR
  PO --> SC[scenes.ts] & ST[stations.ts] --> CR
  SC --> BA[ball.ts] --> BS[balls.ts<br/>picture]
```

`density.ts` and `draw` in `cast.ts` are pure: tune them there and look at the numbers in the tests. Scenes change every three hours.
