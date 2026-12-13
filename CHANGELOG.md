# Changelog

Use [the tracker](docs/TRACKER.md) for proposals and ongoing tasks. Record shipped changes here.

## 2026-12-13 · 3.1.1 — Freeze-Free Stair Transitions & Startup Warmup

- **Constant In-Round WebGL Light Rig (`src/renderer3d.ts`)**: Replaced 27 per-floor ceiling lights and floor-attached disco lights with 9 pooled ceiling `PointLight`s and 1 pooled scene-level `discoLight`, and kept `playerFill`, `guardSpot`, and `phoneSpot` permanently visible during rounds (modulating intensity and parking inactive `guardSpot` below the building). Eliminated full-scene GLSL shader recompilation freezes (`1,799.9 ms` / `2,016.6 ms` → `16.8 ms` locked 60 FPS across `Tầng 3 → Tầng 2 → Tầng 1`).
- **Non-Blocking Lobby & Incremental Round Warmup (`src/renderer3d.ts`, `src/materials.ts`)**: Added idle lobby shader pre-warming across all in-round archetypes (plain, instanced, physical, cutaway, sign, multi-map GLB PBR, and skinned meshes), time-sliced `2 ms/frame` in-round texture/shader warmup for lower floors and async GLBs, shared procedural weapon/device materials, and cross-venue base PBR texture reuse via `ClubMaterials.applyVenue(map)` + `disposeGraphics()` (cutting venue switches from `133.4 ms` to `17 ms` with zero frame spikes).
- **Audio Context Prewarm (`src/audio.ts`, `src/main.ts`)**: Added `KTVAudio.prewarm()` during lobby idle and deferred stereo hallway `ConvolverNode` impulse-response generation off the initial gesture frame (cutting cold first-gesture `#start` latency from `302.5 ms` to `68.4 ms`).
- **Faster Multi-Floor A\* & Stair Guide (`src/nav3d.ts`, `src/sim3d.ts`)**: Upgraded `findPath3D` to a deterministic FIFO-tie-broken binary min-heap with integer keys, cached stair adjacency, and nearest-walkable goal snapping; skipped redundant `updateGuide()` pathfinding during `p.stairTransit` and staggered newly activated enemy replanning across floor changes.
- **Verification**: 43/43 Vitest (`sim3d.test.ts`), 8/8 Chrome WebGL (`browser3d.spec.ts`, including constant visible light-signature & stair frame-time regression and screenshot capture), production preview under `/ktv-dai-dao-thoat-3d/`, and 48-file release audit (`5,285,418` bytes < 25 MB cap).

## 2026-12-13 · 3.1.0 — KTV interiors and characters

- Rebuilt Phúc, Gà and Bon with sculpted faces, tailored outfits and signature accessories. The selection stage now keeps the lineup above the controls. First-person sleeves and cuffs match the selected hero.
- Rebuilt the six friendly NPCs and six staff with distinct hairstyles, uniforms and accessories. The waiters and lobby guard now have dedicated models. All 12 retain their animation clips and switch to lighter geometry at distance.
- Added illuminated VIP wall panels, a Sài Gòn karaoke display, a mirrored disco ball, a stocked bar, tiered lobby chandeliers and new stair and exit details.
- Rebalanced lighting by floor and venue, grouped repeated meshes and reduced distant furniture detail. The diorama cutaway now includes doors and lintels.
- Repositioned the opening receipt and phone HUD to keep the centre of the view clear.
- Preserved the gameplay rules, existing animation clips and shared simulation across both views.

## 2026-12-13 · 3.0.0 — First-Person KTV Fighter Redesign

