// Metric blockout shared by collision, rendering and the receipt stand.
export const VIP_ROOM = {
  left: 6, right: 14, doorX: 10, doorZ: 16, ceiling: 3,
  billX: 8, billZ: 19, tableHeight: 0.62,
} as const;
export const GRID_W = 20;
export const GRID_D = 24;
// Each descent moves to the far end of the next floor at the same x.
const STAIR_ENTRY_Z = 3;
const STAIR_LANDING_Z = GRID_D - 3;
export const STAIR_ROW_SHIFT = STAIR_LANDING_Z - STAIR_ENTRY_Z;
export const FLOOR_HEIGHT = 4.2;
export const FLOORS = 3; // 2 = Tầng 3 (VIP), 1 = Tầng 2 (Karaoke & Bar), 0 = Tầng 1 (Sảnh & EXIT)
export const VENUE_COUNT = 5; // 0: Kim Cương, 1: Thiên Đường, 2: Hoàng Gia, 3: Quán Hẻm, 4: Đế Vương Penthouse

export type ObstacleKind = "wall" | "sofa" | "table" | "bar" | "rope" | "pillar";
export type EnvDeviceKind = "breaker" | "speaker" | "dj";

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
  x: number;
  z: number;
  axis: "x" | "z"; // wall orientation the door sits inside
  angle: number; // 0 = closed, ~1.55 rad = open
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
  landingZ: number; // same x on toFloor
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
  /** Quick lookup: key = cellKey(floor, x, z) -> obstacle kind */
  cells: Map<string, Obstacle3D>;
  doorCells: Map<string, Door3D>;
  start: { floor: number; x: number; z: number };
  exit: { floor: number; x: number; z: number };
}

export const cellKey = (floor: number, x: number, z: number) =>
  `${floor}:${Math.round(x)}:${Math.round(z)}`;

