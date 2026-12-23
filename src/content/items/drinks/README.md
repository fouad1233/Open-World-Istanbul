# items/drinks

Hot and cold drinks. They fill little and give stamina.

```mermaid
flowchart LR
  index["index.ts<br/>16 drinks"] --> inv[inventory module]
  icons["icons.ts<br/>drawings"] --> inv
  index -->|cups, bottles| junk[junk pack]
```

Rules and icon language: [`../README.md`](../README.md).
