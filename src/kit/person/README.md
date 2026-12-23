# kit/person — people

Turns a `CharacterLook` into a skinned body and moves it. The three parts meet only at `skeleton.ts`.

```mermaid
flowchart LR
  A[(public/characters<br/>base bodies, clothes, hair)] --> B[body<br/>look → skinned mesh]
  S[skeleton.ts<br/>26 bones, canonical pose] --> B & M[motion<br/>clips, blending, IK]
  B & M --> C[modules/engine/characters<br/>heroes and crowds]
```

Interface of the body part (types in `types.ts`):

```ts
await loadPersonAssets();                          // once, about 4 MB
const shape = buildPerson(look, lod);              // cached: geometry, joints, inverseBind
const row = palettes.add(look);                    // 16 colours of this person in a shared texture
const material = personMaterial({ row: rowNode }); // one TSL material; `row` is a uniform (single person) or an instanced attribute (crowd)
```
