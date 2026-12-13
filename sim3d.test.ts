import { describe, expect, it } from "vitest";
import {
  Round3D,
  allClubBills,
  clubBills,
  dailyChallenge,
  heatMultiplier,
  heatToMask,
  maskToHeat,
} from "./src/sim3d";
import { findPath3D, hasLineOfSight3D, dist2D } from "./src/nav3d";

const tick = (r: Round3D, frames: number, ix = 0, iz = 0) => {
  for (let i = 0; i < frames; i++) r.step(1 / 60, ix, iz);
};

describe("KTV 3D Simulation", () => {
  for (let map = 0; map < 3; map++) {
    it(`prevents the old movement-only shortcut on map ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      const x = map === 1 ? 4 : 3;
      // Replay the original inputs, including waiting at the second stair.
      for (const [tx, tz] of [
        [10, 11], [9, 11], [9, 4], [x, 4], [x, 3],
        [3, 3], [3, 2], [9.5, 2], [9.5, 1],
      ]) {
        const floor = r.p.floor;
        for (let i = 0; i < 300 && !r.end && r.p.floor === floor; i++) {
          const dx = tx - r.p.x;
          const dz = tz - r.p.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.06 && floor !== 1) break;
          r.step(1 / 60, d < 0.06 ? 0 : dx / d, d < 0.06 ? 0 : dz / d);
        }
      }
      expect(r.end, `elapsed ${r.t.toFixed(2)}s`).not.toBe("win");
      expect(r.p.floor).toBe(1);
    });

    it(`walks through the bar and lobby to escape on map ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      const visited = new Set<number>();
      // Follow the route with normal inputs and collisions, including both descents.
      for (const node of findPath3D(r.level, r.level.start, r.level.exit)) {
        if (r.end) break;
        expect(node.floor).toBe(r.p.floor);
        for (let i = 0; i < 110 && !r.end && r.p.floor === node.floor; i++) {
          const d = dist2D(node, r.p);
          if (d < 0.06 && !r.p.stairTransit) break;
          const len = Math.max(0.01, d);
          r.step(1 / 60, (node.x - r.p.x) / len, (node.z - r.p.z) / len);
          if (r.p.floor === 1 && Math.round(r.p.z) === 13) visited.add(1);
          if (r.p.floor === 0 && Math.round(r.p.z) === 9) visited.add(0);
        }
      }
      expect([...visited]).toEqual([1, 0]);
      expect(r.end).toBe("win");
    });

    it(`keeps guidance and both directions of every stair link consistent on map ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      for (const st of r.level.stairs) {
        const entry = { floor: st.fromFloor, x: st.x, z: st.z };
        const landing = { floor: st.toFloor, x: st.x, z: st.landingZ };
        expect(landing.z).toBeGreaterThan(st.toFloor === 1 ? 17 : 15);
        expect(findPath3D(r.level, entry, landing)).toEqual([landing]);
        expect(findPath3D(r.level, landing, entry)).toEqual([entry]);
        Object.assign(r.p, entry, { z: st.z + 1 });
        r.updateGuide();
        expect(r.guide).toEqual(entry);
      }
    });

    it(`multi-floor 3D path exists from Tầng 3 VIP to Tầng 1 EXIT on map ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      const route = findPath3D(r.level, r.level.start, r.level.exit, 0);
      expect(route.length).toBeGreaterThan(20);
      expect(route[route.length - 1].floor).toBe(0);
      // Route traverses floor 2 -> 1 -> 0
      const floorsVisited = new Set(route.map((n) => n.floor));
      expect(floorsVisited.has(1)).toBe(true);
      expect(floorsVisited.has(0)).toBe(true);
    });
  }

  it("vaulting leaps over low sofas with vertical yOffset arc and cannot vault walls", () => {
    const r = new Round3D(0, 0, 1);
    r.enemies = [];
    // Place player directly south of vaultable VIP sofa at (3..5, z=19) facing north (-z)
    r.p.floor = 2;
    r.p.x = 4;
    r.p.z = 20;
    r.p.yaw = Math.PI; // facing -z
    expect(r.nearVault).not.toBeNull();
    expect(r.vault()).toBe(true);
    expect(r.vaults).toBe(1);
    tick(r, 12);
    expect(r.p.yOffset).toBeGreaterThan(0.5);
    tick(r, 20);
    expect(r.p.z).toBeCloseTo(18, 0.2);
    expect(r.p.yOffset).toBe(0);

    // Facing perimeter wall at z=0 cannot vault
    r.p.x = 10;
    r.p.z = 1;
    r.p.yaw = Math.PI;
    expect(r.nearVault).toBeNull();
  });

  it("slamming a hinged 3D door locks it for 2.2s and stalls adjacent pursuer", () => {
    const r = new Round3D(0, 0, 2);
    const door = r.level.doors.find((d) => d.floor === 2)!;
    r.p.floor = 2;
    r.p.x = door.x;
    r.p.z = door.z - 1.1;
    r.enemies[0].floor = 2;
    r.enemies[0].x = door.x;
    r.enemies[0].z = door.z + 1.0;

    expect(r.slamDoor()).toBe(true);
    expect(door.state).toBe("slammed");
    expect(door.lockedUntil).toBeCloseTo(r.t + 2.2, 2);
    expect(r.enemies[0].until).toBeGreaterThan(r.t);
    expect(r.slams).toBe(1);

    // Door unlocks after 2.3s
    tick(r, 140);
    expect(door.state).toBe("open");
  });

  it("guard 3D flashlight cone alerts manager and respects walls and floors", () => {
    const r = new Round3D(0, 0, 5);
    r.p.floor = 1;
    r.p.x = 10;
    r.p.z = 18;
    const guard = r.enemies[1];
    guard.active = true;
    guard.floor = 1;
    guard.x = 10;
    guard.z = 21;
    guard.yaw = Math.PI; // facing -z toward player
    expect(r.guardSees(guard, r.p)).toBe(true);

    // Different floor breaks 3D line of sight
    r.p.floor = 2;
    expect(hasLineOfSight3D(r.level, guard, r.p, r.t)).toBe(false);
    expect(r.guardSees(guard, r.p)).toBe(false);
  });

  it("x2 combo recharges a spent hero skill once per run", () => {
    const r = new Round3D(1, 0, 9);
    r.enemies = [];
    r.skill();
    expect(r.used).toBe(true);
    expect(r.skillReady).toBe(false);

    // Collect 3 combo items (mic/fruit) within 8s
    for (const id of [12, 13, 12]) {
      r.items = [
        {
          ...r.items[0],
          id,
          floor: r.p.floor,
          x: r.p.x,
          z: r.p.z,
          used: false,
        },
      ];
      tick(r, 1);
    }
    expect(r.combo).toBe(3);
    expect(r.skillReady).toBe(true);
    expect(r.skillRecharged).toBe(true);
  });

  it("first capture triggers one-slipper rescue and second capture ends run", () => {
    const r = new Round3D(0, 0, 11);
    r.t = 3;
    r.enemies[0].floor = r.p.floor;
    r.enemies[0].x = r.p.x;
    r.enemies[0].z = r.p.z;
    tick(r, 1);
    expect(r.rescued).toBe(true);
    expect(r.missingShoe).toBe(true);
    expect(r.droppedShoe).not.toBeNull();
    expect(r.end).toBe("");

    r.t = r.rescueUntil + 0.1;
    r.enemies[0].until = 0;
    r.enemies[0].x = r.p.x;
    r.enemies[0].z = r.p.z;
    tick(r, 1);
    expect(r.end).toBe("lose");
  });

  it("dailyChallenge is deterministic per date and clubBills has 3 tiers", () => {
    const a = dailyChallenge(new Date(2026, 11, 12, 8, 0));
    const b = dailyChallenge(new Date(2026, 11, 12, 22, 0));
    expect(a).toEqual(b);
    expect(clubBills).toHaveLength(3);
  });

  it("descending stairs transitions player from Floor 2 to Floor 1 and Floor 0", () => {
    const r = new Round3D(0, 0, 12);
    r.enemies = [];
    const st2 = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    r.p.floor = 2;
    r.p.x = st2.x;
    r.p.z = st2.z;
    tick(r, 60);
    expect(r.p.floor).toBe(1);

    r.stairCooldown = 0;
    const st1 = r.level.stairs.find((s) => s.fromFloor === 1 && !s.isEscalator)!;
    r.p.x = st1.x;
    r.p.z = st1.z;
    tick(r, 60);
    expect(r.p.floor).toBe(0);

    // Reaching EXIT on Floor 0 wins
    r.p.x = r.level.exit.x;
    r.p.z = r.level.exit.z;
    expect(dist2D(r.p, r.level.exit)).toBeLessThan(1.2);
    tick(r, 1);
    expect(r.end).toBe("win");
    expect(r.points).toBeGreaterThan(1000);
  });

  it("melee shoves pursuer into a VIP glass table, shattering it and adding damage bill", () => {
    const r = new Round3D(0, 0, 21);
    const table = r.level.obstacles.find((o) => o.floor === 2 && o.kind === "table")!;
    // Place manager just south of the table and player south of manager facing north (-z)
    r.enemies[0].floor = 2;
    r.enemies[0].x = table.x + 1;
    r.enemies[0].z = table.z + 1.1;
    r.p.floor = 2;
    r.p.x = table.x + 1;
    r.p.z = table.z + 2.3;
    r.p.yaw = Math.PI;

    expect(r.melee()).toBe(true);
    expect(r.meleeCount).toBe(1);
    expect(r.enemies[0].until).toBeGreaterThan(r.t);
    // Tick knockback into the glass table
    tick(r, 15);
    expect(table.broken).toBe(true);
    expect(r.brokenTables).toBe(1);
    expect(r.damageBill).toBeGreaterThanOrEqual(5_000_000);
    // Broken table cell is now walkable
    expect(r.level.cells.get(`2:${table.x + 1}:${table.z}`)).toBeUndefined();
  });

  it("picking up and throwing shisha creates smoke cloud that hides player from guard", () => {
    const r = new Round3D(0, 0, 22);
    const shisha = r.props.find((pr) => pr.floor === 1 && pr.kind === "shisha")!;
    r.p.floor = 1;
    r.p.x = shisha.x;
    r.p.z = shisha.z + 0.5;
    r.p.yaw = Math.PI;

    r.interact(); // picks up shisha via separate interact action
    expect(r.heldProp).toBe(shisha);
    expect(r.brawlOrThrow()).toBe(true); // throws shisha
    expect(r.heldProp).toBeNull();
    expect(r.throwCount).toBe(1);

    // Let projectile land
    tick(r, 40);
    expect(shisha.state).toBe("broken");
    const smoke = r.hazards.find((h) => h.kind === "smoke");
    expect(smoke).toBeDefined();
    expect(r.damageBill).toBeGreaterThanOrEqual(3_500_000);

    // Guard cannot see player inside smoke cloud
    const guard = r.enemies[1];
    guard.active = true;
    guard.floor = 1;
    guard.x = smoke!.x;
    guard.z = smoke!.z + 3;
    guard.yaw = Math.PI;
    r.p.x = smoke!.x;
    r.p.z = smoke!.z;
    expect(r.guardSees(guard, r.p)).toBe(false);
  });

  it("primary shove does not accidentally pick up a nearby beer bucket, while interact picks it up", () => {
    const r = new Round3D(0, 0, 31);
    const bucket = r.props.find((pr) => pr.floor === 2 && pr.kind === "beer_bucket")!;
    r.p.floor = 2;
    r.p.x = bucket.x;
    r.p.z = bucket.z + 0.4;
    r.p.yaw = Math.PI;
    expect(r.nearProp).toBe(bucket);

    // Primary shove (F / Left Click) must shove, never hijack into bucket pickup
    expect(r.brawlOrThrow()).toBe(true);
    expect(r.meleeCount).toBe(1);
    expect(r.heldProp).toBeNull();
    expect(bucket.state).toBe("ground");

    // Separate interact (E) picks up the bucket, and then primary throws it
    r.interact();
    expect(r.heldProp).toBe(bucket);
    expect(bucket.state).toBe("held");
    expect(r.brawlOrThrow()).toBe(true);
    expect(r.throwCount).toBe(1);
    expect(r.heldProp).toBeNull();
  });

  it("melee contact is directional and blocked by walls and closed doors", () => {
    const r = new Round3D(0, 0, 44);
    const mgr = r.enemies[0];
    mgr.active = true;
    mgr.floor = 2;

    // 1. Target directly BEHIND the player must be unaffected
    r.p.floor = 2;
    r.p.x = 10;
    r.p.z = 18;
    r.p.yaw = Math.PI; // facing -Z (toward z = 17)
    mgr.x = 10;
    mgr.z = 19.2; // 1.2m behind player
    mgr.until = 0;
    expect(r.melee()).toBe(true);
    expect(mgr.until).toBe(0);

    // 2. Target beyond a CLOSED/SLAMMED door must be unaffected even when facing it
    r.meleeCd = 0;
    const door = r.level.doors.find((d) => d.floor === 2 && d.x === 10 && d.z === 16)!;
    door.state = "slammed";
    door.angle = 0;
    door.lockedUntil = r.t + 5;
    r.p.x = 10;
    r.p.z = 16.8;
    r.p.yaw = Math.PI; // facing -Z across the closed door at z=16
    mgr.x = 10;
    mgr.z = 15.2; // 1.6m in front, on other side of closed door
    mgr.until = 0;
    expect(r.melee()).toBe(true);
    expect(mgr.until).toBe(0);

    // 3. Target beyond a solid WALL must be unaffected
    r.meleeCd = 0;
    r.p.x = 6.9;
    r.p.z = 18;
    r.p.yaw = -Math.PI / 2; // facing -X across VIP left wall at x=6
    mgr.x = 5.2;
    mgr.z = 18;
    mgr.until = 0;
    expect(r.melee()).toBe(true);
    expect(mgr.until).toBe(0);

    // 4. Target IN FRONT with clear line of sight IS hit
    r.meleeCd = 0;
    r.p.x = 10;
    r.p.z = 18;
    r.p.yaw = Math.PI; // facing -Z
    mgr.x = 10;
    mgr.z = 16.8; // 1.2m directly in front, open space
    mgr.until = 0;
    expect(r.melee()).toBe(true);
    expect(mgr.until).toBeGreaterThan(r.t);
  });

  it("hitting Nhi Xe Đẩy launches a runaway trolley and adds damage bill", () => {
    const r = new Round3D(1, 0, 23);
    // Place Nhi Xe Đẩy (id 6) right in front of player
    const nhi = r.cast[0];
    nhi.id = 6;
    nhi.floor = 2;
    nhi.x = 10;
    nhi.z = 19;
    nhi.used = false;
    r.p.floor = 2;
    r.p.x = 10;
    r.p.z = 20.1;
    r.p.yaw = Math.PI;

    expect(r.melee()).toBe(true);
    expect(nhi.used).toBe(true);
    expect(nhi.panicUntil).toBeGreaterThan(r.t);
    expect(r.trolleys.some((tr) => !tr.parked)).toBe(true);
    expect(r.damageBill).toBeGreaterThanOrEqual(1_000_000);
  });

  it("hitting breaker cuts floor lights and hitting speaker stuns nearby pursuers", () => {
    const r = new Round3D(0, 0, 24);
    const brk = r.level.devices.find((d) => d.floor === 2 && d.kind === "breaker")!;
    r.p.floor = 2;
    r.p.x = brk.x + 1;
    r.p.z = brk.z;
    r.p.yaw = -Math.PI / 2; // face breaker (-X)
    expect(r.melee()).toBe(true);
    expect(brk.used).toBe(true);
    expect(r.isBlackout).toBe(true);

    const spk = r.level.devices.find((d) => d.floor === 2 && d.kind === "speaker")!;
    r.meleeCd = 0;
    r.p.x = spk.x - 1;
    r.p.z = spk.z;
    r.p.yaw = Math.PI / 2; // face speaker (+X)
    r.enemies[0].floor = 2;
    r.enemies[0].x = spk.x - 2;
    r.enemies[0].z = spk.z;
    r.enemies[0].until = 0;
    expect(r.melee()).toBe(true);
    expect(spk.used).toBe(true);
    expect(r.enemies[0].until).toBeGreaterThan(r.t + 1.5);
  });
});

