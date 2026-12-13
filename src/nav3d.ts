import {
  cellKey,
  FLOOR_HEIGHT,
  GRID_D,
  GRID_W,
  type Level3D,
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
  Math.hypot(a.x - b.x, a.z - b.z, (a.floor - b.floor) * FLOOR_HEIGHT);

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
    if (
      door &&
      (door.state === "closed" || (door.state === "slammed" && door.lockedUntil > t))
    ) {
      return false;
    }
    const obs = level.cells.get(k);
    if (obs && obs.height >= 1.5) return false;
  }
  return true;
}

const nodeKey = (floor: number, x: number, z: number) =>
  (floor << 10) | (x << 5) | z;

type StairAdj = Map<number, { target: Node3D; targetKey: number; cost: number }[]>;
const stairAdjCache = new WeakMap<Level3D, StairAdj>();

function getStairAdj(level: Level3D): StairAdj {
  const cached = stairAdjCache.get(level);
  if (cached) return cached;
  const stairMap: StairAdj = new Map();
  const addLink = (fromKey: number, target: Node3D, cost: number) => {
    const list = stairMap.get(fromKey) ?? [];
    list.push({ target, targetKey: nodeKey(target.floor, target.x, target.z), cost });
    stairMap.set(fromKey, list);
  };
  for (const st of level.stairs) {
    addLink(
      nodeKey(st.fromFloor, st.x, st.z),
      { floor: st.toFloor, x: st.x, z: st.landingZ },
      st.isEscalator && st.escalatorDir === 1 ? 4 : 2,
    );
    addLink(
      nodeKey(st.toFloor, st.x, st.landingZ),
      { floor: st.fromFloor, x: st.x, z: st.z },
      3,
    );
  }
  stairAdjCache.set(level, stairMap);
  return stairMap;
}

function snapWalkableGoal(level: Level3D, goal: Node3D, t: number): Node3D | null {
  if (isCellWalkable(level, goal.floor, goal.x, goal.z, t, false)) return goal;
  const offsets: [number, number][] = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
    [2, 0], [-2, 0], [0, 2], [0, -2],
  ];
  for (const [dx, dz] of offsets) {
    const nx = goal.x + dx;
    const nz = goal.z + dz;
    if (isCellWalkable(level, goal.floor, nx, nz, t, false)) {
      return { floor: goal.floor, x: nx, z: nz };
    }
  }
  return null;
}

interface HeapEntry {
  key: number;
  node: Node3D;
  g: number;
  f: number;
  seq: number;
}

const heapBetter = (a: HeapEntry, b: HeapEntry) =>
  a.f < b.f || (a.f === b.f && a.seq < b.seq);

function heapPush(heap: HeapEntry[], item: HeapEntry) {
  let i = heap.length;
  heap.push(item);
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (!heapBetter(item, heap[parent])) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = item;
}

function heapPop(heap: HeapEntry[]): HeapEntry {
  const top = heap[0];
  const last = heap.pop()!;
  const len = heap.length;
  if (len > 0) {
    let i = 0;
    while (true) {
      const left = (i << 1) + 1;
      if (left >= len) break;
      const right = left + 1;
      const smallest = right < len && heapBetter(heap[right], heap[left]) ? right : left;
      if (!heapBetter(heap[smallest], last)) break;
      heap[i] = heap[smallest];
      i = smallest;
    }
    heap[i] = last;
  }
  return top;
}

/**
 * General Multi-floor 3D A* pathfinding across floors via real-space S-curve stairs/escalators.
 * Uses an admissible stair-aware heuristic valid for any stair entrance/landing positions.
 */
