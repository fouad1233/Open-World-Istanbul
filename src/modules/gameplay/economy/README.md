# economy — the wallet and the price level

Whole lira. Starts with 2.500 ₺. Bad amounts (NaN, negative) change nothing and leave a warning in the log.

```mermaid
flowchart LR
  S[shops, jobs, police, cheats] -->|"earn / spend(amount, reason)"| W[wallet.ts<br/>money + last 50 movements]
  W -->|economy:changed| H[hud, audio, statistics]
  P[prices.ts<br/>fares, services, wages] --> Q["economy.price(id)"]
  I[inventory<br/>price of every item] --> Q
  Q --> S
  R[reasons.ts] -->|"reasonText('fare:taxi')"| L[list of movements in the statistics page]
```

| File | Job |
| --- | --- |
| `wallet.ts` | the money, checked in one place |
| `prices.ts` | the one table for everything that is not an item |
| `reasons.ts` | `buy:simit`, `fare:taxi`... in the words of the player |

```ts
const fare = economy.price?.('fare.taxi-start')! + km * economy.price?.('fare.taxi-km')!;
if (!economy.spend(price, 'buy:simit')) audio?.play('ui.error');
```

Additions to the contract: [`contracts/ext/economy.ts`](../../../contracts/ext/economy.ts). Saved by the `save` module.
Debugging: F3, group `economy`.