/**
 * Generates a realistic 3-floor KTV building layout (1 cell = 1 meter).
 * Floor 2 (Tầng 3 VIP) -> Stairs/Escalator -> Floor 1 (Tầng 2 Karaoke & Bar) -> Stairs/Escalator -> Floor 0 (Tầng 1 Sảnh & EXIT).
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

  const addDoor = (
    floor: number,
    x: number,
    z: number,
    axis: "x" | "z",
    isStaff = false,
  ) => {
    const k = cellKey(floor, x, z);
    // Clear any wall cell at door position
    cells.delete(k);
    const door: Door3D = {
      id: `d_${floor}_${x}_${z}`,
      floor,
      x,
      z,
      axis,
      angle: 1.45,
      state: "open",
      lockedUntil: 0,
      isStaff,
    };
    doors.push(door);
    doorCells.set(k, door);
  };

  // Perimeter walls for all 3 floors
  for (let f = 0; f < FLOORS; f++) {
    for (let x = 0; x < GRID_W; x++) {
      addObs(f, x, 0, 1, 1, 3.2, "wall");
      addObs(f, x, GRID_D - 1, 1, 1, 3.2, "wall");
    }
    for (let z = 1; z < GRID_D - 1; z++) {
      addObs(f, 0, z, 1, 1, 3.2, "wall");
      addObs(f, GRID_W - 1, z, 1, 1, 3.2, "wall");
    }
  }

  // Open the grand EXIT doorway on Floor 0 (top center, z=0, x=9..10)
  for (const ex of [9, 10]) {
    const k = cellKey(0, ex, 0);
    const wall = cells.get(k);
    if (wall) {
      cells.delete(k);
      const idx = obstacles.indexOf(wall);
      if (idx >= 0) obstacles.splice(idx, 1);
    }
  }

  // Helper to build a horizontal divider wall with open doorways
  const buildDivider = (
    floor: number,
    z: number,
    doorXs: number[],
    staffX?: number,
  ) => {
    for (let x = 1; x < GRID_W - 1; x++) {
      if (doorXs.includes(x) || x === staffX) continue;
      addObs(floor, x, z, 1, 1, 3.0, "wall");
    }
    for (const dx of doorXs) addDoor(floor, dx, z, "x", false);
    if (staffX !== undefined) addDoor(floor, staffX, z, "x", true);
  };

  // --- FLOOR 2 (Tầng 3: VIP Suites) ---
  const vip = VIP_ROOM;
  const f2DoorB = [15, 4, 15, 13, 5][m];
  buildDivider(2, vip.doorZ, [m === 1 || m === 4 ? 3 : 5, vip.doorX], 17);
  for (const x of [vip.left, vip.right]) {
    for (let z = vip.doorZ + 1; z < GRID_D - 1; z++)
      addObs(2, x, z, 1, 1, vip.ceiling, "wall");
  }
  // Two clear rows form the corridor. Leave a central opening and side routes.
  for (let x = 5; x <= 15; x++) {
    if (x !== 9 && x !== 10) addObs(2, x, 13, 1, 1, vip.ceiling, "wall");
  }
  buildDivider(2, 9, [f2DoorB, 9], 3);
  // Vaultable luxury VIP sofas & low glass tables
  addObs(2, 3, 19, 3, 1, 0.78, "sofa", true);
  addObs(2, 11, 19, 3, 1, 0.78, "sofa", true);

  addObs(2, 12, 12, 3, 1, 0.78, "sofa", true);
  addObs(2, 5, 6, 3, 1, 0.62, "table", true);
  addObs(2, 6, 11, 3, 1, 0.62, "table", true);
  addObs(2, vip.billX, vip.billZ, 2, 1, vip.tableHeight, "table", true);
  addObs(2, 14, 6, 2, 1, 0.78, "sofa", true);
  // Venue-specific modular room additions (Quán Hẻm & Đế Vương Penthouse)
  if (m === 3) {
    // Quán Hẻm: extra cozy beer table in VIP 301 & tight alley sofa near stairs
    addObs(2, 2, 11, 2, 1, 0.62, "table", true);
    addObs(2, 16, 11, 2, 1, 0.78, "sofa", true);
  } else if (m === 4) {
    // Đế Vương Penthouse: twin champagne glass tables & marble columns
    addObs(2, 15, 19, 2, 1, 0.62, "table", true);
    addObs(2, 10, 6, 2, 1, 0.62, "table", true);
    addObs(2, 12, 5, 1, 1, 3.0, "pillar", false);
  }

  // --- FLOOR 1 (Tầng 2: Karaoke & Central Bar) ---
  buildDivider(1, 17, m === 3 ? [5, 12] : [6, 13], 17);
  buildDivider(1, 10, m === 4 ? [5, 14] : [4, 15], 2);
  // Central neon bar island (non-vaultable tall bar counter + vaultable booths)
  addObs(1, 8, 13, 4, 2, 1.35, "bar", false);
  addObs(1, 3, 14, 2, 1, 0.78, "sofa", true);
  addObs(1, 15, 14, 2, 1, 0.78, "sofa", true);
  addObs(1, 7, 7, 3, 1, 0.62, "table", true);
  addObs(1, 12, 7, 2, 1, 0.78, "sofa", true);
  addObs(1, 10, 4, 1, 1, 3.0, "pillar", false);
  if (m === 3) {
    addObs(1, 4, 11, 2, 1, 0.62, "table", true);
  } else if (m === 4) {
    addObs(1, 13, 11, 2, 1, 0.62, "table", true);
    addObs(1, 6, 5, 1, 1, 3.0, "pillar", false);
  }

  // --- FLOOR 0 (Tầng 1: Sảnh Lễ Tân & Glass EXIT) ---
  buildDivider(0, 15, m === 4 ? [5, 14] : [6, 13], 17);
  // Grand marble pillars + reception desk + vaultable red velvet ropes
  addObs(0, 5, 10, 1, 1, 3.2, "pillar", false);
  addObs(0, 14, 10, 1, 1, 3.2, "pillar", false);
  addObs(0, 8, 9, 4, 1, 0.82, "rope", true);
  addObs(0, 3, 6, 3, 1, 0.82, "rope", true);
  addObs(0, 14, 6, 3, 1, 0.82, "rope", true);
  addObs(0, 13, 3, 4, 2, 1.25, "bar", false); // Reception desk
  if (m === 4) {
    addObs(0, 8, 5, 3, 1, 0.82, "rope", true);
  }

  // Rebuild obstacles array without any wall overwritten by doors
  const cleanObstacles = obstacles.filter((o) => {
    if (o.kind !== "wall") return true;
    return cells.get(cellKey(o.floor, o.x, o.z)) === o;
  });

  // Stairs & Escalators linking Floor 2 -> Floor 1 and Floor 1 -> Floor 0
  const stairX2 = m === 1 || m === 4 ? 16 : 3;
  const escX2 = m === 1 || m === 4 ? 4 : 16;
  const stairX1 = m === 2 || m === 3 ? 3 : 16;
  const escX1 = m === 2 || m === 3 ? 16 : 3;

  const stairs: StairLink[] = [
    {
      id: "st_2_1_a",
      fromFloor: 2,
      toFloor: 1,
      x: stairX2,
      z: STAIR_ENTRY_Z,
      landingZ: STAIR_LANDING_Z,
      isEscalator: false,
      escalatorDir: -1,
    },
    {
      id: "st_2_1_b",
      fromFloor: 2,
      toFloor: 1,
      x: escX2,
      z: STAIR_ENTRY_Z,
      landingZ: STAIR_LANDING_Z,
      isEscalator: true,
      escalatorDir: 1, // Up-escalator: descending slows you unless you take the stairs!
    },
    {
      id: "st_1_0_a",
      fromFloor: 1,
      toFloor: 0,
      x: stairX1,
      z: STAIR_ENTRY_Z,
      landingZ: STAIR_LANDING_Z,
      isEscalator: false,
      escalatorDir: -1,
    },
    {
      id: "st_1_0_b",
      fromFloor: 1,
      toFloor: 0,
      x: escX1,
      z: STAIR_ENTRY_Z,
      landingZ: STAIR_LANDING_Z,
      isEscalator: true,
      escalatorDir: -1, // Down-escalator: speeds you up!
    },
  ];

  // Reject blocked links instead of punching invisible holes in collision geometry.
  for (const st of stairs) {
    if (cells.has(cellKey(st.fromFloor, st.x, st.z)) ||
        cells.has(cellKey(st.toFloor, st.x, st.landingZ))) {
      throw new Error(`Blocked stair endpoint: ${st.id}`);
    }
  }

  const devices: EnvDevice3D[] = [
    { id: "brk_2", floor: 2, x: 1, z: 14, kind: "breaker", used: false },
    { id: "spk_2", floor: 2, x: 18, z: 12, kind: "speaker", used: false },
    { id: "brk_1", floor: 1, x: 1, z: 12, kind: "breaker", used: false },
    { id: "spk_1", floor: 1, x: 18, z: 12, kind: "speaker", used: false },
    { id: "dj_1", floor: 1, x: 13, z: 13, kind: "dj", used: false },
    { id: "brk_0", floor: 0, x: 1, z: 11, kind: "breaker", used: false },
    { id: "spk_0", floor: 0, x: 18, z: 11, kind: "speaker", used: false },
  ];

  const zones: RoomZone[] = [
    { id: "z_vip303", floor: 2, name: "VIP 303", kind: "vip_303", x: 7, z: 17, w: 7, d: 6 },
    { id: "z_vip301", floor: 2, name: "VIP 301 Đang Hát", kind: "vip_singing", x: 1, z: 17, w: 5, d: 6 },
    { id: "z_pantry", floor: 2, name: "Kho Đá & Xe Đẩy", kind: "pantry", x: 15, z: 17, w: 4, d: 6 },
    { id: "z_bar", floor: 1, name: "Bar Trung Tâm", kind: "bar", x: 5, z: 11, w: 10, d: 6 },
    { id: "z_dj", floor: 1, name: "Quầy DJ Vinahouse", kind: "dj_booth", x: 12, z: 12, w: 3, d: 3 },
    { id: "z_svc", floor: 1, name: "Lối Nhân Viên", kind: "service", x: 16, z: 11, w: 3, d: 7 },
    { id: "z_lobby", floor: 0, name: "Sảnh Lễ Tân", kind: "lobby", x: 3, z: 1, w: 14, d: 13 },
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
    start: { floor: 2, x: 10, z: 21 },
    exit: { floor: 0, x: 9.5, z: 1 },
  };
}
