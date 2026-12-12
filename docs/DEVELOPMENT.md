# Developer Guide (3D)

## Local Setup

Use Node.js 24+:

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173/`. Audio starts after the first user gesture.

## Architecture Map

| Responsibility | Module | Notes |
| --- | --- | --- |
| 3-floor geometry, doors, stairs | `src/level3d.ts` | Pure TypeScript, metric units (1 cell = 1m, floor height = 4.2m) |
| Multi-floor 3D A* & line-of-sight | `src/nav3d.ts` | Accounts for stairs, slammed doors and obstacle heights |
| Simulation loop, vaulting, AI, scoring | `src/sim3d.ts` | Pure TypeScript, zero Three.js/DOM, emits `drainFX()` |
| Procedural PBR materials & PMREM | `src/materials.ts` | Marble, tufted velvet, brushed brass, glass, neon emissives |
| Character rigs & `.glb` loader | `src/assets.ts` | Phase 1 articulated PBR mannequins; Phase 2 `.glb` drop-in |
| Three.js scene, lighting, bloom, cutaway | `src/renderer3d.ts` | 45° diorama camera, Auto Wall-Cutaway, quality tiers |
| Audio & Vietnamese dialogue | `src/audio.ts`, `src/dialogue.ts` | Ported from 2D sibling with 3D door-slam & vault SFX |
| Lobby, HUD, input, save, receipt PNG | `src/main.ts`, `src/style.css` | Saves to `localStorage.ktv3d_v1` |

## Debugging Locally

In dev mode, inspect `window.debugKTV3D`:
- `window.debugKTV3D.round` — live `Round3D` simulation instance
- `window.debugKTV3D.start(map, seed)` — jump directly into a seeded run
- `window.debugKTV3D.fps` — current smoothed WebGL frame rate
- `window.debugKTV3D.audio` — Web Audio engine status
