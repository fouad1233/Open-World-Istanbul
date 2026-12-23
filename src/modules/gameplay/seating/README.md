# seating — sit, lean, rest, sleep

Every free seat the world has announced to `spots` offers "Otur". This module moves the body there and makes the stay worth it.

```mermaid
flowchart LR
  T[map tile] --> J["jobs/edges.ts<br/>quays, stairs, walls, railings"] --> S[(spots)]
  B[benches, chairs, ferry decks] --> S
  S -->|nearest 8| O[seat-offers.ts + offers.ts] -->|"interaction.add"| U[index.ts]
  U -->|seat, wall, railing| W[sitting.ts<br/>walk, turn, sit, rise] --> P["player.beginActivity"]
  W --> PA[path.ts] & EX[exits.ts + ground-probe.ts]
  U -->|while seated| TB[table.ts + menu.ts<br/>eat, drink, order] & C[comfort.ts<br/>view, music, health]
  U -->|bed| SL[sleep.ts]
  U -->|photo spot| PH[photo.ts]
  TB -->|"seat:order"| SH[shops] -->|"seat:served"| TB
```

| File | Job |
| --- | --- |
| `offers.ts` | which spot offers what; who serves at a table; from which side a seat is reached |
| `seat-offers.ts` | eight interactables that are lent to the nearest seats |
| `path.ts` | the way to the seat in the frame of the seat, so it also works on a moving ferry |
| `exits.ts` | where to stand up: where the player pushes, never into a table, a wall or the water; finds the real rim of a quay, also where the ground slopes into the water |
| `sitting.ts` | the states: approach, rest, rise |
| `table.ts` | food from the backpack, tea from the waiter |
| `edges.ts`, `edge-layer.ts` | seats nobody has placed: quay rims, stairs, low walls; railings to lean on |

## For other modules

- Announce seats with the **top of the seat** as position and the direction the person looks as yaw. Tags: `bench`, `chair`, `stool` (reachable from all sides), `cafe`, and the shop id when somebody serves there.
- **Serving**: listen to `seat:order`, call `order.accept()` at once, take the money, later emit `seat:served { order, item }`. Without a taker the waiter of this module brings the glass (`@contracts/ext/seating.ts`).
- `seat:taken`, `seat:left`, `player:slept`, `photo:taken` tell what happened.

Getting up: any movement key, jump, F or Escape's gamepad brother B. A stick still pushed from walking up does not count until it was let go.

Debugging: F3, group `Interaction`, line `sitting`.

`dev/` is a playground with every kind of seat. `seating.play.test.ts` sits down on all of them and gets up again with the real player and physics.
