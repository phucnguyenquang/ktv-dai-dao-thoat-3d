# Changelog

Use [the tracker](docs/TRACKER.md) for proposals and ongoing tasks. Record shipped changes here.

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
