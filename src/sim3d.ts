import {
  buildLevel3D,
  cellKey,
  FLOOR_HEIGHT,
  GRID_D,
  GRID_W,
  VENUE_COUNT,
  type Door3D,
  type EnvDevice3D,
  type Level3D,
  type Obstacle3D,
  type StairLink,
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

export const heroPassives = [
  "Parkour nối đà (+35% tốc sau nhảy, hồi nhanh 2×)",
  "Micro & chiêu hét làm vỡ bàn kính VIP gần đó",
  "Thẻ đen pha-ke (dụ đối thủ cúi chào 1 lần/tầng)",
];

export const venueNames = [
  "Kim Cương",
  "Thiên Đường",
  "Hoàng Gia",
  "Quán Hẻm",
  "Đế Vương Penthouse",
];

export const clubBills = [18_680_000, 28_880_000, 48_680_000];
export const allClubBills = [18_680_000, 28_880_000, 48_680_000, 4_880_000, 128_880_000];

export interface HeatModifiers {
  drunk: boolean;
  oneSlipper: boolean;
  blackout: boolean;
  radioAlert: boolean;
}

export const defaultHeat = (): HeatModifiers => ({
  drunk: false,
  oneSlipper: false,
  blackout: false,
  radioAlert: false,
});

export function heatCount(h: HeatModifiers): number {
  return Number(h.drunk) + Number(h.oneSlipper) + Number(h.blackout) + Number(h.radioAlert);
}

export function heatMultiplier(h: HeatModifiers): number {
  return Number((1 + heatCount(h) * 0.35).toFixed(2));
}

export function heatToMask(h: HeatModifiers): number {
  return (h.drunk ? 1 : 0) | (h.oneSlipper ? 2 : 0) | (h.blackout ? 4 : 0) | (h.radioAlert ? 8 : 0);
}

export function maskToHeat(mask: number): HeatModifiers {
  const m = Number.isFinite(mask) ? mask : 0;
  return {
    drunk: !!(m & 1),
    oneSlipper: !!(m & 2),
    blackout: !!(m & 4),
    radioAlert: !!(m & 8),
  };
}

export interface RunRank {
  grade: "S+" | "S" | "A" | "B" | "C" | "D";
  archetype: string;
  parMedal: "Bạch Kim" | "Vàng" | "Bạc" | "";
  ghostRun: boolean;
  chaosKing: boolean;
  bonus: number;
}

export interface GhostSample {
  t: number;
  floor: number;
  x: number;
  z: number;
  yaw: number;
}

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

export type PropKind = "beer_bucket" | "fruit_tray" | "shisha" | "towel_basket";

export const propLabels: Record<PropKind, string> = {
  beer_bucket: "Xô đá bia",
  fruit_tray: "Đĩa trái cây",
  shisha: "Bình Shisha",
  towel_basket: "Giỏ khăn lạnh",
};

export const propCosts: Record<PropKind, number> = {
  beer_bucket: 1_200_000,
  fruit_tray: 2_000_000,
  shisha: 3_500_000,
  towel_basket: 800_000,
};

export interface Prop3D {
  id: string;
  kind: PropKind;
  floor: number;
  x: number;
  z: number;
  state: "ground" | "held" | "thrown" | "broken";
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  startT: number;
  endT: number;
  yOffset: number;
}

export interface Hazard3D {
  id: string;
  kind: "puddle" | "smoke";
  floor: number;
  x: number;
  z: number;
  radius: number;
  until: number;
  electrified?: boolean;
  icedStair?: boolean;
}

export interface Trolley3D {
  id: string;
  floor: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  until: number;
  parked?: boolean;
}

export interface DamageEntry {
  label: string;
  cost: number;
}

export type Sim3DFX =
  | { kind: "popup"; floor: number; x: number; z: number; text: string; color: string }
  | { kind: "bubble"; actorId: number; text: string; color?: string }
  | { kind: "burst"; floor: number; x: number; z: number; color: number; count?: number }
  | { kind: "wave"; floor: number; x: number; z: number; color: number; radius: number }
  | { kind: "shake"; power: number; ms: number }
  | { kind: "hitstop"; ms: number }
  | { kind: "door_slam"; doorId: string }
  | { kind: "door_breach"; doorId: string }
  | { kind: "table_break"; obstacleId: string }
  | { kind: "zap"; floor: number; x: number; z: number }
  | { kind: "dj_drop"; floor: number; x: number; z: number }
  | { kind: "radio"; speaker: string; text: string }
  | { kind: "snapshot"; priority: number; label: string };

export type PursuerAIState =
  | "routine"
  | "investigate"
  | "pursuit"
  | "search"
  | "recovery";

export interface StairTransit {
  stair: StairLink;
  startT: number;
  endT: number;
  fromX: number;
  fromZ: number;
  fromFloor: number;
  toFloor: number;
}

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
  aiState: PursuerAIState;
  lastSeen: Node3D | null;
  searchUntil: number;
  investigatePos: Node3D | null;
  stairTransit: StairTransit | null;
  panicUntil: number;
  enragedUntil: number;
  shoveImmuneUntil: number;
  knockVx: number;
  knockVz: number;
  knockUntil: number;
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
    aiState: "routine",
    lastSeen: null,
    searchUntil: 0,
    investigatePos: null,
    stairTransit: null,
    panicUntil: 0,
    enragedUntil: 0,
    shoveImmuneUntil: 0,
    knockVx: 0,
    knockVz: 0,
    knockUntil: 0,
  };
}

export class Round3D {
  readonly level: Level3D;
  readonly seed: number;
  readonly hero: number;
  readonly map: number;
  readonly heat: HeatModifiers;
  private random: () => number;

  p: Actor3D;
  independentFacing = false;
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
  meleeCount = 0;
  throwCount = 0;
  brokenTables = 0;
  damageBill = 0;
  damageLog: DamageEntry[] = [];
  vaultStart = 0;
  vaultEnd = 0;
  vaultFrom = { x: 0, z: 0 };
  vaultTo = { x: 0, z: 0 };
  vaultCd = 0;
  vaultBoostUntil = 0;
  vaultBufferUntil = 0;
  slamBufferUntil = 0;
  stairCooldown = 0;
  meleeCd = 0;
  meleeAnimUntil = 0;
  doorAnimUntil = 0;
  breakerBlackoutUntil = 0;
  breakerFloor = -1;
  guardBlindUntil = 0;
  djDropUntil = 0;

  // Systemic chaos combos, hero passives, radio & ghost trace
  chaosCombo = 0;
  maxChaosCombo = 0;
  chaosUntil = 0;
  systemicCombos = 0;
  deliveries = 0;
  bluffs = 0;
  bluffUsedFloors = new Set<number>();
  vip301PartyUsed = false;
  vip301PartyUntil = 0;
  bestSnapshotPriority = 0;
  lastRadioFloor = 2;
  ghostTrace: GhostSample[] = [];
  private nextGhostSample = 0;

