# Project Tracker (3D)

## Work Queue

| ID | Status | Work | Acceptance Evidence |
| --- | --- | --- | --- |
| KTV3D-003 | Proposed | Physical mobile WebGL playtest | Record iOS Safari and Android Chrome FPS, thermal behavior and multi-touch Vault + Slam + Brawl ergonomics. |

## Verified Work

| ID | Completed | Evidence |
| --- | --- | --- |
| KTV3D-002 | 2026-12-12 · Phase 2 Rigged `.glb` Characters & AssetRegistry | Bundled 12 rigged animated `.glb` models (`public/models/*.glb`, ~2.1 MB total) with 8 AnimationClips (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`), implemented `AssetRegistry` (`GLTFLoader` + `DRACOLoader` + `SkeletonUtils` + `AnimationMixer`) in `src/assets.ts`, verified 14/14 Vitest, 3.03 MB audited build (< 25 MB cap), and Chrome WebGL smoke test with HTTP 200 `.glb` loading. |
| KTV3D-004 | 2026-12-12 · Slapstick Brawl, Throwables & Destructible KTV Environment | Added melee knockback, 4 throwable KTV props (beer bucket, fruit tray, shisha smoke, towel basket) with soft auto-aim, friendly NPC panic & runaway trolley reactions, destructible VIP glass tables, floor electrical breakers, KTV feedback speakers, and dynamic Damage Bill on HUD & receipt PNG. 14/14 Vitest tests passed, build & audit passed. |
| KTV3D-001 | 2026-12-12 · Phase 1 3D vertical slice | 10/10 Vitest 3D simulation tests passed, audited production build passed (28 tracked files, 741,768 bytes), and Chrome WebGL smoke test (`browser3d.spec.ts`) passed with zero console/HTTP errors. |
| KTV3D-000 | 2026-12-12 · Plan approved | Architecture and 2-phase PBR/GLB roadmap approved by owner. |
