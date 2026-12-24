# animals — who shares the streets with us

Cats, dogs, gulls, pigeons, crows and dolphins: where they live, what they do all day, stroking and feeding them. Bodies, coats and movements come from [`src/kit/animal`](../../../kit/animal/README.md).

```mermaid
flowchart LR
  P[life/population.ts<br/>cell number to residents] --> S[life/settlers.ts<br/>fills cells out of sight, empties far ones]
  S --> R[life/roster.ts<br/>service animals]
  W[world, vehicles, people, seats] --> N[life/senses.ts] --> B
  R --> B[brains/*<br/>one file per way of life] --> C[life/creature.ts<br/>clip, eyes, head]
  C --> D[life/picture.ts<br/>4 draw calls, 5 while one is stroked]
  J[jobs/*<br/>shapes, movements, coats] --> D
  I[life/petting.ts] --> T[touch/*<br/>a hand on the fur] --> R
  R -->|harm| O[life/outrage.ts]
```

| Folder | What is in it |
| --- | --- |
| `brains/` | cat, dog, gull and crow, pigeon flock, dolphin pod; they know only `Surroundings`, so tests run them on an empty plain |
| `life/` | body and state of one animal, moving, senses, population, petting (`petting.ts` prompt and keys, `film.ts` its camera), drawing |
| `touch/` | stroking: the way to each other, gestures, the arm that is led to the fur |
| `jobs/` | baking in workers |
| `dev/` | viewer: every animal in every pose; a square, a sky and a street with their brains running; `touch.html`: a hand on the fur |

**Service `animals`** — `spawn`, `despawn`, `feed(at, item)`, `scare(at, radius)`, `all`. `animal.photo` (0..1) says what a picture is worth right now: a leaping dolphin 1, a white cat with odd eyes 0.35, a pigeon 0.05. Call `scare` for shots and other noise; crashes and explosions are heard by themselves.

**A cat in a room** — `spawn('cat', place, { persistent: true, house: true })`: it lies there, sleeps, looks on and can be stroked like any other.

**Events** — `animal:petted`, `animal:fed`, `animal:harmed`. Nobody dies: a hurt animal cries, runs and never returns to its place; people around shout at the player and the police hear of it.

**Rules of population** — cells of 40 m, same residents at every visit, shaped by `life.animals` of the district: heads within about 100 m of the player; an ordinary street has 14 cats, 4 dogs, 8 gulls and 25 pigeons, what is left out stays ordinary. Known squares (`SQUARES`) have big flocks, and the streets around leave room for them. At most 250 animals on "high".

**Looking at it** — F3, group *Animals*: numbers, time, and buttons for a cat, a dog, dolphins, a fish and a fright.
