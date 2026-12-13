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

- [x] Complete a normal escape, a failed run and a retry without debug positioning. Verified across all 3 heroes × 3 core layouts + daily seed + exploratory detour + Quán Hẻm & Đế Vương Penthouse + systemic chaos combos, hero passives, Heat modifiers, ranks and ghost trace (`sim3d.test.ts` 59/59) and Chrome WebGL (`browser3d.spec.ts` 18/18) including continuous stairs/escalators, vault, door slam, blackout, pursuer AI states, anti-stunlock poise, pushable service trolleys, diegetic cold open, 12/12 skinned cast models, live CCTV snapshot capture and readable exits.
- [x] Download and open the PNG receipt. Automated Chrome tests (`browser3d.spec.ts`) and direct visual inspection verify `#share` downloads a valid serrated thermal PNG (`\x89PNG`) with itemized `damageLog`, live 3D CCTV Polaroid snapshot, Grade + Archetype rubber stamp, slipper credit, `#run=` challenge code and barcode.
- [x] Measure the same 60-second route after warm-up on desktop. Chrome 158 on M1 Pro at `1280×800` (5 s warm-up + 60 s continuous VIP 303 ↔ corridor shuttle): **60.0 FPS**, **16.70 ms median**, **16.80 ms p95**, **21,994 visible triangles** after unseen-room culling, flat GPU textures across repeated restarts. Portrait (`390×844`) and landscape (`844×390`) verified in Chrome emulation and visual screenshot review.
- [ ] Keep `KTV3D-003` open until physical iOS Safari and Android Chrome checks include multi-touch and thermal behavior. Emulation covers layout and input only.
- [x] Review public asset licenses, allowlists, byte cap, diff and tracked files. All 44 tracked/public files audited cleanly at `3,202,495` bytes (< 25,000,000 cap); all 15 GLBs (12 skinned cast + `fp-hand` + `vip-booth` + `vip-table`) are original Blender 5.3.1 procedural designs. Update the [handoff](TRACKER.md#session-handoff) with deployment status after push.
