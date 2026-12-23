# Brains

One function per way of life, called every frame; it moves the animal and thinks a few times per second.

```mermaid
stateDiagram-v2
  rest --> idle: stretches first
  idle --> stroll
  idle --> climb: wall, bonnet, chair
  climb --> rest
  idle --> approach: likes the player
  rest --> eat: food
  idle --> eat
  eat --> follow: dog
  idle --> petted
  rest --> flee: dog, car, runner
  stroll --> flee
  flee --> idle
```

| File | Way of life |
| --- | --- |
| `cat.ts` | sleeps high up, stretches, greets, flees |
| `dog.ts` | sleeps on the pavement, follows its friend, chases motorbikes at night |
| `gull.ts` | circles, escorts ferries, sits on roofs, floats, dives for food; crows use it too |
| `pigeon.ts` | `Flock` holds what all share: alarm wave, leader in the air, landing, crumbs |
| `dolphin.ts` | pod course, breathing rhythm, leaps |

Brains keep their state in `Creature`; `mode` is what it does, `clip` is how that looks.