describe("Independent player facing", () => {
  it.each([
    [Math.PI, 0, 1, 0, -1],
    [Math.PI / 2, 0, 1, 1, 0],
    [0, 0, 1, 0, 1],
    [-Math.PI / 2, 0, 1, -1, 0],
    [Math.PI, 1, 0, 1, 0],
    [Math.PI / 2, 0, -1, -1, 0],
    [Math.PI, 1, 1, Math.SQRT1_2, -Math.SQRT1_2],
  ])("yaw %f, right %i, forward %i", (yaw, right, forward, dx, dz) => {
    const r = new Round3D(0, 0, 100);
    r.independentFacing = true;
    r.p.yaw = yaw;
    tick(r, 1);
    expect(r.p.yaw).toBe(yaw);
    const { x, z } = r.p;
    const input = r.viewMovement(right, forward);
    tick(r, 10, input.x, input.z);
    expect(r.p.x - x).toBeCloseTo(dx * 0.6);
    expect(r.p.z - z).toBeCloseTo(dz * 0.6);
    expect(r.p.yaw).toBe(yaw);
    const manager = r.enemies[0];
    expect(manager.moving).toBe(true);
    expect(Math.cos(manager.yaw)).toBeCloseTo(-1);
  });

  it("preserves movement facing in the diorama", () => {
    const r = new Round3D(0, 0, 100);
    tick(r, 3, 1, 0);
    expect(r.p.yaw).toBeCloseTo(Math.PI / 2);
  });

  it("does not pull the view toward an assisted throw", () => {
    const r = new Round3D(0, 0, 100);
    r.independentFacing = true;
    Object.assign(r.enemies[0], { x: r.p.x + 1, z: r.p.z - 2 });
    r.heldProp = r.props[0];
    expect(r.getThrowTarget().locked).toBe(true);
    expect(r.throwProp()).toBe(true);
    expect(r.p.yaw).toBe(Math.PI);
  });
});

