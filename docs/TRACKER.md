# Project Tracker (3D)

## Work Queue

| ID | Status | Work | Acceptance Evidence |
| --- | --- | --- | --- |
| KTV3D-002 | Proposed | Phase 2: Rigged `.glb` realistic character models | Drop Draco-compressed `.glb` rigs into `public/models/` via `AssetRegistry`, verify ≤ 25 MB audit cap and ≥ 30 FPS on phones. |
| KTV3D-003 | Proposed | Physical mobile WebGL playtest | Record iOS Safari and Android Chrome FPS, thermal behavior and multi-touch Vault + Slam ergonomics. |

## Verified Work

| ID | Completed | Evidence |
| --- | --- | --- |
| KTV3D-001 | 2026-12-12 · Phase 1 3D vertical slice | 10/10 Vitest 3D simulation tests passed, audited production build passed (28 tracked files, 741,768 bytes), and Chrome WebGL smoke test (`browser3d.spec.ts`) passed with zero console/HTTP errors. |
| KTV3D-000 | 2026-12-12 · Plan approved | Architecture and 2-phase PBR/GLB roadmap approved by owner. |
