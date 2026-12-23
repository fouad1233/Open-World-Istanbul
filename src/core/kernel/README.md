# core/kernel

Orders the modules by `requires` / `provides` in their `manifest.json`, starts them and calls them every frame.

```mermaid
sequenceDiagram
  participant M as main.ts
  participant K as Kernel
  participant X as Module
  M->>K: boot()
  K->>K: planModules: order, skip those with missing services
  K->>X: init(ctx) — register your service
  K->>X: start(ctx) — everybody is ready
  loop every frame
    loop 60 Hz
      K->>X: fixedUpdate → physicsStep → postFixedUpdate
    end
    K->>X: update → lateUpdate → render
  end
  X--xK: throws
  K->>K: record it; after 10 errors in 240 frames stop the module, the game goes on
```

| File | Purpose |
| --- | --- |
| `kernel.ts` | `boot`, `step`, `run`, `stopModule`, `reports` |
| `module-graph.ts` | dependency order, `only` / `disable` filters |
| `event-bus.ts` / `service-registry.ts` | events and services with clear error messages |
| `settings.ts` | persistent player settings |
| `debug-registry.ts` | values, buttons and sliders of the F3 panel |
| `logger.ts` | scoped log |

Debugging: `?only=a,b` in the address bar (their dependencies come along), `?disable=x`, `?log=debug`; `owi.reports` in the console.