- **First-Person View as Default**: Switched default camera mode to First-Person (`firstPerson = true`) on boot and lobby return while preserving optional 45° diorama switching from Lobby and Pause menu. Added dynamic FPS crosshair (color-coded for Enemies, NPCs, Devices, `CHỐT HẠ!`, `PHẢN ĐÒN!` and `🛡 ĐỠ ĐÒN`), hitmarker (`×`), directional damage arc, and circular rotating **Mini-Radar** (`116×116px`) showing walls, enemies, NPCs, ground weapons, healing drops, stairs and EXIT.
- **Health Bars, Fair Survival & 60s K.O. System**: Replaced instant 2-touch game over with full **HP** (**Phúc/Bon `100 HP`**, **Gà `115 HP`**), `0.75s` hit i-frames, telegraphed `0.38s` enemy attack windups, **One-Slipper Second Wind** surviving the first lethal hit at `25 HP` with radial stun, and abundant healing drops (`+15–35 HP`). Added projected **overhead health bars** for all **6 Pursuers** (2/floor, adding Waiters & Lobby Guard) and all **6 Friendly NPCs** (`60 HP`). Both Enemies and NPCs can be **Knocked Out (K.O.)** — lying flat with dizzy stars, dropping weapons & healing packs immediately, and **reviving at `70% HP` after 60 seconds** (with round timer raised to `120s` standard / `95s` Penthouse).
- **2-Slot Auto-Pickup Weapon Arsenal & FP Viewmodels**: Walking near weapons automatically equips Slot 1 or stows Slot 2 (`Q` / Scroll / `1–2` to swap, `LMB`/`F` melee, `RMB`/`G` throw). Expanded to **12 KTV weapons** with camera-mounted 3D PBR viewmodels: *Micro Karaoke*, *Chậu hoa KTV* (ceramic AoE burst), *Chai bia* (shatters on hit 1 into sharp *Cổ chai sắc*!), *Xô đá bia*, *Đĩa trái cây*, *Bình Shisha*, *Ghế bar VIP*, *Chân micro đứng* (190° wide cleave), *Bình chữa cháy* (exploding white foam blind cloud), *Dùi cui bảo vệ* (looted from Guards), *Giỏ khăn lạnh*, and *Tay không*.
- **All 8 First-Person Fighter Mechanics (Group A + Group B)**:
  - **Cú Đá Thành Long (`C`)**: Uninterruptible kick that breaches closed/slammed doors (`ĐẠP BUNG CỬA!`), shatters Guard blocks, boots foes into tables/hazards, and punts trolleys/weapons forward.
  - **Heavy Charged Swing & Parkour Vault-Slam**: Hold `LMB` (`≥ 0.32s`) for `×1.6` guard-breaking heavy strike; attack mid-vault (`Shift` → `LMB`) for `×1.75` shockwave Vault-Slam.
  - **Perfect Counter & Guard Disarm**: Countering during enemy `0.38s` windup negates damage, deals `×1.5`, stuns `2.0s`, and disarms Guards (dropping their `Dùi cui`).
  - **Slapstick Finisher (`CHỐT HẠ!`)**: Instant K.O. on low-HP/stunned foes that heals **`+15 HP`** and snaps a priority-10 CCTV Polaroid.
  - **Environmental Traps & KTV Hype (`🔥 Độ Quẩy`)**: Shoot/throw down overhead **Quả cầu Disco** (`95 DMG` AoE, `+10M Đ`), collapse Tầng 2 **Kệ rượu Bar**, and charge Hype to `100%` for **8s CHÁY PHỐ Overdrive** (`+25%` damage, faster swings, `+10 HP` bonus heal per K.O.).
- **FPS-Scaled `28×28m` Map & Bright Zero-Deadzone Lighting**: Expanded all 5 venues to `28×28m` (`3.8m` ceiling, `3–4m` corridors, `2m` symmetrical double doors, 3-lane arenas & cover islands) with **real-space S-curve stairwells** (F2 North `z=5→2`, F1 South `z=22→25`, zero wall-clipping!) and general admissible multi-floor A*. Overhauled PBR material albedos (`35–55%`), studio PMREM env map, recessed `ledWhite` ceiling panels, perimeter LED skirting, `3×3` ceiling light grid per floor, soft player fill light, wide blackout flashlight, and user **Độ sáng (`80–150%`)** slider.
- **Verification**: 42/42 Vitest (`sim3d.test.ts`), 4/4 Chrome WebGL (`browser3d.spec.ts`) + desktop (`1280×800`) & phone (`390×844`) visual screenshot review, 44-file release audit **3,250,866** built bytes (< 25 MB cap), pushed to `main` for GitHub Pages deployment.

