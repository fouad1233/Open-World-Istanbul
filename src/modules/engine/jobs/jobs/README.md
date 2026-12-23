# jobs/jobs

Havuzun kendi işi. Başka modüllerin işleri kendi `jobs/` klasörlerindedir.

```mermaid
flowchart LR
  T[test veya F3] -->|"run('jobs/echo', x)"| E[echo.ts] -->|x| T
```
