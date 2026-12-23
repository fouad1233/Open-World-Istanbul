# contracts/ext — additions of single modules

A module that needs a service, event, job or setting that the shared contracts do not have opens `<module>.ts` here.
TypeScript merges the declarations; nobody touches the shared files, and when the module goes its file goes too.

```mermaid
flowchart LR
  A[ext/taxi.ts] -- "declare module '../services.ts'" --> S[ServiceMap]
  A -- "declare module '../events.ts'" --> E[GameEventMap]
  A -- "declare module '../jobs.ts'" --> J[JobMap]
  S & E & J --> M[every module sees the type]
```

```ts
import type { LocalText } from '../common.ts';

export interface TaxiService { readonly fare: number; call(): void }

declare module '../services.ts' {
  interface ServiceMap { taxi: TaxiService }
}
declare module '../events.ts' {
  interface GameEventMap { 'taxi:arrived': { fare: number; note: LocalText } }
}
declare module '../jobs.ts' {
  interface JobMap { 'taxi/route': { in: number[]; out: Float32Array } }
}
```

`tsconfig.json` compiles all of `src`, so nothing has to be registered anywhere else.
