# litter — things that lie around

Everything that falls, rests and can be picked up (service `worldItems`), throwing, bins, the manners of the street, rubbish bags in the evening.

```mermaid
flowchart LR
  others[inventory, combat, missions] -->|worldItems.drop| items[WorldItems]
  key[hold reload, aim, let go] --> thrower[Thrower<br/>arc, help towards bins and gulls] --> items
  items -->|moving| body[Rapier body, layer prop]
  body -->|calm| rest[resting: no body,<br/>one instance in the Pile] --> interaction
  interaction -->|use| pocket[wallet, holster, backpack]
  spots[spots 'bin'] --> bins[Bins] --> event((litter:thrown))
  thrower --> event --> manners[Manners<br/>praise, scolding, a tea]
  rest --> cleaner[Cleaner]
  tiles[near tiles] --> evening[EveningBags<br/>19:00 to 03:00]
  thrower -->|crumbs| animals[animals.feed]
```

| File | Purpose |
| --- | --- |
| `world-items.ts` | falling (Rapier, or a plain arc without physics), resting, drifting in the sea, picking up, lifetime |
| `looks.ts`, `models.ts` | shape of an item: prop of the library, own model, or a small parcel; centred |
| `pile.ts` | one draw call per shape and material |
| `pockets.ts` | where a picked up thing goes |
| `bins.ts` | the nearest bin takes all rubbish at once; household bags need a `container` |
| `throwing/`, `street/` | see their READMEs |

## Rules

- The player emits `litter:thrown` exactly once for a piece of rubbish: when the bin has it or when it lies. The backpack emits it itself for `throwAway`; `Manners` only listens.
- A bin is a spot of kind `bin` whose `position` is where a person stands and whose `yaw` looks at it. The opening is taken 0.55 m ahead, 0.95 m high (container 1.25 m). Household containers carry the tag `container`.
- Where the ground is not loaded, a dropped thing is laid on `surfaceHeight` at once: a body would fall for ever.
- Dead people leave money (`auto`) and the weapon named in a tag `weapon:<id>`.

## Debugging

F3, group *Interaction*, `lying around`: how many things, how many with a body, how many rubbish bags.
