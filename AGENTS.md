# Working on KTV Đại Đào Thoát 3D

This guide applies to the whole repository. Start with the user's request and inspect `git status -sb`. Preserve unrelated local changes. For ongoing work, check [the tracker](docs/TRACKER.md) for an existing ID and acceptance criteria.

## Protect the two editions

- This repository and its GitHub Pages site are public. Only fictional or licensed public 3D assets belong in Git, public screenshots, tests and release artifacts.
- Personal mode (if enabled locally) reads external face textures or models through a loopback-only Vite route. Keep private photos, crops, recordings, local paths identifying people and private playtest notes outside the checkout. Never expose the personal server over a network or tunnel.
- Keep one simulation for both editions. Preserve the serve-only guard in [Vite](vite.config.ts) and the public build checks in [audit.mjs](audit.mjs). Review each new tracked path before extending the allowlist. Keep the 25,000,000-byte cap intact.
- A push to `main` triggers public deployment. Only push or publish when requested. Never commit generated output or credentials.

## Implement the change

- Keep player-facing copy in Vietnamese with correct accents. Preserve the realistic KTV diorama setting, clear 3D sightlines (Auto Wall-Cutaway), readable exits and responsive touch controls.
- Put 3D rules, multi-floor geometry, vaulting, hinged doors, timers and AI in `src/sim3d.ts`, `src/level3d.ts` and `src/nav3d.ts`. Keep them 100% independent of Three.js, browser storage and DOM APIs. Use simulation seconds for gameplay effects.
- Keep Three.js PBR rendering, lighting, shadows and post-processing in `src/renderer3d.ts`, procedural PBR materials in `src/materials.ts`, model/rig loading in `src/assets.ts`, UI/input/audio integration and saves in `src/main.ts`, and responsive overlays in `src/style.css`.
- Keep the adaptive Web Audio engine in `src/audio.ts` and shuffled Vietnamese dialogue in `src/dialogue.ts`. Avoid consuming simulation randomness for presentation.
- Reproduce bugs before fixing them and add focused tests in `sim3d.test.ts`.

## Verify and hand off

1. Run `npm test` and `npm run build` for code, configuration or release changes. The audit reads Git's index, so stage intended tracked paths when checking a release.
2. For browser/WebGL changes run the [Chrome WebGL smoke test](docs/QA.md) (`npx playwright test browser3d.spec.ts`) and inspect phone and desktop widths. Report any unavailable checks separately.
3. Update [gameplay](docs/GAMEPLAY.md) when rules change, [assets](docs/ASSETS_3D.md) when the model pipeline changes, [the tracker](docs/TRACKER.md) when status changes, and [the changelog](CHANGELOG.md) for release-worthy changes.
4. Review the diff and tracked file list. Summarize what changed, tests run, remaining risks and whether a deployment happened.