describe("VIP 303 and corridor", () => {
  for (const map of [0, 1, 2]) {
    it(`encloses the start, keeps actors reachable and allows the main door on map ${map}`, () => {
      const r = new Round3D(0, map, 100 + map);
      const { cells, doorCells, start } = r.level;
      for (const x of [6, 14]) {
        for (let z = 17; z <= 22; z++) expect(cells.get(`2:${x}:${z}`)?.kind).toBe("wall");
      }
      expect(doorCells.get("2:10:16")?.state).toBe("open");
      for (const a of [...r.enemies, ...r.cast, ...r.items, ...r.props]) {
        expect(cells.has(`${a.floor}:${a.x}:${a.z}`)).toBe(false);
        expect(findPath3D(r.level, start, a).length).toBeGreaterThan(0);
      }
      tick(r, 100, 0, -1);
      expect(r.p.z).toBeCloseTo(15);
      expect(r.slamDoor()).toBe(true);
      tick(r, 25, 0, 1);
      expect(r.p.z).toBeLessThan(15.23);
    });
  }

  it("blocks walking through the bill table and clears it during a vault", () => {
    const r = new Round3D(0, 0, 100);
    r.independentFacing = true;
    tick(r, 17, -1, 0);
    tick(r, 35, 0, -1);
    expect(r.p.z).toBeGreaterThanOrEqual(19.78);
    expect(r.nearVault?.obs.kind).toBe("table");
    expect(r.vault()).toBe(true);
    for (let i = 0; i < 26; i++) {
      tick(r, 1);
      expect(r.p.yOffset + 1.62).toBeLessThan(3);
      if (Math.abs(r.p.z - 19) < 0.45) expect(r.p.yOffset).toBeGreaterThan(0.62);
    }
    expect(r.p.z).toBeCloseTo(18);
  });
});

