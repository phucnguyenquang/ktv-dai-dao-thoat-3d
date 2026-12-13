# QA and release checks

Start from the [active window and handoff](TRACKER.md#resume-here). Use public assets only. Keep captures and private playtest notes outside the checkout.

## Handoff checks

Run `npm run resume` before and after a session. Compare the reported ID, acceptance criteria, blocker, next action and Git state with the [live table](TRACKER.md#resume-here). The command runs locally without dependencies. A successful read of a Blocked window still requires addressing its blocker.

When changing the workflow, exercise these cases in a disposable copy of the tracker and helper. Never simulate progress in the real tracker.

- A fresh reader sees the first unfinished ID and an actionable next step.
- In progress and Blocked stay on the same ID. A missing blocker description or empty next action fails validation.
- A skipped or duplicated verified entry, conflicting active ID or missing roadmap row fails validation.
- A changed HEAD triggers a review warning. A fully verified plan reports DONE without starting new work.

## Repeatable checks

Run from the project root with dependencies installed. Use separate terminals for the server and browser test. Reuse an existing server only after confirming it serves this checkout in public mode.

```sh
git status -sb
npm test
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

```sh
KTV3D_URL=http://127.0.0.1:5173/ npx playwright test browser3d.spec.ts
git diff --check
git diff --stat HEAD
git ls-files
```

Use the explicit IPv4 address to avoid another project on IPv6 localhost. If the port is occupied, change it in both commands. The build runs TypeScript, Vite and the release audit. The audit checks Git’s index for paths and the built files for size and content. Review new paths and stage only intended files for a release check. Do not publish to verify a build.

## W01 reference results

| Check | Evidence and limits |
| --- | --- |
| Simulation | 23 tests passed. Old movement script no longer wins. Movement-only routes with active enemies cross both lower floors on all three layouts. See [recorded timings](TRACKER.md#session-handoff). |
| Production | 3,033,332 bytes across the built output, below 25,000,000. Vite warned about a JavaScript chunk over 500 kB. |
| Chrome | One smoke test passed. It selects Gà and the daily venue, starts, sends F and Space, pauses and resumes, and checks model responses. In dev mode it positions the player at stair entrances and at the exit to verify landings and result UI. |
| Views | Inspected VIP and both landings at 1280×800, 390×844 and 844×390. The lower landings are dark. No physical mobile performance result. |

The smoke test does not prove an uninterrupted escape, vault, slam, successful receipt download or restart. Exercise those separately. A screenshot or the smoothed FPS display cannot establish sustained performance.

## W02 acceptance

- [x] Add simulation tests for turning at rest, forward movement at several yaw angles, strafing, reversing, diagonal speed and unchanged diorama movement. Keep W01 regressions passing.
- [x] Extend Chrome coverage for opt-in, mouse look, pointer-lock loss and resume. Verify the first click does not trigger an action. Report any lock behavior that requires a manual browser check.
- [x] Walk up to a wall, turn through a doorway, vault and descend. Check for camera clipping, avatar obstruction, transparent walls and unexpected view rotation.
- [x] Pause with Escape, switch focus, resume, restart and return to the lobby. Check for stuck inputs or duplicate handlers. Test denied lock and continued access to the diorama.
- [x] Inspect desktop and both phone orientations. Confirm existing touch movement, action buttons and diorama cutaway still work. Touch look is scheduled for W03.

W02 verification used Chrome with real pointer lock, scripted lock loss, a synthetic blur event and a simulated rejection. Two tests require Vite dev hooks. The camera test positions the player near each feature, then uses normal movement and vault input. The visual review covered 1280×800 desktop and emulated 390×844 and 844×390 touch controls. Physical device performance remains open.

## W03 acceptance

- [x] Move, look and interact simultaneously in portrait and landscape without a stray shove or pickup. Releasing one finger must leave the others working.
- [x] Check touch cancellation, focus loss, orientation changes, pause and retry. Confirm no stuck motion or unintended time progression.
- [x] Check sensitivity and reduced motion, Vietnamese prompts, hidden keyboard hints on touch and no joystick on mouse desktop.
- [x] Repeat the W02 camera and mouse checks and preserve the default diorama.

## W04 camera route

Chrome tests walk from spawn through the real VIP door in three viewport sizes without changing player position. For visual review, verify the amount on the left, the aisle, the VIP 303 header and CẦU THANG sign. Turn toward the table, vault, then return to the corridor. Inspect the landing and closed door. Benchmark forward and reverse between rows 20.8 and 14.6 with the manager held still, after a 5-second warm-up. Record 60 seconds of animation frame intervals.

## Release review

- [x] **3.0.0 First-Person KTV Fighter Redesign (2026-12-13)**: Verified `npm test` **42/42** Vitest across all 5 venues (`28×28m` S-curve layout, general multi-floor A*, FPS facing, Player `100/115` HP + Second-Wind Slipper, Enemy & NPC K.O. with loot/heal drops & 60s revive, 2-slot auto-pickup 12-weapon arsenal, Kick door breach, Heavy Charge + Vault-Slam, Perfect Counter & Guard Disarm, Slapstick Finisher `+15 HP`, Bottle → Broken Bottle, Guard Block, Overhead Disco Ball Drop & Bar Wine Rack, Hype Overdrive, Fire Extinguisher foam, ranks & Heat). Verified `npm run build` cleanly at **3,250,866** built bytes across 44 tracked files (< 25,000,000 cap).
- [x] **Chrome WebGL & Visual Lighting Review**: Verified `browser3d.spec.ts` **4/4** in Chrome with zero console/HTTP errors covering FPS default boot, bright lighting across VIP 303 / Tầng 2 Bar Arena / Tầng 1 Grand Lobby, overhead HP bars, circular Mini-Radar, auto-pickup weapon viewmodels, 3-floor S-curve descent, Pause 45° toggle, PNG receipt download, and phone portrait (`390×844`) touch ergonomics (directly inspected rendered screenshots for both desktop `1280×800` and phone `390×844`).
- [ ] Keep `KTV3D-003` open until physical iOS Safari and Android Chrome checks include multi-touch and thermal behavior. Emulation covers layout and input only.
