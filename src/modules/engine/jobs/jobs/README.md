# jobs/jobs

The pool's own job. The jobs of other modules live in their own `jobs/` folders.

```mermaid
flowchart LR
  T[test or F3] -->|"run('jobs/echo', x)"| E[echo.ts] -->|x| T
```
