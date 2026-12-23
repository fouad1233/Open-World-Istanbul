# items/street-food

What the carts and the hole-in-the-wall kitchens sell: simit, chestnuts, mussels, döner, kokoreç.

```mermaid
flowchart LR
  index["index.ts<br/>23 dishes"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  index -->|leaves| junk[junk pack]
```

Rules and icon language: [`../README.md`](../README.md).
