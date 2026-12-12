# 3D Asset & PBR Pipeline

## Two-Phase Strategy

1. **Phase 1 (Shipped — Procedural PBR + Articulated Mannequins)**:
   - Architecture, marble floors, tufted velvet sofas, glass tables, brass trims, neon signs and articulated realistic-proportioned human figures are generated procedurally with full PBR maps (`albedo`, `roughness`, `normal`, `metalness`) and a club `PMREM` environment map.
   - Zero external binary downloads; loads in under 1 second on mobile.
2. **Phase 2 (Optional — Rigged `.glb` Realistic Characters)**:
   - Drop Draco-compressed `.glb` models into `public/models/`:
     - `hero-0.glb`, `hero-1.glb`, `hero-2.glb`
     - `enemy-9.glb`, `enemy-10.glb`, `enemy-11.glb`
     - `npc-3.glb` … `npc-8.glb`
   - `AssetRegistry` in `src/assets.ts` automatically detects and swaps them in when present without changing `sim3d.ts`.

## Budget & Standards

- **Triangles**: ≤ 8,000 tris per character, ≤ 40,000 visible tris per floor.
- **Textures**: WebP / KTX2, max `1024×1024` for characters, `512×512` for props.
- **Total public bundle cap**: `25,000,000` bytes enforced by `audit.mjs`.
- **Animation Clips**: `Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`.
- **Privacy**: Never commit scans or recognizable faces of real people to Git.
