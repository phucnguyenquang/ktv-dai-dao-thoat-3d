# Developer Guide (3D)

## Local Setup

Read [Resume here](TRACKER.md#resume-here) first. Use Node.js 24+. Run `npm ci` on a clean checkout or when dependencies need reinstalling.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173/`. Audio starts after the first user gesture.

## Architecture Map

| Responsibility | Module | Notes |
| --- | --- | --- |
| `28×28m` 3-floor FPS geometry, 2m double doors, S-curve stairs | `src/level3d.ts` | Pure TypeScript, metric units (`1 cell = 1m`, `FLOOR_HEIGHT = 4.6m`, `ceiling = 3.8m`) |
| General multi-floor 3D A* & line-of-sight | `src/nav3d.ts` | FIFO-tie-broken binary min-heap, integer keys, cached stair links, walkable goal snapping & admissible stair-aware heuristic |
| Simulation loop, HP/KO/60s revive, auto-pickup 2-slot weapons, 8 FPS fighter mechanics, AI & scoring | `src/sim3d.ts` | Pure TypeScript, zero Three.js/DOM, emits `drainFX()` |
| Club PBR materials and studio PMREM | `src/materials.ts` | Procedural marble, velvet, inlaid wall panels, veneer, runner, mirror tiles, light/shadow falloff, `applyVenue()` reuse & `disposeGraphics()` |
| Character rigs & `.glb` loader | `src/assets.ts` | Procedural fallback + 15 skinned GLB cast templates with separate staff IDs `18..20` and distance detail for all 12 NPCs + metric furniture/hand loader |
| Static interior models and skyline | `src/interior3d.ts` | Per-floor geometry and material batches, with ceiling and wall fittings restricted to first person |
| Three.js scene, pooled constant-count light rig, lobby/incremental shader warmup, FP weapon viewmodels, double doors, KO/telegraph rigs | `src/renderer3d.ts` | First-person default + optional 45° diorama cutaway; zero shader recompiles on floor changes |
| Adaptive Web Audio & Vietnamese dialogue | `src/audio.ts`, `src/dialogue.ts` | Lobby `prewarm()`, deferred hallway reverb IR, rain, 5-venue grooves, fighter SFX (`kick`, `parry`, `block`, `ko`, `finisher`, `heal`, `pickup`, `hurt`, `disco_drop`) |
| FPS-default HUD, Mini-Radar, overhead HP bars, input, save, Receipt PNG 2.0 | `src/main.ts`, `src/style.css` | Saves to `localStorage.ktv3d_v1` (including `brightness` & `showRadar`) |

## Debugging Locally

In dev mode, inspect `window.debugKTV3D`:
- `window.debugKTV3D.round` — live `Round3D` simulation instance
- `window.debugKTV3D.firstPerson` — active camera mode (`true` by default)
- `window.debugKTV3D.start(map, seed)` — jump directly into a seeded run
- `window.debugKTV3D.scene` / `camera` / `assets` — live Three.js objects & `AssetRegistry`
- `window.debugKTV3D.weaponSpecs` — full 12-weapon data table
- `window.debugKTV3D.fpHandState` / `fpHandsLoaded` — first-person hand & viewmodel animation state
- `window.debugKTV3D.hasCCTVSnapshot` / `activeHeat` / `renderInfo` / `fps` / `audio`

## Rendering and simulation in 3.1.1

- **Real-Space S-Curve Stairs (`src/level3d.ts`, `src/nav3d.ts`)**:
  - Floor 2 (`Tầng 3 VIP`) descends Northward at `z = 5 → landingZ = 2` on Floor 1 (`Tầng 2 Bar`).
  - Floor 1 (`Tầng 2 Bar`) crosses Southward through the Central Bar arena and descends Southward at `z = 22 → landingZ = 25` on Floor 0 (`Tầng 1 Grand Lobby`).
  - Floor 0 crosses Northward down the 4m red carpet to the 4m glass `EXIT` at `(13.5, 1.2)`.
  - Horizontal stair transition distance is strictly `3 m` along physical treads and railings (zero wall-clipping in FPS while preserving full-floor traversal).
  - `findPath3D` uses a FIFO-tie-broken binary min-heap with integer keys, cached stair adjacency, nearest-walkable goal snapping, and an admissible stair-aware lower-bound heuristic valid across all 5 venues. `Round3D.updateGuide()` pauses recomputation during `p.stairTransit` and refreshes on landing.
- **First-Person Default & Viewmodel Pipeline (`src/main.ts`, `src/renderer3d.ts`)**:
  - `firstPerson` defaults to `true` on boot and on return to lobby; Pause & Lobby allow switching to the 45° diorama at any time on the same simulation.
  - Camera-mounted `fpWeaponMount` inside `fpRightPivot` renders procedural PBR 3D meshes for all 12 weapons scaled by bulk (`0.42` bulky / `0.62` handheld), with distinct animations for idle, heavy charge raise, quick diagonal swing, heavy overhead smash, kick boot thrust (`fpKickBoot`), vault brace and door slam.
- **Interiors, Constant-Count Lighting & Warmup (`src/interior3d.ts`, `src/renderer3d.ts`, `src/materials.ts`)**
  - `src/interior3d.ts` groups repeated details by floor and material. Keep decorative geometry separate from navigation and collision data. In the diorama, the renderer fades obstructing wall sections, door panels and lintels together.
  - During a round, the scene keeps a **constant visible light signature** (9 pooled ceiling `PointLight`s repositioned to `p.floor`, 1 pooled scene-level `discoLight`, `playerFill`, `guardSpot`, and `phoneSpot`). Blackouts, disco drops, guard state changes, and floor transitions modulate `.intensity` (and park inactive `guardSpot` below the building) rather than toggling `.visible`, avoiding WebGL shader recompilation stalls.
  - `initLobbyShaderWarmup()` pre-warms representative in-round shader archetypes at 1 mesh/frame during lobby idle; `mountRound()` queues lower-floor & async GLB meshes/textures into a `2 ms/frame` incremental warmup (`pumpRoundWarmup`); `ClubMaterials.applyVenue(map)` reuses base procedural PBR textures across all 5 venues while `disposeGraphics()` clears per-round signs.
  - `KTVAudio.prewarm()` allocates the suspended `AudioContext` during lobby idle and defers stereo reverb IR synthesis off the first user gesture.
  - The [model pipeline](ASSETS_3D.md) explains how distant NPCs share vertex data and animations with their detailed models. Check `debugKTV3D.renderInfo` after model loading and use the [QA sample positions](QA.md#interior-rendering-check--ktv3d-006) when comparing changes.
- **Combat, HP/KO & HUD (`src/sim3d.ts`, `src/main.ts`)**:
  - All combat state (`hp`, `maxHp`, `koUntil` 60s revive, `weaponSlots[2]`, auto-pickup, `kick()`, `melee(charged)`, `throwProp(pitch)`, `attackWindupUntil` Perfect Counter, `blockingUntil` Guard Block, Finishers, `healDrops`, `disco` / `wine_rack` traps, `hype` Overdrive) lives purely in `src/sim3d.ts`.
  - The lobby uses a resize observer on `#heroStage` to frame the three full-body heroes above their selection buttons. `mountRound` clears the camera offset and selects a shared first-person outfit for both hands.
  - `src/main.ts` projects live overhead health bars (`#hpLayer`) for visible Enemies & NPCs, draws the circular rotating Mini-Radar (`#radarCanvas`), and renders the Player HP + Hype panel, 2-slot weapon dock, dynamic FPS crosshair, hitmarker (`×`) and directional damage arc.

## Production preview

Run `npm run build`, then `npm run preview -- --host 127.0.0.1`. Open the printed host and port with the path `/ktv-dai-dao-thoat-3d/`. Check a fresh lobby and a round. Character and furniture URLs should resolve under the same project path. The development hooks are absent in the production build.

## Edition Boundary

The Vite configuration defines `__LOCAL__` only for serve mode with `--mode personal` and binds the dev server to loopback. Preserve one shared simulation, public-only tracked assets, and `audit.mjs` checks (< 25 MB cap).
