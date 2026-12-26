# Life

```mermaid
flowchart TD
  Senses -->|Surroundings| Brains --> Creature
  moving.ts -->|walk, leap, fly, escape| Brains
  population.ts --> Settlers --> Roster --> Creature --> Picture
```

| File | Job |
| --- | --- |
| `creature.ts` | one animal: body (clip, fade, eyelids, head) and mind (mode, timer, goal) |
| `surroundings.ts`, `senses.ts` | what animals can perceive, and how it is read from the game |
| `moving.ts` | walking with gaits, leaping, flying with banking, finding an escape |
| `population.ts`, `settlers.ts` | who lives where; appearing out of sight, leaving when far |
| `roster.ts` | the `animals` service, flocks and pods; beyond 35 m an animal lives every second picture, beyond 90 m every fourth |
| `petting.ts`, `food.ts`, `outrage.ts` | the player: stroke, feed, harm |
| `picture.ts` | frustum, level of detail, instances |

Trap: positions in `Creature` are live and handed out as `EntityRef`; never replace the object.
