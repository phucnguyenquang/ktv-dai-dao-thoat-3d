# 3D Game Rules and Balance

Phúc, Gà and Bon have 47,000đ between them and a 4,880,000đ–128,880,000đ karaoke bill across **5 Saigon KTV venues** starting on **Tầng 3 (VIP Suites)**. Escape down through **Tầng 2 (Karaoke, Bar & DJ Booth)** to **Tầng 1 (Sảnh Lễ Tân)** and reach the neon glass `EXIT` doors before time expires (`90s` standard, `75s` in Đế Vương Penthouse).

## Current play

The default 45° diorama uses screen-relative movement, wall cutaway and a world-space guide arrow. Escape toggles pause in this view. Each round opens with a non-blocking 2.8s diegetic VIP 303 Cold Open showing the bill vs. the 47,000đ wallet alongside door-knock foley, dismissing immediately on movement or action. Pursuers activate immediately upon floor progression (or on clock thresholds on slow runs) and radio downstairs as you descend.

### Desktop first person

In the lobby, select **Góc nhìn thứ nhất** then **Bắt đầu với chuột**. Mouse motion turns and tilts the view. W/S moves forward and backward, A/D strafes and the bottom compass points to the next waypoint. Looking up or down does not change movement speed. Assisted throws leave facing unchanged. F or left click throws a held prop or performs a melee shove (never accidentally picking up a ground prop); E handles contextual door slams, NPC assists and prop pickups (choosing the closer target when both are in range). R dismisses the video call while the pointer is locked.

Escape or loss of mouse capture pauses the run. Select **Chạy tiếp** to recapture the mouse or **Chơi tiếp ở góc nhìn 45°** to continue the same round in the diorama. Retry keeps the current view. Returning to the lobby resets the selection. The desktop HUD hides the virtual joystick.

### Touch input

Tap **Góc nhìn thứ nhất** and **Bắt đầu**. The left stick moves the player while a right-side swipe controls look. A third contact can trigger a skill, jump or contextual action. Camera drags cannot trigger a shove or pickup. Cancelled contacts, rotation and lost focus clear the associated input. Touch play uses the pause button without requesting mouse lock.

The help and pause panels expose **Độ nhạy** (25–200%, default 100%) and **Giảm chuyển động** (initially follows the device preference). The saved settings affect both views where applicable. Reduced motion suppresses shake, decorative effects, FOV kick, banking tilt and lobby orbit. Player turns and vault height remain responsive.

See the [tracker](TRACKER.md) for current verification status.

## 3-Floor Architecture

- **Tầng 3 (Floor index 2 — VIP Suites)**: Dim warm brass lighting, tufted velvet booths, low glass tables (`vaultable`), hinged VIP room doors. The player starts between a vaultable glass bill table and a booth in VIP 303. Follow the carpet through the hinged door into the corridor. The manager starts outside the suite.
- **Tầng 2 (Floor index 1 — Karaoke & Bar)**: Neon cyan/magenta hallway, central bar counter, `STAFF` shortcut door, Guard patrol with 3D SpotLight flashlight cone. Connected to Tầng 3 and Tầng 1 by a staircase and an escalator.
- **Tầng 1 (Floor index 0 — Sảnh Lễ Tân)**: Bright dark-marble lobby, velvet stanchion ropes (`vaultable`), reception desk, Accountant patrol, and the glowing `EXIT` glass doors.
- **Landings**: Stairs and escalators place the player at the far end of the next floor. Cross the bar area on Tầng 2 and the reception hall on Tầng 1. The arrow guides you to the current stair entrance before switching floors.
- **Transition timing** — Entry row 3 smoothly descends to row 21 on the floor below via continuous `StairTransit` (`0.85s` staircase, `0.62s` down-escalator with `1.5s` `1.4×` boost, `1.35s` up-escalator) with zero camera jump, dual-floor visibility during transit, and `0.9s` post-landing cooldown. Occupied landings nudge 1 cell sideways when walkable. Pursuers use the same continuous stair transit.

## Controls & 3D Mechanics

