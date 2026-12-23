# environment / jobs

```mermaid
flowchart LR
  E[environment-system.ts<br/>load] -->|size| J[cloud-noise.ts<br/>worker] --> N[sky/cloud-noise.ts] -->|RGBA bytes| E
```

| File | Job |
| --- | --- |
| `cloud-noise.ts` | `environment/cloud-noise`: the 64³ noise volume of the clouds, once at the start |

Without the `jobs` module the same function runs on the main thread.
