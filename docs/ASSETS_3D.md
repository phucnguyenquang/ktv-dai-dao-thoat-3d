# 3D Asset & PBR Pipeline

## Public character and furniture inventory

Version 3.1.0 ships 18 GLBs totaling 4,268,840 bytes. The 15 full-body models account for 3,685,724 bytes. The other three files contain the hand rig, booth and table. Each of the three full-body heroes uses one draw call in the selection scene. All models ship under the Pages project path.

### Asset lookup

The public cast includes 15 original skinned characters. Each has a 13-bone rig and eight named clips (`Idle`, `Run`, `Vault`, `Slam`, `Slip`, `Panic`, `Stunned`, `Win`).

| Public models under `public/models/` | Actor IDs / Usage |
| --- | --- |
| `hero-0.glb` through `hero-2.glb` | 0–2 (Phúc, Gà, Bon · 13-bone skinned) |
| `npc-3.glb` through `npc-8.glb` | 3–8 (Hân, My, Đào, Nhi, Vy, Linh · 13-bone skinned) |
| `enemy-9.glb` through `enemy-11.glb` | 9–11 (Manager, Guard, Accountant · 13-bone skinned) |
| `enemy-18.glb` through `enemy-20.glb` | 18–20 (VIP waiter, bar waiter, lobby guard) |
| `fp-hand.glb` | First-person forearms/hands · 12-bone skinned (`Idle`, `Reach`, `Grab`) |
| `vip-booth.glb`, `vip-table.glb` | 1:1 metric VIP 303 furniture |

`src/assets.ts` caches templates through GLTFLoader, clones per actor, normalizes character height to roughly 1.72 m and blends matching animations. Keep the procedural fallback for failed loads. The Draco decoder path currently points to gstatic. Check decoder availability for compressed assets. Matching filenames alone cannot guarantee compatible scale, pivots, materials or animation tracks.

## KTV3D-008 · Playable heroes

The three fictional heroes use original procedural meshes created for redistribution with this game. They reuse the project’s Blender bind matrices, 13 joints and eight original animations. No external textures, likenesses or third-party attribution. Each uncompressed glTF 2.0 asset uses metres, +Y up, one indexed skinned primitive, normalized vertex colors and a single PBR material. The lobby and diorama use the full mesh. The first-person camera uses the existing metric hand rig.

| Asset | Details | Triangles | Bytes |
| --- | --- | ---: | ---: |
| `hero-0.glb` | Phúc · midnight blue suit and pendant | 5,918 | 265,008 |
| `hero-1.glb` | Gà · burgundy jacket, bow tie and microphone | 5,677 | 253,820 |
| `hero-2.glb` | Bon · split coat, sunglasses and folded notes | 6,169 | 275,240 |

Keep the hand materials named `Dark blazer`, `Ivory cuff` and `Skin` when re-exporting `fp-hand.glb`. The renderer substitutes shared materials on both clones, colors them for the selected hero and adds a left wristwatch with a generated 128×128 dial. The original template is unchanged.

## KTV3D-007 · NPC models

Original fictional meshes authored procedurally for redistribution with the public game. The 12 updated GLBs use the project's Blender 5.3.1 bind matrices and clips, including the existing guard animation set for the three extra staff. No third-party art, attribution requirements, scans or texture images. Uncompressed glTF 2.0, metres, +Y up, one indexed skinned primitive with linear vertex colors and a PBR material per character. Furniture and first-person hand files are unchanged.

The default primitive is the full character. An optional `extras.distantIndices` on its mesh node points to a second unsigned-short index accessor. It samples fewer sections of the same shapes and shares the attributes and skeleton. Preserve the accessor when repacking, or remove the reference if exporting only the full character. The renderer uses the lighter version in diorama mode and beyond 6.5 m, switching back within 5.5 m. A missing GLB keeps the procedural fallback.

| Model | Full triangles | Distant triangles | Bytes |
| --- | ---: | ---: | ---: |
| `enemy-10.glb` | 4308 | 1784 | 225432 |
| `enemy-11.glb` | 4616 | 1826 | 237480 |
| `enemy-18.glb` | 4676 | 1802 | 237836 |
| `enemy-19.glb` | 4492 | 1770 | 231032 |
| `enemy-20.glb` | 4548 | 1808 | 232228 |
| `enemy-9.glb` | 4578 | 1838 | 235592 |
| `npc-3.glb` | 4928 | 1934 | 242196 |
| `npc-4.glb` | 4980 | 1984 | 242436 |
| `npc-5.glb` | 5226 | 2020 | 253172 |
| `npc-6.glb` | 5172 | 2050 | 250396 |
| `npc-7.glb` | 4640 | 1878 | 239596 |
| `npc-8.glb` | 5322 | 2116 | 264260 |

## Runtime environment detail

`src/interior3d.ts` generates original fittings in metres and a canvas skyline. No external assets or new GLB files are required. Batch static pieces by floor, geometry and material. Keep door pivots, breakable tables, the wine rack and the disco ball independent. Overhead fixtures and wall lights belong to the first-person groups so the diorama cutaway stays clear.

The existing booth and table fallbacks also provide distant silhouettes. The renderer switches to simplified furniture beyond 8.5 m and restores the metric GLB inside 7.5 m to avoid flicker at the boundary. If a model fails to load, the fallback stays visible.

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

## Historical W05–W08 sample assets · before KTV3D-007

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
- The current release audit size is recorded in [the tracker](TRACKER.md).
