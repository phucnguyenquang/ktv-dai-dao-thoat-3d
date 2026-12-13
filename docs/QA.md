# QA and release checks

Start from the [active window and handoff](TRACKER.md#resume-here). Use public assets only. Keep captures and private playtest notes outside the checkout.

## Handoff checks

Run `npm run resume` before and after a session. Compare the reported ID, acceptance criteria, blocker, next action and Git state with the [live table](TRACKER.md#resume-here). The command runs locally without dependencies. A successful read of a Blocked window still requires addressing its blocker.

When changing the workflow, exercise these cases in a disposable copy of the tracker and helper. Never simulate progress in the real tracker.

- A fresh reader sees the first unfinished ID and an actionable next step.
- In progress and Blocked stay on the same ID. A missing blocker description or empty next action fails validation.
- A skipped or duplicated verified entry, conflicting active ID or missing roadmap row fails validation.
- A changed HEAD triggers a review warning. A fully verified plan reports DONE without starting new work.

## Repeatable checks

Run from the project root with dependencies installed. Use separate terminals for the server and browser test. Reuse an existing server only after confirming it serves this checkout in public mode.

```sh
git status -sb
npm test
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

```sh
shots=$(mktemp -d)
KTV3D_SHOT_DIR="$shots" KTV3D_URL=http://127.0.0.1:5173/ npx playwright test browser3d.spec.ts
git diff --check HEAD
git diff --stat HEAD
git ls-files
```

Use the explicit IPv4 address to avoid another project on IPv6 localhost. If the port is occupied, change it in both commands. The build runs TypeScript, Vite and the release audit. The audit checks Git’s index for paths and the built files for size and content. Review new paths and stage only intended files for a release check. Do not publish to verify a build.

The full suite runs eight tests against the **public development server**. The capture test needs the output directory. The production bundle omits the debug hooks used by the lighting, character, stair-performance and capture tests. Check the deployed game separately.

## GitHub Pages

1. Check the [production preview](DEVELOPMENT.md#production-preview) under the project path. Review `git diff --cached --stat`, `git diff --cached --check` and the tracked file list. Keep screenshots outside Git.
2. Once authorized, push the reviewed commit to `main`. [KTV 3D Pages](https://github.com/phucnguyenquang/ktv-dai-dao-thoat-3d/actions/workflows/pages.yml) installs locked dependencies on Node 24, runs the simulation tests and the audited build, and deploys `dist`. The Chrome suite runs locally.
3. Confirm the workflow succeeded for the pushed SHA. Open the [public game](https://phucnguyenquang.github.io/ktv-dai-dao-thoat-3d/) in a fresh browser. Check that the release scripts and styles load, all three heroes appear, the game starts and the model responses match the released assets. Inspect both desktop and phone layouts.
4. If publication fails, inspect the job log for that SHA. If the site serves an older build, compare its HTML asset URLs and model checksums before retrying. A rollback uses a reviewed revert through the same workflow.

## Historical camera checks

W01–W04 below describe the original test runs. The current game starts in first person.

### W01 reference results

| Check | Evidence and limits |
| --- | --- |
| Simulation | 23 tests passed. Old movement script no longer wins. Movement-only routes with active enemies cross both lower floors on all three layouts. See [recorded timings](TRACKER.md#session-handoff). |
| Production | 3,033,332 bytes across the built output, below 25,000,000. Vite warned about a JavaScript chunk over 500 kB. |
| Chrome | One smoke test passed. It selects Gà and the daily venue, starts, sends F and Space, pauses and resumes, and checks model responses. In dev mode it positions the player at stair entrances and at the exit to verify landings and result UI. |
| Views | Inspected VIP and both landings at 1280×800, 390×844 and 844×390. The lower landings are dark. No physical mobile performance result. |

The smoke test does not prove an uninterrupted escape, vault, slam, successful receipt download or restart. Exercise those separately. A screenshot or the smoothed FPS display cannot establish sustained performance.

### W02 acceptance

- [x] Add simulation tests for turning at rest, forward movement at several yaw angles, strafing, reversing, diagonal speed and unchanged diorama movement. Keep W01 regressions passing.
- [x] Extend Chrome coverage for opt-in, mouse look, pointer-lock loss and resume. Verify the first click does not trigger an action. Report any lock behavior that requires a manual browser check.
- [x] Walk up to a wall, turn through a doorway, vault and descend. Check for camera clipping, avatar obstruction, transparent walls and unexpected view rotation.
- [x] Pause with Escape, switch focus, resume, restart and return to the lobby. Check for stuck inputs or duplicate handlers. Test denied lock and continued access to the diorama.
- [x] Inspect desktop and both phone orientations. Confirm existing touch movement, action buttons and diorama cutaway still work. Touch look is scheduled for W03.

W02 verification used Chrome with real pointer lock, scripted lock loss, a synthetic blur event and a simulated rejection. Two tests require Vite dev hooks. The camera test positions the player near each feature, then uses normal movement and vault input. The visual review covered 1280×800 desktop and emulated 390×844 and 844×390 touch controls. Physical device performance remains open.

### W03 acceptance

- [x] Move, look and interact simultaneously in portrait and landscape without a stray shove or pickup. Releasing one finger must leave the others working.
- [x] Check touch cancellation, focus loss, orientation changes, pause and retry. Confirm no stuck motion or unintended time progression.
- [x] Check sensitivity and reduced motion, Vietnamese prompts, hidden keyboard hints on touch and no joystick on mouse desktop.
- [x] Repeat the W02 camera and mouse checks and preserve the default diorama.

### W04 camera route

Chrome tests walk from spawn through the real VIP door in three viewport sizes without changing player position. For visual review, verify the amount on the left, the aisle, the VIP 303 header and CẦU THANG sign. Turn toward the table, vault, then return to the corridor. Inspect the landing and closed door. Benchmark forward and reverse between rows 20.8 and 14.6 with the manager held still, after a 5-second warm-up. Record 60 seconds of animation frame intervals.

## Playable hero checks · KTV3D-008

The Chrome regression projects the head and feet of each skinned hero into the gap above the corresponding button at 1280×800, 390×844, 568×320 and 844×390. Select Bon and start a round to verify the camera offset clears and the plum sleeve, mint cuff and wristwatch are mounted. Inspect Phúc’s chain, Gà’s microphone, Bon’s split coat and the jacket hems in Idle, Run and Vault. In the diorama, check that the selected hero retains the gold ring. Check on physical phones separately.

## Character rendering check · KTV3D-007

Check that all twelve non-player characters load as separate skinned meshes. The Chrome regression moves between the two distances at VIP 303 and checks that the manager switches triangle counts without changing skeleton. Inspect the six friendly characters and six staff in idle and running poses for clothing intersections. Compare the same first-person cameras as the interior check below.

| View | Draw calls with updated NPCs | Triangles with updated NPCs |
| --- | ---: | ---: |
| VIP 303 | 272 | 34,750 |
| Central bar | 233 | 38,126 |
| Lobby | 128 | 29,180 |

These samples cover the stated positions and actor arrangements. They do not establish worst-case performance in a crowd or sustained phone frame rates.

## Interior rendering check · KTV3D-006

Set `KTV3D_SHOT_DIR` to a temporary directory outside the checkout when running Chrome to include all seven tests and capture both phone orientations. The additional regression checks the active light grid, breaker blackout and restoration of the VIP doorway after switching cameras.

With map 0, seed 123, X = 13.5 and a 1280×800 desktop viewport, sample `debugKTV3D.renderInfo` in first person after the GLBs load. These are single rendered frames. Animation timing and actor visibility can change counts.

| View | Floor index / Z / yaw | Previous draw calls | Updated draw calls | Updated triangles |
| --- | --- | ---: | ---: | ---: |
| VIP 303 | 2 / 24.5 / π | 457 | 302 | 37,330 |
| Central bar | 1 / 8.6 / 0 | 346 | 263 | 35,770 |
| Lobby | 0 / 16 / π | 412 | 152 | 24,976 |

Check that the stair markers point toward the landing, the exit sign clears the light strip, and the initial receipt clears the crosshair. Physical phone frame pacing and thermal checks remain under KTV3D-003.

## Release review

### 3.1.1 · 2026-12-13

- Fixed stair-transition lag and freezes (`1,799.9 ms` on `Tầng 3 → Tầng 2`, `2,016.6 ms` on `Tầng 2 → Tầng 1`, and `516.7 ms` on `Tầng 1` landing → **`16.8 ms` max frame time, 0 spikes >30 ms**, locked 60 FPS) by keeping a constant visible in-round light rig, pre-warming shaders during lobby idle, time-slicing lower-floor/GLB warmup (`2 ms/frame`), reusing base PBR textures across venues (`applyVenue`), pre-warming `AudioContext` in the lobby, and upgrading multi-floor A\* to a binary min-heap with walkable goal snapping.
- Startup & restart timings in Chrome WebGL (`1280×800`): cold first-gesture `#start` click `302.5 ms → 68.4 ms`, warm restart `22.4 ms` (`0` spikes), venue switches (`map 1`, `map 4`) `17.0–17.3 ms` (`0` spikes).
- Verified 43/43 simulation tests (`sim3d.test.ts`), 8/8 Chrome WebGL tests (`browser3d.spec.ts` with `KTV3D_SHOT_DIR`), production preview under `/ktv-dai-dao-thoat-3d/`, and 48-file release audit (`5,285,418` bytes < 25 MB cap).
- Physical iOS Safari and Android Chrome performance, thermal behavior and multi-touch remain open under KTV3D-003.

### 3.1.0 · 2026-12-13

- Verified all 42 simulation tests and seven Chrome WebGL tests. Checked full-body hero framing down to 568×320, first-person materials, NPC model switching, floor lighting and diorama cutaway.
- The audited public build contains 5,276,009 bytes against a 25,000,000-byte limit. Vite reports a JavaScript chunk above 500 kB. The release includes 18 public GLBs.
- Physical iOS Safari and Android Chrome performance, thermal behavior and multi-touch remain open under KTV3D-003.

### 3.0.0 reference results

- [x] **3.0.0 First-Person KTV Fighter Redesign (2026-12-13)**: Verified `npm test` **42/42** Vitest across all 5 venues (`28×28m` S-curve layout, general multi-floor A*, FPS facing, Player `100/115` HP + Second-Wind Slipper, Enemy & NPC K.O. with loot/heal drops & 60s revive, 2-slot auto-pickup 12-weapon arsenal, Kick door breach, Heavy Charge + Vault-Slam, Perfect Counter & Guard Disarm, Slapstick Finisher `+15 HP`, Bottle → Broken Bottle, Guard Block, Overhead Disco Ball Drop & Bar Wine Rack, Hype Overdrive, Fire Extinguisher foam, ranks & Heat). Verified `npm run build` cleanly at **3,250,866** built bytes across 44 tracked files (< 25,000,000 cap).
- [x] **Chrome WebGL & Visual Lighting Review**: Verified `browser3d.spec.ts` **4/4** in Chrome with zero console/HTTP errors covering FPS default boot, bright lighting across VIP 303 / Tầng 2 Bar Arena / Tầng 1 Grand Lobby, overhead HP bars, circular Mini-Radar, auto-pickup weapon viewmodels, 3-floor S-curve descent, Pause 45° toggle, PNG receipt download, and phone portrait (`390×844`) touch ergonomics (directly inspected rendered screenshots for both desktop `1280×800` and phone `390×844`).
- [ ] Keep `KTV3D-003` open until physical iOS Safari and Android Chrome checks include multi-touch and thermal behavior. Emulation covers layout and input only.