describe("W09 route choices, no-contact and physical evasion runs", () => {
  it("completes a full no-contact escape from VIP 303 to EXIT", () => {
    const r = new Round3D(0, 0, 100);
    expect(r.notice).toContain("18.680.000Đ");
    expect(r.notice).toContain("47.000Đ");
    for (let i = 0; i < 60 * 35 && !r.end; i++) {
      const target = r.guide ?? r.level.exit;
      const path = findPath3D(r.level, r.p, target, r.t);
      const next = path[0] ?? target;
      const dx = next.x - r.p.x;
      const dz = next.z - r.p.z;
      const len = Math.hypot(dx, dz) || 1;
      r.step(1 / 60, dx / len, dz / len);
    }
    expect(r.end).toBe("win");
    expect(r.meleeCount).toBe(0);
    expect(r.throwCount).toBe(0);
    expect(r.damageBill).toBe(0);
  });

  it("completes a physical evasion run with door slam and shove", () => {
    const r = new Round3D(0, 0, 101);
    r.p.x = 10;
    r.p.z = 17.2;
    r.p.yaw = Math.PI;
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = 10;
    mgr.z = 15.6;
    expect(r.slamDoor()).toBe(true);
    expect(r.slams).toBe(1);
    tick(r, 60 * 3);
    r.p.x = 10;
    r.p.z = 15.2;
    r.p.yaw = Math.PI;
    mgr.x = 10;
    mgr.z = 14.0;
    mgr.until = 0;
    expect(r.melee()).toBe(true);
    expect(mgr.until).toBeGreaterThan(r.t);
    for (let i = 0; i < 60 * 35 && !r.end; i++) {
      // Physically shove or dash past any active pursuer blocking the escape route
      for (const e of r.enemies) {
        if (e.active && e.floor === r.p.floor && e.until <= r.t && dist2D(e, r.p) < 1.6) {
          if (e.shoveImmuneUntil > r.t && r.skillReady) {
            r.skill();
          } else {
            r.p.yaw = Math.atan2(e.x - r.p.x, e.z - r.p.z);
            r.melee();
          }
        }
      }
      const target = r.guide ?? r.level.exit;
      const path = findPath3D(r.level, r.p, target, r.t);
      const next = path[0] ?? target;
      const dx = next.x - r.p.x;
      const dz = next.z - r.p.z;
      const len = Math.hypot(dx, dz) || 1;
      r.step(1 / 60, dx / len, dz / len);
    }
    expect(r.end).toBe("win");
    expect(r.slams).toBeGreaterThanOrEqual(1);
    expect(r.meleeCount).toBeGreaterThanOrEqual(1);
  });
});

