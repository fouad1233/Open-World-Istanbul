# bike hire

Deposit, ride, return at any station within 22 m of the vehicle.

```mermaid
flowchart LR
  F[fee.ts] --> I[index.ts<br/>stations] --> V[(vehicles)]
```

| File | Job |
| --- | --- |
| `fee.ts` | price of a ride |
