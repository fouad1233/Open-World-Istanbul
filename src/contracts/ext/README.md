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

## Services that several modules share

| File | Service | Provided by | Used for |
| --- | --- | --- | --- |
| `render.ts` | `render.compiling`, `render.busy`: shaders still being built |
| `spots.ts` | `spots` | `interaction` | seats, bins, cash machines, fishing places: announce, find, reserve |
| `dialog.ts` | `dialog` | `interaction` | questions with answers on the screen |
| `world-items.ts` | `worldItems` | `litter` | things that lie around and can be picked up |
| `drivers.ts` | `drivers` | `traffic` | a computer driver for any car or boat: taxi, police, race |
| `transit.ts` | `transit` | `trains` | stops and arrivals of trams, metros, trains, ferries |
| `phone.ts` | `phone` | `phone` | send the player a message with buttons, open an app, add an app |
| `photos.ts` | `photos` | `photo-mode` | open the camera, the album, best score per landmark |
| `flight.ts` | `flight` | `aircraft` | instruments for the display |
| `animals.ts` | `animals` | `animals` | cats, dogs, gulls, pigeons |
