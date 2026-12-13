# 3D Game Rules and Balance (First-Person KTV Fighter)

Phúc, Gà and Bon have 47,000đ between them and a 4,880,000đ–128,880,000đ karaoke bill across **5 Saigon KTV venues** starting on **Tầng 3 (VIP Suites)**. Escape down through **Tầng 2 (Đấu Trường Bar & Quầy DJ)** to **Tầng 1 (Đại Sảnh Lễ Tân)** and reach the 4m-wide glowing glass `EXIT` doors before time expires (`120s` standard, `95s` in Đế Vương Penthouse).

## Choosing a hero

Select a name in the lobby. The gold ring moves to the chosen hero. You can check their appearance in the lobby or the 45° view. In first person, the sleeves and cuffs match the selection.

| Hero | How to recognize them | Starting HP |
| --- | --- | ---: |
| Phúc | Navy jacket, ivory shirt and gold pendant | 100 |
| Gà | Burgundy jacket, bow tie and gold microphone | 115 |
| Bon | Sunglasses, plum coat, mint cuffs and a fan of notes | 100 |

Costume accessories are visual details. Check the HUD for the items you actually carry. The 3.1.0 visual update keeps the same abilities, timers, routes and scoring.

## First-Person Default & View Switching

- **First-person (FPS) is the default view** on both desktop and mobile touch. Returning to the lobby keeps FPS active; players can opt into the classic **Góc nhìn 45°** diorama from the lobby toggle or mid-run from the Pause menu (`Esc`), with both views running on one shared simulation.
- **Desktop FPS**: Mouse turns and aims; `WASD` moves relative to facing; dynamic center crosshair highlights enemies (red), NPCs (mint), devices (gold), **CHỐT HẠ!** finishers, **PHẢN ĐÒN!** counter windows and **🛡 ĐỠ ĐÒN** blocks; hitmarker (`×`) and directional red damage arc give instant combat clarity.
- **Touch FPS**: Left virtual stick moves, right-side swipe rotates camera, dedicated touch buttons control **Đánh**, **Ném**, **Đá**, **Nhảy**, **Tương tác**, **Chiêu** and **2-Slot Weapon Dock**.
- **Settings & Readability**: Pause & Help panels expose **Độ sáng** (`80–150%`, default `110%`), **Độ nhạy** (`25–200%`), **Mini-Radar** toggle (circular rotating top-right radar showing walls, enemies, NPCs, ground weapons, heals & stairs/EXIT), and **Giảm chuyển động**.

## FPS-Scaled 3-Floor S-Curve Architecture (`28 × 28 m`, `3.8 m` Ceiling)

Corridors are `3–4 m` wide with **`2 m` symmetrical double doors**, tactical cover islands, bright `3×3` per-floor ceiling light grids, floor LED skirting strips, and **real-space S-curve stairwells** (zero wall-clipping!):

- **Tầng 3 (Floor index 2 — Khu Phòng VIP & Đại Lộ Neon)**: Start in spacious **VIP 303** (`x=10..17, z=20..26`) with starter **Micro Karaoke** and **Chậu hoa KTV** immediately in sight, wide double doorway into the 3-lane Neon Boulevard (VIP 301 Singing Room left, Central Neon Boulevard middle, Pantry/Service right), descending North at `z = 5 → 2`.
- **Tầng 2 (Floor index 1 — Đấu Trường Bar & Quầy DJ)**: Land at the real-space North stair foyer (`z = 2`) and fight Southward around the open **Central Island Bar** (`x=11..16, z=13..14`), **DJ Vinahouse Booth**, collapsible **Bar Wine Rack**, overhead droppable **Disco Ball**, and East service flank to the South stairs at `z = 22 → 25`.
- **Tầng 1 (Floor index 0 — Đại Sảnh Lễ Tân & Cửa Kính EXIT)**: Land at the South foyer (`z = 25`) and charge Northward down the 4m red carpet lined with marble columns, vaultable velvet stanchions, flower pots, East Reception Desk, and the 4m-wide glowing glass `EXIT` overlooking rain-lit Saigon streets.

### Finding your way

