# 3D Asset & PBR Pipeline

## Two-Phase Strategy

1. **Phase 1 (Shipped — Procedural PBR + Articulated Mannequins)**:
   - Architecture, marble floors, tufted velvet sofas, glass tables, brass trims, neon signs and articulated realistic-proportioned human figures are generated procedurally with full PBR maps (`albedo`, `roughness`, `normal`, `metalness`) and a club `PMREM` environment map.
   - Zero external binary downloads; loads in under 1 second on mobile.
2. **Phase 2 (Shipped — Rigged & Animated `.glb` Characters)**:
   - All 12 character `.glb` models are bundled in `public/models/` (~2.1 MB total):
     - `hero-0.glb`, `hero-1.glb`, `hero-2.glb`
     - `npc-3.glb` … `npc-8.glb`
     - `enemy-9.glb`, `enemy-10.glb`, `enemy-11.glb`
   - `AssetRegistry` in `src/assets.ts` loads and caches them via `GLTFLoader` + `DRACOLoader`, normalizes height to `1.72m`, clones per actor with `SkeletonUtils.clone`, and hot-swaps them onto `CharacterRig` with smooth `AnimationMixer` cross-fading (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`) without touching `sim3d.ts`.
   - Any external Blender/Mixamo Draco-compressed `.glb` matching the same filename can be dropped into `public/models/` as a zero-code replacement.

## Budget & Standards

- **Triangles**: ≤ 8,000 tris per character, ≤ 40,000 visible tris per floor.
- **Textures**: WebP / KTX2, max `1024×1024` for characters, `512×512` for props.
- **Total public bundle cap**: `25,000,000` bytes enforced by `audit.mjs`.
- **Animation Clips**: `Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`.
- **Privacy**: Never commit scans or recognizable faces of real people to Git.
