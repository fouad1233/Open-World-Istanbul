# render

Owns the renderer, the scene, the camera and the picture of every frame.

```mermaid
flowchart LR
  G[gpu.ts<br/>WebGPU or WebGL2] --> S[render-system.ts<br/>RenderService]
  P[presets.ts<br/>quality presets] --> S
  L[default-light.ts<br/>only without environment] --> S
  S --> C[(canvas in #game)]
```