Look for the karaoke display and neon panels in VIP 303, the stocked island bar on Tầng 2 and the chandeliers above the red carpet on Tầng 1. Follow the stair signs between floors. In the 45° view, nearby walls, doors and lintels fade to keep the route visible. Fading has no effect on collisions.

## Health (HP), Survival & 60-Second K.O. System

- **Player HP**: **Phúc** `100 HP`, **Gà** `115 HP`, **Bon** `100 HP`. Taking damage grants `0.75s` invulnerability frames and slight separation knockback so enemies cannot body-block or melt the player instantly.
- **Telegraphed Enemy Strikes**: Pursuers wind up visibly (`0.38s` red/gold pulse halo) before striking for moderate damage (`Waiter 12`, `Accountant 14`, `Manager 16 / Lunge 22`, `Guard 20`) with `1.25–1.5s` cooldowns.
- **One-Slipper Second Wind (`Rớt Dép Bảo Mạng`)**: The first lethal hit drops one *dép tổ ong*, leaves you at **`25 HP`**, grants `2.2s` protection and blasts nearby pursuers back (`2.0s` stun). *(Disabled when the `Mất sẵn 1 dép` Heat modifier is active.)*
- **Healing Sources**: Fruit pickups (`+20 HP`), Energy drinks (`+15 HP` + speed), Hân Giữ Dép assist (`+35 HP` + restores slipper), Slapstick Finishers (`+15 HP`), Hype Overdrive K.O.s (`+10 HP`), and green healing packs dropped by every knocked-out Enemy & NPC (`+20–30 HP`).
- **Overhead Health Bars & Knockouts (K.O.) for Enemies AND NPCs**:
  - **6 Pursuers (2 per floor)**: *Quản lý* (`100 HP`), *Phục vụ T3* (`65 HP`), *Bảo vệ Bar* (`125 HP`), *Phục vụ Bar* (`65 HP`), *Kế toán trưởng* (`85 HP`), *Bảo vệ Sảnh* (`110 HP`).
  - **6 Friendly NPCs (2 per floor, `60 HP` each)**: Press `E` for their peaceful assist (`0Đ` bill), **OR** fight/throw weapons to **Hạ gục (K.O.)** them (`+2,000,000Đ` bill) and claim their signature loot & heal drop!
  - **60-Second Revive**: Any knocked-out Enemy or NPC lies flat on the floor with orbiting dizzy stars and a live countdown tag (`💤 48s`), dropping loot & healing immediately. After **`60 seconds`**, they revive at **`70% HP`** and radio an alert to resume pursuit!

## Auto-Pickup 2-Slot Weapon Arsenal (12 KTV Weapons)

Walking within `1.35 m` of any ground weapon **automatically equips it** into Slot 1 (if empty) or stows it in Slot 2; breaking or throwing your active weapon auto-promotes Slot 2. Swap slots with `Q` / Scroll Wheel / `1–2`; swap with a ground weapon when both slots are full via `E`.

| Weapon | Melee (`LMB`/`F`) | Throw (`RMB`/`G`) | Durability | Special |
| --- | --- | --- | --- | --- |
| **Tay không** | `16 DMG` | — | ∞ | Fast punch & shove |
| **Micro Karaoke** | `24 DMG` (0.34s) | `42 DMG` | `6` | Sonic feedback splash stun (`2.6m`); Gà deals `+20%` |
| **Chậu hoa KTV** | `44 DMG` (heavy) | `64 DMG` | `2` | Ceramic AoE burst (`2.5m`, `2.1s` stun), breaks guard |
| **Chai bia** | `32 DMG` | `48 DMG` | `2` | Hit 1 shatters into **Cổ chai sắc** (`50 DMG`, `0.28s`!) |
| **Xô đá bia** | `30 DMG` (cleave) | `44 DMG` | `3` | Slippery puddle (electrifiable via breaker!) |
| **Đĩa trái cây** | `26 DMG` (cleave) | `38 DMG` | `3` | Slippery puddle; deliverable while wearing apron |
| **Bình Shisha** | `38 DMG` (heavy) | `48 DMG` | `2` | `5.5s` smoke cloud blocking LOS & flashlight |
| **Ghế bar VIP** | `52 DMG` (heavy cleave) | `68 DMG` | `3` | Massive knockback smashing enemies through tables |
| **Chân micro đứng** | `32 DMG` (`2.75m` wide) | `48 DMG` | `5` | 190° wide multi-target crowd sweep |
| **Bình chữa cháy** | `42 DMG` (heavy) | `58 DMG` | `3` | Throw explodes in `3.8m` white foam cloud (`4.8s` blind) |
| **Dùi cui bảo vệ** | `36 DMG` | `52 DMG` | `10` | Dropped by disarmed/K.O.'d Guards |
| **Giỏ khăn lạnh** | `22 DMG` | `34 DMG` | `3` | Blinds Guard flashlight for `3.2s` |

