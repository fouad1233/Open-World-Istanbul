# hunting-shop: av ve doğa sporları

Guns on green felt behind a chain, knives under glass, a tent on the floor, a kayak under the ceiling.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people] --> P[parts.ts<br/>guns, counter, tent, rods, backpacks]
  I -->|weapons| A[arms.ts<br/>combat.weapons, page by page]
  I -->|gear| S[kit/rooms sell]
  A --> C[combat.give + economy.spend]
```

The list of weapons comes from the `combat` service, so new weapon packs are on sale by themselves; without the service the keeper talks about licence papers. He serves nobody with wanted stars.
