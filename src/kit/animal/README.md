# kit/animal — cats, dogs, birds, a horse and dolphins

Hundreds of animals for four draw calls. Body, movement and fur are written as code, baked once into textures, and the GPU does the rest:
an instance is 16 numbers.

```mermaid
flowchart LR
  M[shape<br/>measures → mesh] --> B[bake.ts]
  R[rig<br/>bones, leg reach] --> P[pose<br/>clips as functions of t] --> B
  M --> C[coat<br/>paints every pixel at its place on the body]
  B -->|shape texture, motion texture| G[gpu<br/>material, AnimalHerd]
  C -->|coat pictures| G
  S[species.ts<br/>species, clips, coats, strides] --> B & G
  G --> S2[(scene: near + far mesh per family)]
```

| Idea | Why |
| --- | --- |
| Two families, `beast` and `bird`, each with **one** skeleton and one index list | all species of a family share a draw call; the dolphin is a beast whose hind legs are the fluke |
| Motion is a texture: one row per frame, three columns per bone | no skeleton on the CPU, clips blend for free |
| Clip speed = ground speed / `stride` | paws never slide |
| Poses that rest are lowered until the trunk touches the ground | lying, sitting and sleeping always fit |
| Open and closed wings are two parts, one has size 0 | folding feathers would need ten bones |

```ts
const herd = new AnimalHerd('beast', bake, coats, 200);   // bake and coats come from the job of the animals module
herd.begin(camera.x, camera.y, camera.z);
herd.add({ ...frame, row: motionRow('cat', 'walk', phase), coat: coatLayer('cat', 1) }, near);
herd.end();
```

New coat: a painter in `coat/` and a line in `species.ts`. New movement: a function in `pose/` and a line in the clip table.
Look at it with `npm run -s shot -- page src/modules/gameplay/animals/dev/zoo.html --query "kind=cat"`.

| File | Purpose |
| --- | --- |
| `species.ts` | tables: species, clips, coats, texture rows (light, import it anywhere) |
| `bake.ts` | runs shapes and poses once; called in a worker |
| `half.ts` | half floats for the textures |
| `live/` | one animal posed on the main thread that answers a hand; see its README |
| `shape/` `rig/` `pose/` `coat/` `gpu/` | see their READMEs |
