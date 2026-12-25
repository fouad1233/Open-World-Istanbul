# touch — a hand on the fur

Stroking a cat or a dog: they come together, a hand is held out, gestures follow one another, and the animal answers each of them.

```mermaid
flowchart LR
  P[life/petting.ts<br/>prompt, keys, camera, purr] --> S[session.ts<br/>meet · down · sniff · love · up]
  PL[place.ts<br/>beside the animal, squat · kneel · bend] --> S
  G[gestures.ts<br/>where the palm is, what is felt] --> S
  S -->|Feel| L[kit/animal/live<br/>pose of this frame] -->|point on the fur| S
  S -->|two Reach| K[stroker.ts<br/>lean, eyes, arm, fingers] -->|CharacterHandle.adjust| C[characters]
```

| File | Purpose |
| --- | --- |
| `session.ts` | one meeting from the first step to standing up; knows no services |
| `place.ts` | where to kneel, the ways of both around each other |
| `gestures.ts` | table: long strokes, ear, chin, cheeks, pat, belly, paw, lick, feed |
| `stroker.ts` | last layer on the pose of the person: the trunk leans until the arm reaches, the palm lies on the fur, the fingers close until they touch |
| `touch.test.ts` | palm and fur over whole strokes: small and big cat and dog, eight directions, a slope of 15 degrees |

**New gesture** — a line in `GESTURES`: `run` writes the place of the palm (`s`, `angle`, `lift`) and the wishes of the animal (`Feel`) for every moment.

**Order in a frame** — `Session.update` (animal, then the point on its fur) in the update phase; the arm is solved in `lateUpdate` of `characters`, after its clip. So both use the same frame.

**Looking at it**
`npm run -s shot -- page src/modules/gameplay/animals/dev/touch.html --query "kind=cat&tour=long:stand:3,ear:stand:3,chin:sit:3&view=55,0.75,1.55" --size 1500x500`;
`only=long&at=3,3.4,3.8` shows several moments of one stroke. In the game: F3, group *Animals*, line *hand*.