describe("W11 pursuer AI states and progression encounters", () => {
  it("activates Guard and Accountant from progression on fast runs and from clock on slow runs", () => {
    // Fast run: descend to Floor 1 and Floor 0 with > 75s left on clock
    const fast = new Round3D(0, 0, 201);
    expect(fast.enemies[0].active).toBe(true);
    expect(fast.enemies[1].active).toBe(false);
    expect(fast.enemies[2].active).toBe(false);

    const st21 = fast.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    fast.p.x = st21.x;
    fast.p.z = st21.z;
    tick(fast, 60);
    expect(fast.p.floor).toBe(1);
    expect(fast.clock).toBeGreaterThan(80);
    expect(fast.enemies[1].active).toBe(true);
    expect(fast.enemies[2].active).toBe(false);

    const st10 = fast.level.stairs.find((s) => s.fromFloor === 1 && !s.isEscalator)!;
    fast.stairCooldown = 0;
    fast.p.x = st10.x;
    fast.p.z = st10.z;
    tick(fast, 60);
    expect(fast.p.floor).toBe(0);
    expect(fast.clock).toBeGreaterThan(75);
    expect(fast.enemies[2].active).toBe(true);

    // Slow run: staying on Floor 2 until clock <= 60 still activates Guard via time escalation
    const slow = new Round3D(0, 0, 202);
    slow.clock = 60.05;
    tick(slow, 10);
    expect(slow.p.floor).toBe(2);
    expect(slow.enemies[1].active).toBe(true);
  });

  it("transitions across routine, investigate, pursuit, search and recovery when losing sight around a corner or closed door", () => {
    const r = new Round3D(0, 0, 203);
    const mgr = r.enemies[0];
    expect(mgr.aiState).toBe("investigate");

    // Direct sight in open corridor -> pursuit
    r.p.floor = 2;
    r.p.x = 10;
    r.p.z = 14.5;
    mgr.floor = 2;
    mgr.x = 10;
    mgr.z = 11.5;
    mgr.nextPlan = 0;
    tick(r, 2);
    expect(mgr.aiState).toBe("pursuit");
    expect(mgr.lastSeen).not.toBeNull();

    // Duck around a corner (behind VIP wall at x=14) -> loses sight -> search
    r.p.x = 12;
    r.p.z = 18.5;
    tick(r, 2);
    expect(mgr.aiState).toBe("search");

    // Wait out search timer -> returns to routine
    mgr.searchUntil = r.t - 0.1;
    tick(r, 2);
    expect(mgr.aiState).toBe("routine");

    // Re-acquire sight across VIP doorway (beyond 1.8m door knockback), then slam door -> switches to search
    r.p.x = 10;
    r.p.z = 17.2;
    r.p.yaw = Math.PI;
    mgr.x = 10;
    mgr.z = 13.8;
    tick(r, 2);
    expect(mgr.aiState).toBe("pursuit");
    expect(r.slamDoor()).toBe(true);
    tick(r, 2);
    expect(mgr.aiState).toBe("search");

    // Shove in open corridor (clear of closed door) -> recovery
    r.p.x = 10;
    r.p.z = 15.0;
    r.p.yaw = Math.PI;
    mgr.x = 10;
    mgr.z = 14.0;
    r.meleeCd = 0;
    expect(r.melee()).toBe(true);
    tick(r, 2);
    expect(mgr.aiState).toBe("recovery");
  });
});

describe("W12 anti-stunlock poise and signature service trolley", () => {
  it("prevents repeated shove input from stunlocking a pursuer indefinitely", () => {
    const r = new Round3D(0, 0, 210);
    const mgr = r.enemies[0];
    r.p.floor = 2;
    r.p.x = 10;
    r.p.z = 15.0;
    r.p.yaw = Math.PI;
    mgr.floor = 2;
    mgr.x = 10;
    mgr.z = 14.0;
    mgr.until = 0;

    // First shove staggers Manager for 0.95s and grants post-recovery poise immunity
    expect(r.melee()).toBe(true);
    const firstStunEnd = mgr.until;
    expect(firstStunEnd).toBeGreaterThan(r.t + 0.8);
    expect(mgr.shoveImmuneUntil).toBeGreaterThan(firstStunEnd + 1.5);

    // Wait for melee cooldown and spam shove while poise-immune -> stun must NOT extend
    tick(r, 45);
    r.p.x = mgr.x;
    r.p.z = mgr.z + 1.0;
    r.p.yaw = Math.PI;
    r.meleeCd = 0;
    expect(r.melee()).toBe(true);
    expect(mgr.until).toBe(firstStunEnd);
    const fx = r.drainFX();
    expect(fx.some((e) => e.kind === "popup" && e.text === "KHÁNG ĐẨY!")).toBe(true);
  });

  it("launches a parked service trolley down the corridor to bowl over an approaching pursuer", () => {
    const r = new Round3D(0, 0, 211);
    const cart = r.trolleys.find((tr) => tr.id === "tr_vip" && tr.parked)!;
    expect(cart).toBeDefined();
    r.p.floor = 2;
    r.p.x = cart.x + 1.0;
    r.p.z = cart.z;
    r.p.yaw = -Math.PI / 2; // facing -X down corridor toward cart and manager
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = cart.x - 2.2;
    mgr.z = cart.z;
    mgr.until = 0;

    r.interact();
    expect(cart.parked).toBe(false);
    expect(cart.vx).toBeLessThan(-5);

    // Advance simulation so the rolling trolley bowls over the Manager
    tick(r, 30);
    expect(mgr.until).toBeGreaterThan(r.t + 1.5);
  });
});

