# 3D Game Rules and Balance

Phúc, Gà and Bon have 47,000đ between them and an 18,680,000đ–48,680,000đ karaoke bill on **Tầng 3 (VIP Suites)**. Escape down through **Tầng 2 (Karaoke & Bar)** to **Tầng 1 (Sảnh Lễ Tân)** and reach the neon glass `EXIT` doors within 90 seconds.

## 3-Floor Architecture

- **Tầng 3 (Floor index 2 — VIP Suites)**: Dim warm brass lighting, tufted velvet booths, low glass tables (`vaultable`), hinged VIP room doors. Hero and Manager start here.
- **Tầng 2 (Floor index 1 — Karaoke & Bar)**: Neon cyan/magenta hallway, central bar counter, `STAFF` shortcut door, Guard patrol with 3D SpotLight flashlight cone. Connected to Tầng 3 and Tầng 1 by a staircase and an escalator.
- **Tầng 1 (Floor index 0 — Sảnh Lễ Tân)**: Bright dark-marble lobby, velvet stanchion ropes (`vaultable`), reception desk, Accountant patrol, and the glowing `EXIT` glass doors.
- **Escalator Rule**: Running *down* an upward-moving escalator slows movement by 40% unless you use the staircase or vault past obstacles.

## Controls & 3D Mechanics

- **Move**: `WASD` / Arrow keys / virtual joystick.
- **Brawl / Grab & Throw (`F` / Left-Click / Đập-Ném button)**:
  - **Melee Shove / Slap**: Staggers nearby pursuers (`0.95s`) with knockback. Knocking a pursuer into a VIP glass table shatters it (`+5,000,000Đ` damage bill, `2.5s` stun, opens a walkable shortcut).
  - **Grab & Throw KTV Props** (with soft auto-aim & floor reticle):
    - **Xô đá bia** (`1.2M Đ`): `2.2s` stun + `6s` slippery ice-water puddle.
    - **Đĩa trái cây** (`2.0M Đ`): `2.0s` stun + `6s` slippery puddle.
    - **Bình Shisha** (`3.5M Đ`): `1.8s` stun + `5.2s` 3D smoke cloud blocking pursuer sight & Guard flashlight.
    - **Giỏ khăn lạnh** (`0.8M Đ`): `1.8s` stun + blinds Guard flashlight for `2.8s`.
  - **Friendly NPC (Đào) Reactions**: Hitting/throwing at friendly NPCs forfeits their assist, adds `+1,000,000Đ` to the damage bill, and makes them panic-run (bumping and stalling pursuers). Hitting **My Livestream** enrages the Manager; hitting **Nhi Xe Đẩy** launches a runaway service trolley that bowls over pursuers (`2.4s` stun).
  - **Destructible & Interactive Environment**: Smash VIP glass tables (`+5M Đ`), strike **Tủ cầu dao điện** (1/floor, `+3M Đ`) to trigger a `6s` floor blackout, or smash **Dàn loa KTV** (1/floor, `+8M Đ`) for a `4.2m` mic-feedback stun wave (`2.2s`).
  - **Dynamic Damage Bill**: All broken props, tables, devices and NPC mishaps accumulate into `damageBill`, displayed live on the HUD and totaled on the exported thermal receipt PNG.
- **Vault (`Shift` / `V` / Nhảy button)**: When adjacent to a low obstacle (`sofa`, `table`, `rope`, height ≤ 0.9m), leap over it in a 0.42s parabolic arc with a brief speed boost. Pursuers must route around.
- **Slam Door / Interact (`E` / Context button)**:
  - Near an open hinged 3D door: **slam it shut** (`slammed`), knocking back adjacent pursuers and locking the door for **2.2 seconds** while pursuers rattle it open.
  - Near an NPC: trigger their KTV assist.
- **Signature Skill (`Space` / Chiêu button)**:
  - **Phúc** (*Đại gia tốc độ*): 4s of +80% speed and capture protection.
  - **Gà** (*Giọng ca hủy diệt*): Stuns Manager for 4s and nearby pursuers (within 5m on the same floor) for 2s.
  - **Bon** (*Mưa tiền âm phủ*): Lures active pursuers to the activation point for 5s with capture protection.
  - **×2 Recharge**: Reaching a `×2` pickup chain recharges a spent skill once per run.

## Pursuers & Survival

- **One-Slipper Rescue**: First capture drops one *dép tổ ong*, stuns nearby pursuers for 1.5s, and grants 2.5s of protection. Second capture or timeout ends the run.
- **Quản lý (Manager)**: Active immediately on Tầng 3; triggers a brief straight-corridor lunge (`1.22×`).
- **Bảo vệ (Guard)**: Activates at 60s remaining on Tầng 2 with a 3D flashlight cone that triggers a whistle alert (`spot`) if it catches you un-disguised.
- **Kế toán trưởng (Accountant)**: Activates at 30s remaining on Tầng 1 and drops a 3.2s curling receipt tripwire (`-35%` speed if stepped on).

## Scoring & Daily Run

- Mic `+200`, Fruit `+100` (chain within 8s for `×1 → ×1.5 → ×2`), Beer Cap `+50`, Clock `+5s` (max 2), Escape bonus `1000 + 20 × floor(clock)`.
- Three club tiers: **Kim Cương** (`18.680.000Đ`), **Thiên Đường** (`28.880.000Đ`), **Hoàng Gia** (`48.680.000Đ`), plus deterministic **★ Bill Hôm Nay** daily seed.