- **Move**: `WASD` / Arrow keys / touch joystick.
- **Brawl / Throw (`F` / Left-Click / Đập-Xô button)**:
  - **Melee Shove / Slap**: Directional forward shove (`hasLineOfSight3D` required; blocked by walls and closed doors) staggers nearby pursuers (`0.95s`) with knockback, followed by `1.8s` of post-recovery poise immunity (`KHÁNG ĐẨY!`) so repeated input cannot stunlock indefinitely. Knocking a pursuer into a VIP glass table shatters it (`+5,000,000Đ` damage bill, `2.5s` stun, opens a walkable shortcut). Never hijacked by nearby ground props.
  - **Pushable Service Trolleys**: Parked 2-tier brass KTV service trolleys on Tầng 3 and Tầng 2 can be launched down the corridor with `E` (`Đẩy xe phục vụ`) or `F` to bowl over pursuers (`2.4s` stun) and smash glass tables.
  - **Throw Held KTV Props** (picked up via `E`, thrown via `F` / Left-Click with soft auto-aim & floor reticle):
    - **Xô đá bia** (`1.2M Đ`): `2.2s` stun + `6s` slippery ice-water puddle.
    - **Đĩa trái cây** (`2.0M Đ`): `2.0s` stun + `6s` slippery puddle.
    - **Bình Shisha** (`3.5M Đ`): `1.8s` stun + `5.2s` 3D smoke cloud blocking pursuer sight & Guard flashlight.
    - **Giỏ khăn lạnh** (`0.8M Đ`): `1.8s` stun + blinds Guard flashlight for `2.8s`.
  - **Friendly NPC (Đào) Reactions**: Hitting/throwing at friendly NPCs forfeits their assist, adds `+1,000,000Đ` to the damage bill, and makes them panic-run (bumping and stalling pursuers). Hitting **My Livestream** enrages the Manager; hitting **Nhi Xe Đẩy** launches a runaway service trolley that bowls over pursuers (`2.4s` stun).
  - **Destructible & Interactive Environment**: Smash VIP glass tables (`+5M Đ`), strike **Tủ cầu dao điện** (1/floor, `+3M Đ`) to trigger a `6s` floor blackout, or smash **Dàn loa KTV** (1/floor, `+8M Đ`) for a `4.2m` mic-feedback stun wave (`2.2s`).
  - **Dynamic Damage Bill**: All broken props, tables, devices and NPC mishaps accumulate into `damageBill`, displayed live on the HUD and totaled on the exported thermal receipt PNG.
- **Vault (`Shift` / `V` / Nhảy button)**: When adjacent to a low obstacle (`sofa`, `table`, `rope`, height ≤ 0.9m), leap over it in a 0.42s arc with a brief speed boost. Pursuers must route around.
- **Slam Door / Pick Up / Interact (`E` / Context button)**:
  - Near an open hinged 3D door: **slam it shut** (`slammed`), knocking back adjacent pursuers and locking the door for **2.2 seconds** while pursuers rattle it open.
  - Near a ground prop: **pick it up** (`Nhặt ... · E`). When both a door and a ground prop are within range, `E` selects the closer target.
  - Near an NPC: trigger their KTV assist.
- **Signature Skill (`Space` / Chiêu button)**:
  - **Phúc** (*Đại gia tốc độ*): 4s of +80% speed and capture protection.
  - **Gà** (*Giọng ca hủy diệt*): Stuns Manager for 4s and nearby pursuers (within 5m on the same floor) for 2s.
  - **Bon** (*Mưa tiền âm phủ*): Lures active pursuers to the activation point for 5s with capture protection.
  - **×2 Recharge**: Reaching a `×2` pickup chain recharges a spent skill once per run.

## Pursuers & Survival

