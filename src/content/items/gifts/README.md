# items/gifts

Presents and souvenirs; using one gives it to the person next to the player.

```mermaid
flowchart LR
  index["index.ts<br/>8 gifts"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  inv -->|use| npc[person nearby]
```

Rules and icon language: [`../README.md`](../README.md).
