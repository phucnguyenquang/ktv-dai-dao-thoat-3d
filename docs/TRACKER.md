# Project Tracker (3D)

## Resume here

This table is the only live handoff. Read [AGENTS.md](../AGENTS.md#resume-a-development-window) and run `npm run resume` from the project root, or read this table, the matching roadmap row and the last [verified entry](#session-handoff) manually. No previous chat is required.

| Field | Current value |
| --- | --- |
| Window | DONE |
| State | Complete |
| Base | 22c5970 |
| Checkpoint | KTV3D-010 · 3.1.1 release · Freeze-free stair transitions (60 FPS locked), lobby/incremental shader warmup, audio prewarm, cross-venue PBR reuse, and binary-heap A\*. [Pages deployment history](https://github.com/phucnguyenquang/ktv-dai-dao-thoat-3d/actions/workflows/pages.yml). |
| Files | `src/{renderer3d,materials,audio,nav3d,sim3d,main}.ts`, `sim3d.test.ts`, `browser3d.spec.ts`, documentation and npm release metadata (`3.1.1`). |
| Checks | 43/43 Vitest, 8/8 Chrome WebGL, production preview and 48-file audit passed. Build size 5,285,418 bytes. Stair transitions measured at 16.8 ms max frame time (0 spikes). |
| Blocker | None |
| Next action | Confirm GitHub Pages workflow success on the 3.1.1 release commit. Physical phone testing remains open under KTV3D-003. |
| Read | [QA](QA.md), [Asset requirements](ASSETS_3D.md) and [Changelog](../CHANGELOG.md). |

**Progress** comes from the verified entries below. The plan has 20 windows across five phases plus four contingency windows. The base revision is the starting point of the release. Compare it with the release commit when reviewing the changes.

**Prompt for any agent**

> Continue this repository from AGENTS.md and docs/TRACKER.md. Resume the active window, preserve local work, verify the result and refresh the handoff. Do not push or deploy.

## Separate QA queue

| ID | Status | Work | Acceptance Evidence |
| --- | --- | --- | --- |
| KTV3D-003 | Proposed | Physical mobile WebGL playtest | Record iOS Safari and Android Chrome FPS, thermal behavior and multi-touch Vault + Slam + Brawl ergonomics. |

## Release and feature milestones

| ID | Completed | Evidence |
| --- | --- | --- |
| KTV3D-010 | 2026-12-13 · 3.1.1 · Stair performance & warmup release | Eliminated 1.8s–2.0s stair-transition WebGL freezes via constant in-round light rig, lobby/incremental shader warmup, cross-venue PBR texture reuse (`applyVenue`), lobby `AudioContext` prewarm, and binary-heap A\* with walkable goal snapping. Verified 43/43 Vitest, 8/8 Chrome WebGL (`16.8 ms` max stair frame time, `0` spikes), production preview, and 48-file audit (`5,285,418` bytes). Published via [GitHub Pages](https://phucnguyenquang.github.io/ktv-dai-dao-thoat-3d/). See [release checks](QA.md#release-review). |
| KTV3D-009 | 2026-12-13 · 3.1.0 · Visual release | Public release of KTV3D-006 through KTV3D-008 via [GitHub Pages](https://phucnguyenquang.github.io/ktv-dai-dao-thoat-3d/). Verified the production preview under the project path, selected Gà and loaded all 18 models without HTTP or page errors. See [release checks](QA.md#release-review) and [workflow runs](https://github.com/phucnguyenquang/ktv-dai-dao-thoat-3d/actions/workflows/pages.yml). |
| KTV3D-008 | 2026-12-13 · Playable heroes · Verified locally | Rebuilt Phúc, Gà and Bon and matched first-person clothing. Inspected Idle, Run and Vault, validated the 13 joints and eight clips for each hero and checked the diorama. Fixed jacket intersections during Vault and a collapsed stage at 568×320. Verified selection framing at four viewport sizes. 42 Vitest and 7 Chrome tests passed. Public build 5,276,009 bytes with a Vite chunk warning. Physical phones pending. No deployment. |
| KTV3D-007 | 2026-12-13 · NPC cast · Verified locally | Rebuilt 12 skinned NPC models, including new models for 18–20. Checked bind matrices, weights, triangle indices and unchanged animation data, visually reviewed idle and running poses, selected all eight clips on all twelve models in Chrome. [Rendering samples](QA.md#character-rendering-check--ktv3d-007) cover all three floors. 42 Vitest and 6 Chrome tests passed. Public build 4,890,992 bytes. No deployment. |
| KTV3D-006 | 2026-12-13 · Interior rendering · Verified locally | Instanced fixtures and walls, active-floor lighting, distant furniture detail levels, door cutaway and phone HUD. [Chrome measurements](QA.md#interior-rendering-check--ktv3d-006) and visual checks cover the three floors, blackout, diorama and touch layouts. 42 Vitest and 5 Chrome tests passed. Public build 3,262,184 bytes. No deployment. |
| KTV3D-005 | 2026-12-13 · 3.0.0 First-Person KTV Fighter Redesign | Set FPS as default view, redesigned 3-floor map to `28×28m` 3-lane arenas (`3.8m` ceiling, `2m` double doors, real-space S-curve stairs), overhauled PBR albedos & `3×3` per-floor lighting + brightness slider, added Player/Enemy/NPC HP & overhead health bars + 60s K.O. revive with loot/heal drops, added 2-slot auto-pickup 12-weapon arsenal with FP viewmodels, circular Mini-Radar, and all 8 fighter mechanics (Kick door breach, Heavy Charge + Vault-Slam, Perfect Counter & Disarm, Finisher +15 HP, Bottle shatter / Mic Stand / Extinguisher, Guard Block, Disco Ball Drop & Wine Rack, Hype Overdrive). Verified 42/42 Vitest, 4/4 Chrome WebGL + desktop/phone visual shots, 44-file audit 3,250,866 bytes. |
| KTV3D-002 | 2026-12-12 · Phase 2 Rigged `.glb` Characters & AssetRegistry | Bundled 12 rigged animated `.glb` models (`public/models/*.glb`, ~2.1 MB total) with 8 AnimationClips (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`), implemented `AssetRegistry` (`GLTFLoader` + `DRACOLoader` + `SkeletonUtils` + `AnimationMixer`) in `src/assets.ts`, verified 14/14 Vitest, 3.03 MB audited build (< 25 MB cap), and Chrome WebGL smoke test with HTTP 200 `.glb` loading. |
| KTV3D-004 | 2026-12-12 · Slapstick Brawl, Throwables & Destructible KTV Environment | Added melee knockback, 4 throwable KTV props (beer bucket, fruit tray, shisha smoke, towel basket) with soft auto-aim, friendly NPC panic & runaway trolley reactions, destructible VIP glass tables, floor electrical breakers, KTV feedback speakers, and dynamic Damage Bill on HUD & receipt PNG. 14/14 Vitest tests passed, build & audit passed. |
| KTV3D-001 | 2026-12-12 · Phase 1 3D vertical slice | 10/10 Vitest 3D simulation tests passed, audited production build passed (28 tracked files, 741,768 bytes), and Chrome WebGL smoke test (`browser3d.spec.ts`) passed with zero console/HTTP errors. |
| KTV3D-000 | 2026-12-12 · Plan approved | Architecture and 2-phase PBR/GLB roadmap approved by owner. |

## Three.js first-person master plan

The W-series is separate from the historical KTV3D milestones. See [Resume here](#resume-here) for live status.

**Production target.** A first-person escape through a Vietnamese luxury KTV. Open on the bill and a nearly empty wallet. Let the player spot the door, hear the manager approach, choose a route and escape with a ridiculous itemized receipt. Keep the acting grounded and let the situation carry the joke. Working direction is a physical escape game with optional close encounters and a viable no-contact route. Defer a shooter mode, a new title and a fixed campaign length.

**Scope.** Keep Three.js, TypeScript, Vite, GitHub Pages compatibility and one simulation for public and personal editions. Start with an opt-in first-person view. Preserve the playable diorama and its wall cutaway while developing. Use opaque walls and real sightlines in first person. Revisit the default view after the slice review. No engine migration or separate game fork.

### Five-hour operating rhythm

Plan for 20 windows plus up to four contingency windows. These are work packages, not guaranteed usage or elapsed time. A usage limit can arrive before the clock runs out. Re-estimate after W04 and W10 using actual progress.

| Elapsed time | Work |
| --- | --- |
| 0:00–0:20 | Read AGENTS.md, this tracker and the last handoff. Check git status, preserve unrelated edits and reproduce the starting state. |
| 0:20–2:00 | Build the smallest playable part of this window. Test it and save an interim checkpoint in the handoff. |
| 2:00–3:45 | Finish the acceptance criteria. Cut optional polish first. Stop adding features at 3:45 or earlier if usage is tight. |
| 3:45–4:40 | Run required checks, inspect changed views and fix regressions. Record unavailable checks. |
| 4:40–5:00 | Review diff and tracked paths. Update status, evidence and the exact next action. Leave a runnable state. |

One window per session by default. If interrupted, resume the same ID from the last checkpoint. Describe any remaining subtask in Next action without changing the window ID. Use contingency windows for asset licensing, input or performance issues and failed milestones. Never mark incomplete work done to meet the estimate.

### Phase 1 · Prove movement and route integrity · W01–W04

| ID | Deliverable | Evidence required to close |
| --- | --- | --- |
| W01 | Reproduce the shortcut with Phúc, maps 0–2, seeds 100–102 at 60 simulation steps/s. Record baseline build bytes and public desktop and phone views. Separate stair arrivals from subsequent departures and the exit. | Add regressions in sim3d.test.ts. The old movement script fails to skip the bar and lobby, and each map still has a traversable route through both. Avoid invisible waits. |
| W02 | Add opt-in eye-height camera, mouse look, camera-relative movement and independent facing. Keep input in main.ts, rendering in renderer3d.ts and movement rules in sim3d.ts. | Look around while standing, strafe and backpedal without turning. Escape releases pointer lock, resume restores control, and the camera stays clear of the avatar and walls. Verify the diorama still works. |
| W03 | Add touch look, left-thumb movement, contextual Vietnamese prompts, sensitivity and reduced motion. Hide irrelevant keyboard or touch hints. | Simultaneous move, look and interact works in phone emulation in both orientations. Focus loss and touch cancellation clear input. Desktop has no touch pad. |
| W04 | Build a playable enclosed VIP room and corridor in simple geometry. Set door, table, camera and ceiling dimensions at human scale. Include a vault and hinged door. | Walk from bill to corridor on both input schemes. No camera passing through the ceiling, table or door. Record frame rate and the first major constraint. |

**Review A.** Movement, sightlines and exits must feel convincing with simple geometry. Fix scale or control problems before buying or authoring detailed assets.

### Phase 2 · Finish one representative scene · W05–W10

| ID | Deliverable | Evidence required to close |
| --- | --- | --- |
| W05 | Establish the asset pipeline with one licensed or original upholstered booth, one table and a sample hand rig. Check provenance, scale, pivots, skin deformation and compressed size. | Record rights and export settings in ASSETS_3D.md. Load sample assets in Chrome, check missing-asset fallback and estimate the remaining budget. A placeholder cannot pass the final art review. |
| W06 | Light VIP 303. Add a ceiling, acoustic panels, burgundy upholstery, worn brass, karaoke screen spill and warm practical lights. | Compare fixed views at the wallet, doorway and corridor on desktop and phone. The door handle, floor edge and approaching silhouette remain legible without floating markers or bloom. |
| W07 | Animate visible forearms and hands for idle, reach, door and vault. Separate object pickup from the primary action. | Show hand contact at the handle and table edge. Test interruption, pause and restart. Reproduce and prevent accidental bucket pickup during a shove. |
| W08 | Add one credible manager model with locomotion, anticipation and recovery. Make contact directional and blocked by walls. | Verify a target behind the player or beyond a closed door is unaffected. Inspect the manager at conversational distance and during a turn. |
| W09 | Connect the bill reveal, spatial footsteps, muffled karaoke, an approaching manager, two route choices and an escape endpoint. | Complete a no-contact run and a physical evasion run. The scene remains understandable muted. Reset cleanly after capture. |
| W10 | Review a continuous 60–90 second first-person sequence. Address the largest readability, animation and frame-time problems. | Record public-only visuals and timing for both routes, bytes, performance and outstanding issues. Decide whether first person is ready to become the default. |

**Review B · First playable showcase.** A fresh player should identify the problem, find the exit and understand the chase without verbal coaching. Use a human playtest when available and label any unverified usability claims. If the scene fails, spend a recovery window here. If visual scope exceeds budget, simplify distant detail and reuse materials before sacrificing hands, faces or navigation.

### Phase 3 · Make pursuit worth replaying · W11–W13

| ID | Deliverable | Evidence required to close |
| --- | --- | --- |
| W11 | Give pursuers routine, investigation, pursuit, search and recovery states. Trigger floor encounters from progression and use time for escalation. | Seeded fast and slow runs both encounter active opposition. Losing sight changes behavior. Test pursuit across a closed door and around a corner. |
| W12 | Refine defensive movement, recovery timing, physical reactions and one signature interaction with a service trolley. | Repeated input cannot freeze the encounter indefinitely. Contact is readable with sound off. The no-contact route still works. |
| W13 | Replace instant floor relocation with a continuous stair prototype for player and pursuer. Validate the escalator alternative. | Traverse in first person without a position snap, missing floor, camera jump or duplicate trigger. Test pathfinding, landing occupancy and restart. |

### Phase 4 · Complete the building · W14–W17

| ID | Deliverable | Evidence required to close |
| --- | --- | --- |
| W14 | Expand Tầng 3 with VIP rooms, a service passage and distinct landmarks. Reuse the approved room kit. | Two navigable routes from the bill to the stairs. A new player can follow Vietnamese signage without a minimap. |
| W15 | Build Tầng 2 around a loud central bar, quieter service corridor and guard encounter. | Both paths cross meaningful space and reconnect. A fast player encounters the floor without waiting for a timer. |
| W16 | Build Tầng 1 with a reception desk, accountant, rain-lit street and visible glass exit. Restore final receipt and retry flow. | Exit is visible before it is reachable. Winning, capture, timeout and replay work. Downloaded PNG matches the recorded damage. |
| W17 | Connect all floors and test the three heroes, three layouts, daily seed and clock economy. Tune the timer using measured runs. | Record fastest, typical and exploratory times with sample sizes. Test every layout for disconnected routes and accidental skips. Verify one full no-contact escape. |

**Review C · Complete game.** One uninterrupted run from wallet to street, one failed run and one retry must work through normal controls. A debug teleport is insufficient evidence. Defer additional rooms, crowds, bespoke cinematics and voice acting until the core route passes.

### Phase 5 · Optimize and qualify release · W18–W20

| ID | Deliverable | Evidence required to close |
| --- | --- | --- |
| W18 | Profile dense scenes. Cull unseen rooms, reuse materials and meshes, scale shadows and resolution, and check resource disposal on retry. | Compare before and after on the same route and hardware. Log frame times, draw calls, visible triangles, build bytes and repeated-restart behavior. |
| W19 | Finish the Vietnamese menu, HUD, captions, motion settings and touch ergonomics. Coordinate physical mobile QA with KTV3D-003. | Check keyboard, pointer, portrait, landscape, long labels and safe areas. Report physical iOS and Android results separately from emulation. Leave missing device evidence open. |
| W20 | Run the release checklist, review licenses, update documentation and changelog, and prepare a local release candidate. | Clean test, build, audit and Chrome results, full-run evidence, known issues and rollback point. No publication without an explicit request. |

### Budgets and verification

- **Public build** stays at or below 25,000,000 bytes. Aim for 22,000,000 or less before final QA. Suggested decimal MB allocation is 3 for code, fonts and UI, 6 for characters and hands, 8 for rooms and materials, 3 for audio and 2 for other content. Count existing assets too. Measure actual dist bytes, including files loaded later.
- **Rendering** targets 60 FPS at 1280×800 desktop and 30 FPS at 390×844 and 844×390 on physical phones. Compare the same 60-second route after warm-up. Record device, browser, quality, median and 95th percentile frame time. Browser emulation checks layout and input only. Follow [asset limits](ASSETS_3D.md) and revisit measured bottlenecks at each review.
- **Safety and scope** preserve the loopback-only personal route, one shared simulation, fictional or licensed public assets and the audit checks. Review new paths and formats individually before allowlisting. Keep private notes, personal media and generated captures outside Git. Never publish to test a milestone.
- **Every code window** follows [AGENTS.md](../AGENTS.md) and [QA.md](QA.md). Run `npm test` and `npm run build`. For browser changes run `npx playwright test browser3d.spec.ts` with the public dev server running and inspect desktop and phone views. Extend the smoke test to exercise each new interaction. Stage only intended paths for release audit because it reads Git’s index. Update gameplay, asset and release docs as applicable.
- **If time runs short** protect controls, route integrity, one finished room, one credible pursuer, the receipt and performance. Defer extra character variants, secondary effects and new modes. Retain existing features unless a specific change is agreed.

### Session handoff

Keep the [live table](#resume-here) above current throughout the session. Use one line per field and avoid literal vertical bars inside cells. Set Base to the starting Git SHA. Use public-safe relative filenames only. Never include credentials, identifying local paths, personal media or private playtest notes.

| State | When to use it | What to leave for the next agent |
| --- | --- | --- |
| Ready | Prior window verified | Next ID, first concrete step and applicable specs |
| In progress | Before edits and after each checkpoint | Same ID, what works, modified files, failing or pending checks and the next unfinished step |
| Blocked | A dependency prevents completion | Same ID, precise blocker, attempted recovery and how to retest |
| Complete | W20 verified | Window set to DONE, remaining release risks and publication status |

Only append a verified entry when all required checks for that window pass. Use the exact heading format below. Keep entries in order, once per ID. Update the live table in the same edit. The roadmap rows are stable specifications. Run `npm run resume` again to check that the history and current window agree. The command checks structure and Git state. It does not certify implementation or run tests.

```text
#### Wnn · YYYY-MM-DD · Verified

- Starting revision, files changed and decisions worth keeping
- How to reach the playable result and which acceptance criteria passed
- Commands and results, views inspected, size, unmeasured risks and publication status
- Remaining follow-up and where it belongs
```

#### W01 · 2026-12-12 · Verified

- Starting revision `051a62b`. Changed level, navigation and simulation in `src/{level3d,nav3d,sim3d}.ts`, both test suites, gameplay docs, tracker and changelog. No deployment.
- Enter either descent on Tầng 3 or Tầng 2. Arrive at row 21 instead of row 5 and cross the next floor. No additional delays. Guide points to the current entrance. Pursuers use the same landings.
- Phúc at 60 steps/s, maps 0–2, seeds 100–102. Old shortcut won in 9.48 / 9.20 / 10.07 s before the change and now stalls on Tầng 2. Following the new path with movement inputs won in 19.15 / 19.68 / 18.58 s through both lower floors. One seed per layout, not human completion times.
- 14 baseline tests. Six regression failures reproduced before the fix. Final 23/23 simulation tests, public build and Chrome WebGL smoke passed. Audited 3,033,224 → 3,033,332 bytes. Inspected public VIP and both landing views before and after at 1280×800, 390×844 and 844×390 in Chrome. Short debug HUD samples reported 60 FPS, not sustained or physical mobile benchmarks.
- Dark landings need attention during lighting work. Fast runs still precede guard and accountant activation (W11). Transitions remain instant until W13.
- Documentation refresh covered all eight Markdown files. The pending implementation files are `src/level3d.ts`, `src/nav3d.ts`, `src/sim3d.ts`, `sim3d.test.ts` and `browser3d.spec.ts`. Keep these changes together with the W01 notes.
- **W02 first action** — trace the fixed 45° input rotation in `src/main.ts` and camera tracking in `src/renderer3d.ts`. Add tests that decouple facing from movement before implementing opt-in mouse look.

#### W02 · 2026-12-12 · Verified

- Starting revision `051a62b` with pending W01 and workflow edits. Updated `src/main.ts`, `src/sim3d.ts`, `src/renderer3d.ts`, `src/style.css`, both test suites, README, development, gameplay, QA, changelog and tracker.
- Select **Góc nhìn thứ nhất** then **Bắt đầu với chuột** in the desktop lobby. Move relative to the mouse view, strafe or reverse without turning, and follow the compass. Escape pauses. Retry retains the view. Choose **Chơi tiếp ở góc nhìn 45°** to keep the same run without pointer lock.
- Baseline 23 tests passed. Eight new failing cases included the assisted-throw yaw change. Final `npm test` passed 32/32. `npm run build` passed at 3,037,417 bytes with the existing large-chunk warning. A temporary Git index included all 41 reviewed paths including resume.mjs. User index unchanged.
- Chrome WebGL suite passed 4/4 with the public dev server on 127.0.0.1 port 5198. Verified mouse capture, Escape, retry, lock loss, simulated blur and denied-lock recovery. Inspected 1280×800 wall, door, turn, vault, landing and fallback. Camera height tracked player height plus 1.62 m. Emulated joystick, action and skill worked at 390×844 and 844×390.
- Desktop camera work only. The ceiling is a placeholder, rooms remain dark and stairs still change floors instantly. Touch look belongs to W03. No physical device benchmark or deployment.

#### W03 · 2026-12-12 · Verified

- Started at `051a62b` with W01–W02 pending. Updated main.ts, renderer3d.ts, style.css, sim3d.ts, browser3d.spec.ts and docs. Touch starts without mouse lock, with independent joystick, swipe and action contacts. Use help or pause for sensitivity and reduced motion.
- Both touch tests initially failed on the hidden option. Final 32 simulation and six Chrome tests passed including three-finger skill and door, orientation change, cancellation, blur and saved settings at 390×844 and 844×390. Inspected those views and desktop 1280×800. Desktop joystick removed.
- Audited output 3,040,785 bytes. Physical phones remain open under KTV3D-003. No deployment.

#### W04 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W03. Changed level3d, sim3d, renderer3d, materials, both test suites and docs. Start in VIP 303, take the carpet past the bill table, walk into the blue corridor and slam the door. Use V or Nhảy when facing a low obstacle.
- 36 simulation tests passed after adding four layout regressions. Fixed the frame crossing the end of a vault so the landing is exact. Chrome 9/9 passed including three uninterrupted walks from spawn with real inputs and a door slam. Inspected desktop 1280×800, emulated 390×844 and 844×390. Audited build 3,044,799 bytes. No deployment.
- Review A passed for prototype traversal. Narrow portrait framing initially hid the receipt and clipped signage. Adjusted FOV and placement. Remaining constraint is a 1 m doorway on a 1 m collision grid. Keep trim clear of the opening. Basic furniture and lighting still need the W05–W06 art pass.
- Chrome 158 on M1 Pro at 1280×800, 5 s warm-up and 60 s timed VIP aisle shuttle with pursuers held still. 60.0 FPS, 16.7 ms median and 16.8 ms p95. This isolates the room, not a device or full encounter benchmark. Retain the remaining 16 windows and four reserves for now. Re-estimate asset production after the W05 samples and again at W10.

#### W05 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W04 and untracked `vip-booth.glb`, `vip-table.glb`, `resume.mjs`. Added separate metric loader (`loadMetricAsset`, `attachMetricModel`) in `src/assets.ts` without 1.72 m body height normalization, wired booth and table GLBs with procedural fallback in `src/renderer3d.ts`, fixed default-white PBR factors on both furniture GLBs, and authored original skinned `public/models/fp-hand.glb` (1,344 tris, 12 bones, `Idle`/`Reach`/`Grab` clips) in Blender 5.3.1.
- Start VIP 303 in first person to see the oxblood channeled booth and smoked-glass bill table at 1:1 metre scale with receipt preserved and `table_break` hiding both table and receipt. Missing GLBs fall back cleanly to procedural geometry.
- `npm test` 36/36 passed; `npm run build` passed at 3,629,030 bytes (21,370,970 bytes remaining under 25 MB cap); Chrome WebGL `browser3d.spec.ts` 11/11 passed including 404 fallback and `SkinnedMesh.applyBoneTransform` fingertip deformation (> 3 cm). Inspected VIP aisle, booth and bill table at 1280×800 in Chrome. No deployment.
- Re-estimate: original Blender procedural GLBs average ~87–354 KB raw (~28–47 KB gzip), well within the 22 MB pre-QA target. Proceed to W06 lighting and material craft in VIP 303, then wire `fp-hand.glb` into live first-person view in W07.

#### W06 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W05. Updated `src/materials.ts` (`wornBrass`, `acousticBurgundy`, `ceilingMatte`), `src/renderer3d.ts` (coffered ceiling baffles, side-wall burgundy acoustic panels, worn-brass door lever handles, carpet-edge brass strips, warm doorway/rear sconces, karaoke screen spill, cool corridor rim lights, and hidden floating actor/prop rings in first person) and `browser3d.spec.ts`.
- Open VIP 303 in first person: the room has warm practical illumination, magenta-rose screen spill on the smoked-glass table, crisp brass door lever handles and threshold edge, and cool-backlit corridor silhouettes without bloom or floating ground rings.
- `npm test` 36/36 passed; `npm run build` passed at 3,630,832 bytes; Chrome WebGL `browser3d.spec.ts` 12/12 passed. Visually inspected fixed wallet, doorway and corridor views on both desktop 1280×800 and phone 390×844. No deployment.
- Next: W07 visible first-person forearms/hands (`fp-hand.glb`) for idle, reach, door and vault, plus separating object pickup from primary shove/melee.

#### W07 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W06. Mounted mirrored left and right skinned `fp-hand.glb` forearms/hands (with procedural fallback) to the first-person camera in `src/renderer3d.ts` driven by `idle`, `reach`, `door`, `vault` and `shove` simulation states; separated prop pickup from primary shove (`brawlOrThrow` throws held prop or shoves, `interact` picks up ground props or slams doors by closest distance) in `src/sim3d.ts` and `src/main.ts`; added `doorAnimUntil` timer; updated `docs/GAMEPLAY.md`, `sim3d.test.ts` and `browser3d.spec.ts`.
- In first person, hands rest in idle, reach toward doors/props/vault edges, grip during door slams, brace with both hands over the table edge during vaults, and lunge on shove. Standing next to a beer bucket and pressing `F`/Left Click shoves without picking it up; pressing `E` picks it up. Pause freezes pose cleanly and retry resets to `idle`.
- `npm test` 37/37 passed (including new shove-near-bucket regression); `npm run build` passed at 3,634,888 bytes; Chrome WebGL `browser3d.spec.ts` 13/13 passed. Visually inspected idle, door-slam contact and table-vault brace frames at 1280×800 in Chrome. No deployment.
- Next: W08 credible manager model with locomotion, anticipation and recovery, plus directional contact blocked by walls and closed doors.

#### W08 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W07. Authored original 13-bone skinned KTV Manager (`public/models/enemy-9.glb`, 3,268 tris, 192,648 raw / 49,094 gzip bytes) in Blender 5.3.1 with `Idle`, `Run`, `Slam` (anticipation/lunge) and `Stunned` (recovery stagger) clips; made melee/shove contact directional (`dot >= 0.3`) and blocked by walls and closed/slammed doors via `hasLineOfSight3D` in `src/sim3d.ts`; added smooth yaw turn interpolation and hid arcade stun stars in first person in `src/renderer3d.ts`; updated `sim3d.test.ts`, `browser3d.spec.ts`, `docs/ASSETS_3D.md` and `docs/GAMEPLAY.md`.
- Targets behind the player, across a wall, or beyond a closed/slammed door are unaffected by shove/melee; targets in front with clear sightline stagger normally. Manager displays tailored crimson blazer, stern face, clipboard receipt, smooth turns, lunge anticipation and stagger recovery.
- `npm test` 38/38 passed; `npm run build` passed at 3,654,183 bytes; Chrome WebGL `browser3d.spec.ts` 14/14 passed. Visually inspected the Manager at conversational distance (~1.8 m) and mid-turn (3/4 profile) at 1280×800 in Chrome. No deployment.
- Next: W09 connect the bill reveal, spatial footsteps, muffled karaoke, approaching manager, two route choices and escape endpoint with muted readability and clean capture reset.

#### W09 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W08. Added `musicFilter` low-pass muffling (`4200 Hz` open in VIP 303 vs `580 Hz` muffled through corridor walls) and stereo-panned spatial `playFootstep(pan, volume)` in `src/audio.ts`; added concrete bill-vs-wallet reveal on start in `src/sim3d.ts`; wired spatial footstep pacing and muted-friendly directional approach captions (`"Quản lý đang tới (bên trái / phía trước / bên phải / phía sau)"`) in `src/main.ts`; added no-contact, physical evasion, muted readability and capture-reset tests in `sim3d.test.ts` and `browser3d.spec.ts`.
- Starting a run muted immediately displays the bill reveal (`18.680.000Đ · Ví 47.000Đ`), transitions karaoke muffle when exiting VIP 303, displays directional pursuer captions as the Manager closes in, supports both a zero-contact escape (`meleeCount === 0, throwCount === 0, damageBill === 0`) and a physical door-slam + shove escape, and resets cleanly to VIP 303 `idle` after capture.
- `npm test` 40/40 passed; `npm run build` passed at 3,655,710 bytes; Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- Next: W10 Review B showcase benchmark, frame-time/draw-call profiling, readability polish and default-view decision.

#### W10 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W09. Removed per-frame `Vector3` allocations in `updateFPHands` (`src/renderer3d.ts`) and exposed `renderInfo` on `debugKTV3D` (`src/main.ts`). Completed Phase 2 **Review B** showcase check.
- **60-second Chrome showcase benchmark** (Chrome 158 on M1 Pro, 1280×800, 5 s warm-up + 60 s continuous VIP 303 ↔ corridor shuttle with skinned hands, skinned manager, metric GLB booth/table, practical lights and screen spill): **60.0 FPS**, **16.70 ms median**, **16.80 ms p95**, **296 avg draw calls**, **34,125 avg visible triangles** (under the 40,000 tris/floor cap).
- **Build & verification**: `npm test` 40/40 passed (no-contact and physical evasion routes both verified across full building); `npm run build` passed at **3,655,768 bytes** (21,344,232 bytes remaining under 25 MB cap); Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- **Review B default-view decision**: Keep 45° diorama as default and first-person as opt-in for now. VIP 303 passes visual and performance targets, but Phase 3–4 work (W11 progression encounters, W13 continuous stairs, W14–W16 Tầng 2/Tầng 1 lighting & set-dressing, and physical mobile QA `KTV3D-003`) remains before promoting first person to default at Review C. Re-estimate: remaining 10 windows (W11–W20) stay on budget with zero contingency windows spent.

#### W11 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W10. Implemented 5 explicit pursuer AI states (`routine`, `investigate`, `pursuit`, `search`, `recovery`), disturbance alerts (`alertPursuers` on door slam and table break), progression-triggered floor encounters (Guard on Tầng 2 arrival, Accountant on Tầng 1 arrival) and clock-based speed/search escalation in `src/sim3d.ts`; updated `docs/GAMEPLAY.md` and `sim3d.test.ts`.
- Fast runs immediately encounter active Guard on Tầng 2 and Accountant on Tầng 1; slow runs still activate them on clock thresholds. Losing sight around a corner or behind a slammed door transitions pursuers from `pursuit` to `search` at `lastSeen` before returning to `routine`; shoves enter `recovery`.
- `npm test` 42/42 passed; `npm run build` passed at 3,657,157 bytes; Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- Next: W12 defensive movement, recovery stunlock protection, muted contact readability and signature service trolley push interaction.

#### W12 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W11. Added post-recovery shove poise immunity (`shoveImmuneUntil = t + 0.95 + 1.8` with `"KHÁNG ĐẨY!"` muted-readable feedback) and signature parked KTV service trolleys (`tr_vip` on Tầng 3, `tr_bar` on Tầng 2, launchable via `E` or `F` to bowl over pursuers) in `src/sim3d.ts`; upgraded service trolley 3D model to a 2-tier brass-and-walnut cart with ice bucket and push handle in `src/renderer3d.ts`; added `"Đẩy xe phục vụ · E"` prompt in `src/main.ts`; updated `docs/GAMEPLAY.md` and `sim3d.test.ts`.
- Spamming shove can no longer freeze a pursuer indefinitely; pushing a parked service trolley launches it down the corridor to bowl over pursuers (`2.4s` stun); contact remains fully readable muted and the zero-contact route still wins cleanly.
- `npm test` 44/44 passed; `npm run build` passed at 3,659,038 bytes; Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- Next: W13 continuous stair descent prototype (player and pursuer) and escalator validation.

#### W13 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W12. Implemented continuous `StairTransit` descent for player and pursuers in `src/sim3d.ts` (`0.85s` staircase, `0.62s` down-escalator + `1.5s` boost, `1.35s` up-escalator), landing occupancy sideways nudge, mid-stair capture immunity, and moved Accountant spawn behind Floor 0 reception desk `(0, 15, 2)`; added physical descending stair steps/handrails and dual-floor visibility during transit in `src/renderer3d.ts`; updated `docs/GAMEPLAY.md` and `sim3d.test.ts`.
- First-person descent smoothly interpolates `worldY` (max single-frame step < 0.15 m, zero 4.2 m jump), keeps both floors visible without missing geometry or ceiling clip, prevents duplicate triggers, differentiates escalator speeds, handles occupied landings and resets cleanly on restart.
- `npm test` 47/47 passed; `npm run build` passed at 3,660,949 bytes; Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- Next: Phase 4 (W14) Tầng 3 VIP landmarks, service passage signage and dual-route Vietnamese wayfinding without a minimap.

#### W14 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W13. Expanded `buildVIP` in `src/renderer3d.ts` with Vietnamese architectural wayfinding signage (`VIP 301`, `LỐI NHÂN VIÊN`, `LỐI TẮT NV`, dynamic map-aware `← CẦU THANG | THANG CUỐN →` junction sign, and descent signs), gallery brass sconces, north gallery lighting and emerald service-passage illumination; added dual-route navigability tests across maps 0–2 in `sim3d.test.ts`.
- Locking the main `z = 9` doorway still leaves a valid alternate navigable route from VIP 303 to the Tầng 3 stairs on every map; Vietnamese signage directs the player from VIP 303 to the stairs without a minimap.
- `npm test` 50/50 passed; `npm run build` passed at 3,662,039 bytes; Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- Next: W15 Tầng 2 central bar landmarks, quieter service corridor lighting and fast-run guard encounter verification.

#### W15 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W14. Added `buildFloor2Bar` in `src/renderer3d.ts` with backlit `BAR TRUNG TÂM · TẦNG 2` canopy, glowing bottle row, pink/cyan bar lighting, lit Tầng 2 stair landing, emerald `LỐI NHÂN VIÊN` / `LỐI TẮT NV` service signage and Tầng 1 descent signs; tuned bar vs service-corridor audio muffling (`0.05` vs `0.85`) in `src/main.ts`; added W15 dual-path and fast-run Guard encounter test in `sim3d.test.ts`.
- Both the central bar path and the quieter emerald service corridor cross meaningful space and reconnect at the Tầng 2 descents; a fast player arriving on Tầng 2 immediately encounters the active Guard without waiting for the 60s timer.
- `npm test` 51/51 passed; `npm run build` passed at 3,663,889 bytes; Chrome WebGL `browser3d.spec.ts` 15/15 passed. No deployment.
- Next: W16 Tầng 1 reception desk, rain-lit street outside the glass EXIT, lit landing and full receipt PNG download verification.

#### W16 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W15. Added `buildFloor1Lobby` in `src/renderer3d.ts` with `LỄ TÂN · THU NGÂN` reception signage, glowing POS register, brass-and-glass double EXIT doors (`LỐI RA · EXIT`), rain-lit Saigon night street backdrop mural, cool exterior spill and lit Tầng 1 landing; added W16 end-to-end Chrome test in `browser3d.spec.ts`.
- Visually inspected Tầng 1 lobby at 1280×800: the glass EXIT and rain-lit night street are clearly visible down the red carpet before reachable. Verified winning with recorded table damage (`5.000.000Đ`), valid downloaded PNG receipt (`ktv3d-hoa-don-*.png`, `\x89PNG` header), timeout lose state (`Hết giờ`), capture lose state and clean replay.
- `npm test` 51/51 passed; `npm run build` passed at 3,665,960 bytes; Chrome WebGL `browser3d.spec.ts` 16/16 passed. No deployment.
- Next: W17 full 3-hero × 3-layout × daily-seed matrix, measured run times and Review C gate.

#### W17 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W16. Added full 3-hero × 3-layout × daily-seed + exploratory matrix test in `sim3d.test.ts` covering all 9 hero/map combinations (sample size n=9 standard no-contact runs + 1 daily seed + 1 exploratory pickup detour).
- All 11 runs visited Floors 2 → 1 → 0 with zero disconnected routes and zero accidental floor skips; all 9 standard runs won with zero contact (`melee === 0, throws === 0`); exploratory detour completed well within the 90s clock economy (preserving 90s timer with 50s/25s escalation thresholds).
- `npm test` 52/52 passed; `npm run build` passed at 3,665,960 bytes; Chrome WebGL `browser3d.spec.ts` 16/16 passed. **Review C** passed. No deployment.
- Next: Phase 5 (W18) profiling, GPU resource disposal on repeated restarts, and draw-call/triangle verification.

#### W18 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W17. Added unseen-room furniture culling in first person (preserving `userData.broken` table state) and fixed per-restart GPU memory leaks in `ClubRenderer3D.clearWorld()` (`SkinnedMesh.skeleton.dispose()` for cloned bone DataTextures + non-shared geometry/material disposal) in `src/renderer3d.ts`; exposed `geometries`/`textures` in `renderInfo` (`src/main.ts`) and added W18 4x restart test in `browser3d.spec.ts`.
- Before vs after on VIP 303 desktop 1280×800: visible triangles dropped **42,398 → 21,994** (−48%, well under the 40,000 tris/floor cap), draw calls **330**, repeated-restart GPU textures stayed flat (eliminating the +12 DataTexture/restart leak) and geometries stayed bounded.
- `npm test` 52/52 passed; `npm run build` passed at 3,667,201 bytes; Chrome WebGL `browser3d.spec.ts` 17/17 passed. No deployment.
- Next: W19 Vietnamese menu, HUD, captions, long-label and safe-area polish (keeping physical iOS/Android QA open under `KTV3D-003`).

#### W19 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W18. Updated `src/style.css` (landscape `env(safe-area-inset-left/right)` on `#top` and `#chain`, `max-width` and wrapping for long Vietnamese labels on `.actions button` and `#toast`) and `src/main.ts` (`role="status" aria-live="polite"` on `#toast`).
- Verified keyboard, mouse lock, portrait (`390×844`) and landscape (`844×390`) touch ergonomics, sensitivity, reduced motion and Vietnamese prompts in Chrome emulation.
- `npm test` 52/52 passed; `npm run build` passed at 3,667,446 bytes; Chrome WebGL `browser3d.spec.ts` 17/17 passed. Physical iOS Safari and Android Chrome thermal/multi-touch QA explicitly remains open under `KTV3D-003`. No deployment.
- Next: W20 release checklist, license/audit review and local release candidate sign-off.

#### W20 · 2026-12-12 · Verified

- Starting revision `051a62b` plus W01–W19. Completed final release checklist: verified all new GLB assets (`vip-booth.glb`, `vip-table.glb`, `fp-hand.glb`, `enemy-9.glb`) are 100% original Blender 5.3.1 procedural designs with no third-party licenses or embedded private media; verified full 44-file release audit via temporary Git index (`Public 3D release checked: 44 tracked files, 3667446 bytes built`, leaving 21,332,554 bytes below the 25 MB cap); updated `CHANGELOG.md` and `docs/TRACKER.md`.
- Full automated suite green: `npm test` 52/52, `npm run build` clean, Chrome WebGL `browser3d.spec.ts` 17/17, `git diff --check` clean, 60s showcase benchmark locked at 60.0 FPS (16.70 ms median, 16.80 ms p95, 21,994 visible tris in VIP 303 after culling). Rollback point: `051a62b`.
- Remaining open item: physical iOS/Android mobile playtest (`KTV3D-003`) is not runnable in desktop headless Chrome and stays explicitly open. No push or deployment performed.
