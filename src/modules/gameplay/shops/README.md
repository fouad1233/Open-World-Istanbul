# shops

Every shop of the map gets a name, an owner and opening hours; one can buy, order, haggle, try on, fill up, repair, save money. Kinds of shop: [`src/content/shops`](../../../content/shops/README.md).

```mermaid
flowchart LR
  C[content/shops/*] --> N[naming.ts<br/>place -> shop, name, owner]
  T[map tile, district files] --> S[street/<br/>doors, stalls, tables] --> N
  S -->|interaction| H[shops.ts<br/>door, till, service] --> D[desks/<br/>one per trade] --> P[panel/<br/>shelf, haggling, camera]
  Q[seating: seat:order] --> O[table-order.ts] --> W[street/waiter.ts] -->|seat:served| Q
  G[sign layer] -->|"services.shops.identify(poi)"| N
```

| File | |
| --- | --- |
| `naming.ts` | pure: same id and type of a place, same shop. Sign, door, panel and map ask here |
| `shops.ts` | the `shops` service: door, opening hours, panel, robbing the till |
| `table-order.ts` | menu at a table outside |
| `hours.ts`, `haggle.ts`, `tank.ts` | pure rules: clock hours over midnight, one round of haggling, petrol of a vehicle |
| `catalogue.ts` | folder scan |

## For others

- **Signs**: `ctx.services.tryGet('shops')?.identify(poi)` returns `{ type, name, owner, sign }` or null. It needs no loaded tile and never changes, so pass the result to the worker that paints.
- **Crime**: with a gun in the hand the door offers the till. `shops.rob(site)` works from code, too; `shop:robbed` and `wanted.crime('theft')` follow.
- **District files**: `places` with `shop: '<id>'` give a shop a fixed name (the place of the same kind within 14 m takes it over); a stall in `props` gets its seller and its goods. Places with an `interior` belong to the `interiors` module.
- **Saved**: savings account and the last look that was bought. Vehicles from a dealer are tagged `owned` and live as long as the session unless they are parked in a garage.

Debugging: F3, group `Shops`: counts and a button that opens the nearest shop. `OWI_LIST=1 npx vitest run src/modules/gameplay/shops --disable-console-intercept` prints the map types without a shop and all owners taken from names.
