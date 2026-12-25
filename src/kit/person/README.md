# kit/person — people

Turns a `CharacterLook` into a skinned body and moves it. The parts meet only at `skeleton.ts`.

```mermaid
flowchart LR
  T[tools/human] --> A[(public/characters<br/>18 bodies, 48 parts, textures)]
  A --> AS[asset.ts<br/>layers.ts]
  WD[wardrobe.ts<br/>citizen: natural choices] --> L[CharacterLook] --> O[outfit.ts<br/>which parts, what is hidden]
  L --> TR[traits.ts<br/>body mixture, own face]
  L --> P[palette.ts<br/>16 colours per person]
  AS & O & TR --> X[mixer.ts<br/>arrays, no three.js] --> B[body.ts<br/>one geometry per shape and outfit]
  X -->|in a worker| C
  P & AS --> M[material.ts<br/>skin, hair, cloth, eyes]
  S[skeleton.ts<br/>26 bones, canonical pose] --> B & MO[motion/<br/>clips, blending, IK]
  B & M & MO --> C[modules/engine/characters<br/>heroes and crowds]
  B & M --> PM[person-mesh.ts<br/>one SkinnedMesh]
```

```ts
await loadPersonAssets();                              // once, about 5 MB
const shape = buildPerson(look, lod);                  // cached: geometry, joints, inverseBind, height
const row = palettes.add(look);                        // colours of this person; palettes.remove(row) later
const material = personMaterial({ row: rowNode, position: skinned }); // one TSL material for a crowd
const { mesh, bones } = createPerson(look, shape);     // or: a ready SkinnedMesh for one person
```

| File | Job |
| --- | --- |
| `types.ts` | `PersonShape`, vertex attributes, palette slots |
| `asset.ts` | Reads `people.bin.gz` (format: `tools/human/pack.py`) |
| `layers.ts` | Array texture: faces, their masks, hair strands, garments |
| `layer-file.ts` | One picture as texels, for workers |
| `traits.ts` | Age and build → mixture of 18 bodies; 48 faces per sex and age from the looks of a person |
| `outfit.ts` | Style → parts, zones that something covers, shared colours |
| `mixer.ts` | Mixes, joins, computes normals; plain arrays, works in a worker |
| `body.ts` | The same as geometry; keeps one shape per key |
| `slots.ts` | Numbers of the colours a vertex may ask for |
| `wardrobe.ts` | Skin, hair and cloth colours of Istanbul, `citizen(rng, wish)` = one believable person |
| `palette.ts` | A row of 16 slots with colour and surface per person |
| `material.ts` | The shading: soft skin, strands, cloth rim, weave, procedural eyes, rain |
| `person-mesh.ts` | One person as `SkinnedMesh` |
| `dev/` | Preview page |

## Rules

- **Pose.** The mesh is bound with the arms 35 degrees off the body. `inverseBind` leads to the canonical pose, so rotations of `motion/` apply as they are: skin matrix = bone in model space × inverse bind.
- **Height.** A shape has the natural height of its body (`shape.height`). Scale the figure by `look.height / shape.height`; two people of different height share a geometry.
- **Colours never change geometry.** Clothes of another colour = another palette row, same shape. In a crowd `row` is an instanced attribute.
- **What is covered is not drawn, and gives way.** Every part knows what may be worn over it (`PartAsset.under`): triangles that nobody sees are left out, and the rest moves inwards, a skirt below a coat by up to 8 cm. `tools/human/stack.py` finds both for one pose, `tools/human/settle.ts` corrects them for moving people. A new pair of layers needs an entry in its table `UNDER`.
- **Level 2** has one face per sex and age, no glasses and no moustache.
- `forgetPerson(shape)` frees a shape. The builder itself never forgets.

## Looking and debugging

```bash
npm run -s shot -- page src/kit/person/dev/people.html --query "rows=layers;pose=walk@0.25;turn=180|layers;close;turn=180" --size 1900x1500 -o /tmp/street.png
npm run -s shot -- page src/kit/person/dev/people.html --query "rows=faces;close;light=evening" --size 1800x1200 -o /tmp/faces.png
```

`rows=layers` shows outer over inner clothes; `person.test.ts` measures them in 15 poses and names the place (`dev/layering.ts`). `pose=walk@0.25` or `sit-drive@0.3` = a moment of a real movement.

Skin or an inner layer that shines through cloth: fix the garment (`fit.py`) or the pair (`stack.py`) in `tools/human`, not here. A person in one flat colour: the pictures of `layers.ts` did not load.
