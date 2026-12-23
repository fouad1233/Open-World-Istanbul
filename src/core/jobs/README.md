# core/jobs

Ağır işi işçiye taşımanın tipli yolu. Havuzun kendisi: [`modules/engine/jobs`](../../modules/engine/jobs/README.md)

```mermaid
flowchart LR
  F["modules/&lt;katman&gt;/&lt;modül&gt;/jobs/&lt;ad&gt;.ts<br/>export default defineJob(...)"] -->|import.meta.glob| W[işçi]
  M[modül] -->|"jobs.run('modül/ad', girdi)"| W -->|çıktı + transfer| M
```

Girdi/çıktı tipleri `src/contracts/ext/<modül>.ts` içinde `JobMap`'e eklenir.
