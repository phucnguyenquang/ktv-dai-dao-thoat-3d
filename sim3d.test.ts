import { describe, expect, it } from "vitest";
import { Round3D, clubBills, dailyChallenge } from "./src/sim3d";
import { findPath3D, hasLineOfSight3D, dist2D } from "./src/nav3d";

const tick = (r: Round3D, frames: number, ix = 0, iz = 0) => {
  for (let i = 0; i < frames; i++) r.step(1 / 60, ix, iz);
};

describe("KTV 3D Simulation", () => {
  for (let map = 0; map < 3; map++) {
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
    const st2 = r.level.stairs.find((s) => s.fromFloor === 2)!;
    r.p.floor = 2;
    r.p.x = st2.x;
    r.p.z = st2.z;
    tick(r, 2);
    expect(r.p.floor).toBe(1);

    r.stairCooldown = 0;
    const st1 = r.level.stairs.find((s) => s.fromFloor === 1)!;
    r.p.x = st1.x;
    r.p.z = st1.z;
    tick(r, 2);
    expect(r.p.floor).toBe(0);

    // Reaching EXIT on Floor 0 wins
    r.p.x = r.level.exit.x;
    r.p.z = r.level.exit.z;
    expect(dist2D(r.p, r.level.exit)).toBeLessThan(1.2);
    tick(r, 1);
    expect(r.end).toBe("win");
    expect(r.points).toBeGreaterThan(1000);
  });
});
