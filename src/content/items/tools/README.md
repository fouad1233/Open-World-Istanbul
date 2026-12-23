# items/tools

Things to take into the hand. Other modules listen to inventory:equipped.

```mermaid
flowchart LR
  index["index.ts<br/>8 tools"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  inv -->|inventory:equipped| use[fishing, photo mode, parachute]
```

Rules and icon language: [`../README.md`](../README.md).
