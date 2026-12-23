# items/kitchen

Prepared ingredients and the dishes a home kitchen makes of them.

```mermaid
flowchart LR
  index["index.ts<br/>18 ingredients, 15 dishes"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  index -->|"cooksInto: stove, oven"| index
```

Rules and icon language: [`../README.md`](../README.md).