## 8 First-Person Fighter Mechanics

1. **Cú Đá Thành Long (`C` / Đá button)**: Uninterruptible kick (`0.62s` CD) that **breaches slammed/closed doors** (`ĐẠP BUNG CỬA!`, `42 DMG` + `2.2s` stun behind the door), shatters Guard blocks, boots enemies into glass tables/hazards, and punts parked trolleys or ground weapons like projectiles.
2. **Heavy Charged Swing & Parkour Vault-Slam**: Hold `LMB` (`≥ 0.32s`) to raise your weapon and unleash a `×1.6 DMG` guard-breaking Heavy Swing; attack mid-vault (`Shift` → `LMB`) for a `×1.75 DMG` `2.6m` shockwave Vault-Slam.
3. **Perfect Counter & Disarm**: Striking or kicking an enemy during their `0.38s` red attack windup cancels the attack, deals `×1.5 DMG`, stuns `2.0s`, grants `+25` Hype, and **disarms Guards** (dropping their `Dùi cui`!).
4. **Slapstick Finisher (`CHỐT HẠ!`)**: Striking a low-HP (`≤ 32%`) or stunned (`≤ 48%`) target executes an instant K.O., heals **`+15 HP`**, adds `+25` Hype, and captures a priority-10 CCTV Polaroid snapshot.
5. **Transforming Bar Weapons**: `Chai bia` shatters into `Cổ chai sắc`, `Chân micro đứng` sweeps multiple foes, `Bình chữa cháy` blasts blinding foam.
6. **Distinct Enemy Archetypes**: Fast *Phục vụ* skirmishers, lunging *Quản lý*, guard-blocking *Bảo vệ* (raises `🛡 ĐỠ ĐÒN` after 2 rapid light hits — break with Kick/Heavy/Throw), and trap-laying *Kế toán trưởng*.
7. **Environmental Traps**: Throw upward at overhead **Quả cầu Disco** (`Tầng 3` & `Tầng 2`) to drop them for **`95 DMG` AoE** (`+10M Đ` bill); smash/kick the Tầng 2 **Kệ rượu Bar** (`rack_1`) to collapse a `3m` wine hazard (`+6M Đ`), alongside Electrified Puddles, Iced Escalators, Trolley Door-Breaching, DJ Vinahouse Drop, and VIP 301 Party Distraction.
8. **KTV Hype (`🔥 Độ Quẩy`)**: Combat charges `0 → 100%`, igniting **8s CHÁY PHỐ Overdrive** (`+25%` damage, `×0.76` faster attack speed, `+12%` move speed, `+10 HP` bonus heal per K.O., and high-energy Vinahouse remix).

## Ranks, Heat Modifiers & Viral Receipt 2.0

- **3 Top `S+` Archetypes**: **BÓNG MA KHÔNG DẤU VẾT** (zero damage/combat clean escape), **CHIẾN THẦN KTV SÀI GÒN** (`≥ 5 K.O.` or `≥ 4 K.O.` + Parry/Heat), and **THÀNH LONG SÀI GÒN** (systemic chaos combos).
- **Receipt PNG 2.0** records `K.O.`, `Phản đòn`, `Chốt hạ`, itemized compensation log, live CCTV Polaroid snapshot, slipper credit, and `#run=` challenge hash.
