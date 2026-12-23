# kit/person — people

Turns a `CharacterLook` into a skinned body and moves it. The three parts meet only at `skeleton.ts`.

```mermaid
flowchart LR
  A[(public/characters<br/>base bodies, clothes, hair)] --> B[body<br/>look → skinned mesh]
  S[skeleton.ts<br/>26 bones, canonical pose] --> B & M[motion<br/>clips, blending, IK]
  B & M --> C[modules/engine/characters<br/>heroes and crowds]
```
