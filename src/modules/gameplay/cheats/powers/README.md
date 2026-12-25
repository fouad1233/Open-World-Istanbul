# cheats/powers

Makes `cheats.powers` work without opening up the player or the cars.

```mermaid
flowchart LR
  P[(cheats.powers)] --> L[legs.ts<br/>jump, run, jet pack] & C[cars.ts<br/>water, grip, nitro, paint] & B[body.ts<br/>shield, hunger, stamina]
  L --> F[plate.ts<br/>invisible moving floor]
  C --> F
  C --> A[flight.ts<br/>flying cars]
  L --> J[jet-view.ts<br/>bottles and flames]
```

**The plate.** Players already know how to stand on a ferry, be carried by it and keep its speed when they jump off. A small kinematic plate under the feet uses exactly that: it shoots up and vanishes (super jump), slides along the street under a sprinter (super speed) or carries them through the air (jet pack, movement locked meanwhile). Cars drive over water on a larger one. It has no solver groups: seen by rays and shape casts, but it pushes nothing.

Order in a step: player → `legs.fixedUpdate` moves the plate → physics → the player follows it → `legs.postFixedUpdate` puts it under the feet again.

While a jump belongs to a cheat, `input.pressed('jump')` answers false to everybody else; that is the only method this folder wraps.
