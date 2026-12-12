# Changelog

Use [the tracker](docs/TRACKER.md) for proposals and ongoing tasks. Record shipped changes here.

## 2026-12-12 · 1.0.0 — 3D Diorama Vertical Slice

- Built independent 3D sibling project `ktv-dai-dao-thoat-3d` with Three.js Realistic PBR rendering, 45° diorama camera with velocity look-ahead, procedural PBR marble/velvet/brass/glass/neon textures, PMREM club reflections, UnrealBloomPass, dynamic shadows and Auto Wall-Cutaway.
- Built pure TypeScript 3D simulation core (`src/sim3d.ts`, `src/level3d.ts`, `src/nav3d.ts`) featuring a 3-floor KTV building (Tầng 3 VIP → Tầng 2 Karaoke & Bar → Tầng 1 Sảnh Lễ Tân & EXIT) connected by stairs and escalators.
- Added true 3D gameplay mechanics: sofa/table/rope **Vaulting**, hinged **3D Door Slamming** (2.2s pursuer stall), 3D Guard `SpotLight` vision cones, 3D phone-LED blackout lighting, ×2 combo skill recharge, daily **★ Bill Hôm Nay** challenge, and thermal receipt PNG export.
- Ported adaptive Web Audio (`src/audio.ts`, extended with door-slam, vault and stair cues) and Vietnamese comedy dialogue (`src/dialogue.ts`).
- Added full governance docs (`AGENTS.md`, `docs/GAMEPLAY.md`, `docs/DEVELOPMENT.md`, `docs/ASSETS_3D.md`, `docs/QA.md`, `docs/TRACKER.md`), simulation tests (`sim3d.test.ts`), WebGL smoke test (`browser3d.spec.ts`) and release audit (`audit.mjs`).
