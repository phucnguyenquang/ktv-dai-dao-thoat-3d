# Working on KTV Đại Đào Thoát 3D

This guide applies to the whole repository. Start with the user's request and inspect `git status -sb`. Preserve unrelated local changes. For ongoing work, check [the tracker](docs/TRACKER.md) for an existing ID and acceptance criteria.

## Resume a development window

Use this workflow with any coding agent. No chat history, agent memory, hosted service or editor plugin is required.

1. **Orient.** Inspect `git status -sb`, then run `npm run resume` or `node resume.mjs` from the root with Node 24+. The command is read-only and needs no installed packages. If tools are unavailable, read [Resume here](docs/TRACKER.md#resume-here), the matching roadmap row and [last verified entry](docs/TRACKER.md#session-handoff) directly. Clearly mark any checks you could not perform.
2. **Reconcile.** Compare `git log -1 --oneline`, `git diff --stat HEAD`, `git diff --cached` and untracked paths with the checkpoint. Review relevant diffs and rerun the closest test. The user sets scope, the tracker records intent and the checkout shows what exists. If they disagree, investigate before advancing. A changed HEAD alone does not invalidate work.
3. **Resume one window.** Read its acceptance criteria, [technical spec](docs/DEVELOPMENT.md) and [QA](docs/QA.md). Ready starts the listed ID. In progress resumes the first unverified step. Blocked retries the recorded dependency before dependent work. Complete means report the final state and wait for a new objective. Keep both views on one simulation.
4. **Checkpoint early.** Before implementing, set the live table to In progress with the starting SHA, scope and next step. Refresh it after each meaningful test or playable increment and before stopping or switching agents. Record failures and skipped checks explicitly. Reserve the end of the five-hour budget for QA and handoff. Only one writer should edit the same window at a time.
5. **Close.** Follow [verification](#verify-and-hand-off). If checks are incomplete, keep the same ID. Otherwise append its verified entry, move the live table to the next ID and run the resume command again. Do not start another window by default.

### Recovery and transfer

- After an abrupt stop, treat the checkpoint as the last known result. Inspect later edits, reproduce the recorded failure or rerun the last passing check and continue from the first missing result. Do not discard local changes, reset, clean or auto-stash to match the notes.
- If a simultaneous edit or merge conflict affects the same files, preserve both sets of work. Reconcile ownership and changes before overwriting either. If the tracker is inconsistent, reconstruct only what the files and tests support. Record unresolved gaps as Blocked.
- A new session on the same machine must open the same working tree. Another machine needs the matching revision **and** any pending edits, including new files. Transfer only reviewed public-safe source and docs through an authorized channel. A Git diff alone omits untracked files. Never assume a fresh clone includes local checkpoints. If work is missing, locate the original checkout or authorized snapshot before advancing.
- No agent can rely on an automatic end-of-session hook. Use the live table while working. Keep changing task state in the tracker, not in agent-specific copies of these instructions.

## Protect the two editions

- This repository and its GitHub Pages site are public. Only fictional or licensed public 3D assets belong in Git, public screenshots, tests and release artifacts.
- Any personal-mode integration must read external face textures or models only through a loopback-only Vite route. Keep private photos, crops, recordings, local paths identifying people and private playtest notes outside the checkout. Never expose the personal server over a network or tunnel.
- Keep one simulation for both editions. Preserve the serve-only guard in [Vite](vite.config.ts) and the public build checks in [audit.mjs](audit.mjs). Review each new tracked path before extending the allowlist. Keep the 25,000,000-byte cap intact.
- A push to `main` triggers public deployment. Only push or publish when requested. Never commit generated output or credentials.

## Implement the change

- Keep player-facing copy in Vietnamese with correct accents. Preserve the realistic KTV diorama setting, clear 3D sightlines (Auto Wall-Cutaway), readable exits and responsive touch controls.
- Put 3D rules, multi-floor geometry, vaulting, hinged doors, timers and AI in `src/sim3d.ts`, `src/level3d.ts` and `src/nav3d.ts`. Keep them 100% independent of Three.js, browser storage and DOM APIs. Use simulation seconds for gameplay effects.
- Keep Three.js PBR rendering, lighting, shadows and post-processing in `src/renderer3d.ts`, batched interior geometry and skyline details in `src/interior3d.ts`, procedural PBR materials in `src/materials.ts`, model/rig loading in `src/assets.ts`, UI/input/audio integration and saves in `src/main.ts`, and responsive overlays in `src/style.css`.
- Keep the adaptive Web Audio engine in `src/audio.ts` and shuffled Vietnamese dialogue in `src/dialogue.ts`. Avoid consuming simulation randomness for presentation.
- Reproduce bugs before fixing them and add focused tests in `sim3d.test.ts`.

## Verify and hand off

1. Run `npm test` and `npm run build` for code, configuration or release changes. The audit reads Git's index, so stage intended tracked paths when checking a release.
2. For browser/WebGL changes run the [Chrome WebGL smoke test](docs/QA.md) (`npx playwright test browser3d.spec.ts`) and inspect phone and desktop widths. Set `KTV3D_SHOT_DIR` outside the checkout to include the visual capture test. Report any unavailable checks separately.
3. Update [gameplay](docs/GAMEPLAY.md) when rules change, [assets](docs/ASSETS_3D.md) when the model pipeline changes, [the tracker](docs/TRACKER.md) when status changes, and [the changelog](CHANGELOG.md) for release-worthy changes.
4. Review the diff and tracked file list. Summarize what changed, tests run, remaining risks and whether a deployment happened.
