import {
  cellKey,
  GRID_D,
  GRID_W,
  STAIR_ROW_SHIFT,
  type Level3D,
  type StairLink,
} from "./level3d";

export interface Node3D {
  floor: number;
  x: number;
  z: number;
}

export const dist2D = (
  a: { x: number; z: number },
  b: { x: number; z: number },
) => Math.hypot(a.x - b.x, a.z - b.z);

export const dist3D = (a: Node3D, b: Node3D) =>
  Math.hypot(a.x - b.x, a.z - b.z, (a.floor - b.floor) * 4.2);

export function isCellWalkable(
  level: Level3D,
  floor: number,
  x: number,
  z: number,
  t: number,
  allowSlammedDoor = false,
): boolean {
  if (x < 0 || x >= GRID_W || z < 0 || z >= GRID_D) return false;
  const k = cellKey(floor, x, z);
  const door = level.doorCells.get(k);
  if (door) {
    if (!allowSlammedDoor && door.state === "slammed" && door.lockedUntil > t)
      return false;
    return true;
  }
  return !level.cells.has(k);
}

/**
 * 3D Line-of-Sight check on the same floor.
 * Tall walls, pillars, bars, and closed/slammed doors block vision.
 * Low vaultable obstacles (sofa/table/rope, height <= 0.9) do NOT block standing vision.
 */
export function hasLineOfSight3D(
  level: Level3D,
  a: Node3D,
  b: Node3D,
  t: number,
): boolean {
  if (a.floor !== b.floor) return false;
  const steps = Math.max(1, Math.ceil(dist2D(a, b) * 4));
  for (let i = 1; i < steps; i++) {
    const fx = a.x + ((b.x - a.x) * i) / steps;
    const fz = a.z + ((b.z - a.z) * i) / steps;
    const k = cellKey(a.floor, Math.round(fx), Math.round(fz));
    const door = level.doorCells.get(k);
    if (door && (door.state === "closed" || (door.state === "slammed" && door.lockedUntil > t))) {
      return false;
    }
    const obs = level.cells.get(k);
    if (obs && obs.height >= 1.5) return false;
  }
  return true;
}

/**
 * Multi-floor 3D A* pathfinding across floors via stairs/escalators.
 */
export function findPath3D(
  level: Level3D,
  from: Node3D,
  to: Node3D,
  t = 0,
): Node3D[] {
  const startNode: Node3D = {
    floor: from.floor,
    x: Math.round(from.x),
    z: Math.round(from.z),
  };
  const goalNode: Node3D = {
    floor: to.floor,
    x: Math.round(to.x),
    z: Math.round(to.z),
  };
  const startKey = cellKey(startNode.floor, startNode.x, startNode.z);
  const goalKey = cellKey(goalNode.floor, goalNode.x, goalNode.z);
  if (startKey === goalKey) return [];

  const stairMap = new Map<string, { target: Node3D; cost: number }[]>();
  const linkStair = (st: StairLink) => {
    const kFrom = cellKey(st.fromFloor, st.x, st.z);
    const kTo = cellKey(st.toFloor, st.x, st.landingZ);
    const listA = stairMap.get(kFrom) ?? [];
    listA.push({
      target: { floor: st.toFloor, x: st.x, z: st.landingZ },
      cost: st.isEscalator && st.escalatorDir === 1 ? 4 : 2,
    });
    stairMap.set(kFrom, listA);

    const listB = stairMap.get(kTo) ?? [];
    listB.push({
      target: { floor: st.fromFloor, x: st.x, z: st.z },
      cost: 3,
    });
    stairMap.set(kTo, listB);
  };
  for (const st of level.stairs) linkStair(st);

  const open: { key: string; node: Node3D; f: number }[] = [
    { key: startKey, node: startNode, f: 0 },
  ];
  const gScore = new Map<string, number>([[startKey, 0]]);
  const cameFrom = new Map<string, { key: string; node: Node3D }>();

  // Unfold the floors so each stair entry and its landing share a row.
  // A link costs at least two steps in either direction.
  const row = (n: Node3D) => n.z + n.floor * STAIR_ROW_SHIFT;
  const heuristic = (n: Node3D) =>
    Math.abs(n.x - goalNode.x) +
    Math.abs(row(n) - row(goalNode)) +
    Math.abs(n.floor - goalNode.floor) * 2;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let iter = 0;
  while (open.length && iter++ < 2200) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[best].f) best = i;
    }
    const cur = open.splice(best, 1)[0];
    if (cur.key === goalKey) {
      const out: Node3D[] = [];
      let k = cur.key;
      let node = cur.node;
      while (k !== startKey) {
        out.unshift(node);
        const prev = cameFrom.get(k)!;
        k = prev.key;
        node = prev.node;
      }
      return out;
    }

    const curG = gScore.get(cur.key)!;
    const neighbors: { node: Node3D; stepCost: number }[] = [];

    for (const [dx, dz] of dirs) {
      const nx = cur.node.x + dx;
      const nz = cur.node.z + dz;
      if (isCellWalkable(level, cur.node.floor, nx, nz, t, false)) {
        neighbors.push({
          node: { floor: cur.node.floor, x: nx, z: nz },
          stepCost: 1,
        });
      }
    }

    const stairLinks = stairMap.get(cur.key);
    if (stairLinks) {
      for (const sl of stairLinks) {
        neighbors.push({ node: sl.target, stepCost: sl.cost });
      }
    }

    for (const { node: next, stepCost } of neighbors) {
      const nk = cellKey(next.floor, next.x, next.z);
      const tentative = curG + stepCost;
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, tentative);
        cameFrom.set(nk, { key: cur.key, node: cur.node });
        open.push({ key: nk, node: next, f: tentative + heuristic(next) });
      }
    }
  }

  return [];
}
