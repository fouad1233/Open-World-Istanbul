# vfx/marks

```mermaid
flowchart LR
  D["decal(kind, position, normal)"] --> A[decals.ts<br/>256 places, oldest first] --> M1[one draw call]
  S["skid(wheel, position, width, strength)"] --> B[skids.ts<br/>joined quads, 3000] --> M2[one draw call]
```

Both use the lit standard material, so lamps, shadows and rain work. No flicker: `pullForward` moves the surface along the line
of sight towards the eye by 0.4 % of the distance. It covers the same pixels but always lies in front of the road.
