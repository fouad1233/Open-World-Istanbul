# environment / sky

```mermaid
flowchart TB
  AS[astronomy.ts<br/>sun, moon, sidereal time] --> SL[sky-light.ts]
  AT[atmosphere.ts<br/>scattering table on the CPU] --> SL
  SL -->|colours| AIR[air.ts<br/>table as texture, haze, mist, fog node]
  CN[cloud-noise.ts<br/>64³ tiling noise] --> CL[clouds.ts<br/>ray-marched into a map]
  SL -->|colours| CL
  AIR --> DO[dome.ts<br/>sky, sun disc, moon]
  CL --> DO
  SC[star-catalogue.ts<br/>bright stars] --> ST[stars.ts<br/>catalogue + faint stars]
  AIR --> ST
  CL --> ST
```

| File | Job |
| --- | --- |
| `astronomy.ts` | low-precision formulas (0.02° sun, 0.3° moon) for 41.02 N 28.98 E |
| `atmosphere.ts` | Rayleigh, haze and ozone, single scattering plus Hillaire's multiple scattering; 16 azimuths × 48 elevations |
| `sky-light.ts` | from table and weather to the colours of sun, clouds, mist, ground, ambient; exposure adaptation |
| `air.ts` | shader side: `light(direction)`, `transmittance(position)`, `fog` |
| `clouds.ts` | low clouds (heaps or blanket) and ice clouds, double-buffered map that drifts with the wind; shadow map 28 km wide |
| `dome.ts` | puts everything together per direction; also used by the mirror cube |
| `stars.ts`, `star-catalogue.ts` | real positions of the brightest stars, random faint ones; they turn with the hour and twinkle low |

**Why fog and sky always agree.** Both call `air.light(direction)`. A hill at 40 km is `mix(sky behind it, hill, transmittance)`. Mist (sea fog, rain curtains) is a second medium with its own height and is applied to the empty sky as well (`mistToSky`).

**Trap.** WGSL leaves `smoothstep` with `edge0 > edge1` undefined; use `fadeOut(from, to, x)`.
