# jobs

```mermaid
flowchart LR
  P[places.ts<br/>24 places at a street] --> T[taxi] & C[courier]
  PA[passengers.ts<br/>10 characters] --> T
  S[shift.ts<br/>rush hour, prices, one more?] --> T & C
  O[dolmus, ambulance, tow, wedding,<br/>sea-and-rail, on-foot]
```

Taxi and courier go on until the player says *Paydos*. Fares follow the price list of `economy`; tips depend on comfort (`m.ride`) and time. The tram job uses the score of the `trains` module.
