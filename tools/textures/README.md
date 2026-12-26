# tools/textures

Builds the texture layers of the whole city from CC0 photographs and from code. The result is committed in
[`public/textures`](../../public/textures/README.md) (512 px WebP sheets, and 1024 px ones for `SHARP` layers), so players and most developers never run this.

```mermaid
flowchart LR
  T[table.ts<br/>TEXTURE_IDS] --> B[build.py]
  L[layers.py<br/>one recipe per layer] --> B
  F[fetch.py<br/>download, cache, open] --> L
  P[process.py<br/>make tintable, flatten, resize] --> L
  G[synth.py: masonry, lead, glazing<br/>ornament.py: tiles, mosaic, kilim, carpet<br/>leaves.py: leaf cards] --> L
  B --> K[pack.py<br/>sheet layout] --> O[(public/textures/512 and 1024)]
  B --> R[public/textures/README.md<br/>sources and licences]
```

```bash
pip install numpy scipy pillow
python tools/textures/build.py                                  # everything
python tools/textures/build.py cobble marble --preview /tmp/p.png   # two layers + a picture of all their maps
```

**A new layer:** append the id to `TEXTURE_IDS` in `src/kit/materials/table.ts`, add a recipe in `layers.py`, run the build for that id, look at the preview, add a row to the material table.
Only CC0 sources: `acg:<id>` (ambientCG) and `ph:<id>` (Poly Haven).

Rules every layer keeps:

- It covers one seamless square; its real size is the `metres` column of the material table.
- **Tintable**: the mean albedo is 1 after decoding, so the tint of the table is the average colour of the wall. Stored times 0.7 to leave room for highlights.
- `rough` is a factor for the table's roughness, `normal` is OpenGL style (green up), `height` 1 is the highest point. Leaf layers use height as opacity mask.
- Leaf layers hold eight twigs in diamonds (`TWIGS` in `leaves.py`); no leaf may cross the edge of its diamond, `spray` in `kit/plants` cuts there. `grass-blades` holds four tufts, one per quarter.
