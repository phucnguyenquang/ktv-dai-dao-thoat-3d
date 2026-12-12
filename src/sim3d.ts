import {
  buildLevel3D,
  cellKey,
  FLOOR_HEIGHT,
  GRID_D,
  GRID_W,
  type Door3D,
  type Level3D,
  type Obstacle3D,
} from "./level3d";
import {
  dist2D,
  findPath3D,
  hasLineOfSight3D,
  isCellWalkable,
  type Node3D,
} from "./nav3d";

export const names = [
  "Phúc",
  "Gà",
  "Bon",
  "Hân Giữ Dép",
  "My Livestream",
  "Đào Auto-Tune",
  "Nhi Xe Đẩy",
  "Vy Chấm Công",
  "Linh Chốt Bill",
  "Quản lý",
  "Bảo vệ",
  "Kế toán trưởng",
];

export const skills = [
  "Đại gia tốc độ",
  "Giọng ca hủy diệt",
  "Mưa tiền âm phủ",
];

export const lines = [
  "Anh ra xe lấy ví!",
  "Cho anh hát nốt bài!",
  "Tiền với anh chỉ là giấy!",
];

export const events = [
  "Cúp điện!",
  "Sinh nhật phòng bên",
  "Sàn vừa lau",
  "Mẹ gọi video",
  "Remix căng cực",
  "Chủ quán kiểm tra",
  "Chú Bảy giành mic",
  "Alo, anh đang họp",
  "Hết pin micro",
  "Ai chèn bài tao?",
  "Khui bia trúng thưởng",
  "Một bài cuối thôi",
];

export const medals = [
  "Đại gia chân đất",
  "Nhân viên xuất sắc",
  "Bậc thầy Parkour VIP",
  "Vua sập cửa",
  "Nghèo nhưng có bản lĩnh",
  "Khách hàng thân thiết",
  "Huyền thoại xù bill 3D",
];

export const rules = [
  "Thoát khi mang dép",
  "Thoát khi mặc tạp dề",
  "Nhảy vượt vật cản 3 lần trong 1 ván",
  "Đóng sập cửa chặn truy đuổi",
  "Thắng không dùng chiêu",
  "Bị bắt 10 lần",
  "Thắng với cả ba anh",
];

export const clubBills = [18_680_000, 28_880_000, 48_680_000];

export function dailyChallenge(date = new Date()) {
  const y = date.getFullYear(),
    m = date.getMonth() + 1,
    d = date.getDate();
  const key = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++)
    h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  const seed = h >>> 0 || 1;
  return { key, seed, map: seed % 3 };
}

export type Sim3DFX =
  | { kind: "popup"; floor: number; x: number; z: number; text: string; color: string }
  | { kind: "bubble"; actorId: number; text: string; color?: string }
  | { kind: "burst"; floor: number; x: number; z: number; color: number; count?: number }
  | { kind: "wave"; floor: number; x: number; z: number; color: number; radius: number }
  | { kind: "shake"; power: number; ms: number }
  | { kind: "hitstop"; ms: number }
  | { kind: "door_slam"; doorId: string };

export interface Actor3D {
  id: number;
  floor: number;
  x: number;
  z: number;
  yOffset: number; // local vertical height above floor (for vaulting/stairs)
  yaw: number; // facing angle in radians
  active: boolean;
  used: boolean;
  until: number; // stunned until
  moving: boolean;
  route: Node3D[];
  nextPlan: number;
  home: Node3D;
  target: Node3D;
}