## 2026-12-13 · 2.0.0 — Indie Mastery Update (All 7 Pillars)

- **Diegetic VIP 303 Cold Open**: Added a non-blocking 2.8s foreground reveal of the VIP 303 bill vs. the 47.000Đ wallet (`20K + 20K + 5K + 2K`) with thermal printer and door-knock foley + VIP 303 door jiggle that dismisses instantly on movement or action.
- **Systemic Immersive-Sim Chaos Combos**: Added Electrified Puddles (`breaker` + `puddle`), Iced Escalators (`beer_bucket`/`fruit_tray` near stairs), Service Trolley Door-Breaching Ram (`trolley` + locked door), Blind/Smoke Friendly-Fire Pursuer Collisions & Manager Self-Table-Smash, Interactive Tầng 2 DJ Turntable (`Vinahouse Drop`), VIP 301 cheering party distraction, and Apron Waiter Tray Delivery (`+5s` disguise, `0Đ` damage).
- **Distinct Hero Passives**: Gave **Phúc** Parkour Momentum (`0.45s` vault recovery + `+35%` post-vault burst), **Gà** Sonic Glass-Shatter on golden mics and screams, and **Bon** Fake Black Card Bluff (`E` once per floor, `0Đ` damage).
- **Dual Playstyle Mastery, 5 Venues, Heat & Ghost Racing**: Added `S+` through `D` ranks (*Bóng Ma Không Dấu Vết* vs. *Thành Long Sài Gòn*), `×2–×5` Thành Long Chaos Combo multiplier, Par Time medals, 2 new clubs (**Quán Hẻm** `4.88M` & **Đế Vương Penthouse** `128.88M` 75s), 4 stackable **Lý Do Chưa Trả** Heat modifiers (`Say 70%`, `Mất sẵn 1 dép`, `Cúp điện`, `Bộ đàm truy nã`), Pursuer Walkie-Talkie Radio Banter, personal-best translucent Ghost Runner, and `#run=` shareable challenge URLs.
- **Viral Thermal Receipt PNG 2.0**: Upgraded `exportReceipt()` with serrated thermal edges, live 3D **CCTV Polaroid Snapshot** captured synchronously at peak chaos, angled Grade + Archetype rubber stamp, grouped itemized `damageLog`, slipper credit, challenge code, and barcode.
- **Audio & 3D Craft**: Added procedural tiled KTV hallway reverb, dynamic Saigon night rain swell approaching Tầng 1 EXIT, 5-venue synth grooves, expressive comic vocal barks, thermal printer / door-knock / radio / zap / DJ drop foley; authored original 13-bone skinned `.glb` rigs with 8 clips in Blender 5.3.1 for all 11 remaining cast members (`12/12` cast skinned); added lived-in VIP table clutter (beer bottles & karaoke tablets), spinning disco balls with sweeping lights, falling rain streaks, doorway corner-sliding, 160ms input buffering, and first-person FOV kick + banking tilt.
- **Verification**: 59/59 Vitest, 18/18 Chrome WebGL (`browser3d.spec.ts`), 44-file release audit at **3,202,495** built bytes (< 25 MB cap), deployed to GitHub Pages via `main`.

## 2026-12-12 · 1.5.0 — First-Person Master Plan (W01–W20)

### W18–W20 · Performance, UX Polish & Local Release Candidate · 2026-12-12

- Added unseen-room furniture culling in first person (`42,398 → 21,994` visible tris in VIP 303, −48%) and fixed per-restart GPU geometry/material and cloned `SkinnedMesh` `skeleton.dispose()` DataTexture leaks in `ClubRenderer3D.clearWorld()`.
- Refined landscape safe-area insets (`#top`, `#chain`), long Vietnamese button label wrapping on narrow screens, and accessible `role="status" aria-live="polite"` captions (`#toast`).
- Completed full 44-file release audit (`3,667,446` built bytes / `25,000,000` cap), 52/52 Vitest, and 17/17 Chrome WebGL tests. Local release candidate ready; no deployment performed.