describe("W13 continuous stair and escalator traversal", () => {
  it("descends smoothly without a worldY camera jump or duplicate trigger", () => {
    const r = new Round3D(0, 0, 220);
    r.enemies = [];
    const st = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    r.p.x = st.x;
    r.p.z = st.z;
    let prevY = r.worldY;
    let maxStepY = 0;
    let sawMidTransit = false;
    for (let i = 0; i < 70; i++) {
      tick(r, 1);
      const y = r.worldY;
      maxStepY = Math.max(maxStepY, Math.abs(y - prevY));
      expect(y).toBeLessThanOrEqual(prevY + 1e-6);
      if (r.p.stairTransit) sawMidTransit = true;
      prevY = y;
    }
    expect(sawMidTransit).toBe(true);
    expect(r.p.floor).toBe(1);
    expect(r.p.stairTransit).toBeNull();
    expect(maxStepY).toBeLessThan(0.15); // Smooth descent, zero 4.2m camera jump
    expect(r.p.z).toBeCloseTo(st.landingZ, 3);
  });

  it("validates down-escalator speed advantage over stairs and up-escalator slowdown", () => {
    const measure = (fromFloor: number, isEsc: boolean) => {
      const r = new Round3D(0, 0, 221);
      r.enemies = [];
      r.p.floor = fromFloor;
      const st = r.level.stairs.find((s) => s.fromFloor === fromFloor && s.isEscalator === isEsc)!;
      r.p.x = st.x;
      r.p.z = st.z;
      let frames = 0;
      while (r.p.floor === fromFloor && frames < 120) {
        tick(r, 1);
        frames++;
      }
      return { frames, boost: r.boost > r.t };
    };
    const upEsc = measure(2, true);     // escalatorDir === 1 (up-escalator: slowest)
    const stairs = measure(2, false);   // regular stairs
    const downEsc = measure(1, true);   // escalatorDir === -1 (down-escalator: fastest + boost)
    expect(downEsc.frames).toBeLessThan(stairs.frames);
    expect(stairs.frames).toBeLessThan(upEsc.frames);
    expect(downEsc.boost).toBe(true);
  });

  it("handles occupied stair landing cleanly and transitions pursuers continuously", () => {
    const r = new Round3D(0, 0, 222);
    const st = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    // Place Guard right on the Tầng 2 landing cell
    const guard = r.enemies[1];
    guard.active = true;
    guard.floor = 1;
    guard.x = st.x;
    guard.z = st.landingZ;
    guard.until = 10;

    r.p.x = st.x;
    r.p.z = st.z;
    tick(r, 60);
    expect(r.p.floor).toBe(1);
    expect(r.p.stairTransit).toBeNull();
    // Nudged sideways off the occupied landing cell
    expect(Math.abs(r.p.x - st.x)).toBeGreaterThanOrEqual(0.9);

    // Pursuer descending via pathfinding enters continuous stairTransit
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = st.x;
    mgr.z = st.z;
    mgr.until = 0;
    mgr.route = [{ floor: 1, x: st.x, z: st.landingZ }];
    tick(r, 5);
    expect(mgr.stairTransit).not.toBeNull();
    tick(r, 65);
    expect(mgr.floor).toBe(1);
    expect(mgr.stairTransit).toBeNull();
  });
});

describe("W14–W16 multi-floor dual routes and landmarks", () => {
  for (const map of [0, 1, 2]) {
    it(`has two navigable routes from VIP 303 to Tầng 3 stairs on map ${map}`, () => {
      const r = new Round3D(0, map, 240 + map);
      const stair = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
      const routeA = findPath3D(r.level, r.level.start, { floor: 2, x: stair.x, z: stair.z }, r.t);
      expect(routeA.length).toBeGreaterThan(5);

      // Lock the central z=9 doorway -> an alternate navigable route must still exist
      const mainDoor = r.level.doors.find((d) => d.floor === 2 && d.z === 9 && d.x === 9)!;
      mainDoor.state = "slammed";
      mainDoor.lockedUntil = r.t + 10;
      const routeB = findPath3D(r.level, r.level.start, { floor: 2, x: stair.x, z: stair.z }, r.t);
      expect(routeB.length).toBeGreaterThan(5);
      expect(routeB.some((n) => n.z === 9 && n.x === 9)).toBe(false);
    });
  }

  it("W15 Tầng 2 has reconnecting bar and service routes and activates Guard immediately on fast arrival", () => {
    const r = new Round3D(0, 0, 250);
    const stFrom3 = r.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    const stTo1 = r.level.stairs.find((s) => s.fromFloor === 1 && !s.isEscalator)!;
    const landing = { floor: 1, x: stFrom3.x, z: stFrom3.landingZ };
    const goal = { floor: 1, x: stTo1.x, z: stTo1.z };

    // Route 1: through the central bar area
    const barPath = findPath3D(r.level, landing, goal, r.t);
    expect(barPath.length).toBeGreaterThan(15);

    // Lock central z=17 doorways -> service corridor route (x=17) still crosses and reconnects!
    for (const d of r.level.doors.filter((dd) => dd.floor === 1 && dd.z === 17 && !dd.isStaff)) {
      d.state = "slammed";
      d.lockedUntil = r.t + 10;
    }
    const servicePath = findPath3D(r.level, landing, goal, r.t);
    expect(servicePath.length).toBeGreaterThan(15);
    expect(servicePath.some((n) => n.z === 17 && n.x === 17)).toBe(true);

    // Fast player arriving on Floor 1 immediately encounters active Guard without waiting for timer
    r.p.x = stFrom3.x;
    r.p.z = stFrom3.z;
    tick(r, 60);
    expect(r.p.floor).toBe(1);
    expect(r.clock).toBeGreaterThan(80);
    expect(r.enemies[1].active).toBe(true);
  });
});

