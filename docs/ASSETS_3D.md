# 3D Asset & PBR Pipeline

## Public character & furniture inventory

All 12 character `.glb` assets (`hero-0..2`, `npc-3..8`, `enemy-9..11`) are original procedural Blender 5.3.1 13-bone **skinned** rigs (`1,500–3,268` tris, `130–193 KB` raw each) carrying all eight named NLA animation clips (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`).

| Public models under `public/models/` | Actor IDs / Usage |
| --- | --- |
| `hero-0.glb` through `hero-2.glb` | 0–2 (Phúc, Gà, Bon · 13-bone skinned) |
| `npc-3.glb` through `npc-8.glb` | 3–8 (Hân, My, Đào, Nhi, Vy, Linh · 13-bone skinned) |
| `enemy-9.glb` through `enemy-11.glb` | 9–11 (Manager, Guard, Accountant · 13-bone skinned) |
| `fp-hand.glb` | First-person forearms/hands · 12-bone skinned (`Idle`, `Reach`, `Grab`) |
| `vip-booth.glb`, `vip-table.glb` | 1:1 metric VIP 303 furniture |

`src/assets.ts` caches templates through GLTFLoader, clones per actor, normalizes character height to roughly 1.72 m and blends matching animations. Keep the procedural fallback for failed loads. The Draco decoder path currently points to gstatic. Check decoder availability for compressed assets. Matching filenames alone cannot guarantee compatible scale, pivots, materials or animation tracks.

## First-person production sequence

- **W02–W04** use existing assets and simple geometry. Keep the hero out of the eye camera while retaining their diorama appearance. Check wall and ceiling clearance before authoring detailed replacements.
- **W05** test one booth, table and hand rig. Record creator, source, license, redistribution rights, attribution, file bytes, texture dimensions, triangle count and export settings per new asset. Check an actual deformation pose for a skinned rig. Avoid applying full-body height normalization to hands or props.
- **W06–W08** compare the same doorway, table and corridor views with and without bloom. Prioritize readable faces, hand contact, upholstery seams and grounded lighting. Inspect pose transitions and interrupted actions up close.
- **W10** compare measured build size and frame times with the [budget](TRACKER.md#budgets-and-verification) before expanding the scene.

## Budget & Standards

- **Triangles**: ≤ 8,000 tris per character, ≤ 40,000 visible tris per floor.
- **Texture targets**: WebP or KTX2 after loader and audit support are verified, max `1024×1024` for characters, `512×512` for props.
- **Total public bundle cap**: `25,000,000` bytes enforced by `audit.mjs`.
- **Animation Clips**: `Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`.
- **Privacy**: Never commit scans or recognizable faces of real people to Git.

Review any new tracked or built path against [audit.mjs](../audit.mjs). The current model allowlist accepts GLB files under the models directories. Review texture files, decoder files and other new formats separately. Keep source art, private references and generated captures outside the checkout.

## W05 sample assets · verified

All three sample files in `public/models/` are original procedural designs created for this project in Blender 5.3.1. No external meshes, textures, attribution requirements or third-party licenses. Intended for public redistribution with this game. Exported as uncompressed GLB, +Y up, metres, PBR material factors only, no embedded images. Furniture roots sit at floor centre; `fp-hand.glb` wrist pivot sits at `(0, 0, 0)` extending forward along `-Z`. Gzip figures are estimates; `audit.mjs` counts raw dist bytes.

| File | Width × height × depth (m) | Triangles | Skin / Clips | Bytes | Gzip |
| --- | --- | --- | --- | --- | --- |
| `vip-booth.glb` | 2.944 × 0.790 × 0.903 | 7,364 | None | 354,048 | 47,009 |
| `vip-table.glb` | 1.920 × 0.620 × 0.860 | 2,632 | None | 141,812 | 29,265 |
| `fp-hand.glb` | 0.132 × 0.092 × 0.457 | 1,344 | 1 skin (12 bones) · `Idle`, `Reach`, `Grab` | 87,256 | 28,395 |
| `enemy-9.glb` (W08 Manager) | 0.589 × 1.756 × 0.454 | 3,268 | 1 skin (13 bones) · 8 clips (`Idle`, `Run`, `Slam`, `Stunned`, …) | 192,648 | 49,094 |

- **Loader**: `AssetRegistry.loadMetricAsset` and `attachMetricModel` in `src/assets.ts` preserve 1:1 metric scale and authored pivots (no 1.72 m body height normalization), clone via `SkeletonUtils.clone`, and keep procedural fallbacks visible on HTTP 404 or parse failure.
- **Validation**: Verified in Chrome WebGL (`browser3d.spec.ts`): 1:1 attachment of `vip-booth.glb` and `vip-table.glb` in VIP 303, receipt stand visibility and `table_break` hiding both GLB and receipt, missing-asset 404 fallback, and `SkinnedMesh.applyBoneTransform` fingertip deformation (> 3 cm displacement between `Reach` and `Grab`).
- **Full 12-Character Skinned Cast (2026-12-13)**: Authored original 13-bone skinned `.glb` rigs in Blender 5.3.1 for all 11 remaining cast members (`hero-0..2`, `npc-3..8`, `enemy-10..11`, ~1,500–1,892 tris and ~130–144 KB raw each) with all 8 NLA animation clips (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`) and distinctive silhouettes/props (gold chain, golden mic, spirit-money fan, slipper, ring-light, serving tray, clipboard, receipt roll, security flashlight). Every one of the 12 cast GLBs now carries a 13-bone skin.
- **Remaining raw budget**: 3,202,495 / 25,000,000 bytes used (**21,797,505 bytes remaining** under the 25 MB cap).
