# phone — the phone of the player

Tab takes it out. It does not pause the game: the player stands there with a phone in the hand. On a real phone it fills the lower part of the glass, in landscape the side of the thumb.

```mermaid
flowchart LR
  K["Tab, touch button,<br/>phone.open('taxi')"] --> P[phone.ts<br/>device, home screen, one app at a time]
  A["apps/*.ts<br/>found by folder scan"] --> P
  X[other modules] -->|"phone.message()<br/>phone.addApp()"| P
  S[senders.ts<br/>mum, Elif, jobs, weather] --> I[inbox.ts] --> P
  I --> B[card in the corner]
  T[apps/taxi] --> C[cab.ts<br/>call, wait, ride, pay] --> R[bring.ts<br/>a vehicle comes by road]
  Q[apps/contacts] --> E[errands.ts<br/>food, cars, repairs] --> R
  R -->|"drivers.drive()"| D[(traffic)]
  M[finished jobs, finds] --> U[rumours.ts<br/>cheat codes] --> N[apps/notes]
  P & I & U <--> V[(save section 'phone')]
```

| File | Job |
| --- | --- |
| `index.ts` | wiring, saving, choosing a place on the city map |
| `phone.ts` | the device: opening, home screen, back, pulling it away, arriving messages |
| `kit.ts` | what an app gets, screen parts |
| `inbox.ts`, `senders.ts` | conversations; who writes by himself and when |
| `cab.ts` | the taxi ride from the call to the tip |
| `bring.ts` | looks for a lane 95 to 300 m away, lets a vehicle drive to the player, helps when it is stuck, sends it away |
| `cab.city.test.ts` | the ride on the real map with the real traffic and physics, 25 s |
| `errands.ts` | courier with food, cars around the corner, repairs, mum |
| `rumours.ts` | codes the player has heard of |
| `wallpaper.ts`, `icons.ts` | skyline in the light of the hour, signs |

Folders: [`apps/`](apps/README.md) one file per app, [`gull/`](gull/README.md) the game, [`preview/`](preview/README.md) everything without the city.

## For other modules

```ts
ctx.services.tryGet('phone')?.message({ id: 'boss-1', from: { tr: 'Patron', en: 'The boss' }, text: { tr: 'Depoya gel.', en: 'Come to the depot.' },
  actions: [{ label: { tr: 'Haritada göster', en: 'Show on the map' }, run: () => map.setWaypoint(at) }] });
```

## The taxi

- A free taxi within 260 m is taken from the traffic, otherwise one appears out of sight and drives here. A waving player (`traffic:hailed`) uses the same ride.
- The player gets in with the prompt at the taxi and sits at the back. Taking the wheel ends the ride: that is theft.
- The meter counts metres and standing time with the prices of `economy`. "Skip" teleports the taxi with the player and moves clock and meter on.
- Getting out early pays for the way so far. Without money the driver calls the police.

Debugging: F3, group *Phone*: state of the taxi, call one, get an invitation.