describe("W17 full building matrix (3 heroes × 3 layouts × daily seed)", () => {
  const runToExit = (hero: number, map: number, seed: number, explore = false) => {
    const r = new Round3D(hero, map, seed);
    const floors = new Set<number>([r.p.floor]);
    let explored = false;
    for (let i = 0; i < 60 * 50 && !r.end; i++) {
      floors.add(r.p.floor);
      // Exploratory run detours to collect nearby pickups on Tầng 2 before heading down
      if (explore && !explored && r.p.floor === 1) {
        const item = r.items.find((it) => !it.used && it.floor === 1);
        if (item) {
          const p = findPath3D(r.level, r.p, item, r.t);
          const nxt = p[0] ?? item;
          const d = Math.hypot(nxt.x - r.p.x, nxt.z - r.p.z) || 1;
          r.step(1 / 60, (nxt.x - r.p.x) / d, (nxt.z - r.p.z) / d);
          continue;
        }
        explored = true;
      }
      // Use hero skill once if a pursuer closes in during exploratory runs
      if (explore && r.skillReady) {
        const threat = r.enemies.some(
          (e) => e.active && e.floor === r.p.floor && e.until <= r.t && dist2D(e, r.p) < 2.2,
        );
        if (threat) r.skill();
      }
      const target = r.guide ?? r.level.exit;
      const path = findPath3D(r.level, r.p, target, r.t);
      const next = path[0] ?? target;
      const d = Math.hypot(next.x - r.p.x, next.z - r.p.z) || 1;
      r.step(1 / 60, (next.x - r.p.x) / d, (next.z - r.p.z) / d);
    }
    floors.add(r.p.floor);
    return { end: r.end, t: r.t, floors: [...floors].sort(), melee: r.meleeCount, throws: r.throwCount };
  };

  it("completes all 3 heroes × 3 layouts + daily seed with zero skips or disconnected routes", () => {
    const times: number[] = [];
    for (let hero = 0; hero < 3; hero++) {
      for (let map = 0; map < 3; map++) {
        const res = runToExit(hero, map, 300 + hero * 10 + map, false);
        expect(res.end).toBe("win");
        expect(res.floors).toEqual([0, 1, 2]);
        expect(res.melee).toBe(0);
        expect(res.throws).toBe(0);
        times.push(res.t);
      }
    }
    // Daily seed run
    const daily = dailyChallenge(new Date("2026-12-12T12:00:00Z"));
    const dailyRes = runToExit(0, daily.map, daily.seed, false);
    expect(dailyRes.end).toBe("win");
    expect(dailyRes.floors).toEqual([0, 1, 2]);

    // Exploratory run (collecting Floor 1 pickups before descending)
    const expRes = runToExit(0, 0, 350, true);
    expect(expRes.end).toBe("win");
    expect(expRes.floors).toEqual([0, 1, 2]);
    expect(expRes.t).toBeGreaterThan(Math.min(...times));
    expect(expRes.t).toBeLessThan(65); // Comfortable margin inside 90s clock
  });
});

