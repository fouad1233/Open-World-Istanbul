# core/jobs

The typed way to move heavy work into a worker. The pool itself: [`modules/engine/jobs`](../../modules/engine/jobs/README.md)

```mermaid
flowchart LR
  F["modules/&lt;layer&gt;/&lt;module&gt;/jobs/&lt;name&gt;.ts<br/>export default defineJob(...)"] -->|import.meta.glob| W[worker]
  M[module] -->|"jobs.run('module/name', input)"| W -->|output + transfer| M
```

Input and output types are added to `JobMap` in `src/contracts/ext/<module>.ts`.
