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
| General multi-floor 3D A* & line-of-sight | `src/nav3d.ts` | Admissible stair-aware heuristic supporting arbitrary S-curve links |
| Simulation loop, HP/KO/60s revive, auto-pickup 2-slot weapons, 8 FPS fighter mechanics, AI & scoring | `src/sim3d.ts` | Pure TypeScript, zero Three.js/DOM, emits `drainFX()` |
| Luminous luxury KTV PBR materials & bright studio PMREM | `src/materials.ts` | Lifted albedos (35–55%), marble, velvet, brass, glass, `ledWhite` ceiling panels |
| Character rigs & `.glb` loader | `src/assets.ts` | Procedural fallback + 12 skinned GLB cast templates (reused for extra staff IDs `18..20`) + metric furniture/hand loader |
| Three.js scene, 3×3 ceiling light grid, FP weapon viewmodels, double doors, KO/telegraph rigs | `src/renderer3d.ts` | First-person default + optional 45° diorama cutaway |
| Adaptive Web Audio & Vietnamese dialogue | `src/audio.ts`, `src/dialogue.ts` | Reverb, rain, 5-venue grooves, fighter SFX (`kick`, `parry`, `block`, `ko`, `finisher`, `heal`, `pickup`, `hurt`, `disco_drop`) |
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

## 3.0.0 First-Person Fighter Architecture

- **Real-Space S-Curve Stairs (`src/level3d.ts`, `src/nav3d.ts`)**:
  - Floor 2 (`Tầng 3 VIP`) descends Northward at `z = 5 → landingZ = 2` on Floor 1 (`Tầng 2 Bar`).
  - Floor 1 (`Tầng 2 Bar`) crosses Southward through the Central Bar arena and descends Southward at `z = 22 → landingZ = 25` on Floor 0 (`Tầng 1 Grand Lobby`).
  - Floor 0 crosses Northward down the 4m red carpet to the 4m glass `EXIT` at `(13.5, 1.2)`.
  - Horizontal stair transition distance is strictly `3 m` along physical treads and railings (zero wall-clipping in FPS while preserving full-floor traversal).
  - `findPath3D` uses an admissible stair-aware lower-bound heuristic valid for any stair entrance/landing coordinates across all 5 venues.
- **First-Person Default & Viewmodel Pipeline (`src/main.ts`, `src/renderer3d.ts`)**:
  - `firstPerson` defaults to `true` on boot and on return to lobby; Pause & Lobby allow switching to the 45° diorama at any time on the same simulation.
  - Camera-mounted `fpWeaponMount` inside `fpRightPivot` renders procedural PBR 3D meshes for all 12 weapons scaled by bulk (`0.42` bulky / `0.62` handheld), with distinct animations for idle, heavy charge raise, quick diagonal swing, heavy overhead smash, kick boot thrust (`fpKickBoot`), vault brace and door slam.
- **Bright Zero-Deadzone KTV Lighting (`src/materials.ts`, `src/renderer3d.ts`)**:
  - Each floor mounts a `3×3` ceiling `PointLight` grid (`decay = 1.15`, `distance = 19 m`), recessed `ledWhite` ceiling panels, perimeter neon skirting, lifted PBR material albedos (`35–55%`), bright PMREM studio env map, subtle camera-local `playerFill` (`2.2`), wide blackout phone flashlight (`intensity = 34`, `angle = π/2.2`, `distance = 22 m`), and user-configurable `brightness` exposure multiplier (`80–150%`).
- **Combat, HP/KO & HUD (`src/sim3d.ts`, `src/main.ts`)**:
  - All combat state (`hp`, `maxHp`, `koUntil` 60s revive, `weaponSlots[2]`, auto-pickup, `kick()`, `melee(charged)`, `throwProp(pitch)`, `attackWindupUntil` Perfect Counter, `blockingUntil` Guard Block, Finishers, `healDrops`, `disco` / `wine_rack` traps, `hype` Overdrive) lives purely in `src/sim3d.ts`.
  - `src/main.ts` projects live overhead health bars (`#hpLayer`) for visible Enemies & NPCs, draws the circular rotating Mini-Radar (`#radarCanvas`), and renders the Player HP + Hype panel, 2-slot weapon dock, dynamic FPS crosshair, hitmarker (`×`) and directional damage arc.

## Edition Boundary

The Vite configuration defines `__LOCAL__` only for serve mode with `--mode personal` and binds the dev server to loopback. Preserve one shared simulation, public-only tracked assets, and `audit.mjs` checks (< 25 MB cap).
