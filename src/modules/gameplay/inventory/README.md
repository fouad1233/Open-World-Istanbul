# inventory — what the player carries

Items come from the packs in [`content/items`](../../../content/items/README.md). The module counts them, uses them and shows them in the backpack.

```mermaid
flowchart LR
  P[content/items/*/index.ts, icons.ts] --> K[packs.ts] --> B[bag.ts<br/>counts per item]
  S[shops, kitchens, missions] -->|"add, remove"| B
  B -->|inventory:changed| V[panel/<br/>backpack]
  V -->|use| U[using.ts<br/>eat, drink, take in hand, give]
  V -->|drop, throw away| T[throwing.ts] --> W[worldItems] & L[litter:thrown]
  U -->|"hold(prop), play(animation)"| C[player.character]
  U -->|at the last bite| E[health, hunger, stamina<br/>+ wrapper into the bag]
  U -->|inventory:equipped| X[fishing, photo mode, flashlight.ts]
  B <--> G[(save section inventory)]
```

| File | Job |
| --- | --- |
| `bag.ts` | stacks; items of a missing pack are kept but not shown |
| `using.ts` | one meal at a time with its duration, tools, refusals with a reason |
| `gift.ts` | the nearest person thanks you, a cat becomes a friend |
| `throwing.ts` | lay down, bin within 2,8 m, street |
| `icons.ts` | palette, white sticker rim, path shorthands |
| `flashlight.ts` | pool of light while the torch is in the hand |
| `packs.ts` | finds the packs |
| [`panel/`](panel/README.md) | the backpack on the screen |

```ts
const bag = ctx.services.tryGet('inventory');
bag?.add('simit');                       // unknown ids throw: a typing error shall not stay hidden
bag?.use('simit');                       // false = not now; the player has been told why
host.innerHTML = bag?.iconSvg?.('tea') ?? '';
```

- The food leaves the bag at the last bite. Falling into the water or dying in between costs nothing.
- Cooking is done by the kitchen that owns the stove: read `item.cooksInto`, `remove(raw)`, wait, `add(dish)`.
- Debugging: F3, group `inventory`, button "one of everything".
