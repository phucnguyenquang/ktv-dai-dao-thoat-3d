# Changelog

Use [the tracker](docs/TRACKER.md) for proposals and ongoing tasks. Record shipped changes here.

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