export function shuffle<T>(a: T[], random = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeActor3D(id: number, floor: number, x: number, z: number): Actor3D {
  const home = { floor, x, z };
  return {
    id,
    floor,
    x,
    z,
    yOffset: 0,
    yaw: Math.PI, // facing -z toward stairs/exit
    active: true,
    used: false,
    until: 0,
    moving: false,
    route: [],
    nextPlan: 0,
    home,
    target: { ...home },
  };
}

export class Round3D {
  readonly level: Level3D;
  readonly seed: number;
  readonly hero: number;
  readonly map: number;
  private random: () => number;

  p: Actor3D;
  enemies: Actor3D[];
  cast: Actor3D[];
  items: Actor3D[];
  caps: Actor3D[] = [];

  clock = 90;
  t = 0;
  points = 0;
  end = "";
  reason = "";
  used = false;
  skillReady = true;
  skillRecharged = false;
  rescued = false;
  missingShoe = false;
  droppedShoe: Node3D | null = null;
  rescueUntil = 0;

  // 3D-specific counters & states
  vaults = 0;
  slams = 0;
  vaultStart = 0;
  vaultEnd = 0;
  vaultFrom = { x: 0, z: 0 };
  vaultTo = { x: 0, z: 0 };
  vaultCd = 0;
  stairCooldown = 0;

  // Status timers
  boost = 0;
  shoe = 0;
  apron = 0;
  dash = 0;
  slide = 0;
  lure = 0;
  lurePos: Node3D = { floor: 2, x: 10, z: 20 };
  paper = 0;
  paperPos: Node3D = { floor: 2, x: 10, z: 20 };
  bossLungeUntil = 0;
  bossLungeCd = 5;
  guardAlertUntil = 0;
  guardAlertCd = 0;
  billTrap: Node3D | null = null;
  billTrapUntil = 0;
  billTrapCd = 0;
  spot = 0;
  combo = 0;
  comboUntil = 0;
  clocks = 0;
  fruit = 0;

  // Events & UI
  event = -1;
  eventUntil = 0;
  fired = 0;
  queue: number[];
  notice = "Chạy xuống Tầng 1 tìm cửa EXIT!";
  expire = 4;
  vx = 0;
  vz = 0;
  lastShout = 0;

  route: Node3D[] = [];
  guide: Node3D | null = null;
  private guideKey = "";

  fxQueue: Sim3DFX[] = [];
  sound = (_s: string) => {};
  cue = (_key: string) => {};

  constructor(
    hero: number,
    map: number,
    seed = Math.floor(Math.random() * 0xffffffff),
  ) {
    this.hero = hero;
    this.map = ((map % 3) + 3) % 3;
    this.seed = seed >>> 0;
    let state = this.seed;
    this.random = () => {
      state = (state + 0x6d2b79f5) | 0;
      let z = Math.imul(state ^ (state >>> 15), 1 | state);
      z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };

    this.level = buildLevel3D(this.map);
    this.queue = shuffle(
      Array.from({ length: 12 }, (_, i) => i),
      this.random,
    );

    const s = this.level.start;
    this.p = makeActor3D(hero, s.floor, s.x, s.z);

    // Pursuers: Manager on Floor 2, Guard on Floor 1, Accountant on Floor 0
    this.enemies = [
      makeActor3D(9, 2, 2, 21),
      makeActor3D(10, 1, 10, 19),
      makeActor3D(11, 0, 10, 4),
    ];
    this.enemies[1].active = false;
    this.enemies[2].active = false;

    // 3 NPCs: one per floor
    const picks = shuffle([3, 4, 5, 6, 7, 8], this.random);
    this.cast = [
      makeActor3D(picks[0], 2, 10, 13),
      makeActor3D(picks[1], 1, 6, 13),
      makeActor3D(picks[2], 0, 6, 12),
    ];

    // Pickups across all 3 floors (12=mic, 13=fruit, 14=energy, 15=clock, 16=banana)
    const itemSpecs: [number, number, number, number][] = [
      // Floor 2
      [12, 2, 6, 18],
      [13, 2, 14, 14],
      [14, 2, 5, 11],
      [15, 2, 16, 7],
      // Floor 1
      [12, 1, 5, 19],
      [13, 1, 14, 19],
      [16, 1, 10, 15],
      [12, 1, 15, 11],
      [13, 1, 5, 8],
      // Floor 0
      [15, 0, 4, 17],
      [14, 0, 15, 17],
      [12, 0, 10, 12],
      [13, 0, 7, 5],
    ];
    this.items = itemSpecs.map(([id, f, x, z]) => makeActor3D(id, f, x, z));
    this.updateGuide();
  }

  get worldY() {
    return this.p.floor * FLOOR_HEIGHT + this.p.yOffset;
  }

  emit(e: Sim3DFX) {
    this.fxQueue.push(e);
  }

  drainFX(): Sim3DFX[] {
    if (!this.fxQueue.length) return [];
    const out = this.fxQueue;
    this.fxQueue = [];
    return out;
  }

  say(s: string) {
    this.notice = s;
    this.expire = this.t + 2.4;
  }

  updateGuide() {
    const k = cellKey(this.p.floor, this.p.x, this.p.z);
    if (this.guideKey === k) return;
    this.guideKey = k;
    this.route = findPath3D(this.level, this.p, this.level.exit, this.t);
    this.guide = this.route[Math.min(4, this.route.length - 1)] ?? this.level.exit;
  }

  /** Nearest vaultable obstacle in front of the player */
  get nearVault(): { obs: Obstacle3D; dest: { x: number; z: number } } | null {
    if (this.vaultEnd > this.t || this.t < this.vaultCd || this.slide > this.t)
      return null;
    const fx = Math.sin(this.p.yaw);
    const fz = Math.cos(this.p.yaw);
    const checkX = Math.round(this.p.x + fx * 0.95);
    const checkZ = Math.round(this.p.z + fz * 0.95);
    const obs = this.level.cells.get(cellKey(this.p.floor, checkX, checkZ));
    if (!obs || !obs.vaultable) return null;
    // Landing cell on the far side of the low obstacle
    const stepX = Math.abs(fx) >= Math.abs(fz) ? Math.sign(fx) : 0;
    const stepZ = Math.abs(fz) > Math.abs(fx) ? Math.sign(fz) : 0;
    const landX = checkX + stepX;
    const landZ = checkZ + stepZ;
    if (!isCellWalkable(this.level, this.p.floor, landX, landZ, this.t))
      return null;
    return { obs, dest: { x: landX, z: landZ } };
  }

  /** Nearest interactive hinged door on the same floor */
  get nearDoor(): Door3D | null {
    let best: Door3D | null = null;
    let bestD = 1.9;
    for (const d of this.level.doors) {
      if (d.floor !== this.p.floor) continue;
      const dd = dist2D(this.p, d);
      if (dd < bestD) {
        bestD = dd;
        best = d;
      }
    }
    return best;
  }

  get nearNPC(): Actor3D | null {
    return (
      this.cast.find(
        (n) =>
          !n.used &&
          n.floor === this.p.floor &&
          dist2D(n, this.p) < 2.0 &&
          hasLineOfSight3D(this.level, n, this.p, this.t),
      ) ?? null
    );
  }

  vault(): boolean {
    if (this.end) return false;
    const v = this.nearVault;
    if (!v) return false;
    this.vaultStart = this.t;
    this.vaultEnd = this.t + 0.42;
    this.vaultCd = this.t + 0.85;
    this.vaultFrom = { x: this.p.x, z: this.p.z };
    this.vaultTo = v.dest;
    this.vaults++;
    this.sound("vault");
    this.emit({
      kind: "popup",
      floor: this.p.floor,
      x: this.p.x,
      z: this.p.z,
      text: "PARKOUR!",
      color: "#63fcff",
    });
    this.emit({
      kind: "burst",
      floor: this.p.floor,
      x: this.p.x,
      z: this.p.z,
      color: 0x63fcff,
      count: 10,
    });
    return true;
  }

  slamDoor(): boolean {
    if (this.end || this.vaultEnd > this.t) return false;
    const d = this.nearDoor;
    if (!d || (d.state === "slammed" && d.lockedUntil > this.t)) return false;
    // Prevent slamming while standing directly inside the doorway
    if (dist2D(this.p, d) < 0.65) return false;
    d.state = "slammed";
    d.angle = 0;
    d.lockedUntil = this.t + 2.2;
    this.slams++;
    this.sound("door_slam");
    this.emit({ kind: "door_slam", doorId: d.id });
    this.emit({ kind: "shake", power: 0.008, ms: 160 });
    this.emit({
      kind: "popup",
      floor: d.floor,
      x: d.x,
      z: d.z,
      text: "SẬP CỬA! 2,2s",
      color: "#ffdf45",
    });
    this.emit({
      kind: "burst",
      floor: d.floor,
      x: d.x,
      z: d.z,
      color: 0xffe4a0,
      count: 12,
    });
    // Knock back any pursuer right next to the slammed door
    for (const e of this.enemies) {
      if (e.active && e.floor === d.floor && dist2D(e, d) < 1.8) {
        e.until = Math.max(e.until, this.t + 1.4);
        e.nextPlan = 0;
        this.emit({
          kind: "bubble",
          actorId: e.id,
          text: "Ái! Mở cửa ra!!",
          color: "#ff5c77",
        });
      }
    }
    this.say("Sập cửa chặn truy đuổi!");
    return true;
  }

  skill() {
    if (!this.skillReady || this.end || this.vaultEnd > this.t) return;
    this.used = true;
    this.skillReady = false;
    this.apron = 0;
    this.sound("skill");
    this.say(lines[this.hero]);
    this.cue("skill");
    this.emit({ kind: "hitstop", ms: 65 });
    this.emit({ kind: "shake", power: 0.009, ms: 200 });
    this.emit({
      kind: "bubble",
      actorId: this.hero,
      text: lines[this.hero],
      color: "#ffdf45",
    });
    if (this.hero === 0) {
      this.dash = this.t + 4;
      this.emit({
        kind: "burst",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0xffdf45,
        count: 16,
      });
    } else if (this.hero === 1) {
      if (this.enemies[0])
        this.enemies[0].until = Math.max(this.enemies[0].until, this.t + 4);
      for (const e of this.enemies.slice(1)) {
        if (e.floor === this.p.floor && dist2D(this.p, e) < 5)
          e.until = Math.max(e.until, this.t + 2);
      }
      this.emit({
        kind: "wave",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0x5ff6ff,
        radius: 5,
      });
    } else {
      this.lurePos = { floor: this.p.floor, x: this.p.x, z: this.p.z };
      this.lure = this.t + 5;
      this.emit({
        kind: "wave",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0x76f39c,
        radius: 4,
      });
    }
  }

  interact() {
    if (this.end || this.vaultEnd > this.t) return;
    if (this.apron > this.t) {
      this.apron = 0;
      return;
    }
    const n = this.nearNPC;
    if (n) {
      n.used = true;
      this.sound("ding");
      const npcLine = [
        "Dép này có tương lai!",
        "Anh quản lý ơi, cười!",
        "Hát một đoạn đẩy lùi!",
        "Đẩy xe mở đường!",
        "Chào nhân viên thử việc!",
        "Chạy đâu em in tới đó!",
      ][n.id - 3];
      this.say(npcLine);
      this.emit({ kind: "bubble", actorId: n.id, text: npcLine, color: "#6ef4dd" });
      this.emit({
        kind: "burst",
        floor: n.floor,
        x: n.x,
        z: n.z,
        color: 0x6ef4dd,
        count: 12,
      });
      this.cue("npc" + n.id);
      switch (n.id) {
        case 3:
          this.shoe = this.t + 6;
          this.missingShoe = false;
          this.droppedShoe = null;
          break;
        case 4:
          this.enemies[0].until = Math.max(this.enemies[0].until, this.t + 3);
          break;
        case 5:
          for (const e of this.enemies)
            if (e.floor === this.p.floor && dist2D(e, this.p) < 6)
              e.until = Math.max(e.until, this.t + 2.5);
          break;
        case 6:
          this.boost = Math.max(this.boost, this.t + 3.5);
          break;
        case 7:
          this.apron = this.t + 5;
          break;
        case 8:
          this.paper = this.t + 3.2;
          this.paperPos = { floor: this.p.floor, x: this.p.x, z: this.p.z };
          break;
      }
      return;
    }
    // Otherwise attempt to slam a nearby 3D door
    this.slamDoor();
  }

  guardSees(e: Actor3D, p: Node3D): boolean {
    if (!e.active || e.until > this.t || e.floor !== p.floor) return false;
    const dx = p.x - e.x,
      dz = p.z - e.z;
    const d = Math.hypot(dx, dz);
    if (d > 6 || d < 0.1) return false;
    const fx = Math.sin(e.yaw),
      fz = Math.cos(e.yaw);
    const dot = (dx * fx + dz * fz) / d;
    return dot > 0.65 && hasLineOfSight3D(this.level, e, p, this.t);
  }

  fire(id: number) {
    this.event = id;
    this.eventUntil = this.t + [5, 4, 6, 3, 5, 3, 3, 4, 4, 4, 5, 3][id];
    this.say(events[id]);
    this.cue("event" + id);
    this.sound("event");
    if (id === 6)
      this.enemies[0].until = Math.max(this.enemies[0].until, this.eventUntil);
    if (id === 7) this.apron = Math.max(this.apron, this.eventUntil);
    if (id === 9) {
      for (const e of this.enemies)
        if (e.floor === this.p.floor && dist2D(e, this.p) < 7)
          e.until = Math.max(e.until, this.eventUntil);
    }
    if (id === 10) {
      this.caps = [
        [1, 0],
        [-1, 0],
        [0, -1],
      ]
        .map(([dx, dz]) => ({
          x: Math.round(this.p.x) + dx,
          z: Math.round(this.p.z) + dz,
        }))
        .filter((q) => isCellWalkable(this.level, this.p.floor, q.x, q.z, this.t))
        .map((q) => makeActor3D(17, this.p.floor, q.x, q.z));
    }
  }

  private moveActor(a: Actor3D, dx: number, dz: number) {
    const r = 0.28;
    const canStand = (nx: number, nz: number) => {
      for (const ox of [-r, r]) {
        for (const oz of [-r, r]) {
          if (
            !isCellWalkable(
              this.level,
              a.floor,
              Math.round(nx + ox),
              Math.round(nz + oz),
              this.t,
              false,
            )
          )
            return false;
        }
      }
      return true;
    };
    if (canStand(a.x + dx, a.z)) a.x += dx;
    if (canStand(a.x, a.z + dz)) a.z += dz;
    if (Math.hypot(dx, dz) > 0.001) {
      a.yaw = Math.atan2(dx, dz);
      a.moving = true;
    } else {
      a.moving = false;
    }
  }

  step(dt: number, ix: number, iz: number) {
    if (this.end) return;
    this.t += dt;
    this.clock = Math.max(0, this.clock - dt);
    const t = this.t;
    const p = this.p;

    if (this.clock <= 0) {
      this.end = "lose";
      this.reason = "Hết giờ";
      return;
    }

    // Unlock expired slammed doors smoothly
    for (const d of this.level.doors) {
      if (d.state === "slammed" && d.lockedUntil <= t) {
        d.state = "open";
      }
      const targetAngle = d.state === "open" ? 1.45 : 0;
      d.angle += (targetAngle - d.angle) * Math.min(1, dt * 10);
    }

    if (t >= this.eventUntil) {
      this.event = -1;
      this.caps = [];
    }
    if (this.combo && t > this.comboUntil) this.combo = 0;

    const nextEvt = [18, 42][this.fired];
    if (nextEvt !== undefined) {
      if (t >= nextEvt) this.fire(this.queue[this.fired++]);
      else if (t >= nextEvt - 2 && t - dt < nextEvt - 2)
        this.say("Sắp tới • " + events[this.queue[this.fired]]);
    }

    // Player movement or Vaulting arc
    if (this.vaultEnd > t) {
      const prog = Math.min(
        1,
        (t - this.vaultStart) / Math.max(0.01, this.vaultEnd - this.vaultStart),
      );
      p.x = this.vaultFrom.x + (this.vaultTo.x - this.vaultFrom.x) * prog;
      p.z = this.vaultFrom.z + (this.vaultTo.z - this.vaultFrom.z) * prog;
      p.yOffset = Math.sin(prog * Math.PI) * 1.15;
      p.moving = true;
    } else {
      p.yOffset = 0;
      const remix = this.event === 4 ? 1.25 : 1;
      const speed =
        3.6 *
        remix *
        (this.apron > t
          ? 0.55
          : Math.max(
              this.dash > t ? 1.8 : 1,
              this.boost > t ? 1.4 : 1,
              this.shoe > t ? 1.2 : 1,
            ));
      const len = Math.max(1, Math.hypot(ix, iz));
      const f = this.event === 2 ? 1 - Math.exp(-dt * 4) : 1;
      this.vx += ((ix / len) * speed - this.vx) * f;
      this.vz += ((iz / len) * speed - this.vz) * f;

      const trapSlow =
        this.billTrap &&
        this.billTrapUntil > t &&
        this.billTrap.floor === p.floor &&
        this.dash <= t &&
        dist2D(this.billTrap, p) < 1.1
          ? 0.65
          : 1;

      if (this.slide > t) {
        p.moving = false;
      } else {
        this.moveActor(p, this.vx * dt * trapSlow, this.vz * dt * trapSlow);
      }

      // Check stairs / escalators for floor transitions
      if (t >= this.stairCooldown) {
        for (const st of this.level.stairs) {
          if (
            p.floor === st.fromFloor &&
            Math.abs(p.x - st.x) < 0.85 &&
            Math.abs(p.z - st.z) < 0.85
          ) {
            p.floor = st.toFloor;
            p.x = st.x;
            p.z = st.z + 2;
            this.stairCooldown = t + 0.9;
            this.sound("stair");
            const floorName = ["Tầng 1 · Sảnh", "Tầng 2 · Karaoke", "Tầng 3 · VIP"][
              p.floor
            ];
            this.say(
              st.isEscalator && st.escalatorDir === 1
                ? `${floorName} (Ngược thang cuốn!)`
                : `Xuống ${floorName}!`,
            );
            this.emit({
              kind: "popup",
              floor: p.floor,
              x: p.x,
              z: p.z,
              text: floorName.toUpperCase(),
              color: "#56ffb6",
            });
            if (st.isEscalator && st.escalatorDir === -1) {
              this.boost = Math.max(this.boost, t + 1.5);
            }
            break;
          }
        }
      }
    }

    this.updateGuide();

    // Check EXIT on Floor 0
    if (p.floor === 0 && dist2D(p, this.level.exit) < 1.2) {
      this.end = "win";
      this.points += 1000 + Math.floor(this.clock) * 20;
      return;
    }

    // Collect items & beer caps
    for (const cap of this.caps) {
      if (!cap.used && cap.floor === p.floor && dist2D(cap, p) < 0.85) {
        cap.used = true;
        this.points += 50;
        this.sound("ding");
        this.emit({
          kind: "popup",
          floor: cap.floor,
          x: cap.x,
          z: cap.z,
          text: "+50",
          color: "#ffdf55",
        });
      }
    }

    for (const a of this.items) {
      if (!a.used && a.floor === p.floor && dist2D(a, p) < 0.85) {
        a.used = true;
        this.sound("ding");
        this.say(
          [
            "Mic vàng +200",
            "Trái cây +100",
            "Tăng lực!",
            "Thêm 5 giây!",
            "Ai ăn chuối ở đây?!",
          ][a.id - 12],
        );
        this.cue("item" + a.id);
        if (a.id === 12 || a.id === 13) {
          this.combo = Math.min(3, this.combo + 1);
          this.comboUntil = t + 8;
          const gained = (a.id === 12 ? 200 : 100) * [1, 1.5, 2][this.combo - 1];
          this.points += gained;
          const mult = this.combo === 3 ? " ×2!" : this.combo === 2 ? " ×1,5!" : "";
          this.emit({
            kind: "popup",
            floor: a.floor,
            x: a.x,
            z: a.z,
            text: "+" + gained + mult,
            color: this.combo === 3 ? "#ff7ae2" : "#ffdf45",
          });
          this.emit({
            kind: "burst",
            floor: a.floor,
            x: a.x,
            z: a.z,
            color: a.id === 12 ? 0xffdf45 : 0xff6c8e,
            count: 10,
          });
          if (this.combo > 1) this.sound("combo");
          if (this.combo === 3 && !this.skillReady && !this.skillRecharged) {
            this.skillReady = true;
            this.skillRecharged = true;
            this.say("Cháy phố! Sạc đầy chiêu!");
            this.emit({
              kind: "popup",
              floor: p.floor,
              x: p.x,
              z: p.z,
              text: "⚡ SẠC CHIÊU!",
              color: "#63fcff",
            });
          }
        }
        if (a.id === 13) this.fruit++;
        if (a.id === 14) this.boost = Math.max(this.boost, t + 3);
        if (a.id === 15 && this.clocks < 2) {
          this.clocks++;
          this.clock += 5;
          this.emit({
            kind: "popup",
            floor: a.floor,
            x: a.x,
            z: a.z,
            text: "+5 GIÂY!",
            color: "#ffe578",
          });
        }
        if (a.id === 16) {
          this.slide = t + 0.7;
          this.emit({ kind: "shake", power: 0.006, ms: 160 });
        }
      }
    }

    // Pursuer AI across all 3 floors
    const remix = this.event === 4 ? 1.25 : 1;
    for (const [i, e] of this.enemies.entries()) {
      e.active = e.active || this.clock <= [100, 60, 30][i];
      e.moving = false;
      if (!e.active || e.until > t || this.event === 5 || this.event === 11)
        continue;

      const visible =
        e.floor === p.floor &&
        dist2D(p, e) < (this.event === 0 ? 4 : 11) &&
        hasLineOfSight3D(this.level, p, e, t);

      if (t >= e.nextPlan) {
        e.nextPlan = t + 0.35;
        const chase =
          (visible || this.shoe > t || this.spot > t || i === 0) &&
          this.apron <= t;
        if (this.lure > t) e.target = { ...this.lurePos };
        else if (chase) e.target = { floor: p.floor, x: Math.round(p.x), z: Math.round(p.z) };
        else if (e.floor === e.target.floor && dist2D(e, e.target) < 0.8) {
          e.target =
            dist2D(e.target, e.home) < 0.8
              ? { floor: e.home.floor, x: Math.min(GRID_W - 2, e.home.x + 6), z: e.home.z }
              : { ...e.home };
        }
        e.route = findPath3D(this.level, e, e.target, t);

        if (chase && visible && t - this.lastShout > 9) {
          this.lastShout = t;
          const shout = shuffle(
            ["ANH CHƯA KÝ BILL!", "Đứng lại ngay!", "Còn tiền khăn lạnh!"],
            this.random,
          )[0];
          this.say(shout);
          this.emit({ kind: "bubble", actorId: e.id, text: shout, color: "#ff5c77" });
        }

        // Manager corridor lunge
        if (
          i === 0 &&
          chase &&
          visible &&
          t > this.bossLungeCd &&
          this.event !== 8 &&
          dist2D(p, e) < 6 &&
          dist2D(p, e) > 1.8
        ) {
          this.bossLungeUntil = t + 0.65;
          this.bossLungeCd = t + 7.5;
          this.emit({ kind: "bubble", actorId: e.id, text: "ĐỨNG LẠI!", color: "#ff5c77" });
        }

        // Guard 3D flashlight cone alert
        if (i === 1 && this.apron <= t && this.guardSees(e, p) && t > this.guardAlertCd) {
          this.guardAlertUntil = t + 2.2;
          this.guardAlertCd = t + 7;
          this.spot = Math.max(this.spot, t + 3.5);
          this.sound("near");
          this.emit({ kind: "bubble", actorId: e.id, text: "CÒI BÁO ĐỘNG!", color: "#ffdf45" });
        }

        // Accountant receipt tripwire
        if (
          i === 2 &&
          chase &&
          e.floor === p.floor &&
          t >= this.billTrapCd &&
          dist2D(p, e) < 5 &&
          dist2D(p, e) > 1.1
        ) {
          this.billTrap = { floor: e.floor, x: e.x, z: e.z };
          this.billTrapUntil = t + 3.2;
          this.billTrapCd = t + 8;
          this.emit({ kind: "bubble", actorId: e.id, text: "Ký bill đã!", color: "#fff1c2" });
        }
      }

      const nextNode = e.route[0];
      if (nextNode) {
        if (nextNode.floor !== e.floor) {
          // Traverse stairs between floors
          e.floor = nextNode.floor;
          e.x = nextNode.x;
          e.z = nextNode.z;
          e.route.shift();
        } else {
          const d = dist2D(nextNode, e);
          const lunge = i === 0 && this.bossLungeUntil > t ? 1.22 : 1;
          const speed =
            [3.05, 3.2, 2.4][i] *
            lunge *
            remix *
            (this.event === 8 ? 0.6 : 1);
          const stalledByPaper =
            this.paper > t &&
            this.paperPos.floor === e.floor &&
            dist2D(e, this.paperPos) < 1.6;
          if (d < 0.12) {
            e.route.shift();
          } else if (!stalledByPaper) {
            const amt = Math.min(1, (dt * speed) / d);
            this.moveActor(e, (nextNode.x - e.x) * amt, (nextNode.z - e.z) * amt);
          }
        }
      }

      // Capture / One-Slipper Rescue check
      if (
        e.floor === p.floor &&
        dist2D(p, e) < 0.72 &&
        this.vaultEnd <= t &&
        this.apron <= t &&
        this.lure <= t &&
        this.dash <= t &&
        this.rescueUntil <= t &&
        t > 2
      ) {
        if (!this.rescued) {
          this.rescued = true;
          this.missingShoe = true;
          this.droppedShoe = { floor: p.floor, x: p.x, z: p.z };
          this.rescueUntil = t + 2.5;
          this.combo = 0;
          for (const th of this.enemies) {
            if (th.floor === p.floor && dist2D(th, p) < 2.4) {
              th.until = Math.max(th.until, t + 1.5);
              th.nextPlan = 0;
            }
          }
          this.say("Dép ở lại. Người phải đi!");
          this.emit({ kind: "hitstop", ms: 85 });
          this.emit({ kind: "shake", power: 0.012, ms: 260 });
          this.emit({
            kind: "wave",
            floor: p.floor,
            x: p.x,
            z: p.z,
            color: 0x69ffff,
            radius: 2.8,
          });
          this.emit({
            kind: "bubble",
            actorId: this.hero,
            text: "Rớt dép rồi!!",
            color: "#69ffff",
          });
          this.cue("rescue");
          this.sound("rescue");
        } else {
          this.end = "lose";
          this.reason = names[e.id] + " tóm được!";
          return;
        }
      }
    }
  }
}
