# items/sweets

From the pudding shop, the baklava shop and the ice cream man.

```mermaid
flowchart LR
  index["index.ts<br/>12 sweets"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  index -->|leaves| junk[junk pack]
```

Rules and icon language: [`../README.md`](../README.md).
