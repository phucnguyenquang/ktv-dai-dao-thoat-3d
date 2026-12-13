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
| 3-floor geometry, doors, stairs | `src/level3d.ts` | Pure TypeScript, metric units (1 cell = 1m, floor height = 4.2m) |
| Multi-floor 3D A* & line-of-sight | `src/nav3d.ts` | Accounts for stairs, slammed doors and obstacle heights |
| Simulation loop, vaulting, AI, scoring | `src/sim3d.ts` | Pure TypeScript, zero Three.js/DOM, emits `drainFX()` |
| Procedural PBR materials & PMREM | `src/materials.ts` | Marble, tufted velvet, brushed brass, glass, neon emissives |
| Character rigs & `.glb` loader | `src/assets.ts` | Procedural fallback and animated GLB templates |
| Three.js scene, lighting, bloom, cutaway | `src/renderer3d.ts` | Diorama cutaway and optional first-person camera |
| Audio & Vietnamese dialogue | `src/audio.ts`, `src/dialogue.ts` | Ported from 2D sibling with 3D door-slam & vault SFX |
| Lobby, HUD, input, save, receipt PNG | `src/main.ts`, `src/style.css` | Saves to `localStorage.ktv3d_v1` |

## Debugging Locally

In dev mode, inspect `window.debugKTV3D`:
- `window.debugKTV3D.round` — live `Round3D` simulation instance
- `window.debugKTV3D.start(map, seed)` — jump directly into a seeded run
- `window.debugKTV3D.scene` — active Three.js scene
- `window.debugKTV3D.camera` — active Three.js camera for pose checks
- `window.debugKTV3D.assets` — `AssetRegistry` (character + metric GLB caches)
- `window.debugKTV3D.fpHandState` / `fpHandsLoaded` — first-person hand animation state
- `window.debugKTV3D.hasCCTVSnapshot` / `activeHeat` — live CCTV snapshot capture state and active Heat modifiers
- `window.debugKTV3D.renderInfo` — live `{ calls, triangles, geometries, textures }`
- `window.debugKTV3D.fps` — current smoothed WebGL frame rate
- `window.debugKTV3D.audio` — Web Audio engine status (including `muffle` and `muted`)

## W01 route invariants

- `StairLink` maps row 3 to row 21 at the same x on the next lower floor. Both endpoints must be walkable. The player moves down instantly. Pursuit paths support both directions.
- A* uses `z + floor * STAIR_ROW_SHIFT` to align linked rows and adds the minimum floor-change cost. If a future layout varies the row offset, revisit that estimate and test all links before relying on it.
- `Round3D.updateGuide()` looks ahead up to five nodes on the current floor. Keep the guide at the entrance until the descent occurs. Continuous stairs belong to W13.
- Reproduce the W01 runs with Phúc and map/seed pairs 0/100, 1/101 and 2/102. Select Phúc before using the debug start helper. The deterministic movement scripts are in [sim3d.test.ts](../sim3d.test.ts).

## W02 first-person specification

**Desktop implementation.** The lobby defaults to the diorama. The launch pointer selects mouse or touch input for each round. No new models or persistent preferences are required.

- `src/main.ts` owns view choice, pitch, Pointer Lock and input. Capture starts with a user gesture. The clock and movement wait for capture. Escape, blur or loss of lock pauses and clears input. A rejected request offers another attempt or the same round in the diorama.
- `src/sim3d.ts` uses `Round3D.viewMovement` to convert right and forward input into world coordinates. With `independentFacing` set, only the player retains yaw across movement and assisted throws. Pursuers still turn with movement.
- `src/renderer3d.ts` uses a 74° vertical field of view (up to 94° in portrait) and 0.04 m near plane in eye view. The camera tracks `round.worldY + 1.62`, including vault height. The active floor gets a simple ceiling, opaque walls and direct rendering without bloom. The local rig is hidden. Switching back restores the 36° projection, 0.5 m near plane and cutaway.
- The yaw-relative HUD bearing replaces the ground arrow in eye view. The lobby clears the selection. A retry resets pitch and keeps the view.

The simulation uses +y for height and horizontal coordinates x and z. Yaw 0 faces +z and yaw π faces −z. Use forward `(sin(yaw), cos(yaw))` and right `(-cos(yaw), sin(yaw))` in x,z order. Test cardinal directions, diagonal speed and standing turns. Keep browser events and camera pitch outside the pure simulation.