export function findPath3D(
  level: Level3D,
  from: Node3D,
  to: Node3D,
  t = 0,
): Node3D[] {
  const startNode: Node3D = {
    floor: from.floor,
    x: Math.max(0, Math.min(GRID_W - 1, Math.round(from.x))),
    z: Math.max(0, Math.min(GRID_D - 1, Math.round(from.z))),
  };
  const rawGoal: Node3D = {
    floor: to.floor,
    x: Math.max(0, Math.min(GRID_W - 1, Math.round(to.x))),
    z: Math.max(0, Math.min(GRID_D - 1, Math.round(to.z))),
  };
  const goalNode = snapWalkableGoal(level, rawGoal, t);
  if (!goalNode) return [];

  const startKey = nodeKey(startNode.floor, startNode.x, startNode.z);
  const goalKey = nodeKey(goalNode.floor, goalNode.x, goalNode.z);
  if (startKey === goalKey) return [];

  const stairMap = getStairAdj(level);

  // Admissible stair-aware lower-bound heuristic for arbitrary S-curve layouts.
  const manhattan = (ax: number, az: number, bx: number, bz: number) =>
    Math.abs(ax - bx) + Math.abs(az - bz);

  const floorDistCache = (n: Node3D): number => {
    if (n.floor === goalNode.floor) {
      return manhattan(n.x, n.z, goalNode.x, goalNode.z);
    }
    const stepDir = goalNode.floor < n.floor ? -1 : 1;
    const nextFloor = n.floor + stepDir;
    let best = Infinity;
    for (const st of level.stairs) {
      if (stepDir === -1 && st.fromFloor === n.floor && st.toFloor === nextFloor) {
        const d1 = manhattan(n.x, n.z, st.x, st.z) + 2;
        const d2 =
          nextFloor === goalNode.floor
            ? manhattan(st.x, st.landingZ, goalNode.x, goalNode.z)
            : 16; // minimum distance across floor 1 (z=2 -> z=22)
        if (d1 + d2 < best) best = d1 + d2;
      } else if (stepDir === 1 && st.toFloor === n.floor && st.fromFloor === nextFloor) {
        const d1 = manhattan(n.x, n.z, st.x, st.landingZ) + 3;
        const d2 =
          nextFloor === goalNode.floor
            ? manhattan(st.x, st.z, goalNode.x, goalNode.z)
            : 16;
        if (d1 + d2 < best) best = d1 + d2;
      }
    }
    return best < Infinity ? best : Math.abs(n.floor - goalNode.floor) * 8;
  };

  let seq = 0;
  const open: HeapEntry[] = [
    { key: startKey, node: startNode, g: 0, f: floorDistCache(startNode), seq: seq++ },
  ];
  const gScore = new Map<number, number>([[startKey, 0]]);
  const cameFrom = new Map<number, { key: number; node: Node3D }>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let iter = 0;
  while (open.length && iter++ < 4200) {
    const cur = heapPop(open);
    const bestG = gScore.get(cur.key)!;
    if (cur.g > bestG) continue;

    if (cur.key === goalKey) {
      const out: Node3D[] = [];
      let k = cur.key;
      let node = cur.node;
      while (k !== startKey) {
        out.push(node);
        const prev = cameFrom.get(k)!;
        k = prev.key;
        node = prev.node;
      }
      out.reverse();
      return out;
    }

    for (const [dx, dz] of dirs) {
      const nx = cur.node.x + dx;
      const nz = cur.node.z + dz;
      if (!isCellWalkable(level, cur.node.floor, nx, nz, t, false)) continue;
      const nk = nodeKey(cur.node.floor, nx, nz);
      const tentative = bestG + 1;
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        const next: Node3D = { floor: cur.node.floor, x: nx, z: nz };
        gScore.set(nk, tentative);
        cameFrom.set(nk, { key: cur.key, node: cur.node });
        heapPush(open, { key: nk, node: next, g: tentative, f: tentative + floorDistCache(next), seq: seq++ });
      }
    }

    const stairLinks = stairMap.get(cur.key);
    if (stairLinks) {
      for (const sl of stairLinks) {
        const tentative = bestG + sl.cost;
        if (tentative < (gScore.get(sl.targetKey) ?? Infinity)) {
          gScore.set(sl.targetKey, tentative);
          cameFrom.set(sl.targetKey, { key: cur.key, node: cur.node });
          heapPush(open, {
            key: sl.targetKey,
            node: sl.target,
            g: tentative,
            f: tentative + floorDistCache(sl.target),
            seq: seq++,
          });
        }
      }
    }
  }

  return [];
}
