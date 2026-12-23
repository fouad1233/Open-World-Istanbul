# dev

```mermaid
flowchart LR
  S[sheet.ts, furniture.ts] --> V[model viewer]
  P[pose.ts] -->|?interior, ?room| G[game]
```

`sheet.ts` shows the fixtures (`--export kitchen|bath|living|small`), `furniture.ts` the furniture (`--export seats|living|kitchen|small|modern|garage`).
