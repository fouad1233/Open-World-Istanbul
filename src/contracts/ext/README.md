# contracts/ext — modüllerin kendi eklentileri

Bir modül ortak sözleşmede olmayan bir servis, olay, iş veya ayar gerektiriyorsa burada `<modül>.ts` açar.
TypeScript bildirimleri birleştirir; ortak dosyalara dokunmak gerekmez, modül silinince dosyası da silinir.

```mermaid
flowchart LR
  A[ext/taxi.ts] -- "declare module '../services.ts'" --> S[ServiceMap]
  A -- "declare module '../events.ts'" --> E[GameEventMap]
  A -- "declare module '../jobs.ts'" --> J[JobMap]
  S & E & J --> M[bütün modüller tipi görür]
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

`tsconfig.json` bütün `src` klasörünü derlediği için ayrıca bir yere yazmak gerekmez.