### W13–W17 · Continuous Stairs, Full 3-Floor Building & Review C · 2026-12-12

- Replaced instant floor teleports with continuous `StairTransit` descent for player and pursuers (`0.85s` stairs, `0.62s` down-escalator + boost, `1.35s` up-escalator), dual-floor visibility during transit, physical stair steps/handrails, and landing occupancy nudge.
- Expanded Tầng 3 (`VIP 301`, `LỐI NHÂN VIÊN`, dynamic stair/escalator junction signs), Tầng 2 (`BAR TRUNG TÂM · TẦNG 2` backlit canopy, bottle row, quieter emerald service corridor & audio muffling), and Tầng 1 (`LỄ TÂN · THU NGÂN`, translucent glass `LỐI RA · EXIT`, rain-lit Saigon night street backdrop, lit landings, and verified PNG receipt download).
- Verified full 3-hero × 3-layout × daily-seed + exploratory matrix (Review C) with zero skips or disconnected routes.

### W12 · Anti-stunlock poise & service trolleys · 2026-12-12

- Added post-recovery shove poise immunity (`KHÁNG ĐẨY!`) so repeated shoves cannot stunlock pursuers indefinitely, and placed signature pushable 2-tier brass KTV service trolleys on Tầng 3 and Tầng 2 (`E` / `F` launches them to bowl over pursuers).

### W11 · Pursuer AI states & progression encounters · 2026-12-12

- Implemented five pursuer AI states (`routine`, `investigate`, `pursuit`, `search`, `recovery`) with sight-loss search around corners/closed doors, progression-triggered Guard (Tầng 2) and Accountant (Tầng 1) activation, and clock-based speed escalation.

### W05–W10 · Phase 2 Showcase & Review B · 2026-12-12

- Added separate metric GLB loader with 404 procedural fallback (`src/assets.ts`), wired oxblood `vip-booth.glb` and smoked-glass `vip-table.glb` in VIP 303, and authored original skinned `fp-hand.glb` (12 bones) and `enemy-9.glb` Manager (13 bones, 8 clips) in Blender 5.3.1.
- Upgraded VIP 303 with coffered matte ceiling, ribbed burgundy acoustic walls, worn brushed-brass trim and door lever handles, warm practical sconces, karaoke screen spill and bloom-free grounded first-person views.
- Mounted animated first-person forearms/hands (`idle`, `reach`, `door`, `vault`, `shove`), separated prop pickup onto `E` with closest-target priority, made melee contact directional and blocked by walls/closed doors, and connected bill reveal, muffled karaoke, stereo-panned spatial footsteps and muted directional approach captions.
- Passed Review B at locked 60.0 FPS (16.70 ms median, 16.80 ms p95, 296 draw calls, 34,125 visible tris) and 3,659,038 built bytes.

### W04 · VIP 303 and corridor · 2026-12-12

- Enclosed the starting suite, added a venue-specific bill, vaultable table, carpet and lit wayfinding. Reframed portrait view and fixed a short landing when a simulation step crossed the end of a vault.

### W03 · Touch controls · 2026-12-12

- Added touch first person with independent movement, swipe look and action inputs, Vietnamese device-specific prompts, sensitivity and reduced-motion settings. Desktop no longer shows the joystick.

### W02 · Desktop first person · 2026-12-12

- Added optional mouse look, camera-relative movement, independent facing and a route compass. The eye camera follows vaults and floor changes.
- Added pause on pointer-lock loss, retry and a same-round fallback to the default 45° diorama. Touch look remains scheduled for W03.
- Extended simulation and Chrome coverage for movement, assisted throws, capture, fallback and camera clearance.

### Session continuity