- **One-Slipper Rescue**: First capture drops one *dép tổ ong*, stuns nearby pursuers for 1.5s, and grants 2.5s of protection. Second capture or timeout ends the run.
- **Quản lý (Manager)**: Active immediately on Tầng 3, investigates VIP 303 and transitions across `routine`, `investigate`, `pursuit`, `search` (on losing sight around corners/closed doors) and `recovery`; triggers a brief straight-corridor lunge (`1.22×`).
- **Bảo vệ (Guard)**: Activates immediately upon reaching Tầng 2 (or at 60s remaining on slow runs) with a 3D flashlight cone that triggers a whistle alert (`spot`) if it catches you un-disguised.
- **Kế toán trưởng (Accountant)**: Activates immediately upon reaching Tầng 1 (or at 30s remaining on slow runs) and drops a 3.2s curling receipt tripwire (`-35%` speed if stepped on). Time pressure escalates pursuer speed (`+6%` below 50s, `+12%` below 25s).

## Scoring, Ranks, Heat & Daily Run

- Mic `+200`, Fruit `+100` (chain within 8s for `×1 → ×1.5 → ×2`), Beer Cap `+50`, Clock `+5s` (max 2), Escape bonus `1000 + 20 × floor(clock)` multiplied by active **Heat Modifiers** (`×1.00 → ×2.40`).
- **Five club venues**: **Kim Cương** (`18.680.000Đ`), **Thiên Đường** (`28.880.000Đ`), **Hoàng Gia** (`48.680.000Đ`), **Quán Hẻm** (`4.880.000Đ`), and **Đế Vương Penthouse** (`128.880.000Đ`, 75s high-stakes timer), plus deterministic **★ Bill Hôm Nay** daily seed and shareable `#run=` challenge URLs with personal-best Ghost Runner playback.
- **Systemic Chaos Combos**:
  - **Electrified Puddle**: Smash a floor breaker (`Tủ cầu dao điện`) while a beer/fruit puddle is active to electrify it and zap pursuers (`2.8s` stun, `+1.5M Đ`).
  - **Iced Escalator**: Throw a beer bucket or fruit tray near a stair/escalator entrance (`< 2.4m`) to tumble pursuers for `2.6s`.
  - **Trolley Breaching Ram**: Launch a service trolley into a closed/slammed door to blast it open (`+1.8M Đ`) and knock out pursuers behind it (`2.6s` stun).
  - **Blind/Smoke Friendly-Fire**: Inside shisha smoke or blackout, colliding pursuers stagger each other (`1.8s`), and an enraged/lunging Manager can crash through VIP glass tables himself (`+5M Đ` still billed to the player).
  - **Quầy DJ Vinahouse Drop**: Strike or press `E` at the Tầng 2 DJ turntable (`+4.5M Đ`) to dance-stun pursuers within `5.5m` for `3.2s` and trigger a Vinahouse speed boost.
  - **VIP 301 Singing Crowd & Waiter Tray Delivery**: Entering VIP 301 wakes cheering guests who stall pursuing staff for `2.0s`; wearing Vy's apron while holding a fruit tray or beer bucket lets you press `E` near VIP 303 / VIP 301 / Bar to deliver it (`+5s` disguise, `+300` pts, `0Đ` damage).
- **Hero Passives**:
  - **Phúc**: *Parkour nối đà* (`0.45s` vault cooldown + `1.5s` `+35%` post-vault speed burst).
  - **Gà**: *Hét bể kính* (golden mic pickups and `Space` scream shatter intact VIP glass tables nearby).
  - **Bon**: *Thẻ đen pha-ke* (press `E` facing a pursuer once per floor to make them bow for `1.9s` with `0Đ` damage).
- **Dual Playstyle Ranks & Viral Receipt 2.0**: Clean zero-contact runs earn **S+ BÓNG MA KHÔNG DẤU VẾT** (`+800` bonus), while chained slapstick runs (`×2–×5` Thành Long Chaos Combo) earn **S+ THÀNH LONG SÀI GÒN**. Exported thermal receipt PNGs include itemized `damageLog` lines, a live 3D **CCTV Polaroid Snapshot** captured at peak chaos, rubber-stamped rank/par medals, and a shareable `#run=` challenge code.
- **Lý Do Chưa Trả (Heat Modifiers)**: Stackable pre-run handicaps (*Say 70%*, *Mất sẵn 1 dép*, *Cúp điện toàn quán*, *Bộ đàm truy nã*) for up to `×2.4` escape score multiplier.
