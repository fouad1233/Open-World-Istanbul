# items/groceries

Grocer, greengrocer, market: eaten as they are.

```mermaid
flowchart LR
  index["index.ts<br/>16 foods"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  index -->|peel, core, bag| junk[junk pack]
```

Rules and icon language: [`../README.md`](../README.md).