describe("Indie Mastery Update: Systemic Combos, Hero Passives, 5 Venues, Heat & Ranks", () => {
  it("electrifies active puddles when breaker is hit and zaps pursuers standing in water", () => {
    const r = new Round3D(0, 0, 501);
    r.hazards.push({
      id: "hz_test",
      kind: "puddle",
      floor: 2,
      x: 5,
      z: 14,
      radius: 1.5,
      until: r.t + 6,
    });
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = 5;
    mgr.z = 14;
    mgr.until = 0;

    const brk = r.level.devices.find((d) => d.floor === 2 && d.kind === "breaker")!;
    expect(r.triggerDevice(brk)).toBe(true);
    expect(r.hazards[0].electrified).toBe(true);
    expect(mgr.until).toBeGreaterThan(r.t + 2.2);
    expect(r.systemicCombos).toBeGreaterThanOrEqual(1);
    expect(r.damageLog.some((e) => e.label.includes("Giật điện"))).toBe(true);
  });

  it("creates an iced stair trap when throwing a beer bucket near a stair entry", () => {
    const r = new Round3D(0, 0, 502);
    const st = r.level.stairs.find((s) => s.fromFloor === 2)!;
    const bucket = r.props.find((pr) => pr.floor === 2 && pr.kind === "beer_bucket")!;
    r.p.floor = 2;
    r.p.x = st.x;
    r.p.z = st.z + 2.2;
    r.p.yaw = Math.PI;
    bucket.state = "held";
    r.heldProp = bucket;
    r.throwProp();
    // Direct thrown bucket landing right at stair entry
    bucket.toX = st.x;
    bucket.toZ = st.z + 0.5;
    tick(r, 40);
    const iced = r.hazards.find((h) => h.kind === "puddle" && h.icedStair);
    expect(iced).toBeDefined();
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = iced!.x;
    mgr.z = iced!.z;
    mgr.until = 0;
    tick(r, 2);
    expect(mgr.until).toBeGreaterThan(r.t + 2.0);
    expect(r.systemicCombos).toBeGreaterThanOrEqual(1);
  });

  it("service trolley breaches a slammed door and knocks out pursuers behind it", () => {
    const r = new Round3D(0, 0, 503);
    const door = r.level.doors.find((d) => d.floor === 2 && d.x === 10 && d.z === 16)!;
    door.state = "slammed";
    door.angle = 0;
    door.lockedUntil = r.t + 5;
    const mgr = r.enemies[0];
    mgr.floor = 2;
    mgr.x = 10;
    mgr.z = 15.0;
    mgr.until = 0;
    r.trolleys.push({ id: "tr_breach", floor: 2, x: 10, z: 17.5, vx: 0, vz: -8.5, until: r.t + 2 });
    tick(r, 20);
    expect(door.state).toBe("open");
    expect(door.lockedUntil).toBe(0);
    expect(mgr.until).toBeGreaterThan(r.t + 1.8);
    expect(r.damageLog.some((d) => d.label.includes("tông bung cửa"))).toBe(true);
  });

  it("blind pursuers collide in shisha smoke and DJ booth triggers a Vinahouse Drop", () => {
    const r = new Round3D(0, 0, 504);
    r.hazards.push({ id: "sm_test", kind: "smoke", floor: 1, x: 10, z: 12, radius: 3.5, until: r.t + 6 });
    const e0 = r.enemies[0];
    const e1 = r.enemies[1];
    e0.active = e1.active = true;
    e0.floor = e1.floor = 1;
    e0.x = 10; e0.z = 12; e0.until = 0;
    e1.x = 10.4; e1.z = 12; e1.until = 0;
    tick(r, 2);
    expect(e0.until).toBeGreaterThan(r.t + 1.2);
    expect(e1.until).toBeGreaterThan(r.t + 1.2);

    const dj = r.level.devices.find((d) => d.kind === "dj")!;
    expect(dj).toBeDefined();
    e1.until = 0;
    e1.x = dj.x - 1;
    e1.z = dj.z;
    expect(r.triggerDevice(dj)).toBe(true);
    expect(r.djDropUntil).toBeGreaterThan(r.t + 3);
    expect(e1.until).toBeGreaterThan(r.t + 2.5);
  });

  it("hero passives: Phúc parkour momentum, Gà sonic mic glass-shatter, Bon fake black card bluff", () => {
    // Phúc faster vault recovery + post-vault speed boost
    const phuc = new Round3D(0, 0, 510);
    phuc.enemies = [];
    phuc.p.floor = 2; phuc.p.x = 4; phuc.p.z = 20; phuc.p.yaw = Math.PI;
    expect(phuc.vault()).toBe(true);
    expect(phuc.vaultCd).toBeCloseTo(phuc.t + 0.45, 2);
    expect(phuc.vaultBoostUntil).toBeGreaterThan(phuc.t + 1.0);

    // Gà picking up golden mic shatters nearby VIP glass table
    const ga = new Round3D(1, 0, 511);
    const tbl = ga.level.obstacles.find((o) => o.floor === 2 && o.kind === "table")!;
    const mic = ga.items.find((it) => it.id === 12 && it.floor === 2)!;
    ga.p.floor = 2; ga.p.x = tbl.x + 1; ga.p.z = tbl.z + 1.1;
    mic.x = ga.p.x; mic.z = ga.p.z;
    tick(ga, 1);
    expect(tbl.broken).toBe(true);
    expect(ga.damageLog.some((d) => d.label.includes("Gà hét"))).toBe(true);

    // Bon fake black card bluff stuns pursuer once per floor with zero damage/melee
    const bon = new Round3D(2, 0, 512);
    const mgr = bon.enemies[0];
    bon.p.floor = 2; bon.p.x = 10; bon.p.z = 15;
    mgr.floor = 2; mgr.x = 10; mgr.z = 13.5; mgr.until = 0;
    expect(bon.nearBluffTarget).toBe(mgr);
    bon.interact();
    expect(bon.bluffs).toBe(1);
    expect(mgr.until).toBeGreaterThan(bon.t + 1.4);
    expect(bon.meleeCount).toBe(0);
    expect(bon.damageBill).toBe(0);
    expect(bon.nearBluffTarget).toBeNull(); // Once per floor!
  });

  it("waiter apron tray delivery extends disguise and rewards +300 points with zero damage", () => {
    const r = new Round3D(0, 0, 513);
    r.apron = r.t + 3;
    const tray = r.props.find((pr) => pr.kind === "fruit_tray")!;
    tray.state = "held";
    r.heldProp = tray;
    r.p.floor = 2; r.p.x = 9; r.p.z = 19; // inside VIP 303 zone
    expect(r.canDeliverTray).toBe(true);
    r.interact();
    expect(r.deliveries).toBe(1);
    expect(r.heldProp).toBeNull();
    expect(r.apron).toBeGreaterThan(r.t + 6);
    expect(r.damageBill).toBe(0);
  });

  it("supports all 5 venues (including Quán Hẻm & Đế Vương Penthouse), Heat modifiers, ranks and ghost trace", () => {
    expect(allClubBills).toHaveLength(5);
    const heat = maskToHeat(heatToMask({ drunk: true, oneSlipper: true, blackout: true, radioAlert: true }));
    expect(heat).toEqual({ drunk: true, oneSlipper: true, blackout: true, radioAlert: true });
    expect(heatMultiplier(heat)).toBeCloseTo(2.4, 2);

    // Quán Hẻm (map 3) & Đế Vương Penthouse (map 4, 75s clock) both have valid paths from VIP 303 to EXIT
    for (const m of [3, 4]) {
      const r = new Round3D(0, m, 520 + m);
      expect(r.clock).toBe(m === 4 ? 75 : 90);
      const route = findPath3D(r.level, r.level.start, r.level.exit, 0);
      expect(route.length).toBeGreaterThan(20);
      expect(route.at(-1)?.floor).toBe(0);
    }

    // Heat blackout & oneSlipper take effect immediately
    const hard = new Round3D(0, 4, 525, { oneSlipper: true, blackout: true });
    expect(hard.isBlackout).toBe(true);
    expect(hard.rescued).toBe(true);
    expect(hard.missingShoe).toBe(true);
    tick(hard, 60);
    expect(hard.ghostTrace.length).toBeGreaterThanOrEqual(4);

    // Ghost S+ vs Chaos King S+ ranks
    hard.end = "win";
    hard.t = 22;
    const ghostRank = hard.computeRunRank();
    expect(ghostRank.grade).toBe("S+");
    expect(ghostRank.ghostRun).toBe(true);

    hard.damageBill = 25_000_000;
    hard.meleeCount = 3;
    hard.systemicCombos = 2;
    const chaosRank = hard.computeRunRank();
    expect(chaosRank.grade).toBe("S+");
    expect(chaosRank.chaosKing).toBe(true);
  });
});