- Added a read-only `npm run resume` command and a shared [handoff table](docs/TRACKER.md#resume-here) for interrupted work, blocked checks and transfers between agents. The game and release output are unchanged by this tool.

### W01 · Route integrity · 2026-12-12

- Added tests for the previous shortcut, movement through both lower floors, bidirectional pathfinding and current-floor guidance. Chrome now checks both landing positions before the receipt screen.
- Documented the five-hour development windows and [session handoff](docs/TRACKER.md#resume-here). W01 retains the diorama camera.
- Moved stair and escalator landings away from the next descent and EXIT on all three maps. Player movement, pursuit paths and the guide arrow now share the same route geometry.

## 2026-12-12 · 1.2.0 — Phase 2 Rigged `.glb` Character Pipeline

- Implemented `AssetRegistry` in `src/assets.ts` with `GLTFLoader`, `DRACOLoader`, `SkeletonUtils.clone`, automatic `1.72m` height normalization, and `AnimationMixer` cross-fading (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`) with seamless fallback to procedural rigs.
- Shipped 12 rigged and animated `.glb` character models in `public/models/` (`hero-0..2.glb`, `npc-3..8.glb`, `enemy-9..11.glb`, ~2.1 MB total; full audited build `3.03 MB` / `25 MB` cap).
- Integrated live GLB animation state blending into `ClubRenderer3D` (`src/renderer3d.ts`) for both the 3D VIP lobby and multi-floor gameplay, and extended `browser3d.spec.ts` to assert HTTP 200 `.glb` loading.

## 2026-12-12 · 1.1.0 — Slapstick Brawler, Throwable Props & Destructible KTV

- Added melee shove/slap (`F` / Left-Click / mobile context button) with hitstop, knockback, and table-slam shatters (`2.5s` stun).
- Added 4 throwable KTV props across all 3 floors with soft auto-aim reticle: **Xô đá bia** (slippery puddle), **Đĩa trái cây** (slippery puddle), **Bình Shisha** (3D smoke cloud blocking LOS/flashlight), and **Giỏ khăn lạnh** (blinds Guard flashlight).
- Added slapstick friendly NPC reactions (panic-running Đào bumping pursuers, **My Livestream** enraging Manager, **Nhi Xe Đẩy** launching a runaway trolley) and pursuer reactions (Manager enrage, Accountant receipt confetti).
- Added interactive destructible environment: smashable VIP glass tables (opening shortcuts), per-floor **Tủ cầu dao điện** (6s floor blackout), and **Dàn loa KTV** (4.2m feedback stun wave).
- Added live **Tiền đền bù đập quán (Damage Bill)** on the HUD and itemized total on the exported thermal receipt PNG, plus procedural Web Audio SFX (`slap`, `glass`, `smoke`, `breaker`) and Vietnamese comedy dialogue.

## 2026-12-12 · 1.0.0 — 3D Diorama Vertical Slice

- Built independent 3D sibling project `ktv-dai-dao-thoat-3d` with Three.js Realistic PBR rendering, 45° diorama camera with velocity look-ahead, procedural PBR marble/velvet/brass/glass/neon textures, PMREM club reflections, UnrealBloomPass, dynamic shadows and Auto Wall-Cutaway.
- Built pure TypeScript 3D simulation core (`src/sim3d.ts`, `src/level3d.ts`, `src/nav3d.ts`) featuring a 3-floor KTV building (Tầng 3 VIP → Tầng 2 Karaoke & Bar → Tầng 1 Sảnh Lễ Tân & EXIT) connected by stairs and escalators.
- Added true 3D gameplay mechanics: sofa/table/rope **Vaulting**, hinged **3D Door Slamming** (2.2s pursuer stall), 3D Guard `SpotLight` vision cones, 3D phone-LED blackout lighting, ×2 combo skill recharge, daily **★ Bill Hôm Nay** challenge, and thermal receipt PNG export.
- Ported adaptive Web Audio (`src/audio.ts`, extended with door-slam, vault and stair cues) and Vietnamese comedy dialogue (`src/dialogue.ts`).
- Added full governance docs (`AGENTS.md`, `docs/GAMEPLAY.md`, `docs/DEVELOPMENT.md`, `docs/ASSETS_3D.md`, `docs/QA.md`, `docs/TRACKER.md`), simulation tests (`sim3d.test.ts`), WebGL smoke test (`browser3d.spec.ts`) and release audit (`audit.mjs`).
