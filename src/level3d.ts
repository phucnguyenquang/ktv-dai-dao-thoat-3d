// Metric blockout shared by collision, rendering and the receipt stand.
export const VIP_ROOM = {
  left: 9,
  right: 18,
  doorX: 13.5,
  doorZ: 19,
  ceiling: 3.8,
  billX: 11,
  billZ: 21,
  tableHeight: 0.62,
} as const;

export const GRID_W = 28;
export const GRID_D = 28;
// S-curve stairwell geometry: F2 descends North (z=5 -> 2), F1 descends South (z=22 -> 25).
export const STAIR_ROW_SHIFT = 3;
export const FLOOR_HEIGHT = 4.6;
export const FLOORS = 3; // 2 = Tầng 3 (VIP), 1 = Tầng 2 (Karaoke & Bar), 0 = Tầng 1 (Sảnh & EXIT)
export const VENUE_COUNT = 5; // 0: Kim Cương, 1: Thiên Đường, 2: Hoàng Gia, 3: Quán Hẻm, 4: Đế Vương Penthouse

export type ObstacleKind = "wall" | "sofa" | "table" | "bar" | "rope" | "pillar";
export type EnvDeviceKind = "breaker" | "speaker" | "dj" | "disco" | "wine_rack";

export interface RoomZone {
  id: string;
  floor: number;
  name: string;
  kind: "vip_303" | "vip_singing" | "pantry" | "dj_booth" | "bar" | "service" | "lobby";
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface Obstacle3D {
  id: string;
  floor: number;
  x: number;
  z: number;
  w: number;
  d: number;
  height: number;
  kind: ObstacleKind;
  vaultable: boolean;
  broken?: boolean;
}

export interface EnvDevice3D {
  id: string;
  floor: number;
  x: number;
  z: number;
  kind: EnvDeviceKind;
  used: boolean;
}

export interface Door3D {
  id: string;
  floor: number;
  x: number; // center x (e.g., 13.5 for a 2m double door spanning cells 13 & 14)
  z: number;
  width: number; // 2 for wide FPS double-doors, 1 for single doors
  axis: "x" | "z"; // wall orientation the door sits inside
  angle: number; // 0 = closed, ~1.5 rad = open
  state: "open" | "closed" | "slammed";
  lockedUntil: number;
  isStaff: boolean;
}

export interface StairLink {
  id: string;
  fromFloor: number;
  toFloor: number;
  x: number;
  z: number; // entry on fromFloor
  landingZ: number; // aligned real-space landing on toFloor
  isEscalator: boolean;
  escalatorDir: 1 | -1; // -1 = goes down (helps player), 1 = goes up (slows descending player)
}

export interface Level3D {
  map: number;
  obstacles: Obstacle3D[];
  doors: Door3D[];
  stairs: StairLink[];
  devices: EnvDevice3D[];
  zones: RoomZone[];
  /** Quick lookup: key = cellKey(floor, x, z) -> obstacle */
  cells: Map<string, Obstacle3D>;
  doorCells: Map<string, Door3D>;
  start: { floor: number; x: number; z: number };
  exit: { floor: number; x: number; z: number };
}

export const cellKey = (floor: number, x: number, z: number) =>
  `${floor}:${Math.round(x)}:${Math.round(z)}`;

/**
 * Generates an FPS-scaled 3-floor KTV building layout (28x28m, 3.8m ceiling, 3-4m corridors, 2m double doors).
 * S-Curve real-space stair flow:
 * - Floor 2 (Tầng 3 VIP): South (z=24.5) -> North stairs (z=5 -> 2)
 * - Floor 1 (Tầng 2 Bar & DJ): North landing (z=2) -> Cross Central Bar -> South stairs (z=22 -> 25)
 * - Floor 0 (Tầng 1 Grand Lobby): South landing (z=25) -> Cross Red Carpet Atrium -> North glass EXIT (z=1)
 */
export function buildLevel3D(map: number): Level3D {
  const m = ((map % VENUE_COUNT) + VENUE_COUNT) % VENUE_COUNT;
  const obstacles: Obstacle3D[] = [];
  const doors: Door3D[] = [];
  const cells = new Map<string, Obstacle3D>();
  const doorCells = new Map<string, Door3D>();
  let obsIdx = 0;

  const addObs = (
    floor: number,
    x: number,
    z: number,
    w: number,
    d: number,
    height: number,
    kind: ObstacleKind,
    vaultable = false,
  ) => {
    const o: Obstacle3D = {
      id: `o${obsIdx++}`,
      floor,
      x,
      z,
      w,
      d,
      height,
      kind,
      vaultable,
    };
    obstacles.push(o);
    for (let ix = x; ix < x + w; ix++) {
      for (let iz = z; iz < z + d; iz++) {
        cells.set(cellKey(floor, ix, iz), o);
      }
    }
  };

  /** Add a 2m-wide FPS double door spanning cells [x0, x0 + width - 1] at row z */
  const addDoor = (
    floor: number,
    x0: number,
    z: number,
    width = 2,
    axis: "x" | "z" = "x",
    isStaff = false,
  ) => {
    const door: Door3D = {
      id: `d_${floor}_${x0}_${z}`,
      floor,
      x: x0 + (width - 1) / 2,
      z,
      width,
      axis,
      angle: 1.48,
      state: "open",
      lockedUntil: 0,
      isStaff,
    };
    doors.push(door);
    for (let i = 0; i < width; i++) {
      const cx = axis === "x" ? x0 + i : x0;
      const cz = axis === "z" ? z + i : z;
      const k = cellKey(floor, cx, cz);
      cells.delete(k);
      doorCells.set(k, door);
    }
  };

  // Perimeter walls for all 3 floors (height 3.8m)
  for (let f = 0; f < FLOORS; f++) {
    for (let x = 0; x < GRID_W; x++) {
      addObs(f, x, 0, 1, 1, VIP_ROOM.ceiling, "wall");
      addObs(f, x, GRID_D - 1, 1, 1, VIP_ROOM.ceiling, "wall");
    }
    for (let z = 1; z < GRID_D - 1; z++) {
      addObs(f, 0, z, 1, 1, VIP_ROOM.ceiling, "wall");
      addObs(f, GRID_W - 1, z, 1, 1, VIP_ROOM.ceiling, "wall");
    }
  }

  // Open the 4m-wide grand EXIT doorway on Floor 0 (North center, z=0, x=12..15)
  for (const ex of [12, 13, 14, 15]) {
    const k = cellKey(0, ex, 0);
    const wall = cells.get(k);
    if (wall) {
      cells.delete(k);
      const idx = obstacles.indexOf(wall);
      if (idx >= 0) obstacles.splice(idx, 1);
    }
  }

  // Helper to build a horizontal divider wall with 2m-wide FPS double doorways
  const buildDivider = (
    floor: number,
    z: number,
    doorStarts: number[],
    staffStart?: number,
  ) => {
    const openings = new Set<number>();
    for (const ds of doorStarts) {
      openings.add(ds);
      openings.add(ds + 1);
    }
    if (staffStart !== undefined) {
      openings.add(staffStart);
      openings.add(staffStart + 1);
    }
    for (let x = 1; x < GRID_W - 1; x++) {
      if (openings.has(x)) continue;
      addObs(floor, x, z, 1, 1, VIP_ROOM.ceiling, "wall");
    }
    for (const ds of doorStarts) addDoor(floor, ds, z, 2, "x", false);
    if (staffStart !== undefined) addDoor(floor, staffStart, z, 2, "x", true);
  };

  // =========================================================================
  // FLOOR 2 (Tầng 3: Khu Phòng VIP & Đại Lộ Neon — South -> North)
  // =========================================================================
  const vip = VIP_ROOM;
  const f2Vip301Door = m === 1 || m === 4 ? 3 : 4;
  const f2MidRightDoor = [21, 22, 20, 21, 22][m];
  // South VIP suites divider (z = 19): VIP 301 (left), VIP 303 (center x=13..14), Pantry/Staff (right x=22..23)
  buildDivider(2, vip.doorZ, [f2Vip301Door, 13], 22);
  // Vertical suite partitions separating VIP 301 | VIP 303 | Pantry
  for (const x of [vip.left, vip.right]) {
    for (let z = vip.doorZ + 1; z < GRID_D - 1; z++) {
      addObs(2, x, z, 1, 1, vip.ceiling, "wall");
    }
  }
  // Mid-floor tactical divider (z = 11): 3 wide 2m doors across 3 FPS lanes
  buildDivider(2, 11, [13, f2MidRightDoor], 4);

  // VIP 303 furniture (start at 13.5, 24.5; center aisle x=13..14 stays wide open)
  addObs(2, vip.billX, vip.billZ, 2, 1, vip.tableHeight, "table", true); // Bill glass table (11..12, 21)
  addObs(2, 15, 21, 2, 1, 0.78, "sofa", true); // Vaultable VIP booth (15..16, 21)
  // VIP 301 Singing Room furniture
  addObs(2, 3, 23, 3, 1, 0.78, "sofa", true);
  addObs(2, 3, 21, 2, 1, 0.62, "table", true);
  // Pantry furniture
  addObs(2, 20, 23, 2, 1, 0.62, "table", true);
  // Wide 4m South Neon Boulevard (z=12..18) cover islands
  addObs(2, 8, 15, 3, 1, 0.62, "table", true);
  addObs(2, 17, 15, 3, 1, 0.78, "sofa", true);
  // North VIP Lounge (z=6..10) cover islands & pillars (clear of x=4..6 and x=21..23 stairways)
  addObs(2, 10, 8, 3, 1, 0.62, "table", true);
  addObs(2, 15, 8, 3, 1, 0.78, "sofa", true);
  addObs(2, 9, 5, 1, 1, vip.ceiling, "pillar", false);
  addObs(2, 18, 5, 1, 1, vip.ceiling, "pillar", false);

  if (m === 3) {
    // Quán Hẻm: cozy extra beer tables along flank lanes
    addObs(2, 2, 15, 2, 1, 0.62, "table", true);
    addObs(2, 23, 15, 2, 1, 0.78, "sofa", true);
  } else if (m === 4) {
    // Đế Vương Penthouse: champagne glass tables & extra marble pillars
    addObs(2, 12, 14, 3, 1, 0.62, "table", true);
    addObs(2, 13, 5, 1, 1, vip.ceiling, "pillar", false);
  }

  // =========================================================================
  // FLOOR 1 (Tầng 2: Đấu Trường Quầy Bar & Quầy DJ — North -> South)
  // =========================================================================
  // North foyer divider (z = 7): separates F2->F1 landings (z=2) from open Bar Arena
  buildDivider(1, 7, [m === 3 ? 5 : 6, 13], 21);
  // South stair foyer divider (z = 20): separates Bar Arena from F1->F0 stairs (z=22)
  buildDivider(1, 20, [13, m === 4 ? 20 : 21], 5);

  // Open FPS Arena centerpiece: Grand Central Bar Island (x=11..16, z=13..14)
  addObs(1, 11, 13, 6, 2, 1.35, "bar", false);
  // Surrounding FPS cover ring (vaultable tables & booths + 4 marble pillars)
  addObs(1, 4, 11, 3, 1, 0.78, "sofa", true);
  addObs(1, 4, 16, 3, 1, 0.62, "table", true);
  addObs(1, 21, 11, 3, 1, 0.78, "sofa", true);
  addObs(1, 21, 16, 3, 1, 0.62, "table", true);
  addObs(1, 12, 10, 4, 1, 0.62, "table", true);
  addObs(1, 12, 17, 4, 1, 0.62, "table", true);
  addObs(1, 8, 10, 1, 1, vip.ceiling, "pillar", false);
  addObs(1, 19, 10, 1, 1, vip.ceiling, "pillar", false);
  addObs(1, 8, 17, 1, 1, vip.ceiling, "pillar", false);
  addObs(1, 19, 17, 1, 1, vip.ceiling, "pillar", false);
  // Partial service partition on East side (x = 24, z = 12..15) leaving wide flank entries
  for (let z = 12; z <= 15; z++) addObs(1, 24, z, 1, 1, vip.ceiling, "wall");

  if (m === 3) {
    addObs(1, 3, 13, 2, 1, 0.62, "table", true);
  } else if (m === 4) {
    addObs(1, 7, 13, 2, 1, 0.62, "table", true);
    addObs(1, 19, 13, 2, 1, 0.62, "table", true);
  }

  // =========================================================================
  // FLOOR 0 (Tầng 1: Đại Sảnh Lễ Tân & Cửa Kính EXIT — South -> North)
  // =========================================================================
  // South landing divider (z = 20): separates F1->F0 landings (z=25) from Grand Atrium Lobby
  buildDivider(0, 20, [m === 4 ? 5 : 6, 13], 21);

  // Twin rows of grand marble columns flanking the 4m red carpet (x=8 & x=19)
  for (const pz of [16, 11, 6]) {
    addObs(0, 8, pz, 1, 1, vip.ceiling, "pillar", false);
    addObs(0, 19, pz, 1, 1, vip.ceiling, "pillar", false);
  }
  // Vaultable velvet stanchion ropes across lobby lanes
  addObs(0, 11, 14, 6, 1, 0.82, "rope", true);
  addObs(0, 3, 13, 4, 1, 0.82, "rope", true);
  addObs(0, 21, 13, 4, 1, 0.82, "rope", true);
  addObs(0, 11, 8, 6, 1, 0.82, "rope", true);
  // West waiting lounge
  addObs(0, 3, 7, 3, 1, 0.78, "sofa", true);
  addObs(0, 3, 4, 2, 1, 0.62, "table", true);
  // East grand Reception Desk fortress (x=21..25, z=4..5)
  addObs(0, 21, 4, 5, 2, 1.25, "bar", false);
  if (m === 4) {
    addObs(0, 12, 4, 4, 1, 0.82, "rope", true);
  }

  // Rebuild obstacles array without any wall overwritten by doors
  const cleanObstacles = obstacles.filter((o) => {
    if (o.kind !== "wall") return true;
    return cells.get(cellKey(o.floor, o.x, o.z)) === o;
  });

  // =========================================================================
  // REAL-SPACE S-CURVE STAIRS & ESCALATORS (Zero Wall Clipping!)
  // =========================================================================
  // Floor 2 -> Floor 1 at North end: enter z=5, descend 3m North to landing z=2
  const stairX2 = m === 1 || m === 4 ? 22 : 5;
  const escX2 = m === 1 || m === 4 ? 5 : 22;
  // Floor 1 -> Floor 0 at South end: enter z=22, descend 3m South to landing z=25
  const stairX1 = m === 2 || m === 3 ? 5 : 22;
  const escX1 = m === 2 || m === 3 ? 22 : 5;

  const stairs: StairLink[] = [
    {
      id: "st_2_1_a",
      fromFloor: 2,
      toFloor: 1,
      x: stairX2,
      z: 5,
      landingZ: 2,
      isEscalator: false,
      escalatorDir: -1,
    },
    {
      id: "st_2_1_b",
      fromFloor: 2,
      toFloor: 1,
      x: escX2,
      z: 5,
      landingZ: 2,
      isEscalator: true,
      escalatorDir: 1, // Up-escalator (slower descent)
    },
    {
      id: "st_1_0_a",
      fromFloor: 1,
      toFloor: 0,
      x: stairX1,
      z: 22,
      landingZ: 25,
      isEscalator: false,
      escalatorDir: -1,
    },
    {
      id: "st_1_0_b",
      fromFloor: 1,
      toFloor: 0,
      x: escX1,
      z: 22,
      landingZ: 25,
      isEscalator: true,
      escalatorDir: -1, // Down-escalator (speed boost!)
    },
  ];

  // Validate every stair endpoint is strictly walkable
  for (const st of stairs) {
    if (
      cells.has(cellKey(st.fromFloor, st.x, st.z)) ||
      cells.has(cellKey(st.toFloor, st.x, st.landingZ))
    ) {
      throw new Error(`Blocked stair endpoint: ${st.id}`);
    }
  }

  // Interactive environment devices (Breakers, Speakers, DJ Booth, Overhead Disco Balls, Bar Wine Rack)
  const devices: EnvDevice3D[] = [
    { id: "brk_2", floor: 2, x: 1, z: 16, kind: "breaker", used: false },
    { id: "spk_2", floor: 2, x: 26, z: 16, kind: "speaker", used: false },
    { id: "disco_2", floor: 2, x: 13.5, z: 16, kind: "disco", used: false },
    { id: "brk_1", floor: 1, x: 1, z: 14, kind: "breaker", used: false },
    { id: "spk_1", floor: 1, x: 26, z: 14, kind: "speaker", used: false },
    { id: "dj_1", floor: 1, x: 18, z: 13.5, kind: "dj", used: false },
    { id: "disco_1", floor: 1, x: 13.5, z: 11, kind: "disco", used: false },
    { id: "rack_1", floor: 1, x: 10, z: 13.5, kind: "wine_rack", used: false },
    { id: "brk_0", floor: 0, x: 1, z: 14, kind: "breaker", used: false },
    { id: "spk_0", floor: 0, x: 26, z: 14, kind: "speaker", used: false },
  ];

  const zones: RoomZone[] = [
    { id: "z_vip303", floor: 2, name: "VIP 303", kind: "vip_303", x: 10, z: 20, w: 8, d: 7 },
    { id: "z_vip301", floor: 2, name: "VIP 301 Đang Hát", kind: "vip_singing", x: 1, z: 20, w: 8, d: 7 },
    { id: "z_pantry", floor: 2, name: "Kho Đá & Xe Đẩy", kind: "pantry", x: 19, z: 20, w: 8, d: 7 },
    { id: "z_bar", floor: 1, name: "Bar Trung Tâm", kind: "bar", x: 8, z: 9, w: 12, d: 10 },
    { id: "z_dj", floor: 1, name: "Quầy DJ Vinahouse", kind: "dj_booth", x: 17, z: 12, w: 3, d: 4 },
    { id: "z_svc", floor: 1, name: "Lối Nhân Viên", kind: "service", x: 24, z: 8, w: 3, d: 12 },
    { id: "z_lobby", floor: 0, name: "Đại Sảnh Lễ Tân", kind: "lobby", x: 3, z: 1, w: 22, d: 19 },
  ];

  return {
    map: m,
    obstacles: cleanObstacles,
    doors,
    stairs,
    devices,
    zones,
    cells,
    doorCells,
    start: { floor: 2, x: 13.5, z: 24.5 },
    exit: { floor: 0, x: 13.5, z: 1.2 },
  };
}
