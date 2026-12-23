# tools/lib

```mermaid
flowchart LR
  A[shot.mjs] & B[other tools] --> D["devServer()<br/>find the one on port 5173 or start it"] --> V[Vite]
  A --> S["browserSlot()<br/>at most 3 browsers on this machine"]
```

Dozens of tools running at the same time share one server. Its state is in `owi-5173` in the system's temporary folder; log: `vite.log`.