Finish with [W02 acceptance](QA.md#w02-acceptance). See W03 below for touch look, detailed interactions in W07 and any default-view change to the W10 review.

## W03 touch input

`mouseView()` gates lock requests, lock loss and the simulation wait. Touch rounds use separate pointer IDs for look and joystick movement. UI actions are separate pointer targets. Clear only the affected input on release or cancellation and both on pause, blur and resize. The right-side swipe scale uses the shorter viewport dimension so rotation preserves sensitivity. Mouse and touch apply the same saved multiplier. Settings live in `ktv3d_v1`. See [W03 acceptance](QA.md#w03-acceptance).

## VIP 303 geometry

`VIP_ROOM` in level3d.ts defines the 7 × 6 m interior, ceiling at 3 m, table at 0.62 m and door centre (10,16). The corridor occupies rows 14–15. Maintain the existing obstacle IDs and keep the central aisle open. The receipt belongs to the breakable table group. First-person fixtures are separate from collision and the overhead cutaway. Wall signage uses locally generated canvas textures disposed with the club materials.

## W05–W20 first-person architecture

- **Metric GLB pipeline (`src/assets.ts`)**: `loadMetricAsset` and `attachMetricModel` load furniture (`vip-booth.glb`, `vip-table.glb`) and skinned first-person forearms (`fp-hand.glb`) at 1:1 metre scale without 1.72 m character height normalization, keeping procedural fallbacks visible on HTTP 404 or parse failure.
- **First-person hands & directional contact (`src/renderer3d.ts`, `src/sim3d.ts`)**: Mirrored left/right `fp-hand.glb` rigs mount to the camera and animate `idle`, `reach`, `door`, `vault` and `shove`. Primary action (`F` / Left Click) throws a held prop or performs a directional melee shove (`dot >= 0.3` and `hasLineOfSight3D` blocked by walls and closed doors); `E` handles NPC assists, service trolley pushes, door slams and prop pickups by closest distance.
- **Pursuer AI, poise & continuous stairs (`src/sim3d.ts`)**: Pursuers run 5 states (`routine`, `investigate`, `pursuit`, `search`, `recovery`) with progression-triggered floor activation, clock escalation, post-recovery shove poise (`shoveImmuneUntil`), and continuous `StairTransit` descent (`0.85s` stairs, `0.62s` down-escalator + boost, `1.35s` up-escalator) with landing occupancy nudging and dual-floor visibility during transit.
- **Audio & performance (`src/audio.ts`, `src/renderer3d.ts`)**: Karaoke music routes through a dynamic low-pass `BiquadFilterNode` (open in VIP 303 and central bar, muffled in corridors) plus a procedural stereo hallway `ConvolverNode` reverb, continuous Saigon night rain bed swelling near Tầng 1 EXIT, 5-venue synth grooves, Vinahouse DJ drop tempo shifts, comic vocal barks (`playBark`), and tactile foley (`receipt_print`, `door_knock`, `radio`, `zap`, `dj_drop`, `bluff`). First-person mode culls unseen-room furniture and `clearWorld()` disposes non-shared geometries, materials and cloned `SkinnedMesh.skeleton` DataTextures across restarts.
- **Indie Mastery architecture (`src/level3d.ts`, `src/sim3d.ts`, `src/renderer3d.ts`, `src/main.ts`)**: Five club layouts (`VENUE_COUNT = 5`, `allClubBills`) with modular `RoomZone` definitions (VIP 303, VIP 301 Singing Room, Pantry, Bar, DJ Booth, Service, Lobby), systemic hazard/device interactions (electrified puddles, iced escalators, trolley door-breach, smoke friendly-fire, DJ Vinahouse drop, waiter tray delivery), hero passives, 160ms input buffering, doorway corner-sliding, `HeatModifiers`, `computeRunRank()`, `GhostSample` trace recording/playback, synchronous post-render CCTV Polaroid capture (`captureCCTVNow`), `#run=` URL hash challenge parsing, and serrated thermal Receipt PNG 2.0 export.

## Edition boundary

The current Vite configuration defines `__LOCAL__` only for serve mode with `--mode personal` and binds the dev server to loopback. The flag alone does not establish a working private asset route. Use the ordinary public server for review and evidence. Never expose personal mode externally.