  props: Prop3D[] = [];
  heldProp: Prop3D | null = null;
  hazards: Hazard3D[] = [];
  trolleys: Trolley3D[] = [];
  private hazardSeq = 0;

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
    heat?: Partial<HeatModifiers>,
  ) {
    this.hero = hero;
    this.map = ((map % VENUE_COUNT) + VENUE_COUNT) % VENUE_COUNT;
    this.seed = seed >>> 0;
    this.heat = {
      drunk: !!heat?.drunk,
      oneSlipper: !!heat?.oneSlipper,
      blackout: !!heat?.blackout,
      radioAlert: !!heat?.radioAlert,
    };
    if (this.map === 4) this.clock = 75; // Đế Vương Penthouse high-stakes timer
    if (this.heat.oneSlipper) {
      this.rescued = true;
      this.missingShoe = true;
    }
    let state = this.seed;
    this.random = () => {
      state = (state + 0x6d2b79f5) | 0;
      let z = Math.imul(state ^ (state >>> 15), 1 | state);
      z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };

    this.level = buildLevel3D(this.map);
    const billAmt = allClubBills[this.map] ?? clubBills[0];
    this.notice = `Hóa đơn ${billAmt.toLocaleString("vi-VN")}Đ · Ví 47.000Đ! Chạy ra cửa!`;
    this.expire = 4.5;
    this.queue = shuffle(
      Array.from({ length: 12 }, (_, i) => i),
      this.random,
    );

    const s = this.level.start;
    this.p = makeActor3D(hero, s.floor, s.x, s.z);

    // Pursuers: Manager on Floor 2, Guard on Floor 1, Accountant behind Floor 0 reception desk
    this.enemies = [
      makeActor3D(9, 2, 2, 21),
      makeActor3D(10, 1, 10, 19),
      makeActor3D(11, 0, 15, 2),
    ];
    // Manager immediately heads to investigate VIP 303's doorway
    this.enemies[0].aiState = "investigate";
    this.enemies[0].investigatePos = { floor: 2, x: 10, z: 16 };
    this.enemies[1].active = false;
    this.enemies[2].active = false;

    // 3 NPCs: one per floor
    const picks = shuffle([3, 4, 5, 6, 7, 8], this.random);
    this.cast = [
      makeActor3D(picks[0], 2, 12, 15),
      makeActor3D(picks[1], 1, 6, 13),
      makeActor3D(picks[2], 0, 6, 12),
    ];

    // Pickups across all 3 floors (12=mic, 13=fruit, 14=energy, 15=clock, 16=banana)
    const itemSpecs: [number, number, number, number][] = [
      // Floor 2
      [12, 2, 7, 18],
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

    // Throwable KTV props across all 3 floors
    const propSpecs: [PropKind, number, number, number][] = [
      // Tầng 3 VIP
      ["beer_bucket", 2, 8, 18],
      ["fruit_tray", 2, 11, 14],
      ["towel_basket", 2, 6, 7],
      ["shisha", 2, 15, 8],
      // Tầng 2 Karaoke & Bar
      ["beer_bucket", 1, 7, 15],
      ["shisha", 1, 13, 15],
      ["towel_basket", 1, 11, 8],
      // Tầng 1 Sảnh
      ["beer_bucket", 0, 12, 11],
      ["towel_basket", 0, 8, 7],
      ["shisha", 0, 11, 4],
    ];
    this.props = propSpecs.map(([kind, floor, x, z], idx) => ({
      id: `prop_${idx}`,
      kind,
      floor,
      x,
      z,
      state: "ground",
      fromX: x,
      fromZ: z,
      toX: x,
      toZ: z,
      startT: 0,
      endT: 0,
      yOffset: 0,
    }));

    // Signature parked KTV service trolleys (Tầng 3 corridor & Tầng 2 hallway, clear of NPCs/props)
    this.trolleys = [
      { id: "tr_vip", floor: 2, x: 14, z: 14, vx: 0, vz: 0, until: 999, parked: true },
      { id: "tr_bar", floor: 1, x: 5, z: 14, vx: 0, vz: 0, until: 999, parked: true },
    ];

    this.updateGuide();
  }

  get isBlackout(): boolean {
    return (
      this.heat.blackout ||
      this.event === 0 ||
      (this.breakerBlackoutUntil > this.t && this.breakerFloor === this.p.floor)
    );
  }

  registerChaos(label: string, basePts: number, snapshotPriority = 0) {
    this.chaosCombo = this.chaosUntil > this.t ? Math.min(5, this.chaosCombo + 1) : 1;
    this.chaosUntil = this.t + 5.5;
    if (this.chaosCombo > this.maxChaosCombo) this.maxChaosCombo = this.chaosCombo;
    const mult = 1 + (this.chaosCombo - 1) * 0.35;
    this.points += Math.round(basePts * mult);
    if (this.chaosCombo >= 2) {
      this.emit({
        kind: "popup",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        text: `${label} ×${this.chaosCombo}!`,
        color: "#ff9ef0",
      });
    }
    if (snapshotPriority > this.bestSnapshotPriority) {
      this.bestSnapshotPriority = snapshotPriority;
      this.emit({ kind: "snapshot", priority: snapshotPriority, label });
    }
  }

  computeRunRank(): RunRank {
    const win = this.end === "win";
    const ghostRun =
      win && this.damageBill === 0 && this.meleeCount === 0 && this.throwCount === 0;
    const chaosKing = win && (this.damageBill >= 15_000_000 || this.maxChaosCombo >= 3 || this.systemicCombos >= 1);
    const parMedal: RunRank["parMedal"] = !win
      ? ""
      : this.t <= 24
        ? "Bạch Kim"
        : this.t <= 34
          ? "Vàng"
          : this.t <= 48
            ? "Bạc"
            : "";
    let bonus = 0;
    if (ghostRun) bonus += 800;
    if (chaosKing) bonus += 500;
    if (parMedal === "Bạch Kim") bonus += 600;
    else if (parMedal === "Vàng") bonus += 350;
    bonus = Math.round(bonus * heatMultiplier(this.heat));

    if (!win) {
      return {
        grade: this.t > 45 ? "C" : "D",
        archetype: this.reason === "Hết giờ" ? "KHÁCH QUEN GIA HẠN" : "NHÂN VIÊN RỬA LY TẬP SỰ",
        parMedal: "",
        ghostRun: false,
        chaosKing: false,
        bonus: 0,
      };
    }
    if (ghostRun && (this.t <= 34 || heatCount(this.heat) > 0)) {
      return { grade: "S+", archetype: "BÓNG MA KHÔNG DẤU VẾT", parMedal, ghostRun, chaosKing, bonus };
    }
    if (chaosKing && (this.systemicCombos >= 1 || this.damageBill >= 20_000_000 || heatCount(this.heat) > 0)) {
      return { grade: "S+", archetype: "THÀNH LONG SÀI GÒN", parMedal, ghostRun, chaosKing, bonus };
    }
    if (ghostRun) {
      return { grade: "S", archetype: "ĐẠI GIA LỊCH SỰ (0Đ)", parMedal, ghostRun, chaosKing, bonus };
    }
    if (chaosKing) {
      return { grade: "S", archetype: "CHIẾN THẦN PHÁ QUÁN", parMedal, ghostRun, chaosKing, bonus };
    }
    if (this.apron > this.t || this.deliveries > 0) {
      return { grade: "A", archetype: "NHÂN VIÊN XUẤT SẮC", parMedal, ghostRun, chaosKing, bonus };
    }
    if (this.missingShoe) {
      return { grade: "A", archetype: "ĐẠI GIA CHÂN ĐẤT", parMedal, ghostRun, chaosKing, bonus };
    }
    if (parMedal === "Bạch Kim" || parMedal === "Vàng") {
      return { grade: "A", archetype: "TỐC ĐỘ ÁNH SÁNG", parMedal, ghostRun, chaosKing, bonus };
    }
    return { grade: "B", archetype: "CAO THỦ XÙ BILL", parMedal, ghostRun, chaosKing, bonus };
  }

  addDamage(label: string, cost: number, floor: number, x: number, z: number) {
    this.damageBill += cost;
    this.damageLog.push({ label, cost });
    const shortM =
      cost >= 1_000_000
        ? `+${(cost / 1_000_000).toFixed(cost % 1_000_000 === 0 ? 0 : 1)}TR BILL`
        : `+${Math.round(cost / 1000)}K BILL`;
    this.emit({ kind: "popup", floor, x, z, text: shortM, color: "#ff7ae2" });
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
    // Stop the look-ahead at the stair entrance, before the landing jumps rows.
    this.guide = this.level.exit;
    for (const node of this.route.slice(0, 5)) {
      if (node.floor !== this.p.floor) break;
      this.guide = node;
    }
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

  get nearProp(): Prop3D | null {
    if (this.heldProp) return null;
    let best: Prop3D | null = null;
    let bestD = 1.65;
    for (const pr of this.props) {
      if (pr.state !== "ground" || pr.floor !== this.p.floor) continue;
      const d = dist2D(this.p, pr);
      if (d < bestD) {
        bestD = d;
        best = pr;
      }
    }
    return best;
  }

  get nearDevice(): EnvDevice3D | null {
    let best: EnvDevice3D | null = null;
    let bestD = 1.9;
    for (const dev of this.level.devices) {
      if (dev.used || dev.floor !== this.p.floor) continue;
      const d = dist2D(this.p, dev);
      if (d < bestD) {
        bestD = d;
        best = dev;
      }
    }
    return best;
  }

  get nearTrolley(): Trolley3D | null {
    let best: Trolley3D | null = null;
    let bestD = 1.85;
    for (const tr of this.trolleys) {
      if (!tr.parked || tr.floor !== this.p.floor) continue;
      const d = dist2D(this.p, tr);
      if (d < bestD) {
        bestD = d;
        best = tr;
      }
    }
    return best;
  }

  /** Bon passive: nearest visible active pursuer on a floor where fake black card hasn't been used yet */
  get nearBluffTarget(): Actor3D | null {
    if (this.hero !== 2 || this.apron > this.t || this.bluffUsedFloors.has(this.p.floor)) return null;
    let best: Actor3D | null = null;
    let bestD = 2.8;
    for (const e of this.enemies) {
      if (!e.active || e.floor !== this.p.floor || e.until > this.t) continue;
      const d = dist2D(this.p, e);
      if (d < bestD && hasLineOfSight3D(this.level, this.p, e, this.t)) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /** Waiter Apron Bluff: holding a fruit tray or beer bucket while wearing apron inside a service/VIP/bar zone */
  get canDeliverTray(): boolean {
    if (this.apron <= this.t || !this.heldProp) return false;
    if (this.heldProp.kind !== "fruit_tray" && this.heldProp.kind !== "beer_bucket") return false;
    return this.level.zones.some(
      (z) =>
        z.floor === this.p.floor &&
        (z.kind === "vip_singing" || z.kind === "bar" || z.kind === "vip_303") &&
        this.p.x >= z.x - 1 &&
        this.p.x <= z.x + z.w + 1 &&
        this.p.z >= z.z - 1 &&
        this.p.z <= z.z + z.d + 1,
    );
  }

  bluffPursuer(target?: Actor3D | null): boolean {
    const e = target ?? this.nearBluffTarget;
    if (!e || this.hero !== 2 || this.bluffUsedFloors.has(this.p.floor)) return false;
    this.bluffUsedFloors.add(this.p.floor);
    this.bluffs++;
    e.until = Math.max(e.until, this.t + 1.9);
    e.aiState = "recovery";
    e.nextPlan = 0;
    this.points += 180;
    this.sound("bluff");
    this.cue("bluff");
    this.say("Thẻ đen VIP pha-ke! Đối thủ cúi chào 1,9s!");
    this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "THẺ ĐEN PHA-KE!", color: "#ffe074" });
    this.emit({ kind: "bubble", actorId: this.hero, text: "Thẻ đen anh nè em!", color: "#ffe074" });
    this.emit({ kind: "bubble", actorId: e.id, text: "Dạ mời anh… ủa thẻ thư viện?!", color: "#fff1c2" });
    this.emit({ kind: "burst", floor: e.floor, x: e.x, z: e.z, color: 0xffe074, count: 12 });
    return true;
  }

  deliverTray(): boolean {
    if (!this.canDeliverTray || !this.heldProp) return false;
    const pr = this.heldProp;
    pr.state = "broken";
    this.heldProp = null;
    this.deliveries++;
    this.systemicCombos++;
    this.apron = Math.max(this.apron, this.t) + 5.0;
    this.points += 300;
    this.sound("ding");
    this.cue("delivery");
    this.say("Phục vụ 5 sao! Cải trang thêm +5s & +300đ!");
    this.emit({ kind: "popup", floor: this.p.floor, x: this.p.x, z: this.p.z, text: "PHỤC VỤ 5 SAO! +5s", color: "#6ef4dd" });
    this.emit({ kind: "bubble", actorId: this.hero, text: "Dĩa trái cây tới rồi đây!", color: "#6ef4dd" });
    this.emit({ kind: "burst", floor: this.p.floor, x: this.p.x, z: this.p.z, color: 0x6ef4dd, count: 14 });
    return true;
  }

  pushTrolley(tr?: Trolley3D | null): boolean {
    const cart = tr ?? this.nearTrolley;
    if (!cart || !cart.parked || this.end || this.vaultEnd > this.t) return false;
    const fx = Math.sin(this.p.yaw);
    const fz = Math.cos(this.p.yaw);
    cart.parked = false;
    cart.vx = fx * 8.5;
    cart.vz = fz * 8.5;
    cart.until = this.t + 2.4;
    this.meleeAnimUntil = Math.max(this.meleeAnimUntil, this.t + 0.28);
    this.sound("slap");
    this.emit({ kind: "shake", power: 0.008, ms: 150 });
    this.emit({
      kind: "popup",
      floor: cart.floor,
      x: cart.x,
      z: cart.z,
      text: "ĐẨY XE PHỤC VỤ!",
      color: "#63fcff",
    });
    this.say("Đẩy xe phục vụ chắn đường!");
    this.alertPursuers(cart.floor, cart.x, cart.z, 9);
    return true;
  }

  /** Soft auto-aim landing target when throwing a held prop */
  getThrowTarget(): { x: number; z: number; locked: boolean } {
    const p = this.p;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    let bestScore = Infinity;
    let bestPt: { x: number; z: number } | null = null;

    const consider = (x: number, z: number, bonus: number) => {
      const dx = x - p.x;
      const dz = z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.4 || d > 7.5) return;
      const dot = (dx * fx + dz * fz) / d;
      if (dot < 0.25) return;
      const score = d - dot * 2.2 - bonus;
      if (score < bestScore) {
        bestScore = score;
        bestPt = { x, z };
      }
    };

    for (const e of this.enemies) {
      if (e.active && e.floor === p.floor) consider(e.x, e.z, 2.5);
    }
    for (const dev of this.level.devices) {
      if (!dev.used && dev.floor === p.floor) consider(dev.x, dev.z, 1.5);
    }
    for (const c of this.cast) {
      if (c.floor === p.floor && !c.used) consider(c.x, c.z, 0.5);
    }
    if (bestPt) return { x: (bestPt as { x: number; z: number }).x, z: (bestPt as { x: number; z: number }).z, locked: true };

    // Default: throw 5.5m forward, clamped inside walls
    const tx = Math.max(1.2, Math.min(GRID_W - 2.2, p.x + fx * 5.5));
    const tz = Math.max(1.2, Math.min(GRID_D - 2.2, p.z + fz * 5.5));
    return { x: tx, z: tz, locked: false };
  }

  /** Primary combat action: Throw if holding a prop, otherwise Melee Shove (never accidental pickup). */
  brawlOrThrow(): boolean {
    if (this.end || this.vaultEnd > this.t) return false;
    if (this.heldProp) return this.throwProp();
    return this.melee();
  }

  pickupProp(): boolean {
    if (this.end || this.heldProp || this.vaultEnd > this.t) return false;
    const pr = this.nearProp;
    if (!pr) return false;
    pr.state = "held";
    this.heldProp = pr;
    this.sound("ding");
    this.say(`Cầm ${propLabels[pr.kind]}! Sẵn sàng ném!`);
    this.emit({
      kind: "popup",
      floor: this.p.floor,
      x: pr.x,
      z: pr.z,
      text: `NHẶT ${propLabels[pr.kind].toUpperCase()}`,
      color: "#ffdf45",
    });
    return true;
  }

  throwProp(): boolean {
    if (this.end || !this.heldProp || this.vaultEnd > this.t) return false;
    const pr = this.heldProp;
    this.heldProp = null;
    this.apron = 0;
    const target = this.getThrowTarget();
    const d = Math.hypot(target.x - this.p.x, target.z - this.p.z);
    const flight = Math.max(0.24, Math.min(0.54, d / 11));
    pr.state = "thrown";
    pr.floor = this.p.floor;
    pr.fromX = this.p.x;
    pr.fromZ = this.p.z;
    pr.x = this.p.x;
    pr.z = this.p.z;
    pr.toX = target.x;
    pr.toZ = target.z;
    pr.startT = this.t;
    pr.endT = this.t + flight;
    pr.yOffset = 1.1;
    if (!this.independentFacing) {
      this.p.yaw = Math.atan2(target.x - this.p.x, target.z - this.p.z);
    }
    this.meleeAnimUntil = this.t + 0.24;
    this.throwCount++;
    this.sound("vault");
    this.emit({
      kind: "bubble",
      actorId: this.hero,
      text: "NÉ RA!!",
      color: "#ffdf45",
    });
    return true;
  }

  melee(): boolean {
    if (this.end || this.vaultEnd > this.t || this.t < this.meleeCd) return false;
    this.meleeCd = this.t + 0.68;
    this.meleeAnimUntil = this.t + 0.28;
    this.apron = 0;
    this.meleeCount++;
    this.sound("slap");

    const p = this.p;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const moveName = ["ĐÁ TRƯỢT!", "VẢ MICRO!", "QUẤT TIỀN!"][this.hero] ?? "ĐẬP!";
    this.emit({
      kind: "wave",
      floor: p.floor,
      x: p.x + fx * 0.65,
      z: p.z + fz * 0.65,
      color: 0xffdf45,
      radius: 1.45,
    });

    let hitSomething = false;

    const canHit = (target: Node3D, range: number) => {
      if (target.floor !== p.floor) return false;
      const d = dist2D(p, target);
      if (d >= range) return false;
      if (d > 0.25) {
        const dot = ((target.x - p.x) * fx + (target.z - p.z) * fz) / d;
        if (dot < 0.3) return false;
      }
      return hasLineOfSight3D(this.level, p, target, this.t);
    };

    // 1. Hit nearby pursuers (directional forward cone + unobstructed line of sight + anti-stunlock poise)
    for (const e of this.enemies) {
      if (!e.active || !canHit(e, 1.9)) continue;
      const d = dist2D(p, e);
      const dx = d > 0.05 ? (e.x - p.x) / d : fx;
      const dz = d > 0.05 ? (e.z - p.z) / d : fz;
      if (e.shoveImmuneUntil > this.t) {
        // Post-recovery poise: repeated shove cannot stunlock indefinitely
        this.emit({
          kind: "popup",
          floor: e.floor,
          x: e.x,
          z: e.z,
          text: "KHÁNG ĐẨY!",
          color: "#ffb454",
        });
        this.emit({ kind: "bubble", actorId: e.id, text: "Đừng hòng đẩy nữa!", color: "#ffb454" });
        hitSomething = true;
        continue;
      }
      const knockMul = this.heat.drunk ? 1.35 : 1;
      this.hitEnemy(e, dx, dz, 0.95, 6.8 * knockMul, moveName);
      e.shoveImmuneUntil = this.t + 0.95 + 1.8;
      this.registerChaos("XÔ ĐẨY", 50, 4);
      hitSomething = true;
    }

    // 1b. Shove a parked service trolley in front
    const cart = this.nearTrolley;
    if (cart && canHit(cart, 1.85)) {
      this.pushTrolley(cart);
      hitSomething = true;
    }

    // 2. Hit nearby friendly NPCs (Đào / nhân viên)
    for (const n of this.cast) {
      if (n.panicUntil > this.t || !canHit(n, 1.8)) continue;
      const d = dist2D(p, n);
      const dx = d > 0.05 ? (n.x - p.x) / d : fx;
      const dz = d > 0.05 ? (n.z - p.z) / d : fz;
      this.hitFriendlyNPC(n, dx, dz);
      hitSomething = true;
    }

    // 3. Hit nearby environment devices (breaker / speaker) in front with clear sightline
    const dev = this.nearDevice;
    if (dev && canHit(dev, 1.9)) {
      this.triggerDevice(dev);
      hitSomething = true;
    }

    // 4. Smash glass VIP table directly in front (only if not behind a wall/closed door)
    const checkX = Math.round(p.x + fx * 1.15);
    const checkZ = Math.round(p.z + fz * 1.15);
    const frontObs = this.level.cells.get(cellKey(p.floor, checkX, checkZ));
    if (
      frontObs &&
      frontObs.kind === "table" &&
      !frontObs.broken &&
      hasLineOfSight3D(this.level, p, { floor: p.floor, x: checkX, z: checkZ }, this.t)
    ) {
      this.breakTable(frontObs);
      hitSomething = true;
    }

    if (hitSomething) {
      this.emit({ kind: "hitstop", ms: 50 });
      this.emit({ kind: "shake", power: 0.009, ms: 160 });
    }
    return true;
  }

  breakTable(obs: Obstacle3D, customLabel = "Vỡ bàn kính VIP"): boolean {
    if (obs.kind !== "table" || obs.broken) return false;
    obs.broken = true;
    obs.vaultable = false;
    for (let ix = obs.x; ix < obs.x + obs.w; ix++) {
      for (let iz = obs.z; iz < obs.z + obs.d; iz++) {
        const k = cellKey(obs.floor, ix, iz);
        if (this.level.cells.get(k) === obs) this.level.cells.delete(k);
      }
    }
    this.brokenTables++;
    this.points += 150;
    this.guideKey = "";
    this.sound("glass");
    const cx = obs.x + (obs.w - 1) / 2;
    const cz = obs.z + (obs.d - 1) / 2;
    this.addDamage(customLabel, 5_000_000, obs.floor, cx, cz);
    this.emit({ kind: "table_break", obstacleId: obs.id });
    this.emit({ kind: "burst", floor: obs.floor, x: cx, z: cz, color: 0xa6f4ff, count: 18 });
    this.emit({ kind: "shake", power: 0.011, ms: 200 });
    this.say("VỠ BÀN KÍNH VIP! +5.000.000Đ!");
    this.cue("brawl");
    this.registerChaos("VỠ BÀN VIP", 120, 7);
    this.alertPursuers(obs.floor, cx, cz, 10);
    return true;
  }

  alertPursuers(floor: number, x: number, z: number, radius = 9) {
    for (const e of this.enemies) {
      if (!e.active || e.until > this.t) continue;
      if (e.floor !== floor && !this.heat.radioAlert) continue;
      if (e.aiState === "pursuit") continue;
      if (e.floor === floor ? dist2D(e, { x, z }) <= radius : this.heat.radioAlert) {
        e.investigatePos = { floor, x: Math.round(x), z: Math.round(z) };
        e.aiState = "investigate";
        e.nextPlan = 0;
      }
    }
  }

  private zapEnemy(e: Actor3D) {
    e.until = Math.max(e.until, this.t + 2.8);
    e.aiState = "recovery";
    e.nextPlan = 0;
    this.systemicCombos++;
    this.sound("zap");
    this.cue("zap");
    this.addDamage("Giật điện nhân viên bằng vũng bia", 1_500_000, e.floor, e.x, e.z);
    this.emit({ kind: "zap", floor: e.floor, x: e.x, z: e.z });
    this.emit({ kind: "burst", floor: e.floor, x: e.x, z: e.z, color: 0x63fcff, count: 20 });
    this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "⚡ SỐC ĐIỆN COMBO!", color: "#63fcff" });
    this.emit({ kind: "bubble", actorId: e.id, text: "Á á á!! Tê rần cả người!!", color: "#63fcff" });
    this.registerChaos("SỐC ĐIỆN", 320, 9);
  }

  triggerDevice(dev: EnvDevice3D): boolean {
    if (dev.used) return false;
    dev.used = true;
    if (dev.kind === "breaker") {
      this.breakerBlackoutUntil = this.t + 6.0;
      this.breakerFloor = dev.floor;
      this.points += 120;
      this.sound("breaker");
      this.addDamage("Đập cầu dao điện", 3_000_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "burst", floor: dev.floor, x: dev.x, z: dev.z, color: 0xffe46b, count: 16 });
      this.emit({ kind: "shake", power: 0.01, ms: 180 });
      // Systemic Combo 1: Electrify every active puddle on this floor!
      let electrifiedAny = false;
      for (const h of this.hazards) {
        if (h.kind === "puddle" && h.floor === dev.floor && h.until > this.t) {
          h.electrified = true;
          h.until = Math.max(h.until, this.t + 5.5);
          electrifiedAny = true;
          this.emit({ kind: "zap", floor: h.floor, x: h.x, z: h.z });
          for (const e of this.enemies) {
            if (e.active && e.floor === h.floor && dist2D(e, h) < h.radius + 0.55) {
              this.zapEnemy(e);
            }
          }
        }
      }
      this.say(
        electrifiedAny
          ? "CÚP CẦU DAO + VŨNG BIA = SỐC ĐIỆN!"
          : "CÚP CẦU DAO! Chạy trong bóng tối 6s!",
      );
      this.cue(electrifiedAny ? "zap" : "breaker");
    } else if (dev.kind === "dj") {
      // Systemic Combo 5: DJ Booth Vinahouse Remix Drop!
      this.djDropUntil = this.t + 4.5;
      this.boost = Math.max(this.boost, this.t + 2.5);
      this.systemicCombos++;
      this.points += 220;
      this.sound("dj_drop");
      this.addDamage("Hỏng bàn DJ Vinahouse", 4_500_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "dj_drop", floor: dev.floor, x: dev.x, z: dev.z });
      this.emit({ kind: "wave", floor: dev.floor, x: dev.x, z: dev.z, color: 0x63fcff, radius: 5.5 });
      this.emit({ kind: "shake", power: 0.013, ms: 260 });
      for (const e of this.enemies) {
        if (e.active && e.floor === dev.floor && dist2D(e, dev) < 5.5) {
          e.until = Math.max(e.until, this.t + 3.2);
          e.aiState = "recovery";
          e.nextPlan = 0;
          this.emit({ kind: "bubble", actorId: e.id, text: "Nhạc căng quá! Chân tự quẩy!!", color: "#63fcff" });
        }
      }
      this.say("VINAHOUSE DROP! Cả sàn nhảy quên đòi nợ!");
      this.cue("dj");
      this.registerChaos("VINAHOUSE DROP", 300, 9);
    } else {
      // Speaker feedback screech: stuns everyone on same floor within 4m
      this.points += 150;
      this.sound("feedback");
      this.addDamage("Nổ dàn loa KTV", 8_000_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "wave", floor: dev.floor, x: dev.x, z: dev.z, color: 0xff52b8, radius: 4.2 });
      this.emit({ kind: "shake", power: 0.012, ms: 220 });
      for (const e of this.enemies) {
        if (e.active && e.floor === dev.floor && dist2D(e, dev) < 4.2) {
          e.until = Math.max(e.until, this.t + 2.2);
          e.nextPlan = 0;
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Thủng màng nhĩ!!", color: "#ff5c77" });
        }
      }
      this.say("RÚ MICRO DÀN LOA! Choáng diện rộng!");
      this.cue("speaker");
      this.registerChaos("NỔ DÀN LOA", 180, 7);
    }
    return true;
  }

  private hitEnemy(
    e: Actor3D,
    dirX: number,
    dirZ: number,
    stunSec: number,
    knockSpeed: number,
    label: string,
  ) {
    e.until = Math.max(e.until, this.t + stunSec);
    e.nextPlan = 0;
    e.knockVx = dirX * knockSpeed;
    e.knockVz = dirZ * knockSpeed;
    e.knockUntil = this.t + 0.28;
    this.points += 75;
    this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: label, color: "#ffdf45" });
    this.emit({ kind: "burst", floor: e.floor, x: e.x, z: e.z, color: 0xffdf45, count: 10 });

    if (e.id === 9) {
      // Manager gets enraged after stun wears off
      e.enragedUntil = Math.max(e.enragedUntil, e.until + 4.0);
      this.emit({ kind: "bubble", actorId: e.id, text: "Đền quán cho tao!!", color: "#ff5c77" });
    } else if (e.id === 10) {
      this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Rớt dùi cui rồi!", color: "#ffdf45" });
    } else if (e.id === 11) {
      // Accountant bursts receipts into the air
      this.points += 50;
      this.emit({ kind: "burst", floor: e.floor, x: e.x, z: e.z, color: 0xfff5d6, count: 18 });
      this.emit({ kind: "bubble", actorId: e.id, text: "Bay hết hóa đơn rồi!!", color: "#fff1c2" });
    }
    this.cue("brawl");
  }

  private hitFriendlyNPC(n: Actor3D, dirX: number, dirZ: number) {
    n.used = true;
    n.panicUntil = this.t + 5.5;
    n.knockVx = dirX * 4.5;
    n.knockVz = dirZ * 4.5;
    n.knockUntil = this.t + 0.22;
    this.sound("slap");
    this.addDamage(`Va trúng ${names[n.id]}`, 1_000_000, n.floor, n.x, n.z);

    const panicLines: Record<number, string> = {
      3: "Á! Rớt dép xịn em rồi!",
      4: "Đang live! Khách đập quán kìa!!",
      5: "Á á á! Lạc tông luôn rồi!",
      6: "Trời ơi xe đẩy trôi rồi!!",
      7: "Trừ lương bây giờ!",
      8: "Ghi thêm 1 triệu tiền giật mình!",
    };
    const msg = panicLines[n.id] ?? "Á! Đụng em rồi!";
    this.emit({ kind: "bubble", actorId: n.id, text: msg, color: "#ff9ac5" });
    this.say(`${names[n.id]}: “${msg}”`);
    this.cue("npc_hit");

    // My Livestream (id 4) enrages Manager!
    if (n.id === 4 && this.enemies[0]) {
      this.enemies[0].enragedUntil = Math.max(this.enemies[0].enragedUntil, this.t + 5.0);
    }
    // Nhi Xe Đẩy (id 6) launches a runaway service trolley down the hall!
    if (n.id === 6) {
      this.sound("trolley");
      this.trolleys.push({
        id: `tr_${this.hazardSeq++}`,
        floor: n.floor,
        x: n.x,
        z: n.z,
        vx: dirX * 8.5,
        vz: dirZ * 8.5,
        until: this.t + 2.2,
      });
      this.emit({
        kind: "popup",
        floor: n.floor,
        x: n.x,
        z: n.z,
        text: "XE ĐẨY ỦI TỚI!",
        color: "#63fcff",
      });
    }
  }

  private resolvePropImpact(pr: Prop3D) {
    pr.state = "broken";
    pr.yOffset = 0;
    const cost = propCosts[pr.kind];
    this.addDamage(`Vỡ ${propLabels[pr.kind]}`, cost, pr.floor, pr.x, pr.z);
    this.emit({ kind: "shake", power: 0.009, ms: 160 });

    const dirX = pr.toX - pr.fromX;
    const dirZ = pr.toZ - pr.fromZ;
    const len = Math.max(0.01, Math.hypot(dirX, dirZ));
    const nx = dirX / len;
    const nz = dirZ / len;

    const colorMap: Record<PropKind, number> = {
      beer_bucket: 0x72e9ff,
      fruit_tray: 0xff6c8e,
      shisha: 0xd9c2ff,
      towel_basket: 0xffffff,
    };
    this.emit({ kind: "burst", floor: pr.floor, x: pr.x, z: pr.z, color: colorMap[pr.kind], count: 16 });
    this.sound(pr.kind === "shisha" ? "smoke" : pr.kind === "towel_basket" ? "slap" : "glass");

    // Spawn floor hazard (check if thrown onto a stair/escalator entry for Iced Escalator combo!)
    if (pr.kind === "beer_bucket" || pr.kind === "fruit_tray") {
      const icedStair = this.level.stairs.some(
        (st) => st.fromFloor === pr.floor && dist2D(st, pr) < 2.4,
      );
      this.hazards.push({
        id: `hz_${this.hazardSeq++}`,
        kind: "puddle",
        floor: pr.floor,
        x: pr.x,
        z: pr.z,
        radius: 1.45,
        until: this.t + (icedStair ? 8.0 : 6.0),
        icedStair,
      });
      if (icedStair) {
        this.say("ĐÓNG BĂNG THANG CUỐN! Đối thủ bước vào là trượt dài!");
        this.emit({ kind: "popup", floor: pr.floor, x: pr.x, z: pr.z, text: "❄️ ĐÓNG BĂNG THANG!", color: "#72e9ff" });
      }
    } else if (pr.kind === "shisha") {
      this.hazards.push({
        id: `hz_${this.hazardSeq++}`,
        kind: "smoke",
        floor: pr.floor,
        x: pr.x,
        z: pr.z,
        radius: 3.2,
        until: this.t + 5.2,
      });
      this.emit({ kind: "wave", floor: pr.floor, x: pr.x, z: pr.z, color: 0xd9c2ff, radius: 3.2 });
      this.say("KHÓI SHISHA MÙ MỊT! Tàng hình 5s!");
    }

    // Impact enemies within 1.7m
    for (const e of this.enemies) {
      if (!e.active || e.floor !== pr.floor) continue;
      if (dist2D(e, pr) < 1.7) {
        const stun = pr.kind === "beer_bucket" ? 2.2 : pr.kind === "fruit_tray" ? 2.0 : 1.8;
        this.hitEnemy(e, nx, nz, stun, 5.5, `${propLabels[pr.kind].toUpperCase()}!`);
        if (e.id === 10 && (pr.kind === "towel_basket" || pr.kind === "shisha")) {
          this.guardBlindUntil = Math.max(this.guardBlindUntil, this.t + 2.8);
          this.emit({ kind: "bubble", actorId: e.id, text: "Tối thui! Ai tắt đèn pin?!", color: "#ffdf45" });
        }
      }
    }

    // Impact friendly NPCs within 1.5m
    for (const n of this.cast) {
      if (n.floor === pr.floor && n.panicUntil <= this.t && dist2D(n, pr) < 1.5) {
        this.hitFriendlyNPC(n, nx, nz);
      }
    }

    // Impact environment devices within 1.6m
    for (const dev of this.level.devices) {
      if (!dev.used && dev.floor === pr.floor && dist2D(dev, pr) < 1.6) {
        this.triggerDevice(dev);
      }
    }

    // Impact glass table at landing cell
    const hitObs = this.level.cells.get(cellKey(pr.floor, Math.round(pr.x), Math.round(pr.z)));
    if (hitObs && hitObs.kind === "table" && !hitObs.broken) {
      this.breakTable(hitObs);
    }
  }

  private inSmoke(pos: Node3D): boolean {
    return this.hazards.some(
      (h) => h.kind === "smoke" && h.until > this.t && h.floor === pos.floor && dist2D(h, pos) < h.radius,
    );
  }

  vault(): boolean {
    if (this.end) return false;
    const v = this.nearVault;
    if (!v) {
      // 160ms input buffer so pressing Vault just before a sofa/table triggers seamlessly
      this.vaultBufferUntil = this.t + 0.16;
      return false;
    }
    this.vaultBufferUntil = 0;
    this.vaultStart = this.t;
    this.vaultEnd = this.t + 0.42;
    // Phúc passive: Parkour Momentum — 2x faster vault recovery + post-vault speed burst!
    this.vaultCd = this.t + (this.hero === 0 ? 0.45 : 0.85);
    if (this.hero === 0) this.vaultBoostUntil = this.t + 1.5;
    this.vaultFrom = { x: this.p.x, z: this.p.z };
    this.vaultTo = v.dest;
    this.vaults++;
    this.sound("vault");
    this.emit({
      kind: "popup",
      floor: this.p.floor,
      x: this.p.x,
      z: this.p.z,
      text: this.hero === 0 ? "PARKOUR NỐI ĐÀ!" : "PARKOUR!",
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
    if (!d || (d.state === "slammed" && d.lockedUntil > this.t)) {
      this.slamBufferUntil = this.t + 0.16;
      return false;
    }
    // Prevent slamming while standing directly inside the doorway
    if (dist2D(this.p, d) < 0.65) {
      this.slamBufferUntil = this.t + 0.16;
      return false;
    }
    this.slamBufferUntil = 0;
    d.state = "slammed";
    d.angle = 0;
    d.lockedUntil = this.t + 2.2;
    this.doorAnimUntil = this.t + 0.34;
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
    let slammedPursuer = false;
    for (const e of this.enemies) {
      if (e.active && e.floor === d.floor && dist2D(e, d) < 1.8) {
        e.until = Math.max(e.until, this.t + 1.4);
        e.nextPlan = 0;
        slammedPursuer = true;
        this.emit({
          kind: "bubble",
          actorId: e.id,
          text: "Ái! Mở cửa ra!!",
          color: "#ff5c77",
        });
      }
    }
    if (slammedPursuer) this.registerChaos("SẬP CỬA TRÚNG MẶT", 90, 6);
    this.say("Sập cửa chặn truy đuổi!");
    this.alertPursuers(d.floor, d.x, d.z, 9);
    return true;
  }

  /** Gà passive helper: sonic resonance shatters intact VIP glass tables within radius */
  private gaSonicShatter(radius: number) {
    if (this.hero !== 1) return;
    for (const obs of this.level.obstacles) {
      if (obs.floor !== this.p.floor || obs.kind !== "table" || obs.broken) continue;
      const cx = obs.x + (obs.w - 1) / 2;
      const cz = obs.z + (obs.d - 1) / 2;
      if (dist2D(this.p, { x: cx, z: cz }) <= radius) {
        this.breakTable(obs, "Gà hét bể bàn kính VIP");
      }
    }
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
      this.gaSonicShatter(4.2);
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
      // Waiter Apron Bluff: delivering a held tray extends disguise instead of removing apron!
      if (this.canDeliverTray && this.deliverTray()) return;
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
    // Bon passive: Fake Black Card Bluff on visible pursuer (once per floor)
    const bluffTarget = this.nearBluffTarget;
    if (bluffTarget) {
      this.bluffPursuer(bluffTarget);
      return;
    }
    // Interactive DJ booth on Tầng 2 can also be triggered with E
    const dev = this.nearDevice;
    if (dev && dev.kind === "dj") {
      this.triggerDevice(dev);
      return;
    }
    // Signature parked service trolley push
    const tr = this.nearTrolley;
    if (tr) {
      this.pushTrolley(tr);
      return;
    }
    // Choose the closer of a nearby door or ground prop so a distant door never steals pickup.
    const d = this.nearDoor;
    const pr = this.nearProp;
    const canSlam =
      !!d && !(d.state === "slammed" && d.lockedUntil > this.t) && dist2D(this.p, d) >= 0.65;
    if (pr && (!canSlam || dist2D(this.p, pr) <= dist2D(this.p, d!))) {
      this.pickupProp();
      return;
    }
    if (canSlam) this.slamDoor();
  }

  guardSees(e: Actor3D, p: Node3D): boolean {
    if (!e.active || e.until > this.t || e.floor !== p.floor) return false;
    if (this.guardBlindUntil > this.t || this.inSmoke(p) || this.inSmoke(e)) return false;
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

  /** Horizontal movement relative to facing. step() limits diagonal speed. */
  viewMovement(right: number, forward: number) {
    const s = Math.sin(this.p.yaw);
    const c = Math.cos(this.p.yaw);
    return { x: forward * s - right * c, z: forward * c + right * s };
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
    const movedX = canStand(a.x + dx, a.z);
    if (movedX) a.x += dx;
    const movedZ = canStand(a.x, a.z + dz);
    if (movedZ) a.z += dz;
    // Smooth doorway corner-sliding for the player so 1m frames never snag during a sprint
    if (a === this.p && (!movedZ && Math.abs(dz) > 0.0005 && Math.abs(dx) < 0.001)) {
      for (const d of this.level.doors) {
        if (d.floor !== a.floor || (d.state === "slammed" && d.lockedUntil > this.t)) continue;
        if (Math.abs(d.z - (a.z + Math.sign(dz) * 0.55)) < 0.7 && Math.abs(d.x - a.x) > 0.02 && Math.abs(d.x - a.x) < 0.48) {
          const nudge = Math.sign(d.x - a.x) * Math.min(Math.abs(d.x - a.x), Math.abs(dz) * 0.85);
          if (canStand(a.x + nudge, a.z)) a.x += nudge;
          break;
        }
      }
    }
    if (Math.hypot(dx, dz) > 0.001) {
      if (a !== this.p || !this.independentFacing) a.yaw = Math.atan2(dx, dz);
      a.moving = true;
    } else {
      a.moving = false;
    }
  }

  step(dt: number, ix: number, iz: number) {
    if (this.end) return;
    const previousTime = this.t;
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
    if (this.chaosCombo && t > this.chaosUntil) this.chaosCombo = 0;

    // Consume buffered Vault / Slam inputs within 160ms window
    if (this.vaultBufferUntil > t && this.nearVault) {
      this.vault();
    }
    if (this.slamBufferUntil > t && this.nearDoor && dist2D(this.p, this.nearDoor) >= 0.65) {
      this.slamDoor();
    }

    // Record compact ghost trace every 0.25s for personal best & shared challenge replays
    if (t >= this.nextGhostSample) {
      this.nextGhostSample = t + 0.25;
      this.ghostTrace.push({
        t: Number(t.toFixed(2)),
        floor: p.floor,
        x: Number(p.x.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        yaw: Number(p.yaw.toFixed(2)),
      });
    }

    const nextEvt = [18, 42][this.fired];
    if (nextEvt !== undefined) {
      if (t >= nextEvt) this.fire(this.queue[this.fired++]);
      else if (t >= nextEvt - 2 && t - dt < nextEvt - 2)
        this.say("Sắp tới • " + events[this.queue[this.fired]]);
    }

    // Player movement, continuous stair traversal, or Vaulting arc
    // Include the frame crossing the end time so the arc reaches its exact landing.
    if (p.stairTransit) {
      const tr = p.stairTransit;
      const prog = Math.min(1, (t - tr.startT) / Math.max(0.01, tr.endT - tr.startT));
      p.x = tr.fromX + (tr.stair.x - tr.fromX) * prog;
      p.z = tr.fromZ + (tr.stair.landingZ - tr.fromZ) * prog;
      p.yOffset = (tr.toFloor - tr.fromFloor) * FLOOR_HEIGHT * prog;
      p.moving = true;
      if (prog >= 1) {
        p.floor = tr.toFloor;
        // Landing occupancy check: nudge 1 cell sideways if a pursuer is right on the landing
        let lx = tr.stair.x;
        const lz = tr.stair.landingZ;
        const occupied = this.enemies.some(
          (e) => e.active && e.floor === p.floor && dist2D(e, { x: lx, z: lz }) < 0.85,
        );
        if (occupied) {
          for (const dx of [1, -1]) {
            if (isCellWalkable(this.level, p.floor, lx + dx, lz, t, false)) {
              lx += dx;
              break;
            }
          }
        }
        p.x = lx;
        p.z = lz;
        p.yOffset = 0;
        p.stairTransit = null;
        this.stairCooldown = t + 0.9;
        const floorName = ["Tầng 1 · Sảnh", "Tầng 2 · Karaoke", "Tầng 3 · VIP"][p.floor];
        this.emit({
          kind: "popup",
          floor: p.floor,
          x: p.x,
          z: p.z,
          text: floorName.toUpperCase(),
          color: "#56ffb6",
        });
        if (tr.stair.isEscalator && tr.stair.escalatorDir === -1) {
          this.boost = Math.max(this.boost, t + 1.5);
        }
        // Pursuer Walkie-Talkie Radio Banter when descending to a new floor!
        if (p.floor < this.lastRadioFloor) {
          this.lastRadioFloor = p.floor;
          this.sound("radio");
          const speaker = p.floor === 1 ? "Quản lý → Bảo vệ" : "Bảo vệ → Kế toán";
          const radioLine =
            p.floor === 1
              ? "Alo Bảo vệ! Khách VIP 303 vừa lao xuống Tầng 2 Bar!"
              : "Báo động Tầng 1! Kế toán chặn ngay cửa kính EXIT!";
          this.emit({ kind: "radio", speaker, text: radioLine });
          this.cue(p.floor === 1 ? "radio2" : "radio1");
        }
      }
    } else if (this.vaultEnd > previousTime) {
      const prog = Math.min(
        1,
        (t - this.vaultStart) / Math.max(0.01, this.vaultEnd - this.vaultStart),
      );
      p.x = this.vaultFrom.x + (this.vaultTo.x - this.vaultFrom.x) * prog;
      p.z = this.vaultFrom.z + (this.vaultTo.z - this.vaultFrom.z) * prog;
      p.yOffset = prog === 1 ? 0 : Math.sin(prog * Math.PI) * 1.15;
      p.moving = true;
    } else {
      p.yOffset = 0;
      const remix = this.event === 4 || this.djDropUntil > t ? 1.25 : 1;
      const speed =
        3.6 *
        remix *
        (this.apron > t
          ? 0.55
          : Math.max(
              this.dash > t ? 1.8 : 1,
              this.boost > t ? 1.4 : 1,
              this.vaultBoostUntil > t ? 1.35 : 1,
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

      // Check stairs / escalators for continuous floor descent
      if (t >= this.stairCooldown && !p.stairTransit) {
        for (const st of this.level.stairs) {
          if (
            p.floor === st.fromFloor &&
            Math.abs(p.x - st.x) < 0.85 &&
            Math.abs(p.z - st.z) < 0.85
          ) {
            const dur = st.isEscalator ? (st.escalatorDir === -1 ? 0.62 : 1.35) : 0.85;
            p.stairTransit = {
              stair: st,
              startT: t,
              endT: t + dur,
              fromX: p.x,
              fromZ: p.z,
              fromFloor: st.fromFloor,
              toFloor: st.toFloor,
            };
            this.stairCooldown = t + dur + 0.9;
            this.sound("stair");
            const floorName = ["Tầng 1 · Sảnh", "Tầng 2 · Karaoke", "Tầng 3 · VIP"][st.toFloor];
            this.say(
              st.isEscalator && st.escalatorDir === 1
                ? `${floorName} (Ngược thang cuốn!)`
                : `Xuống ${floorName}!`,
            );
            break;
          }
        }
      }
    }

    this.updateGuide();

    // Check EXIT on Floor 0
    if (p.floor === 0 && dist2D(p, this.level.exit) < 1.2) {
      this.end = "win";
      const rank = this.computeRunRank();
      const baseEsc = 1000 + Math.floor(this.clock) * 20;
      this.points += Math.round(baseEsc * heatMultiplier(this.heat)) + rank.bonus;
      return;
    }

    // VIP 301 Singing Crowd Distraction (entering VIP 301 on foot wakes up drunk party guests!)
    if (!this.vip301PartyUsed && !p.stairTransit && p.floor === 2 && p.x <= 5.4 && p.z >= 17) {
      this.vip301PartyUsed = true;
      this.vip301PartyUntil = t + 5.5;
      this.say("Phòng VIP 301 đang nhậu! Chú Bảy giữ chân quản lý 5,5s!");
      this.emit({ kind: "popup", floor: 2, x: 3.5, z: 19, text: "🍻 VIP 301 MỜI LY!", color: "#ffdf45" });
      this.emit({ kind: "wave", floor: 2, x: 3.5, z: 19, color: 0xffdf45, radius: 3.2 });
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
        if (a.id === 12 && this.hero === 1) {
          // Gà passive: picking up a golden mic emits a sonic wave shattering nearby glass tables!
          this.gaSonicShatter(3.2);
          this.emit({ kind: "wave", floor: a.floor, x: a.x, z: a.z, color: 0x5ff6ff, radius: 3.2 });
          for (const e of this.enemies) {
            if (e.active && e.floor === a.floor && dist2D(e, a) < 3.2) {
              e.until = Math.max(e.until, t + 0.9);
            }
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

    // Update held prop & thrown props parabolic flight
    if (this.heldProp) {
      this.heldProp.floor = p.floor;
      this.heldProp.x = p.x + Math.sin(p.yaw) * 0.45;
      this.heldProp.z = p.z + Math.cos(p.yaw) * 0.45;
      this.heldProp.yOffset = 1.05 + p.yOffset;
    }
    for (const pr of this.props) {
      if (pr.state !== "thrown") continue;
      const dur = Math.max(0.01, pr.endT - pr.startT);
      const prog = Math.min(1, (t - pr.startT) / dur);
      pr.x = pr.fromX + (pr.toX - pr.fromX) * prog;
      pr.z = pr.fromZ + (pr.toZ - pr.fromZ) * prog;
      pr.yOffset = 0.25 + Math.sin(prog * Math.PI) * 1.45;
      // Early impact if hitting a solid wall or glass table mid-flight
      const obs = this.level.cells.get(cellKey(pr.floor, Math.round(pr.x), Math.round(pr.z)));
      if (prog >= 1 || (obs && (obs.kind === "wall" || (obs.kind === "table" && !obs.broken)))) {
        this.resolvePropImpact(pr);
      }
    }

    // Expire floor hazards (puddles, smoke)
    this.hazards = this.hazards.filter((h) => h.until > t);

    // Update service trolleys (parked or runaway)
    for (let i = this.trolleys.length - 1; i >= 0; i--) {
      const tr = this.trolleys[i];
      if (tr.parked) continue;
      if (tr.until <= t) {
        this.trolleys.splice(i, 1);
        continue;
      }
      const nx = tr.x + tr.vx * dt;
      const nz = tr.z + tr.vz * dt;
      // Systemic Combo 3: Service Trolley Breaching Ram blasts through closed/slammed doors!
      const hitDoor = this.level.doorCells.get(cellKey(tr.floor, Math.round(nx), Math.round(nz)));
      if (hitDoor && (hitDoor.state === "slammed" || hitDoor.state === "closed")) {
        hitDoor.state = "open";
        hitDoor.angle = 1.65;
        hitDoor.lockedUntil = 0;
        this.systemicCombos++;
        this.sound("door_slam");
        this.cue("breach");
        this.addDamage("Xe đẩy tông bung cửa VIP", 1_800_000, hitDoor.floor, hitDoor.x, hitDoor.z);
        this.emit({ kind: "door_breach", doorId: hitDoor.id });
        this.emit({ kind: "burst", floor: hitDoor.floor, x: hitDoor.x, z: hitDoor.z, color: 0xffdf45, count: 18 });
        this.emit({ kind: "shake", power: 0.013, ms: 220 });
        this.emit({ kind: "popup", floor: hitDoor.floor, x: hitDoor.x, z: hitDoor.z, text: "💥 TÔNG BUNG CỬA!", color: "#ffdf45" });
        const sp = Math.max(0.01, Math.hypot(tr.vx, tr.vz));
        for (const e of this.enemies) {
          if (e.active && e.floor === hitDoor.floor && dist2D(e, hitDoor) < 2.4) {
            this.hitEnemy(e, tr.vx / sp, tr.vz / sp, 2.6, 7.0, "TÔNG BUNG CỬA!");
          }
        }
        this.registerChaos("TÔNG BUNG CỬA", 280, 9);
      }
      const hitObs = this.level.cells.get(cellKey(tr.floor, Math.round(nx), Math.round(nz)));
      if (hitObs) {
        if (hitObs.kind === "table" && !hitObs.broken) this.breakTable(hitObs);
        this.emit({ kind: "burst", floor: tr.floor, x: tr.x, z: tr.z, color: 0xffdf45, count: 10 });
        this.trolleys.splice(i, 1);
        continue;
      }
      tr.x = nx;
      tr.z = nz;
      for (const e of this.enemies) {
        if (e.active && e.floor === tr.floor && dist2D(e, tr) < 1.05 && e.until <= t) {
          const sp = Math.max(0.01, Math.hypot(tr.vx, tr.vz));
          this.hitEnemy(e, tr.vx / sp, tr.vz / sp, 2.4, 6.5, "ỦI BAY!");
          this.registerChaos("XE ĐẨY ỦI BAY", 140, 8);
        }
      }
    }

    // Panicking friendly NPCs (Đào running around after being bumped/hit)
    for (const n of this.cast) {
      if (n.knockUntil > t) {
        this.moveActor(n, n.knockVx * dt, n.knockVz * dt);
        continue;
      }
      if (n.panicUntil > t) {
        const ang = Math.sin(t * 2.5 + n.id * 1.7) * Math.PI;
        this.moveActor(n, Math.sin(ang) * 2.9 * dt, Math.cos(ang) * 2.9 * dt);
        // Panicking NPC physically bumps & slows pursuers!
        for (const e of this.enemies) {
          if (e.active && e.floor === n.floor && e.until <= t && dist2D(e, n) < 0.95) {
            e.until = Math.max(e.until, t + 0.85);
            this.emit({ kind: "bubble", actorId: e.id, text: "Tránh ra coi!!", color: "#ff9ac5" });
          }
        }
      } else {
        n.moving = false;
      }
    }

    // Pursuer AI across all 3 floors:
    // Progression activates each floor's pursuer immediately on arrival; time drives escalation.
    const remix = this.event === 4 ? 1.25 : 1;
    const escalation = this.clock <= 25 ? 1.12 : this.clock <= 50 ? 1.06 : 1;
    for (const [i, e] of this.enemies.entries()) {
      const floorThreshold = [2, 1, 0][i];
      const wasActive = e.active;
      e.active = e.active || p.floor <= floorThreshold || this.clock <= [100, 60, 30][i];
      if (!wasActive && e.active) {
        e.aiState = "investigate";
        e.investigatePos = { floor: e.floor, x: Math.round(p.x), z: Math.round(p.z) };
        e.nextPlan = 0;
      }
      e.moving = false;
      if (!e.active) continue;

      // Knockback physics (runs even while stunned; smashing into a glass table shatters it!)
      if (e.knockUntil > t) {
        e.aiState = "recovery";
        const nx = e.x + e.knockVx * dt;
        const nz = e.z + e.knockVz * dt;
        const hitObs = this.level.cells.get(cellKey(e.floor, Math.round(nx), Math.round(nz)));
        if (hitObs && hitObs.kind === "table" && !hitObs.broken) {
          this.breakTable(hitObs);
          e.until = Math.max(e.until, t + 2.5);
          e.knockUntil = 0;
          this.emit({ kind: "hitstop", ms: 65 });
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Vỡ bàn VIP rồi!!", color: "#ff5c77" });
        } else if (!isCellWalkable(this.level, e.floor, Math.round(nx), Math.round(nz), t, false)) {
          e.until = Math.max(e.until, t + 0.4);
          e.knockUntil = 0;
        } else {
          e.x = nx;
          e.z = nz;
        }
        continue;
      }

      if (e.until > t || this.event === 5 || this.event === 11) {
        e.aiState = "recovery";
        continue;
      }

      // Slip on beer/fruit puddle hazard (Electrified Puddle zap OR Iced Escalator tumble!)
      const puddle = this.hazards.find(
        (h) => h.kind === "puddle" && h.floor === e.floor && dist2D(h, e) < h.radius,
      );
      if (puddle) {
        if (puddle.electrified) {
          this.zapEnemy(e);
        } else if (puddle.icedStair) {
          e.until = Math.max(e.until, t + 2.6);
          e.aiState = "recovery";
          e.nextPlan = 0;
          this.systemicCombos++;
          this.sound("slipper");
          this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "❄️ TRƯỢT THANG CUỐN!", color: "#72e9ff" });
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Trượt dài xuống lầu luôn!!", color: "#72e9ff" });
          this.registerChaos("TRƯỢT THANG CUỐN", 220, 8);
        } else {
          e.until = Math.max(e.until, t + 1.35);
          e.aiState = "recovery";
          e.nextPlan = 0;
          this.sound("slipper");
          this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "TRƯỢT TÉ!", color: "#72e9ff" });
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái chà trơn quá!!", color: "#72e9ff" });
        }
        continue;
      }

      // VIP 301 Drunk Party Guests stall any pursuer entering VIP 301 during the cheer!
      if (this.vip301PartyUntil > t && e.floor === 2 && e.x <= 5.4 && e.z >= 17) {
        e.until = Math.max(e.until, t + 2.0);
        e.aiState = "recovery";
        this.emit({ kind: "bubble", actorId: e.id, text: "Khoan chú Bảy, em đang đuổi khách!!", color: "#ffdf45" });
        continue;
      }

      // Systemic Combo 4: Blind/Smoke Friendly-Fire Collision & Blind Manager Self-Table-Smash!
      const enemyBlinded = this.isBlackout || this.inSmoke(e);
      if (enemyBlinded) {
        let collided = false;
        for (const other of this.enemies) {
          if (other !== e && other.active && other.floor === e.floor && other.until <= t && dist2D(e, other) < 1.05) {
            e.until = Math.max(e.until, t + 1.8);
            other.until = Math.max(other.until, t + 1.8);
            e.aiState = other.aiState = "recovery";
            this.systemicCombos++;
            this.sound("slap");
            this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "💥 TÔNG NHAU TRONG KHÓI!", color: "#ff9ef0" });
            this.emit({ kind: "bubble", actorId: e.id, text: "Ủa sếp?! Tối thui tông trúng nhau!!", color: "#ff9ef0" });
            this.registerChaos("TÔNG NHAU TRONG KHÓI", 250, 8);
            collided = true;
            break;
          }
        }
        if (collided) continue;
        if (i === 0 && (this.bossLungeUntil > t || e.enragedUntil > t)) {
          const aheadX = Math.round(e.x + Math.sin(e.yaw) * 0.95);
          const aheadZ = Math.round(e.z + Math.cos(e.yaw) * 0.95);
          const hitTbl = this.level.cells.get(cellKey(e.floor, aheadX, aheadZ));
          if (hitTbl && hitTbl.kind === "table" && !hitTbl.broken) {
            this.systemicCombos++;
            this.breakTable(hitTbl, "Quản lý tự té bể bàn (tính cho khách)");
            e.until = Math.max(e.until, t + 2.4);
            e.aiState = "recovery";
            this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Tự té bể bàn… tính cho khách luôn!!", color: "#ff5c77" });
            this.registerChaos("QUẢN LÝ TỰ PHÁ QUÁN", 300, 10);
            continue;
          }
        }
      }

      const playerInSmoke = this.inSmoke(p);
      const visible =
        !playerInSmoke &&
        e.floor === p.floor &&
        dist2D(p, e) < (this.isBlackout ? 4 : 11) &&
        hasLineOfSight3D(this.level, p, e, t);

      if (this.lure > t) {
        e.aiState = "investigate";
        e.target = { ...this.lurePos };
      } else if ((visible || this.shoe > t || this.spot > t) && this.apron <= t) {
        e.aiState = "pursuit";
        e.lastSeen = { floor: p.floor, x: Math.round(p.x), z: Math.round(p.z) };
        e.searchUntil = t + (this.clock <= 30 ? 5.5 : 4.0);
        e.investigatePos = null;
        e.target = { ...e.lastSeen };
      } else if (e.lastSeen && e.searchUntil > t && this.apron <= t) {
        // Sight lost (around a corner, closed door, or smoke): search last known position
        e.aiState = "search";
        e.target = { ...e.lastSeen };
        if (e.floor === e.lastSeen.floor && dist2D(e, e.lastSeen) < 0.75) {
          e.searchUntil = Math.min(e.searchUntil, t + 0.8);
        }
      } else if (e.investigatePos && this.apron <= t) {
        e.aiState = "investigate";
        e.target = { ...e.investigatePos };
        if (e.floor === e.investigatePos.floor && dist2D(e, e.investigatePos) < 0.9) {
          e.investigatePos = null;
          e.aiState = "routine";
        }
      } else {
        e.lastSeen = null;
        e.aiState = "routine";
        if (e.floor === e.target.floor && dist2D(e, e.target) < 0.8) {
          e.target =
            dist2D(e.target, e.home) < 0.8
              ? { floor: e.home.floor, x: Math.min(GRID_W - 2, e.home.x + 6), z: e.home.z }
              : { ...e.home };
        }
      }

      const chase = e.aiState === "pursuit";

      if (t >= e.nextPlan) {
        e.nextPlan = t + 0.35;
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

      // Continuous pursuer stair traversal
      if (e.stairTransit) {
        const tr = e.stairTransit;
        const prog = Math.min(1, (t - tr.startT) / Math.max(0.01, tr.endT - tr.startT));
        e.x = tr.fromX + (tr.stair.x - tr.fromX) * prog;
        e.z = tr.fromZ + (tr.stair.landingZ - tr.fromZ) * prog;
        e.yOffset = (tr.toFloor - tr.fromFloor) * FLOOR_HEIGHT * prog;
        e.moving = true;
        if (prog >= 1) {
          e.floor = tr.toFloor;
          e.x = tr.stair.x;
          e.z = tr.stair.landingZ;
          e.yOffset = 0;
          e.stairTransit = null;
          e.nextPlan = 0;
        }
        continue;
      }

      const nextNode = e.route[0];
      if (nextNode) {
        if (nextNode.floor !== e.floor) {
          // Begin continuous stair descent/ascent between floors
          const matchStair = this.level.stairs.find(
            (s) =>
              (s.fromFloor === e.floor && s.toFloor === nextNode.floor && Math.abs(s.x - e.x) < 1.5) ||
              (s.toFloor === e.floor && s.fromFloor === nextNode.floor && Math.abs(s.x - e.x) < 1.5),
          );
          const stairObj: StairLink = matchStair ?? {
            id: "st_dyn",
            fromFloor: e.floor,
            toFloor: nextNode.floor,
            x: nextNode.x,
            z: e.z,
            landingZ: nextNode.z,
            isEscalator: false,
            escalatorDir: -1,
          };
          e.stairTransit = {
            stair: { ...stairObj, x: nextNode.x, landingZ: nextNode.z },
            startT: t,
            endT: t + 0.95,
            fromX: e.x,
            fromZ: e.z,
            fromFloor: e.floor,
            toFloor: nextNode.floor,
          };
          e.route.shift();
        } else {
          const d = dist2D(nextNode, e);
          const lunge = i === 0 && this.bossLungeUntil > t ? 1.22 : 1;
          const rage = e.enragedUntil > t ? 1.12 : 1;
          const stateMul =
            e.aiState === "pursuit"
              ? 1
              : e.aiState === "investigate"
                ? 0.9
                : e.aiState === "search"
                  ? 0.84
                  : 0.78;
          const heatSpeed = this.heat.radioAlert ? 1.12 : 1;
          const speed =
            [3.05, 3.2, 2.4][i] *
            stateMul *
            escalation *
            heatSpeed *
            lunge *
            rage *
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

      // Capture / One-Slipper Rescue check (cannot capture mid-vault or mid-stairwell)
      if (
        e.floor === p.floor &&
        !p.stairTransit &&
        !e.stairTransit &&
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
          this.registerChaos("RỚT DÉP TỔ ONG", 80, 6);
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
