export const GRID_W = 20;
export const GRID_D = 24;
export const FLOOR_HEIGHT = 4.2;
export const FLOORS = 3; // 2 = Tầng 3 (VIP), 1 = Tầng 2 (Karaoke & Bar), 0 = Tầng 1 (Sảnh & EXIT)

export type ObstacleKind = "wall" | "sofa" | "table" | "bar" | "rope" | "pillar";
export type EnvDeviceKind = "breaker" | "speaker";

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
  z: number; // entry cell on fromFloor (descending goes z -> z - length)
  length: number; // cells along -z
  isEscalator: boolean;
  escalatorDir: 1 | -1; // -1 = goes down (helps player), 1 = goes up (slows descending player)
}

export interface Level3D {
  map: number;
  obstacles: Obstacle3D[];
  doors: Door3D[];
  stairs: StairLink[];
  devices: EnvDevice3D[];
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
  const m = ((map % 3) + 3) % 3;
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
  const f2DoorA = [5, 14][m % 2];
  const f2DoorB = [15, 4][m % 2];
  buildDivider(2, 16, [f2DoorA, 10], 17);
  buildDivider(2, 9, [f2DoorB, 9], 3);
  // Vaultable luxury VIP sofas & low glass tables
  addObs(2, 3, 19, 3, 1, 0.78, "sofa", true);
  addObs(2, 13, 19, 3, 1, 0.78, "sofa", true);
  addObs(2, 7, 13, 3, 1, 0.62, "table", true);
  addObs(2, 12, 12, 3, 1, 0.78, "sofa", true);
  addObs(2, 5, 6, 3, 1, 0.62, "table", true);
  addObs(2, 14, 6, 2, 1, 0.78, "sofa", true);

  // --- FLOOR 1 (Tầng 2: Karaoke & Central Bar) ---
  buildDivider(1, 17, [6, 13], 17);
  buildDivider(1, 10, [4, 15], 2);
  // Central neon bar island (non-vaultable tall bar counter + vaultable booths)
  addObs(1, 8, 13, 4, 2, 1.35, "bar", false);
  addObs(1, 3, 14, 2, 1, 0.78, "sofa", true);
  addObs(1, 15, 14, 2, 1, 0.78, "sofa", true);
  addObs(1, 7, 7, 3, 1, 0.62, "table", true);
  addObs(1, 12, 7, 2, 1, 0.78, "sofa", true);
  addObs(1, 10, 4, 1, 1, 3.0, "pillar", false);

  // --- FLOOR 0 (Tầng 1: Sảnh Lễ Tân & Glass EXIT) ---
  buildDivider(0, 15, [6, 13], 17);
  // Grand marble pillars + reception desk + vaultable red velvet ropes
  addObs(0, 5, 10, 1, 1, 3.2, "pillar", false);
  addObs(0, 14, 10, 1, 1, 3.2, "pillar", false);
  addObs(0, 8, 9, 4, 1, 0.82, "rope", true);
  addObs(0, 3, 6, 3, 1, 0.82, "rope", true);
  addObs(0, 14, 6, 3, 1, 0.82, "rope", true);
  addObs(0, 13, 3, 4, 2, 1.25, "bar", false); // Reception desk

  // Rebuild obstacles array without any wall overwritten by doors
  const cleanObstacles = obstacles.filter((o) => {
    if (o.kind !== "wall") return true;
    return cells.get(cellKey(o.floor, o.x, o.z)) === o;
  });

  // Stairs & Escalators linking Floor 2 -> Floor 1 and Floor 1 -> Floor 0
  const stairX2 = m === 1 ? 16 : 3;
  const escX2 = m === 1 ? 4 : 16;
  const stairX1 = m === 2 ? 3 : 16;
  const escX1 = m === 2 ? 16 : 3;

  const stairs: StairLink[] = [
    {
      id: "st_2_1_a",
      fromFloor: 2,
      toFloor: 1,
      x: stairX2,
      z: 3,
      length: 2,
      isEscalator: false,
      escalatorDir: -1,
    },
    {
      id: "st_2_1_b",
      fromFloor: 2,
      toFloor: 1,
      x: escX2,
      z: 3,
      length: 2,
      isEscalator: true,
      escalatorDir: 1, // Up-escalator: descending slows you unless you take the stairs!
    },
    {
      id: "st_1_0_a",
      fromFloor: 1,
      toFloor: 0,
      x: stairX1,
      z: 3,
      length: 2,
      isEscalator: false,
      escalatorDir: -1,
    },
    {
      id: "st_1_0_b",
      fromFloor: 1,
      toFloor: 0,
      x: escX1,
      z: 3,
      length: 2,
      isEscalator: true,
      escalatorDir: -1, // Down-escalator: speeds you up!
    },
  ];

  // Ensure stair landing cells are clear on both floors
  for (const st of stairs) {
    for (const f of [st.fromFloor, st.toFloor]) {
      for (const dz of [-1, 0, 1]) {
        const k = cellKey(f, st.x, st.z + dz);
        const existing = cells.get(k);
        if (existing && existing.kind !== "wall") cells.delete(k);
      }
    }
  }

  const devices: EnvDevice3D[] = [
    { id: "brk_2", floor: 2, x: 1, z: 14, kind: "breaker", used: false },
    { id: "spk_2", floor: 2, x: 18, z: 12, kind: "speaker", used: false },
    { id: "brk_1", floor: 1, x: 1, z: 12, kind: "breaker", used: false },
    { id: "spk_1", floor: 1, x: 18, z: 12, kind: "speaker", used: false },
    { id: "brk_0", floor: 0, x: 1, z: 11, kind: "breaker", used: false },
    { id: "spk_0", floor: 0, x: 18, z: 11, kind: "speaker", used: false },
  ];

  return {
    map: m,
    obstacles: cleanObstacles,
    doors,
    stairs,
    devices,
    cells,
    doorCells,
    start: { floor: 2, x: 10, z: 21 },
    exit: { floor: 0, x: 9.5, z: 1 },
  };
}
