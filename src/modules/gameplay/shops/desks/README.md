# shops/desks

One counter per trade. A desk only lists `Offer`s; money, amounts and words are the business of the panel.

```mermaid
flowchart LR
  I[index.ts openDesk] --> G[goods.ts<br/>shelf, guns] & W[wear.ts<br/>clothes, shoes, hair] & M[motor.ts<br/>petrol, repair] & D[dealer.ts<br/>cars, boats] & B[money.ts<br/>bank, hotel]
  G & W & M & D & B -->|"Offer: price, show(), give()"| P[panel]
```

- `show` previews: the player wears the coat, the car stands at the kerb. `close` puts everything back that was not paid.
- `give` runs after paying; `false` returns the money.
- Dealers spawn the real vehicle at the nearest street, boats in the first water deeper than 1.6 m within 700 m.
