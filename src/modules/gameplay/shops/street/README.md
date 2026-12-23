# shops/street

What stands on the pavement of a tile.

```mermaid
flowchart LR
  L["street.ts<br/>tile layer (near)"] --> P[placement.ts<br/>level, dry, off the road] 
  L --> S[stall.ts<br/>cart, collider, seller] & T[tables: instanced sets, seats]
  J[jobs/prop] --> B[props.ts] --> S & T
  W[waiter.ts] -->|walks door to table| T
```

- Stalls appear at stops, piers and sights by chance (`StallPlan.near`), at most 12 a tile; carts are drawn within 150 m, sellers within 65 m, and all go home at closing time.
- Tables: at most 28 sets a tile in two looks for each kind of table, one instanced set each. Seats are announced as spots with the tags `cafe`, shop id, `outdoor`.
- The seller comes from `npcs`, without it from `characters`, without both the cart sells alone.
