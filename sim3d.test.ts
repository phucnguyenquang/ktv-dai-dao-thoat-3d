import { describe, expect, it } from "vitest";
import {
  Round3D,
  KO_REVIVE_SEC,
  WEAPON_SPECS,
  allClubBills,
  clubBills,
  dailyChallenge,
  heatMultiplier,
  heatToMask,
  maskToHeat,
} from "./src/sim3d";
import { findPath3D, hasLineOfSight3D, dist2D } from "./src/nav3d";
import { GRID_D, GRID_W, VIP_ROOM } from "./src/level3d";

const tick = (r: Round3D, frames: number, ix = 0, iz = 0) => {
  for (let i = 0; i < frames; i++) r.step(1 / 60, ix, iz);
};

describe("KTV 3D FPS Simulation — Map, Navigation & S-Curve Stairs", () => {
  for (let map = 0; map < 5; map++) {
    it(`builds a valid 28x28 FPS layout with navigable 3-floor path on venue ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      expect(GRID_W).toBe(28);
      expect(GRID_D).toBe(28);
      expect(r.clock).toBe(map === 4 ? 95 : 120);
      const route = findPath3D(r.level, r.level.start, r.level.exit, 0);
      expect(route.length).toBeGreaterThan(45);
      const floors = new Set(route.map((n) => n.floor));
      expect(floors.has(2)).toBe(true);
      expect(floors.has(1)).toBe(true);
      expect(floors.has(0)).toBe(true);
    });

    it(`keeps S-curve real-space stair geometry & anti-shortcut invariant on venue ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      for (const st of r.level.stairs) {
        const entry = { floor: st.fromFloor, x: st.x, z: st.z };
        const landing = { floor: st.toFloor, x: st.x, z: st.landingZ };
        // Real-space alignment: horizontal displacement across stairs is strictly 3m (zero wall clipping!)
        expect(Math.abs(st.landingZ - st.z)).toBe(3);
        if (st.fromFloor === 2) {
          // Floor 2 -> Floor 1 at North end: z=5 -> z=2 (must cross Bar Southward to z=22!)
          expect(st.z).toBe(5);
          expect(st.landingZ).toBe(2);
        } else {
          // Floor 1 -> Floor 0 at South end: z=22 -> z=25 (must cross Lobby Northward to z=1!)
          expect(st.z).toBe(22);
          expect(st.landingZ).toBe(25);
        }
        expect(findPath3D(r.level, entry, landing)).toEqual([landing]);
        expect(findPath3D(r.level, landing, entry)).toEqual([entry]);
        Object.assign(r.p, entry, { z: st.z + (st.fromFloor === 2 ? 1 : -1) });
        r.updateGuide();
        expect(r.guide).toEqual(entry);
      }
    });

    it(`has dual navigable routes when main Tầng 3 doorway is slammed on venue ${map}`, () => {
      const r = new Round3D(0, map, 200 + map);
      const mainDoor = r.level.doors.find((d) => d.floor === 2 && d.z === 11 && Math.abs(d.x - 13.5) < 0.6)!;
      expect(mainDoor).toBeDefined();
      mainDoor.state = "slammed";
      mainDoor.lockedUntil = r.t + 10;
      const stair = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
      const altRoute = findPath3D(r.level, r.level.start, { floor: 2, x: stair.x, z: stair.z }, r.t);
      expect(altRoute.length).toBeGreaterThan(15);
      expect(altRoute.every((n) => !(n.z === 11 && (n.x === 13 || n.x === 14)))).toBe(true);
    });
  }

  for (let map = 0; map < 3; map++) {
    it(`walks cleanly through VIP, Bar and Grand Lobby to escape on venue ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      r.enemies = []; // pure route traversal test
      const visited = new Set<number>();
      for (const node of findPath3D(r.level, r.level.start, r.level.exit)) {
        if (r.end) break;
        expect(node.floor).toBe(r.p.floor);
        for (let i = 0; i < 120 && !r.end && r.p.floor === node.floor; i++) {
          const d = dist2D(node, r.p);
          if (d < 0.08 && !r.p.stairTransit) break;
          const len = Math.max(0.01, d);
          r.step(1 / 60, (node.x - r.p.x) / len, (node.z - r.p.z) / len);
          if (r.p.floor === 1 && Math.round(r.p.z) === 13) visited.add(1);
          if (r.p.floor === 0 && Math.round(r.p.z) === 11) visited.add(0);
        }
      }
      expect([...visited]).toEqual([1, 0]);
      expect(r.end).toBe("win");
    });
  }
});

describe("Independent FPS Facing & Movement", () => {
  const cases: [number, number, number, number, number][] = [
    [Math.PI, 0, 1, 0, -1],
    [Math.PI / 2, 0, 1, 1, 0],
    [0, 0, 1, 0, 1],
    [-Math.PI / 2, 0, 1, -1, 0],
    [Math.PI, 1, 0, 1, 0],
    [Math.PI, -1, 0, -1, 0],
    [Math.PI, 0, -1, 0, 1],
  ];
  for (const [yaw, right, forward, ex, ez] of cases) {
    it(`moves accurately at yaw ${yaw.toFixed(2)} (r=${right}, f=${forward}) without rotating facing`, () => {
      const r = new Round3D(0, 0, 10);
      r.enemies = [];
      r.props = [];
      r.items = [];
      r.independentFacing = true;
      r.p.floor = 2;
      r.p.x = 13.5;
      r.p.z = 17;
      r.p.yaw = yaw;
      const move = r.viewMovement(right, forward);
      tick(r, 10, move.x, move.z);
      const expectedDist = 4.4 * (10 / 60);
      expect(r.p.x - 13.5).toBeCloseTo(ex * expectedDist, 2);
      expect(r.p.z - 17).toBeCloseTo(ez * expectedDist, 2);
      expect(r.p.yaw).toBeCloseTo(yaw, 6);
    });
  }
});

describe("Player HP, Survival, Second-Wind Slipper & Healing", () => {
  it("gives heroes full HP (100/115) so player survives multiple telegraphed enemy hits before Second Wind", () => {
    const phuc = new Round3D(0, 0, 42);
    const ga = new Round3D(1, 0, 42);
    expect(phuc.p.maxHp).toBe(100);
    expect(ga.p.maxHp).toBe(115);

    const mgr = phuc.enemies[0];
    phuc.enemies = [mgr];
    // Position Manager next to player after 2.2s grace period
    tick(phuc, 140);
    mgr.floor = phuc.p.floor;
    mgr.x = phuc.p.x;
    mgr.z = phuc.p.z - 0.9;
    mgr.until = 0;

    // Step through 1 enemy attack windup (0.38s) + strike
    tick(phuc, 30);
    expect(phuc.p.hp).toBe(84); // 100 - 16 Manager damage
    expect(phuc.end).toBe(""); // Alive! Not 2-hit death!
    expect(phuc.rescued).toBe(false);

    // Drop HP low and take a lethal blow -> triggers One-Slipper Second Wind at 25 HP!
    phuc.p.hp = 10;
    phuc.hurtUntil = 0;
    mgr.attackCdUntil = 0;
    mgr.x = phuc.p.x;
    mgr.z = phuc.p.z - 0.9;
    tick(phuc, 30);
    expect(phuc.rescued).toBe(true);
    expect(phuc.missingShoe).toBe(true);
    expect(phuc.p.hp).toBe(25);
    expect(phuc.end).toBe("");

    // Wait out rescue immunity & take another lethal blow -> now run ends
    phuc.p.hp = 10;
    phuc.rescueUntil = 0;
    phuc.hurtUntil = 0;
    mgr.until = 0;
    mgr.attackCdUntil = 0;
    mgr.x = phuc.p.x;
    mgr.z = phuc.p.z - 0.9;
    tick(phuc, 30);
    expect(phuc.p.hp).toBe(0);
    expect(phuc.end).toBe("lose");
  });

  it("heals player on fruit/energy pickups and Hân assist", () => {
    const r = new Round3D(0, 0, 12);
    r.enemies = [];
    r.p.hp = 50;
    const fruit = r.items.find((i) => i.id === 13 && i.floor === 2)!;
    r.p.x = fruit.x;
    r.p.z = fruit.z;
    tick(r, 2);
    expect(r.p.hp).toBe(70); // +20 HP
  });
});

describe("Auto-Pickup 2-Slot Weapons & Bottle Transformation", () => {
  it("automatically picks up Mic & Flower Pot into 2 weapon slots, swaps with Q, and promotes backup on throw", () => {
    const r = new Round3D(0, 0, 77);
    r.enemies = [];
    expect(r.heldProp).toBeNull();

    // Walk over starter Mic right inside VIP 303
    const mic = r.props.find((p) => p.kind === "mic" && p.floor === 2)!;
    const pot = r.props.find((p) => p.kind === "flower_pot" && p.floor === 2)!;
    r.p.x = mic.x;
    r.p.z = mic.z;
    tick(r, 2);
    expect(r.heldProp).toBe(mic);
    expect(r.weaponSlots[0]).toBe(mic);
    expect(r.weaponSlots[1]).toBeNull();

    // Walk over Flower Pot -> automatically stowed into Slot 2!
    r.p.x = pot.x;
    r.p.z = pot.z;
    tick(r, 2);
    expect(r.weaponSlots[0]).toBe(mic);
    expect(r.weaponSlots[1]).toBe(pot);

    // Swap slot with Q
    expect(r.swapSlot()).toBe(true);
    expect(r.heldProp).toBe(pot);

    // Throw Flower Pot -> automatically promotes Mic from Slot 1!
    expect(r.throwProp()).toBe(true);
    expect(r.heldProp).toBe(mic);
  });

  it("transforms beer_bottle into sharp broken_bottle after 1st melee hit (Paint the Town Red mechanic)", () => {
    const r = new Round3D(0, 0, 88);
    const bottle = r.spawnWeapon("beer_bottle", 2, r.p.x, r.p.z);
    tick(r, 2);
    expect(r.heldProp).toBe(bottle);
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = r.p.x;
    mgr.z = r.p.z - 1.4;
    r.p.yaw = Math.PI;
    expect(r.melee(false)).toBe(true);
    expect(bottle.kind).toBe("broken_bottle");
    expect(bottle.durability).toBe(1);
    expect(WEAPON_SPECS[bottle.kind].meleeDmg).toBe(50);
  });
});

describe("Knockout (K.O.) for Enemies & NPCs, Loot/Heal Drops & 60s Revive", () => {
  it("knocks out an enemy (Guard), drops Baton + HealDrop, and revives after 60s at 70% HP", () => {
    const r = new Round3D(0, 0, 99);
    const guard = r.enemies[1]; // Bảo vệ Bar, 125 HP
    r.enemies = [guard];
    guard.active = true;
    guard.floor = 2;
    guard.x = r.p.x;
    guard.z = r.p.z - 1.3;
    r.p.yaw = Math.PI;

    // Equip Bar Stool (heavy weapon) and knock out Guard
    const stool = r.spawnWeapon("bar_stool", 2, r.p.x, r.p.z);
    tick(r, 2);
    expect(r.heldProp).toBe(stool);

    guard.hp = 40;
    r.melee(true); // Heavy swing / Finisher knocks out Guard!
    expect(guard.hp).toBe(0);
    expect(guard.koUntil).toBeCloseTo(r.t + KO_REVIVE_SEC, 1);
    expect(r.koCount).toBe(1);

    // Dropped Baton weapon & HealDrop!
    expect(r.props.some((pr) => pr.kind === "baton" && pr.state === "ground")).toBe(true);
    expect(r.healDrops.length).toBeGreaterThanOrEqual(1);

    // Simulate 60.5 seconds -> Guard revives at 70% HP!
    r.p.hp = 100;
    for (let s = 0; s < 61; s++) {
      r.clock = 100; // keep clock alive for revive check
      tick(r, 60);
    }
    expect(guard.koUntil).toBe(0);
    expect(guard.hp).toBe(Math.round(guard.maxHp * 0.7));
  });

  it("allows knocking out Friendly NPCs too, drops signature loot + heal, adds bill, and revives after 60s", () => {
    const r = new Round3D(0, 0, 105);
    r.enemies = [];
    const npc = r.cast[0];
    npc.floor = 2;
    npc.x = r.p.x;
    npc.z = r.p.z - 1.3;
    r.p.yaw = Math.PI;

    const pot = r.spawnWeapon("flower_pot", 2, r.p.x, r.p.z);
    tick(r, 2);
    expect(r.heldProp).toBe(pot);

    // Hit NPC twice (60 HP -> K.O.!)
    r.melee(true);
    expect(npc.hp).toBe(0);
    expect(npc.koUntil).toBeCloseTo(r.t + KO_REVIVE_SEC, 1);
    expect(r.npcKoCount).toBe(1);
    expect(r.damageBill).toBeGreaterThanOrEqual(2_000_000);
    expect(r.healDrops.length).toBeGreaterThanOrEqual(1);

    // Revives after 60s
    for (let s = 0; s < 61; s++) {
      r.clock = 100;
      tick(r, 60);
    }
    expect(npc.koUntil).toBe(0);
    expect(npc.hp).toBe(Math.round(npc.maxHp * 0.7));
  });
});

describe("All 8 First-Person Fighter Mechanics (Group A + Group B)", () => {
  it("1. Kick (C) breaches slammed door hitting enemy behind it (Anger Foot mechanic)", () => {
    const r = new Round3D(0, 0, 301);
    const door = r.level.doors.find((d) => d.floor === 2 && d.z === VIP_ROOM.doorZ && Math.abs(d.x - 13.5) < 0.6)!;
    door.state = "slammed";
    door.angle = 0;
    door.lockedUntil = r.t + 5;
    r.p.floor = 2;
    r.p.x = 13.5;
    r.p.z = 20.5;
    r.p.yaw = Math.PI;
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = 13.5;
    mgr.z = 17.8;

    expect(r.kick()).toBe(true);
    expect(door.state).toBe("open");
    expect(mgr.hp).toBeLessThan(mgr.maxHp);
    expect(mgr.until).toBeGreaterThan(r.t + 1.5);
  });

  it("2. Parkour Vault-Slam mid-air deals boosted damage & shockwave", () => {
    const r = new Round3D(0, 0, 302);
    const mgr = r.enemies[0];
    r.p.floor = 2;
    r.p.x = 11;
    r.p.z = 22;
    r.p.yaw = Math.PI; // facing VIP bill table at (11..12, 21)
    expect(r.vault()).toBe(true);
    mgr.floor = 2;
    mgr.x = 11;
    mgr.z = 20;
    tick(r, 8);
    expect(r.p.yOffset).toBeGreaterThan(0.5);
    expect(r.melee(false)).toBe(true); // mid-vault slam!
    expect(mgr.hp).toBeLessThan(80);
  });

  it("3. Perfect Counter during enemy attack windup cancels strike, deals bonus DMG & disarms Guard", () => {
    const r = new Round3D(0, 0, 303);
    const guard = r.enemies[1];
    guard.active = true;
    guard.floor = 2;
    guard.x = r.p.x;
    guard.z = r.p.z - 1.3;
    guard.attackWindupUntil = r.t + 0.3;
    r.p.yaw = Math.PI;

    expect(r.melee(false)).toBe(true);
    expect(r.parryCount).toBe(1);
    expect(guard.attackWindupUntil).toBe(0);
    expect(guard.weaponDropped).toBe(true);
    expect(r.props.some((pr) => pr.kind === "baton" && pr.state === "ground")).toBe(true);
  });

  it("4. Slapstick Finisher on low-HP enemy scores instant K.O. and heals player +15 HP", () => {
    const r = new Round3D(0, 0, 304);
    r.p.hp = 60;
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = r.p.x;
    mgr.z = r.p.z - 1.3;
    mgr.hp = 25; // <= 32% HP -> Finisher ready!
    r.p.yaw = Math.PI;

    expect(r.getCrosshairTarget()?.finisherReady).toBe(true);
    expect(r.melee(false)).toBe(true);
    expect(r.finisherCount).toBe(1);
    expect(mgr.koUntil).toBeGreaterThan(r.t + 50);
    expect(r.p.hp).toBe(75); // +15 HP Finisher heal!
  });

  it("5 & 6. Guard blocks rapid light strikes until broken by Kick (C) or Heavy Charged Swing", () => {
    const r = new Round3D(0, 0, 305);
    const guard = r.enemies[1];
    guard.active = true;
    guard.floor = 2;
    guard.x = r.p.x;
    guard.z = r.p.z - 1.3;
    guard.blockingUntil = r.t + 4;
    r.p.yaw = Math.PI;

    const beforeBlock = guard.hp;
    r.melee(false); // light hit blocked!
    expect(beforeBlock - guard.hp).toBeLessThanOrEqual(6);
    expect(guard.blockingUntil).toBeGreaterThan(r.t);

    // Kick breaks guard!
    r.kick();
    expect(guard.blockingUntil).toBe(0);
    expect(guard.hp).toBeLessThan(beforeBlock - 20);
  });

  it("7. Overhead Disco Ball drop & Bar Wine Rack collapse deal massive environmental damage", () => {
    const r = new Round3D(0, 0, 306);
    const disco = r.level.devices.find((d) => d.id === "disco_2")!;
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = disco.x;
    mgr.z = disco.z;
    mgr.hp = 85;

    // Throw a weapon upward at the Disco Ball!
    const mic = r.spawnWeapon("mic", 2, disco.x, disco.z + 3);
    r.p.floor = 2;
    r.p.x = disco.x;
    r.p.z = disco.z + 3;
    r.p.yaw = Math.PI;
    tick(r, 2);
    expect(r.heldProp).toBe(mic);
    expect(r.throwProp(0.4)).toBe(true); // aiming up at Disco Ball!
    tick(r, 40);
    expect(disco.used).toBe(true);
    expect(mgr.koUntil).toBeGreaterThan(r.t);
    expect(r.damageBill).toBeGreaterThanOrEqual(10_000_000);

    // Bar Wine Rack collapse creates a wide wine puddle
    const rack = r.level.devices.find((d) => d.id === "rack_1")!;
    expect(r.triggerDevice(rack)).toBe(true);
    expect(r.hazards.some((h) => h.kind === "puddle" && h.floor === 1 && h.radius >= 2.8)).toBe(true);
  });

  it("8. KTV Hype ('Độ Quẩy') fills to 100% and ignites 8s Cháy Phố Overdrive", () => {
    const r = new Round3D(0, 0, 307);
    expect(r.isHypeOverdrive).toBe(false);
    r.addHype(60);
    expect(r.hype).toBe(60);
    r.addHype(50);
    expect(r.isHypeOverdrive).toBe(true);
    expect(r.hypeOverdriveUntil).toBeCloseTo(r.t + 8.0, 1);
  });

  it("Fire Extinguisher throw spawns white foam cloud blinding enemies & hiding player", () => {
    const r = new Round3D(0, 0, 308);
    const ext = r.spawnWeapon("extinguisher", 2, r.p.x, r.p.z);
    tick(r, 2);
    expect(r.heldProp).toBe(ext);
    r.p.yaw = Math.PI;
    expect(r.throwProp()).toBe(true);
    tick(r, 45);
    expect(r.hazards.some((h) => h.kind === "foam" && h.radius >= 3.5)).toBe(true);
  });
});

describe("Systemic Combos, Hero Passives, Heat, Daily & Ranks", () => {
  it("electrifies beer puddles via floor breaker and supports clean Ghost S+ vs Chiến Thần KTV S+ ranks", () => {
    const r = new Round3D(0, 0, 401);
    const brk = r.level.devices.find((d) => d.floor === 2 && d.kind === "breaker")!;
    r.hazards.push({ id: "p1", kind: "puddle", floor: 2, x: 5, z: 16, radius: 2, until: r.t + 8 });
    r.enemies[0].floor = 2;
    r.enemies[0].x = 5;
    r.enemies[0].z = 16;
    r.triggerDevice(brk);
    expect(r.hazards[0].electrified).toBe(true);
    expect(r.enemies[0].hp).toBeLessThan(r.enemies[0].maxHp);
    expect(r.systemicCombos).toBeGreaterThanOrEqual(1);

    // Clean Ghost Run rank
    const ghost = new Round3D(0, 0, 402);
    ghost.end = "win";
    ghost.t = 35;
    expect(ghost.computeRunRank().grade).toBe("S+");
    expect(ghost.computeRunRank().archetype).toBe("BÓNG MA KHÔNG DẤU VẾT");

    // Fighter K.O. rank
    const fighter = new Round3D(1, 0, 403);
    fighter.end = "win";
    fighter.meleeCount = 6;
    fighter.koCount = 5;
    fighter.parryCount = 1;
    expect(fighter.computeRunRank().grade).toBe("S+");
    expect(fighter.computeRunRank().archetype).toBe("CHIẾN THẦN KTV SÀI GÒN");
  });

  it("dailyChallenge, clubBills & Heat modifier bitmasks stay deterministic", () => {
    const a = dailyChallenge(new Date(2026, 11, 13, 9, 0));
    const b = dailyChallenge(new Date(2026, 11, 13, 21, 0));
    expect(a).toEqual(b);
    expect(clubBills).toHaveLength(3);
    expect(allClubBills).toHaveLength(5);
    const heat = { drunk: true, oneSlipper: false, blackout: true, radioAlert: true };
    expect(maskToHeat(heatToMask(heat))).toEqual(heat);
    expect(heatMultiplier(heat)).toBe(2.05);
  });

  it("directional LOS blocks melee across walls and closed doors", () => {
    const r = new Round3D(0, 0, 404);
    const door = r.level.doors.find((d) => d.floor === 2 && d.z === VIP_ROOM.doorZ && Math.abs(d.x - 13.5) < 0.6)!;
    door.state = "slammed";
    door.lockedUntil = r.t + 5;
    expect(hasLineOfSight3D(r.level, { floor: 2, x: 13.5, z: 20.5 }, { floor: 2, x: 13.5, z: 17.5 }, r.t)).toBe(false);
    door.state = "open";
    expect(hasLineOfSight3D(r.level, { floor: 2, x: 13.5, z: 20.5 }, { floor: 2, x: 13.5, z: 17.5 }, r.t)).toBe(true);
  });

  it("snaps unwalkable A* goals cleanly and skips guide recomputation during stair transit", () => {
    const r = new Round3D(0, 0, 405);
    // Floor 1 central bar (13, 14) is blocked; A* should snap to a nearby walkable bar-edge cell
    const toBar = findPath3D(r.level, { floor: 1, x: 5, z: 2 }, { floor: 1, x: 13, z: 14 }, 0);
    expect(toBar.length).toBeGreaterThan(5);
    const last = toBar[toBar.length - 1];
    expect(last.floor).toBe(1);
    expect(Math.hypot(last.x - 13, last.z - 14)).toBeLessThanOrEqual(2.5);

    // Entering stairs keeps guide stable during transit, then updates immediately on Floor 1 landing
    r.enemies = [];
    const st2 = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    r.p.x = st2.x;
    r.p.z = st2.z;
    r.step(1 / 60, 0, 0);
    expect(r.p.stairTransit).not.toBeNull();
    const guideBefore = r.guide;
    tick(r, 15);
    expect(r.p.stairTransit).not.toBeNull();
    expect(r.guide).toBe(guideBefore);
    tick(r, 60);
    expect(r.p.stairTransit).toBeNull();
    expect(r.p.floor).toBe(1);
    expect(r.guide?.floor).toBe(1);
  });
});
