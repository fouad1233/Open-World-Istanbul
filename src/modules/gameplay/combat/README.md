# combat — fists, weapons, explosions

Service `combat` (contract: `life.ts` + [`ext/combat.ts`](../../../contracts/ext/combat.ts)). Weapons are data in [`content/weapons`](../../../content/weapons/README.md).

```mermaid
flowchart LR
  W[(content/weapons)] --> A[arsenal.ts<br/>owned, rounds, save]
  K[(input, camera)] --> H[hands.ts<br/>aim, trigger, recoil] --> G[shots/<br/>ray, zones, spread]
  A <--> H <--> WH[wheel/]
  AA[aim-assist.ts] --> H
  H --> M[melee.ts<br/>combos] & P[flight/<br/>rockets, bottles, fire]
  F[fighters/<br/>tactics, gangs] --> G
  P --> B[blast.ts]
  V[(vehicles.explode)] --> B
  G & M & P & B --> X{{system.ts harm<br/>one door for all damage}} --> E[(entity.damage)]
  X -.-> EV((combat:hit, combat:shot,<br/>combat:explosion)) -.-> WA[(wanted)]
  G --> T[tyres.ts<br/>flat tyres pull and brake]
```

| File | Job |
| --- | --- |
| `system.ts` | the service; `harm` is the only place that hurts anybody |
| `arsenal.ts` | what the player owns; pure |
| `hands.ts` | the player: draw, aim, fire, reload, shoot from the car |
| `aim-assist.ts` | soft lock for gamepad and touch; pure |
| `melee.ts` | rows of blows; fists knock out, they do not kill |
| `blast.ts` | pressure wave: people, vehicles, loose things; walls keep three quarters off |
| `tyres.ts` | a flat tyre is a brake at its corner; also used by spike strips |

## Rules

- **Children cannot be harmed**: `untouchable` in `shots/bodies.ts` makes them invisible for shots, blows, blasts and fire.
- People with the tag `fighter` (police in action, gangs) get their damage without `source`, or the `npcs` module would send them running. Who did it stands in `combat:hit`.
- Computer fighters do 34 % of the real damage (`MERCY`). Three officers with pistols need about 8 s to stop a standing player at 14 m, 14 s when he runs.
- A new weapon is not drawn by itself: a drawn weapon frightens people and turns shopping into robbery.
- In a vehicle only `oneHanded` weapons work.

## Keys

`holster` (H) draws and puts away; held, or `next-weapon` held on a gamepad, it opens the wheel (time runs at 22 %). `attack` leafs through weapons of one kind while the wheel is open.

```ts
combat.shoot({ who: officer, weapon: 'kirlangic', from, at });              // sound, tracer, hole, harm
const f = combat.engage(npc, { target: player, weapon: 'kirlangic', mayShoot: () => level > 1 });  f.release();
combat.puncture(vehicle, 0);
```

**Debugging:** F3 → *Combat*: all weapons, a quarrel, an explosion; counters. `npx vitest run src/modules/gameplay/combat --silent=false` prints the tables of damage and danger. A shot that hits nobody: is the person a `driver` in a closed car (only through the window), a child, or without `entities`?
