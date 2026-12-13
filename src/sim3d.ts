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

export const KO_REVIVE_SEC = 60;

export const names: string[] = [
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
  "Bảo vệ Bar",
  "Kế toán trưởng",
  "Mic vàng",
  "Trái cây",
  "Tăng lực",
  "Đồng hồ",
  "Vỏ chuối",
  "Nắp bia",
  "Phục vụ T3",
  "Phục vụ Bar",
  "Bảo vệ Sảnh",
];

export function actorName(id: number): string {
  return names[id] ?? `Nhân viên #${id}`;
}

export const skills = [
  "Đại gia tốc độ",
  "Giọng ca hủy diệt",
  "Mưa tiền âm phủ",
];

export const heroPassives = [
  "Parkour nối đà (+35% tốc sau nhảy, hồi nhanh 2×)",
  "115 HP · Micro +20% sát thương & hét vỡ bàn kính VIP",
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

export type PropKind =
  | "mic"
  | "flower_pot"
  | "beer_bottle"
  | "broken_bottle"
  | "beer_bucket"
  | "fruit_tray"
  | "shisha"
  | "bar_stool"
  | "mic_stand"
  | "extinguisher"
  | "baton"
  | "towel_basket";

export interface WeaponSpec {
  label: string;
  icon: string;
  meleeDmg: number;
  throwDmg: number;
  range: number;
  arcDot: number;
  cooldown: number;
  knockback: number;
  stun: number;
  durability: number;
  cost: number;
  heavy: boolean;
  cleave: boolean;
}

export const WEAPON_SPECS: Record<PropKind, WeaponSpec> = {
  mic: {
    label: "Micro Karaoke",
    icon: "🎤",
    meleeDmg: 24,
    throwDmg: 42,
    range: 2.2,
    arcDot: 0.25,
    cooldown: 0.34,
    knockback: 5.5,
    stun: 0.75,
    durability: 6,
    cost: 600_000,
    heavy: false,
    cleave: false,
  },
  flower_pot: {
    label: "Chậu hoa KTV",
    icon: "🪴",
    meleeDmg: 44,
    throwDmg: 64,
    range: 2.25,
    arcDot: 0.2,
    cooldown: 0.56,
    knockback: 8.6,
    stun: 1.5,
    durability: 2,
    cost: 1_500_000,
    heavy: true,
    cleave: true,
  },
  beer_bottle: {
    label: "Chai bia",
    icon: "🍾",
    meleeDmg: 32,
    throwDmg: 48,
    range: 2.15,
    arcDot: 0.25,
    cooldown: 0.36,
    knockback: 5.8,
    stun: 0.9,
    durability: 2,
    cost: 450_000,
    heavy: false,
    cleave: false,
  },
  broken_bottle: {
    label: "Cổ chai sắc",
    icon: "🔪",
    meleeDmg: 50,
    throwDmg: 54,
    range: 2.05,
    arcDot: 0.25,
    cooldown: 0.28,
    knockback: 4.8,
    stun: 1.0,
    durability: 1,
    cost: 300_000,
    heavy: false,
    cleave: false,
  },
  beer_bucket: {
    label: "Xô đá bia",
    icon: "🪣",
    meleeDmg: 30,
    throwDmg: 44,
    range: 2.2,
    arcDot: 0.2,
    cooldown: 0.48,
    knockback: 7.0,
    stun: 1.15,
    durability: 3,
    cost: 1_200_000,
    heavy: false,
    cleave: true,
  },
  fruit_tray: {
    label: "Đĩa trái cây",
    icon: "🍉",
    meleeDmg: 26,
    throwDmg: 38,
    range: 2.25,
    arcDot: 0.12,
    cooldown: 0.44,
    knockback: 6.4,
    stun: 1.0,
    durability: 3,
    cost: 2_000_000,
    heavy: false,
    cleave: true,
  },
  shisha: {
    label: "Bình Shisha",
    icon: "💨",
    meleeDmg: 38,
    throwDmg: 48,
    range: 2.3,
    arcDot: 0.2,
    cooldown: 0.54,
    knockback: 7.8,
    stun: 1.35,
    durability: 2,
    cost: 3_500_000,
    heavy: true,
    cleave: false,
  },
  bar_stool: {
    label: "Ghế bar VIP",
    icon: "🪑",
    meleeDmg: 52,
    throwDmg: 68,
    range: 2.45,
    arcDot: 0.15,
    cooldown: 0.62,
    knockback: 10.2,
    stun: 1.6,
    durability: 3,
    cost: 2_500_000,
    heavy: true,
    cleave: true,
  },
  mic_stand: {
    label: "Chân micro đứng",
    icon: "🎙️",
    meleeDmg: 32,
    throwDmg: 48,
    range: 2.75,
    arcDot: -0.05, // 190-degree wide polearm sweep
    cooldown: 0.46,
    knockback: 7.4,
    stun: 1.1,
    durability: 5,
    cost: 1_800_000,
    heavy: false,
    cleave: true,
  },
  extinguisher: {
    label: "Bình chữa cháy",
    icon: "🧯",
    meleeDmg: 42,
    throwDmg: 58,
    range: 2.2,
    arcDot: 0.2,
    cooldown: 0.58,
    knockback: 8.8,
    stun: 1.45,
    durability: 3,
    cost: 2_200_000,
    heavy: true,
    cleave: true,
  },
  baton: {
    label: "Dùi cui bảo vệ",
    icon: "🏏",
    meleeDmg: 36,
    throwDmg: 52,
    range: 2.35,
    arcDot: 0.2,
    cooldown: 0.36,
    knockback: 6.8,
    stun: 0.85,
    durability: 10,
    cost: 0,
    heavy: false,
    cleave: false,
  },
  towel_basket: {
    label: "Giỏ khăn lạnh",
    icon: "🧺",
    meleeDmg: 22,
    throwDmg: 34,
    range: 2.15,
    arcDot: 0.2,
    cooldown: 0.4,
    knockback: 5.5,
    stun: 0.95,
    durability: 3,
    cost: 800_000,
    heavy: false,
    cleave: false,
  },
};

export const propLabels: Record<PropKind, string> = Object.fromEntries(
  (Object.keys(WEAPON_SPECS) as PropKind[]).map((k) => [k, WEAPON_SPECS[k].label]),
) as Record<PropKind, string>;

export const propCosts: Record<PropKind, number> = Object.fromEntries(
  (Object.keys(WEAPON_SPECS) as PropKind[]).map((k) => [k, WEAPON_SPECS[k].cost]),
) as Record<PropKind, number>;

export const propIcons: Record<PropKind, string> = Object.fromEntries(
  (Object.keys(WEAPON_SPECS) as PropKind[]).map((k) => [k, WEAPON_SPECS[k].icon]),
) as Record<PropKind, string>;

export interface Prop3D {
  id: string;
  kind: PropKind;
  floor: number;
  x: number;
  z: number;
  state: "ground" | "held" | "stowed" | "thrown" | "broken";
  durability: number;
  maxDurability: number;
  gold?: boolean;
  dropLockUntil?: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  startT: number;
  endT: number;
  yOffset: number;
  targetDiscoId?: string;
}

export interface HealDrop3D {
  id: string;
  floor: number;
  x: number;
  z: number;
  amount: number;
  kind: "fruit_heal" | "drink_heal" | "slipper_heal";
  used: boolean;
}

export interface Hazard3D {
  id: string;
  kind: "puddle" | "smoke" | "foam";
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

export interface CrosshairTarget {
  kind: "enemy" | "npc" | "device" | "table" | "door";
  label: string;
  finisherReady?: boolean;
  blocking?: boolean;
  counterWindow?: boolean;
  hp?: number;
  maxHp?: number;
}

export type Sim3DFX =
  | { kind: "popup"; floor: number; x: number; z: number; text: string; color: string }
  | { kind: "bubble"; actorId: number; text: string; color?: string }
  | { kind: "burst"; floor: number; x: number; z: number; color: number; count?: number }
  | { kind: "wave"; floor: number; x: number; z: number; color: number; radius: number }
  | { kind: "shake"; power: number; ms: number }
  | { kind: "hitstop"; ms: number }
  | { kind: "hitmarker"; crit?: boolean; ko?: boolean }
  | { kind: "player_hit"; dirX: number; dirZ: number; dmg: number }
  | { kind: "door_slam"; doorId: string }
  | { kind: "door_breach"; doorId: string }
  | { kind: "table_break"; obstacleId: string }
  | { kind: "disco_drop"; deviceId: string; floor: number; x: number; z: number }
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

export type ActorRole =
  | "hero"
  | "npc"
  | "manager"
  | "guard"
  | "accountant"
  | "waiter";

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
  role: ActorRole;
  floor: number;
  x: number;
  z: number;
  yOffset: number; // local vertical height above floor (for vaulting/stairs)
  yaw: number; // facing angle in radians
  hp: number;
  maxHp: number;
  koUntil: number; // > t means knocked out lying on the floor; revives at koUntil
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
  attackWindupUntil: number;
  attackHitDone: boolean;
  attackCdUntil: number;
  blockingUntil: number;
  consecutiveHits: number;
  lastHitT: number;
  weaponDropped: boolean;
}

export function shuffle<T>(a: T[], random = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeActor3D(
  id: number,
  floor: number,
  x: number,
  z: number,
  role: ActorRole = "npc",
  maxHp = 60,
): Actor3D {
  const home = { floor, x, z };
  return {
    id,
    role,
    floor,
    x,
    z,
    yOffset: 0,
    yaw: Math.PI, // facing -z toward VIP doorway / exit
    hp: maxHp,
    maxHp,
    koUntil: 0,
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
    attackWindupUntil: 0,
    attackHitDone: false,
    attackCdUntil: 0,
    blockingUntil: 0,
    consecutiveHits: 0,
    lastHitT: -10,
    weaponDropped: false,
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
  healDrops: HealDrop3D[] = [];

  clock = 120;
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
  hurtUntil = 0;

  // 2-Slot Auto-Pickup Weapon Inventory
  weaponSlots: [Prop3D | null, Prop3D | null] = [null, null];
  activeSlot: 0 | 1 = 0;

  // First-person fighter counters & animations
  vaults = 0;
  slams = 0;
  meleeCount = 0;
  throwCount = 0;
  kickCount = 0;
  parryCount = 0;
  finisherCount = 0;
  koCount = 0;
  npcKoCount = 0;
  brokenTables = 0;
  damageBill = 0;
  damageLog: DamageEntry[] = [];

  vaultStart = 0;
  vaultEnd = 0;
  vaultFrom = { x: 0, z: 0 };
  vaultTo = { x: 0, z: 0 };
  vaultCd = 0;
  vaultBoostUntil = 0;
  vaultAttackUsed = false;
  vaultBufferUntil = 0;
  slamBufferUntil = 0;
  stairCooldown = 0;

  meleeCd = 0;
  meleeAnimUntil = 0;
  meleeAnimHeavy = false;
  kickCd = 0;
  kickAnimUntil = 0;
  doorAnimUntil = 0;
  breakerBlackoutUntil = 0;
  breakerFloor = -1;
  guardBlindUntil = 0;
  djDropUntil = 0;

  // KTV Hype ("Độ Quẩy") & Systemic Chaos Combos
  hype = 0;
  hypeOverdriveUntil = 0;
  lastCombatT = -10;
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
  hazards: Hazard3D[] = [];
  trolleys: Trolley3D[] = [];
  private hazardSeq = 0;
  private propSeq = 0;

  // Status timers
  boost = 0;
  shoe = 0;
  apron = 0;
  dash = 0;
  slide = 0;
  lure = 0;
  lurePos: Node3D = { floor: 2, x: 13.5, z: 24 };
  paper = 0;
  paperPos: Node3D = { floor: 2, x: 13.5, z: 24 };
  bossLungeUntil = 0;
  bossLungeCd = 6;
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
  notice = "Lướt qua Micro / Chậu hoa để tự nhặt vũ khí! Chạy xuống Tầng 1 EXIT!";
  expire = 4.5;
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
    if (this.map === 4) this.clock = 95; // Đế Vương Penthouse high-stakes timer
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
    this.notice = `Hóa đơn ${billAmt.toLocaleString("vi-VN")}Đ · Ví 47.000Đ! Tự nhặt vũ khí & mở đường xuống Tầng 1!`;
    this.expire = 4.5;
    this.queue = shuffle(
      Array.from({ length: 12 }, (_, i) => i),
      this.random,
    );

    const s = this.level.start;
    const heroMaxHp = hero === 1 ? 115 : 100;
    this.p = makeActor3D(hero, s.floor, s.x, s.z, "hero", heroMaxHp);

    // 6 Pursuers (2 per floor) with distinct First-Person Fighter archetypes:
    // [0] Manager (F2, 100 HP) - active immediately, investigates VIP 303
    // [1] Guard Bar (F1, 125 HP) - activates on Floor 1 or clock <= 90, can Block & drops Baton
    // [2] Accountant (F0, 85 HP) - activates on Floor 0 or clock <= 55, drops receipt snare
    // [3] Waiter T3 (F2, 65 HP) - fast skirmisher patrolling North Lounge on F2
    // [4] Waiter Bar (F1, 65 HP) - fast skirmisher patrolling West Bar on F1
    // [5] Lobby Guard (F0, 110 HP) - blocks & guards Red Carpet near EXIT on F0
    this.enemies = [
      makeActor3D(9, 2, 13.5, 16, "manager", 100),
      makeActor3D(10, 1, 14, 9, "guard", 125),
      makeActor3D(11, 0, 22, 6, "accountant", 85),
      makeActor3D(18, 2, 19, 8, "waiter", 65),
      makeActor3D(19, 1, 7, 14, "waiter", 65),
      makeActor3D(20, 0, 13.5, 6, "guard", 110),
    ];
    // Manager starts outside VIP 303 doorway and moves to investigate
    this.enemies[0].aiState = "investigate";
    this.enemies[0].investigatePos = { floor: 2, x: 13, z: 19 };
    this.enemies[1].active = false;
    this.enemies[2].active = false;
    this.enemies[3].active = true;
    this.enemies[4].active = false;
    this.enemies[5].active = false;

    // All 6 friendly KTV NPCs (2 per floor, 60 HP each — help via E OR KO for loot!)
    const picks = shuffle([3, 4, 5, 6, 7, 8], this.random);
    this.cast = [
      makeActor3D(picks[0], 2, 16.5, 17.5, "npc", 60),
      makeActor3D(picks[1], 2, 6, 22, "npc", 60),
      makeActor3D(picks[2], 1, 9, 13.5, "npc", 60),
      makeActor3D(picks[3], 1, 20, 14, "npc", 60),
      makeActor3D(picks[4], 0, 7, 16, "npc", 60),
      makeActor3D(picks[5], 0, 18, 12, "npc", 60),
    ];

    // Score & Healing/Buff Pickups across all 3 floors
    // (12=gold mic, 13=fruit +20HP, 14=energy +15HP+speed, 15=clock +5s, 16=banana)
    const itemSpecs: [number, number, number, number][] = [
      // Floor 2
      [12, 2, 10.5, 22.5],
      [13, 2, 16, 17],
      [14, 2, 6, 14],
      [15, 2, 23, 9],
      [13, 2, 13.5, 6.5],
      // Floor 1
      [12, 1, 9, 5],
      [13, 1, 18, 6],
      [14, 1, 6, 13.5],
      [16, 1, 14, 16],
      [12, 1, 22, 13.5],
      [13, 1, 13.5, 21.5],
      // Floor 0
      [15, 0, 6, 22],
      [14, 0, 22, 22],
      [13, 0, 13.5, 17],
      [12, 0, 10, 11],
      [13, 0, 17, 7],
    ];
    this.items = itemSpecs.map(([id, f, x, z]) => makeActor3D(id, f, x, z, "npc", 1));

    // Abundant Auto-Pickup Weapons across all 3 floors (Mics, Flower Pots, Bottles, Stools, Extinguishers, etc.)
    const propSpecs: [PropKind, number, number, number][] = [
      // Floor 2 — Starter Mic & Flower Pot right in VIP 303 sightline!
      ["mic", 2, 13.5, 22.2],
      ["flower_pot", 2, 15.5, 20.2],
      ["beer_bottle", 2, 11, 22.5],
      ["beer_bucket", 2, 6.5, 20.5],
      ["shisha", 2, 21.5, 21],
      ["flower_pot", 2, 11.5, 17.5],
      ["mic_stand", 2, 19.5, 17.5],
      ["fruit_tray", 2, 7.5, 13],
      ["extinguisher", 2, 25, 13],
      ["flower_pot", 2, 13.5, 9.5],
      ["beer_bottle", 2, 7, 7],
      ["towel_basket", 2, 20, 7],
      // Floor 1 — Central Bar Arena Weapons
      ["flower_pot", 1, 13.5, 4.5],
      ["beer_bottle", 1, 10.5, 12],
      ["bar_stool", 1, 16.5, 12],
      ["beer_bucket", 1, 10.5, 15.5],
      ["shisha", 1, 16.5, 15.5],
      ["mic_stand", 1, 19.5, 12],
      ["extinguisher", 1, 2.5, 14],
      ["bar_stool", 1, 6.5, 18.5],
      ["flower_pot", 1, 21.5, 18.5],
      ["fruit_tray", 1, 13.5, 18.5],
      // Floor 0 — Grand Lobby Weapons (Twin flower pots lining red carpet!)
      ["flower_pot", 0, 10, 18],
      ["flower_pot", 0, 17, 18],
      ["mic", 0, 13.5, 22],
      ["extinguisher", 0, 2.5, 16],
      ["beer_bucket", 0, 24, 16],
      ["flower_pot", 0, 10, 10],
      ["flower_pot", 0, 17, 10],
      ["bar_stool", 0, 6, 9],
      ["shisha", 0, 19, 8],
      ["towel_basket", 0, 13.5, 5],
    ];
    for (const [kind, floor, x, z] of propSpecs) {
      this.spawnWeapon(kind, floor, x, z);
    }

    // Signature parked KTV service trolleys (kickable or pushable!)
    this.trolleys = [
      { id: "tr_vip", floor: 2, x: 20, z: 16.5, vx: 0, vz: 0, until: 999, parked: true },
      { id: "tr_bar", floor: 1, x: 6.5, z: 12.5, vx: 0, vz: 0, until: 999, parked: true },
      { id: "tr_lobby", floor: 0, x: 18, z: 17.5, vx: 0, vz: 0, until: 999, parked: true },
    ];

    this.updateGuide();
  }

  get heldProp(): Prop3D | null {
    return this.weaponSlots[this.activeSlot];
  }

  set heldProp(val: Prop3D | null) {
    this.weaponSlots[this.activeSlot] = val;
  }

  get backupWeapon(): Prop3D | null {
    return this.weaponSlots[1 - this.activeSlot];
  }

  get isHypeOverdrive(): boolean {
    return this.hypeOverdriveUntil > this.t;
  }

  get isBlackout(): boolean {
    return (
      this.heat.blackout ||
      this.event === 0 ||
      (this.breakerBlackoutUntil > this.t && this.breakerFloor === this.p.floor)
    );
  }

  spawnWeapon(
    kind: PropKind,
    floor: number,
    x: number,
    z: number,
    opts?: { gold?: boolean; dropLockUntil?: number },
  ): Prop3D {
    const spec = WEAPON_SPECS[kind];
    const pr: Prop3D = {
      id: `prop_${this.propSeq++}`,
      kind,
      floor,
      x,
      z,
      state: "ground",
      durability: spec.durability,
      maxDurability: spec.durability,
      gold: opts?.gold,
      dropLockUntil: opts?.dropLockUntil,
      fromX: x,
      fromZ: z,
      toX: x,
      toZ: z,
      startT: 0,
      endT: 0,
      yOffset: 0,
    };
    this.props.push(pr);
    return pr;
  }

  spawnHealDrop(
    floor: number,
    x: number,
    z: number,
    amount: number,
    kind: HealDrop3D["kind"] = "fruit_heal",
  ) {
    this.healDrops.push({
      id: `heal_${this.hazardSeq++}`,
      floor,
      x,
      z,
      amount,
      kind,
      used: false,
    });
  }

  healPlayer(amount: number, label = "HỒI MÁU") {
    if (this.end || amount <= 0) return;
    const prev = this.p.hp;
    this.p.hp = Math.min(this.p.maxHp, this.p.hp + amount);
    const gained = this.p.hp - prev;
    this.sound("heal");
    this.emit({
      kind: "popup",
      floor: this.p.floor,
      x: this.p.x,
      z: this.p.z,
      text: gained > 0 ? `+${gained} HP · ${label}` : `${label} (ĐẦY MÁU)`,
      color: "#56ffb6",
    });
    this.emit({
      kind: "burst",
      floor: this.p.floor,
      x: this.p.x,
      z: this.p.z,
      color: 0x56ffb6,
      count: 10,
    });
  }

  addHype(amount: number) {
    this.lastCombatT = this.t;
    if (this.isHypeOverdrive) return;
    this.hype = Math.min(100, this.hype + amount);
    if (this.hype >= 100) {
      this.hypeOverdriveUntil = this.t + 8.0;
      this.sound("dj_drop");
      this.cue("hype");
      this.say("🔥 CHÁY PHỐ (8s)! TỐC ĐÁNH +25% · SÁT THƯƠNG +25%!");
      this.emit({
        kind: "wave",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0xff52b8,
        radius: 4.5,
      });
      this.emit({
        kind: "popup",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        text: "🔥 CHÁY PHỐ!!",
        color: "#ff9ef0",
      });
    }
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
      win &&
      this.damageBill === 0 &&
      this.meleeCount === 0 &&
      this.throwCount === 0 &&
      this.kickCount === 0 &&
      this.koCount === 0;
    const fighterKing = win && this.koCount >= 4;
    const chaosKing =
      win &&
      (this.damageBill >= 15_000_000 ||
        this.maxChaosCombo >= 3 ||
        this.systemicCombos >= 1 ||
        fighterKing);
    const parMedal: RunRank["parMedal"] = !win
      ? ""
      : this.t <= 32
        ? "Bạch Kim"
        : this.t <= 48
          ? "Vàng"
          : this.t <= 68
            ? "Bạc"
            : "";
    let bonus = 0;
    if (ghostRun) bonus += 800;
    if (fighterKing) bonus += 650;
    else if (chaosKing) bonus += 500;
    if (parMedal === "Bạch Kim") bonus += 600;
    else if (parMedal === "Vàng") bonus += 350;
    bonus = Math.round(bonus * heatMultiplier(this.heat));

    if (!win) {
      return {
        grade: this.t > 55 ? "C" : "D",
        archetype: this.reason === "Hết giờ" ? "KHÁCH QUEN GIA HẠN" : "NHÂN VIÊN RỬA LY TẬP SỰ",
        parMedal: "",
        ghostRun: false,
        chaosKing: false,
        bonus: 0,
      };
    }
    if (ghostRun && (this.t <= 48 || heatCount(this.heat) > 0)) {
      return { grade: "S+", archetype: "BÓNG MA KHÔNG DẤU VẾT", parMedal, ghostRun, chaosKing, bonus };
    }
    if (fighterKing && (this.koCount >= 5 || this.parryCount >= 1 || heatCount(this.heat) > 0)) {
      return { grade: "S+", archetype: "CHIẾN THẦN KTV SÀI GÒN", parMedal, ghostRun, chaosKing, bonus };
    }
    if (chaosKing && (this.systemicCombos >= 1 || this.damageBill >= 20_000_000 || heatCount(this.heat) > 0)) {
      return { grade: "S+", archetype: "THÀNH LONG SÀI GÒN", parMedal, ghostRun, chaosKing, bonus };
    }
    if (ghostRun) {
      return { grade: "S", archetype: "ĐẠI GIA LỊCH SỰ (0Đ)", parMedal, ghostRun, chaosKing, bonus };
    }
    if (fighterKing || chaosKing) {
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
    if (cost <= 0) return;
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
    this.expire = this.t + 2.5;
  }

  updateGuide() {
    if (this.p.stairTransit) return;
    const k = cellKey(this.p.floor, this.p.x, this.p.z);
    if (this.guideKey === k) return;
    this.guideKey = k;
    this.route = findPath3D(this.level, this.p, this.level.exit, this.t);
    this.guide = this.level.exit;
    for (const node of this.route.slice(0, 6)) {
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
    const stepX = Math.abs(fx) >= Math.abs(fz) ? Math.sign(fx) : 0;
    const stepZ = Math.abs(fz) > Math.abs(fx) ? Math.sign(fz) : 0;
    const landX = checkX + stepX;
    const landZ = checkZ + stepZ;
    if (!isCellWalkable(this.level, this.p.floor, landX, landZ, this.t))
      return null;
    return { obs, dest: { x: landX, z: landZ } };
  }

  /** Nearest interactive hinged double-door on the same floor */
  get nearDoor(): Door3D | null {
    let best: Door3D | null = null;
    let bestD = 2.35;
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
          n.koUntil <= this.t &&
          n.panicUntil <= this.t &&
          n.floor === this.p.floor &&
          dist2D(n, this.p) < 2.2 &&
          hasLineOfSight3D(this.level, n, this.p, this.t),
      ) ?? null
    );
  }

  get nearProp(): Prop3D | null {
    let best: Prop3D | null = null;
    let bestD = 1.95;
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
    let bestD = 2.2;
    for (const dev of this.level.devices) {
      if (dev.used || dev.floor !== this.p.floor || dev.kind === "disco") continue;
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
    let bestD = 2.1;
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

  get nearBluffTarget(): Actor3D | null {
    if (this.hero !== 2 || this.apron > this.t || this.bluffUsedFloors.has(this.p.floor)) return null;
    let best: Actor3D | null = null;
    let bestD = 3.2;
    for (const e of this.enemies) {
      if (!e.active || e.koUntil > this.t || e.floor !== this.p.floor || e.until > this.t) continue;
      const d = dist2D(this.p, e);
      if (d < bestD && hasLineOfSight3D(this.level, this.p, e, this.t)) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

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

  /** Dynamic crosshair target query for FPS reticle feedback */
  getCrosshairTarget(): CrosshairTarget | null {
    const p = this.p;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const range = this.heldProp ? Math.max(2.6, WEAPON_SPECS[this.heldProp.kind].range + 0.5) : 2.5;
    let best: { target: CrosshairTarget; dist: number } | null = null;

    const considerActor = (a: Actor3D, kind: "enemy" | "npc") => {
      if (!a.active || a.koUntil > this.t || a.floor !== p.floor) return;
      const d = dist2D(p, a);
      if (d > 8.5 || d < 0.1) return;
      const dot = ((a.x - p.x) * fx + (a.z - p.z) * fz) / d;
      if (dot < 0.84) return;
      if (!hasLineOfSight3D(this.level, p, a, this.t)) return;
      const finisherReady =
        d <= range &&
        (a.hp <= a.maxHp * 0.32 || (a.until > this.t && a.hp <= a.maxHp * 0.48));
      const candidate: CrosshairTarget = {
        kind,
        label: actorName(a.id),
        finisherReady,
        blocking: a.blockingUntil > this.t,
        counterWindow: a.attackWindupUntil > this.t,
        hp: a.hp,
        maxHp: a.maxHp,
      };
      if (!best || d < best.dist) best = { target: candidate, dist: d };
    };

    for (const e of this.enemies) considerActor(e, "enemy");
    for (const c of this.cast) considerActor(c, "npc");
    if (best) return (best as { target: CrosshairTarget; dist: number }).target;

    for (const dev of this.level.devices) {
      if (dev.used || dev.floor !== p.floor) continue;
      const d = dist2D(p, dev);
      if (d > 7.5 || d < 0.2) continue;
      const dot = ((dev.x - p.x) * fx + (dev.z - p.z) * fz) / d;
      if (dot > 0.88 && hasLineOfSight3D(this.level, p, dev, this.t)) {
        const lbl =
          dev.kind === "disco"
            ? "Quả cầu Disco (Ném rụng!)"
            : dev.kind === "wine_rack"
              ? "Kệ rượu Bar"
              : dev.kind === "dj"
                ? "Quầy DJ"
                : dev.kind === "breaker"
                  ? "Cầu dao điện"
                  : "Dàn loa KTV";
        return { kind: "device", label: lbl };
      }
    }
    return null;
  }

  /** Swap between Weapon Slot 0 and Slot 1 */
  swapSlot(target?: 0 | 1): boolean {
    if (this.end) return false;
    const next: 0 | 1 = target !== undefined ? target : ((1 - this.activeSlot) as 0 | 1);
    if (next === this.activeSlot) return false;
    const cur = this.weaponSlots[this.activeSlot];
    const nxt = this.weaponSlots[next];
    if (!nxt) return false;
    if (cur) cur.state = "stowed";
    nxt.state = "held";
    this.activeSlot = next;
    this.sound("pickup");
    this.say(`Đổi sang ${WEAPON_SPECS[nxt.kind].icon} ${propLabels[nxt.kind]} (${nxt.durability}/${nxt.maxDurability})`);
    return true;
  }

  private autoPromoteBackupWeapon() {
    if (this.weaponSlots[this.activeSlot]) return;
    const other: 0 | 1 = (1 - this.activeSlot) as 0 | 1;
    const backup = this.weaponSlots[other];
    if (backup && backup.state === "stowed") {
      this.activeSlot = other;
      backup.state = "held";
      this.sound("pickup");
    }
  }

  /** Auto-pickup weapon into an empty slot (called automatically during movement) */
  private tryAutoPickupWeapon(pr: Prop3D): boolean {
    if (pr.state !== "ground") return false;
    if (pr.dropLockUntil && pr.dropLockUntil > this.t) return false;
    if (!this.weaponSlots[this.activeSlot]) {
      pr.state = "held";
      this.weaponSlots[this.activeSlot] = pr;
      this.sound("pickup");
      this.emit({
        kind: "popup",
        floor: this.p.floor,
        x: pr.x,
        z: pr.z,
        text: `${WEAPON_SPECS[pr.kind].icon} +${propLabels[pr.kind].toUpperCase()}`,
        color: "#ffdf45",
      });
      return true;
    }
    const other: 0 | 1 = (1 - this.activeSlot) as 0 | 1;
    if (!this.weaponSlots[other]) {
      pr.state = "stowed";
      this.weaponSlots[other] = pr;
      this.sound("pickup");
      this.emit({
        kind: "popup",
        floor: this.p.floor,
        x: pr.x,
        z: pr.z,
        text: `Ô 2: ${WEAPON_SPECS[pr.kind].icon} ${propLabels[pr.kind]}`,
        color: "#63fcff",
      });
      return true;
    }
    return false;
  }

  /** Manual pickup / swap ground weapon (E when both slots are full or explicit call) */
  pickupProp(): boolean {
    if (this.end || this.vaultEnd > this.t) return false;
    const pr = this.nearProp;
    if (!pr) return false;
    if (this.tryAutoPickupWeapon(pr)) return true;
    // Both slots full -> drop active weapon onto the ground with short lock, equip new one
    const old = this.weaponSlots[this.activeSlot];
    if (old) {
      old.state = "ground";
      old.floor = this.p.floor;
      old.x = this.p.x;
      old.z = this.p.z;
      old.yOffset = 0;
      old.dropLockUntil = this.t + 1.25;
    }
    pr.state = "held";
    this.weaponSlots[this.activeSlot] = pr;
    this.sound("pickup");
    this.say(`Đổi sang ${WEAPON_SPECS[pr.kind].icon} ${propLabels[pr.kind]}!`);
    return true;
  }

  bluffPursuer(target?: Actor3D | null): boolean {
    const e = target ?? this.nearBluffTarget;
    if (!e || this.hero !== 2 || this.bluffUsedFloors.has(this.p.floor)) return false;
    this.bluffUsedFloors.add(this.p.floor);
    this.bluffs++;
    e.until = Math.max(e.until, this.t + 2.4);
    e.attackWindupUntil = 0;
    e.aiState = "recovery";
    e.nextPlan = 0;
    this.points += 180;
    this.sound("bluff");
    this.cue("bluff");
    this.say("Thẻ đen VIP pha-ke! Đối thủ cúi chào 2,4s!");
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
    this.weaponSlots[this.activeSlot] = null;
    this.autoPromoteBackupWeapon();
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
    cart.vx = fx * 9.5;
    cart.vz = fz * 9.5;
    cart.until = this.t + 2.6;
    this.meleeAnimUntil = Math.max(this.meleeAnimUntil, this.t + 0.28);
    this.sound("trolley");
    this.emit({ kind: "shake", power: 0.008, ms: 150 });
    this.emit({
      kind: "popup",
      floor: cart.floor,
      x: cart.x,
      z: cart.z,
      text: "ĐẨY XE PHỤC VỤ!",
      color: "#63fcff",
    });
    this.say("Đẩy xe phục vụ ủi sạch hành lang!");
    this.alertPursuers(cart.floor, cart.x, cart.z, 11);
    return true;
  }

  /** Soft auto-aim landing target when throwing active weapon (supports overhead Disco Balls!) */
  getThrowTarget(pitch = 0): { x: number; z: number; locked: boolean; discoId?: string } {
    const p = this.p;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    let bestScore = Infinity;
    let bestPt: { x: number; z: number; discoId?: string } | null = null;

    const consider = (x: number, z: number, bonus: number, discoId?: string) => {
      const dx = x - p.x;
      const dz = z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.4 || d > 10.5) return;
      const dot = (dx * fx + dz * fz) / d;
      if (dot < 0.42) return;
      const score = d - dot * 3.0 - bonus;
      if (score < bestScore) {
        bestScore = score;
        bestPt = { x, z, discoId };
      }
    };

    // Overhead Disco Balls get bonus aim priority when looking upward
    for (const dev of this.level.devices) {
      if (dev.used || dev.floor !== p.floor) continue;
      if (dev.kind === "disco") {
        consider(dev.x, dev.z, pitch > 0.12 ? 4.5 : 1.0, dev.id);
      } else {
        consider(dev.x, dev.z, 1.8);
      }
    }
    for (const e of this.enemies) {
      if (e.active && e.koUntil <= this.t && e.floor === p.floor) consider(e.x, e.z, 3.0);
    }
    for (const c of this.cast) {
      if (c.koUntil <= this.t && c.floor === p.floor) consider(c.x, c.z, 1.2);
    }
    if (bestPt) {
      const bp = bestPt as { x: number; z: number; discoId?: string };
      return { x: bp.x, z: bp.z, locked: true, discoId: bp.discoId };
    }

    // Default: throw 7.5m forward clamped inside perimeter
    const tx = Math.max(1.2, Math.min(GRID_W - 2.2, p.x + fx * 7.5));
    const tz = Math.max(1.2, Math.min(GRID_D - 2.2, p.z + fz * 7.5));
    return { x: tx, z: tz, locked: false };
  }

  /** Primary combat action (LMB / F): melee swing with active weapon or fists (never throws!) */
  brawlOrThrow(charged = false): boolean {
    return this.melee(charged);
  }

  /** Throw active weapon (RMB / G) for high impact & special hazard */
  throwProp(pitch = 0): boolean {
    if (this.end || !this.heldProp) return false;
    const pr = this.heldProp;
    this.weaponSlots[this.activeSlot] = null;
    this.apron = 0;
    const target = this.getThrowTarget(pitch);
    const d = Math.hypot(target.x - this.p.x, target.z - this.p.z);
    const flight = Math.max(0.2, Math.min(0.52, d / 14));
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
    pr.yOffset = 1.25;
    pr.targetDiscoId = target.discoId;
    if (!this.independentFacing) {
      this.p.yaw = Math.atan2(target.x - this.p.x, target.z - this.p.z);
    }
    this.meleeAnimUntil = this.t + 0.24;
    this.meleeAnimHeavy = true;
    this.throwCount++;
    this.sound("vault");
    this.emit({
      kind: "bubble",
      actorId: this.hero,
      text: `NÉM ${propLabels[pr.kind].toUpperCase()}!!`,
      color: "#ffdf45",
    });
    this.autoPromoteBackupWeapon();
    return true;
  }

  /**
   * Iconic FPS Kick (C key — inspired by Anger Foot / Dark Messiah / Shady Knight):
   * - Kicks closed/slammed doors open into enemies behind them ("ĐẠP BUNG CỬA!")
   * - Breaks Guard's block & boots enemies/NPCs flying into glass tables / hazards
   * - Boots parked trolleys or ground weapons forward like projectiles!
   */
  kick(): boolean {
    if (this.end || this.t < this.kickCd) return false;
    this.kickCd = this.t + 0.62;
    this.kickAnimUntil = this.t + 0.32;
    this.apron = 0;
    this.kickCount++;
    this.sound("kick");

    const p = this.p;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    let hitSomething = false;

    this.emit({
      kind: "wave",
      floor: p.floor,
      x: p.x + fx * 0.85,
      z: p.z + fz * 0.85,
      color: 0x63fcff,
      radius: 1.55,
    });

    // 1. Kick closed/slammed door -> ANGER FOOT DOOR BREACH!
    for (const d of this.level.doors) {
      if (d.floor !== p.floor) continue;
      const dist = dist2D(p, d);
      if (dist > 2.4) continue;
      const dot = dist > 0.1 ? ((d.x - p.x) * fx + (d.z - p.z) * fz) / dist : 1;
      if (dot < 0.25) continue;
      if (d.state === "slammed" || d.state === "closed") {
        d.state = "open";
        d.angle = 1.72;
        d.lockedUntil = 0;
        this.systemicCombos++;
        this.sound("door_slam");
        this.cue("kick");
        this.addDamage("Đạp bung bản lề cửa VIP", 1_200_000, d.floor, d.x, d.z);
        this.emit({ kind: "door_breach", doorId: d.id });
        this.emit({ kind: "burst", floor: d.floor, x: d.x, z: d.z, color: 0xffdf45, count: 16 });
        this.emit({ kind: "popup", floor: d.floor, x: d.x, z: d.z, text: "🦵 ĐẠP BUNG CỬA!", color: "#63fcff" });
        this.emit({ kind: "shake", power: 0.013, ms: 220 });
        for (const a of [...this.enemies, ...this.cast]) {
          if (!a.active || a.koUntil > this.t || a.floor !== d.floor) continue;
          if (dist2D(a, d) < 2.8) {
            this.damageActor(a, 42, fx, fz, 2.2, 9.0, "ĐẠP BUNG CỬA!", { guardBreak: true });
          }
        }
        this.addHype(20);
        this.registerChaos("ĐẠP BUNG CỬA", 220, 8);
        hitSomething = true;
        break;
      }
    }

    // 2. Kick enemies & NPCs (breaks Guard block, huge knockback, triggers Perfect Counter!)
    const canKick = (target: Node3D, range: number) => {
      if (target.floor !== p.floor) return false;
      const d = dist2D(p, target);
      if (d >= range) return false;
      if (d > 0.2) {
        const dot = ((target.x - p.x) * fx + (target.z - p.z) * fz) / d;
        if (dot < 0.2) return false;
      }
      return hasLineOfSight3D(this.level, p, target, this.t);
    };

    for (const a of [...this.enemies, ...this.cast]) {
      if (!a.active || a.koUntil > this.t || !canKick(a, 2.3)) continue;
      const d = dist2D(p, a);
      const dx = d > 0.05 ? (a.x - p.x) / d : fx;
      const dz = d > 0.05 ? (a.z - p.z) / d : fz;
      const isCounter = a.attackWindupUntil > this.t;
      const isGuardBreak = a.blockingUntil > this.t;
      const dmg = isCounter ? 32 : isGuardBreak ? 28 : 18;
      this.damageActor(a, dmg, dx, dz, isCounter ? 2.1 : 1.35, 9.8, isGuardBreak ? "🦵 PHÁ GIÁP!" : "🦵 ĐÁ VĂNG!", {
        guardBreak: true,
        counter: isCounter,
      });
      hitSomething = true;
    }

    // 3. Kick parked service trolley
    const cart = this.nearTrolley;
    if (cart && canKick(cart, 2.25)) {
      this.pushTrolley(cart);
      hitSomething = true;
    }

    // 4. Kick ground weapon (flower pot / bucket / extinguisher) forward like a bowling projectile!
    if (!hitSomething) {
      for (const pr of this.props) {
        if (pr.state !== "ground" || pr.floor !== p.floor) continue;
        if (!canKick(pr, 2.25)) continue;
        pr.state = "thrown";
        pr.fromX = pr.x;
        pr.fromZ = pr.z;
        pr.toX = Math.max(1.2, Math.min(GRID_W - 2.2, pr.x + fx * 7.2));
        pr.toZ = Math.max(1.2, Math.min(GRID_D - 2.2, pr.z + fz * 7.2));
        pr.startT = this.t;
        pr.endT = this.t + 0.42;
        pr.yOffset = 0.55;
        this.emit({ kind: "popup", floor: pr.floor, x: pr.x, z: pr.z, text: `🦵 SÚT ${propLabels[pr.kind].toUpperCase()}!`, color: "#63fcff" });
        hitSomething = true;
        break;
      }
    }

    // 5. Kick glass table or wine rack / device in front
    const dev = this.nearDevice;
    if (dev && canKick(dev, 2.2)) {
      this.triggerDevice(dev);
      hitSomething = true;
    }
    const checkX = Math.round(p.x + fx * 1.25);
    const checkZ = Math.round(p.z + fz * 1.25);
    const frontObs = this.level.cells.get(cellKey(p.floor, checkX, checkZ));
    if (frontObs && frontObs.kind === "table" && !frontObs.broken) {
      this.breakTable(frontObs);
      hitSomething = true;
    }

    if (hitSomething) {
      this.emit({ kind: "hitstop", ms: 55 });
      this.emit({ kind: "shake", power: 0.01, ms: 170 });
    }
    return true;
  }

  /**
   * Melee attack with active weapon (or fists).
   * Supports: Heavy Charged Swings, Dying Light mid-vault Vault-Slams, Perfect Counters,
   * Guard Breaks, Slapstick Finishers (+15 HP), and Bottle->Broken Bottle transforms!
   */
  melee(charged = false): boolean {
    if (this.end) return false;
    const isVaultSlam = this.vaultEnd > this.t;
    if (isVaultSlam) {
      if (this.vaultAttackUsed) return false;
      this.vaultAttackUsed = true;
    } else if (this.t < this.meleeCd) {
      return false;
    }

    const w = this.heldProp;
    const spec = w ? WEAPON_SPECS[w.kind] : null;
    const hypeSpd = this.isHypeOverdrive ? 0.76 : 1;
    const hypeDmg = this.isHypeOverdrive ? 1.25 : 1;
    const baseCd = spec ? spec.cooldown : 0.42;
    this.meleeCd = this.t + baseCd * (charged ? 1.22 : 1) * hypeSpd;
    this.meleeAnimUntil = this.t + (charged || isVaultSlam ? 0.34 : 0.24);
    this.meleeAnimHeavy = charged || isVaultSlam || !!spec?.heavy;
    this.apron = 0;
    this.meleeCount++;
    this.sound("slap");

    const p = this.p;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const range = (spec ? spec.range : 2.05) + (charged ? 0.25 : 0) + (isVaultSlam ? 0.65 : 0);
    const arcDot = isVaultSlam ? -0.5 : spec ? spec.arcDot : 0.25;
    const gaMicBonus =
      this.hero === 1 && w && (w.kind === "mic" || w.kind === "mic_stand") ? 1.2 : 1;
    const goldBonus = w?.gold ? 1.2 : 1;
    const chargeMul = isVaultSlam ? 1.75 : charged ? 1.6 : 1;
    const rawDmg = Math.round(
      (spec ? spec.meleeDmg : 16) * chargeMul * hypeDmg * gaMicBonus * goldBonus,
    );
    const knock =
      (spec ? spec.knockback : 6.2) *
      (charged || isVaultSlam ? 1.35 : 1) *
      (this.heat.drunk ? 1.3 : 1);
    const stun = (spec ? spec.stun : 0.75) * (charged || isVaultSlam ? 1.35 : 1);
    const label = isVaultSlam
      ? "🦅 BAY ĐẠP KHÔNG TRUNG!"
      : charged
        ? `💥 TỤ LỰC ${spec ? spec.label.toUpperCase() : "ĐẤM MẠNH"}!`
        : spec
          ? `${spec.icon} ${spec.label.toUpperCase()}!`
          : ["ĐẤM PHÚC!", "VẢ MICRO!", "QUẤT TIỀN!"][this.hero] ?? "ĐẬP!";

    this.emit({
      kind: "wave",
      floor: p.floor,
      x: p.x + fx * 0.75,
      z: p.z + fz * 0.75,
      color: isVaultSlam ? 0x63fcff : charged ? 0xff52b8 : 0xffdf45,
      radius: isVaultSlam ? 2.6 : spec?.cleave ? 1.9 : 1.45,
    });

    let hitSomething = false;
    let hitActors = 0;
    const maxTargets = isVaultSlam || charged || spec?.cleave ? 6 : 2;

    const canHit = (target: Node3D, r: number) => {
      if (target.floor !== p.floor) return false;
      const d = dist2D(p, target);
      if (d >= r) return false;
      if (d > 0.25) {
        const dot = ((target.x - p.x) * fx + (target.z - p.z) * fz) / d;
        if (dot < arcDot) return false;
      }
      return hasLineOfSight3D(this.level, p, target, this.t);
    };

    // 1. Hit nearby Pursuers AND Friendly NPCs (both have HP and can be KO'd!)
    const targets: Actor3D[] = [...this.enemies, ...this.cast];
    targets.sort((a, b) => dist2D(p, a) - dist2D(p, b));
    for (const a of targets) {
      if (hitActors >= maxTargets) break;
      if (!a.active || a.koUntil > this.t || !canHit(a, range)) continue;
      const d = dist2D(p, a);
      const dx = d > 0.05 ? (a.x - p.x) / d : fx;
      const dz = d > 0.05 ? (a.z - p.z) / d : fz;
      const isCounter = a.attackWindupUntil > this.t;
      const guardBreak = charged || isVaultSlam || !!spec?.heavy;
      const finisherEligible =
        a.hp <= a.maxHp * 0.32 || (a.until > this.t && a.hp <= a.maxHp * 0.48);

      this.damageActor(a, rawDmg, dx, dz, stun, knock, label, {
        guardBreak,
        counter: isCounter,
        finisher: finisherEligible,
        sonicFeedback: w?.kind === "mic" || w?.kind === "mic_stand",
      });
      hitActors++;
      hitSomething = true;
    }

    // 2. Shove a parked service trolley in front
    const cart = this.nearTrolley;
    if (cart && canHit(cart, 2.0)) {
      this.pushTrolley(cart);
      hitSomething = true;
    }

    // 3. Hit nearby environment devices (breaker / speaker / dj / wine_rack)
    const dev = this.nearDevice;
    if (dev && canHit(dev, 2.2)) {
      this.triggerDevice(dev);
      hitSomething = true;
    }

    // 4. Smash glass VIP table directly in front
    const checkX = Math.round(p.x + fx * 1.25);
    const checkZ = Math.round(p.z + fz * 1.25);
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

    // Consume active weapon durability on hit (with Paint-the-Town-Red Bottle -> Broken Bottle!)
    if (hitSomething && w) {
      w.durability--;
      if (w.kind === "beer_bottle" && w.durability === 1) {
        w.kind = "broken_bottle";
        w.maxDurability = 1;
        this.sound("glass");
        this.emit({
          kind: "popup",
          floor: p.floor,
          x: p.x,
          z: p.z,
          text: "🔪 VỠ CHAI → CỔ CHAI SẮC!",
          color: "#63fcff",
        });
      } else if (w.durability <= 0) {
        w.state = "broken";
        this.weaponSlots[this.activeSlot] = null;
        this.sound(w.kind === "flower_pot" || w.kind === "broken_bottle" || w.kind === "shisha" ? "glass" : "slap");
        this.addDamage(`Gãy vỡ ${propLabels[w.kind]}`, propCosts[w.kind], p.floor, p.x, p.z);
        this.emit({
          kind: "burst",
          floor: p.floor,
          x: p.x + fx * 0.6,
          z: p.z + fz * 0.6,
          color: 0xffdf45,
          count: 14,
        });
        this.autoPromoteBackupWeapon();
      }
    }

    if (hitSomething) {
      this.emit({ kind: "hitstop", ms: charged || isVaultSlam ? 70 : 45 });
      this.emit({ kind: "shake", power: charged || isVaultSlam ? 0.012 : 0.008, ms: 160 });
    }
    return true;
  }

  /** Central HP / Counter / Guard-Block / Finisher / K.O. damage resolution for BOTH enemies and NPCs */
  private damageActor(
    a: Actor3D,
    baseDmg: number,
    dirX: number,
    dirZ: number,
    stunSec: number,
    knockSpeed: number,
    label: string,
    opts?: {
      guardBreak?: boolean;
      counter?: boolean;
      finisher?: boolean;
      sonicFeedback?: boolean;
    },
  ) {
    if (a.koUntil > this.t) return;
    const isEnemy = a.role !== "npc";

    // Guard Block mechanic (Zeno Clash / Condemned)
    if (isEnemy && a.blockingUntil > this.t && !opts?.guardBreak && !opts?.counter) {
      const chip = Math.max(4, Math.round(baseDmg * 0.28));
      a.hp = Math.max(1, a.hp - chip);
      this.sound("block");
      this.emit({ kind: "hitmarker", crit: false });
      this.emit({
        kind: "popup",
        floor: a.floor,
        x: a.x,
        z: a.z,
        text: `🛡 ĐỠ ĐÒN (-${chip}) · ĐÁ [C] PHÁ GIÁP!`,
        color: "#8ce8ff",
      });
      this.emit({ kind: "bubble", actorId: a.id, text: "Đỡ được hết! Đập nữa coi!", color: "#8ce8ff" });
      return;
    }

    let dmg = baseDmg;
    let finalLabel = label;
    let crit = false;

    // Guard Break bonus
    if (a.blockingUntil > this.t && opts?.guardBreak) {
      a.blockingUntil = 0;
      dmg = Math.round(dmg * 1.35);
      stunSec = Math.max(stunSec, 1.8);
      crit = true;
      finalLabel = `💥 PHÁ GIÁP -${dmg}!`;
      this.sound("parry");
      this.addHype(18);
    }

    // Perfect Counter / Parry & Disarm!
    if (opts?.counter) {
      a.attackWindupUntil = 0;
      a.attackCdUntil = this.t + 2.2;
      dmg = Math.round(dmg * 1.5);
      stunSec = Math.max(stunSec, 2.0);
      crit = true;
      this.parryCount++;
      this.sound("parry");
      this.cue("parry");
      this.addHype(25);
      finalLabel = `⚡ PHẢN ĐÒN -${dmg}!`;
      this.emit({ kind: "hitstop", ms: 80 });
      this.emit({ kind: "wave", floor: a.floor, x: a.x, z: a.z, color: 0xffe066, radius: 2.2 });
      // Disarm Guard on Perfect Counter!
      if (a.role === "guard" && !a.weaponDropped) {
        a.weaponDropped = true;
        this.spawnWeapon("baton", a.floor, a.x + dirX * 0.6, a.z + dirZ * 0.6);
        this.say("⚡ PHẢN ĐÒN TƯỚC DÙI CUI BẢO VỆ! Lướt qua để tự nhặt!");
        this.emit({ kind: "bubble", actorId: a.id, text: "Ái! Rớt dùi cui rồi!!", color: "#ffdf45" });
      }
      this.registerChaos("PHẢN ĐÒN", 160, 8);
    }

    // Slapstick Finisher ("Đòn Chốt Bill" — Dead Island 2 / Condemned glory-kill heal!)
    if (opts?.finisher) {
      dmg = a.hp;
      crit = true;
      this.finisherCount++;
      this.sound("finisher");
      this.cue("finisher");
      this.healPlayer(15, "CHỐT HẠ");
      this.addHype(25);
      this.emit({ kind: "hitstop", ms: 85 });
      this.emit({ kind: "snapshot", priority: 10, label: `CHỐT HẠ ${actorName(a.id).toUpperCase()}` });
      finalLabel = `💥 CHỐT HẠ! (+15 HP)`;
    }

    a.hp = Math.max(0, a.hp - dmg);
    a.until = Math.max(a.until, this.t + stunSec);
    a.attackWindupUntil = 0;
    a.nextPlan = 0;
    a.knockVx = dirX * knockSpeed;
    a.knockVz = dirZ * knockSpeed;
    a.knockUntil = this.t + 0.3;

    // Guard raises block after taking 2 consecutive rapid hits (if still alive & not broken)
    if (a.role === "guard" && a.hp > 0 && !opts?.guardBreak && !opts?.counter) {
      a.consecutiveHits = this.t - a.lastHitT < 2.2 ? a.consecutiveHits + 1 : 1;
      a.lastHitT = this.t;
      if (a.consecutiveHits >= 2) {
        a.blockingUntil = this.t + 2.8;
        a.consecutiveHits = 0;
        this.emit({ kind: "bubble", actorId: a.id, text: "Hừ! Để tao đỡ!!", color: "#8ce8ff" });
      }
    }

    // Mic sonic feedback splash stun
    if (opts?.sonicFeedback) {
      this.sound("feedback");
      for (const other of this.enemies) {
        if (other !== a && other.active && other.koUntil <= this.t && other.floor === a.floor && dist2D(other, a) < 2.6) {
          other.until = Math.max(other.until, this.t + 0.85);
          other.hp = Math.max(1, other.hp - 10);
        }
      }
    }

    this.points += isEnemy ? 75 : 40;
    this.addHype(10);
    this.emit({ kind: "hitmarker", crit, ko: a.hp <= 0 });
    this.emit({
      kind: "popup",
      floor: a.floor,
      x: a.x,
      z: a.z,
      text: a.hp <= 0 ? `💫 HẠ GỤC! (-${dmg})` : `${finalLabel} -${dmg}`,
      color: a.hp <= 0 ? "#ff52b8" : crit ? "#63fcff" : "#ffdf45",
    });
    this.emit({ kind: "burst", floor: a.floor, x: a.x, z: a.z, color: crit ? 0x63fcff : 0xffdf45, count: 12 });

    // Check K.O.!
    if (a.hp <= 0) {
      this.knockOutActor(a);
      return;
    }

    // Non-KO reactions
    if (!isEnemy) {
      this.reactFriendlyNPCHit(a, dirX, dirZ);
    } else if (a.role === "manager") {
      a.enragedUntil = Math.max(a.enragedUntil, a.until + 4.0);
      this.emit({ kind: "bubble", actorId: a.id, text: "Đền quán cho tao!!", color: "#ff5c77" });
    } else if (a.role === "accountant") {
      this.points += 40;
      this.emit({ kind: "burst", floor: a.floor, x: a.x, z: a.z, color: 0xfff5d6, count: 14 });
      this.emit({ kind: "bubble", actorId: a.id, text: "Bay hết hóa đơn rồi!!", color: "#fff1c2" });
    }
    this.cue("brawl");
  }

  /** Knock out ANY Enemy or NPC for 60s -> drops loot + healing + bill entry! */
  private knockOutActor(a: Actor3D) {
    a.hp = 0;
    a.koUntil = this.t + KO_REVIVE_SEC;
    a.until = a.koUntil;
    a.aiState = "recovery";
    a.attackWindupUntil = 0;
    a.blockingUntil = 0;
    a.panicUntil = 0;
    a.moving = false;
    this.koCount++;
    this.sound("ko");
    this.addHype(28);
    if (this.isHypeOverdrive) this.healPlayer(10, "CHÁY PHỐ");

    const isNpc = a.role === "npc";
    if (isNpc) {
      this.npcKoCount++;
      a.used = true;
      this.points += 180;
      this.addDamage(`Hạ gục ${actorName(a.id)}`, 2_000_000, a.floor, a.x, a.z);
      this.cue("ko_npc");
      const koLines: Record<number, string> = {
        3: "Xỉu… giữ giùm em đôi dép tổ ong…",
        4: "Tắt live… khán giả gọi cấp cứu giùm…",
        5: "Rớt mic… lạc luôn tông cuộc đời…",
        6: "Trời ơi xe đẩy… em ngủ 1 phút nha…",
        7: "Nghỉ ca… cho em mượn tạp dề đắp…",
        8: "Chưa kịp in trang 2 đã đo ván…",
      };
      this.emit({ kind: "bubble", actorId: a.id, text: koLines[a.id] ?? "Xỉu ngang 1 phút…", color: "#ff9ac5" });
      this.say(`💫 HẠ GỤC ${actorName(a.id).toUpperCase()}! Rơi đồ & hồi máu (tỉnh sau 60s)!`);
      // NPC Signature Loot & Healing Drop!
      this.spawnHealDrop(a.floor, a.x + 0.35, a.z, a.id === 3 ? 30 : 20, a.id === 3 ? "slipper_heal" : "fruit_heal");
      if (a.id === 5) this.spawnWeapon("mic", a.floor, a.x - 0.35, a.z, { gold: true });
      else if (a.id === 6) this.spawnWeapon("beer_bucket", a.floor, a.x - 0.35, a.z);
      else if (a.id === 7) {
        this.apron = Math.max(this.apron, this.t + 6.5);
        this.say("Lấy tạp dề của Vy cải trang 6,5s!");
      } else if (a.id === 8) {
        this.clock += 5;
        this.emit({ kind: "popup", floor: a.floor, x: a.x, z: a.z, text: "+5 GIÂY!", color: "#ffe578" });
      } else if (a.id === 4) {
        this.alertPursuers(a.floor, a.x, a.z, 14);
      }
      this.registerChaos(`HẠ GỤC ${actorName(a.id).toUpperCase()}`, 180, 7);
    } else {
      this.points += a.role === "guard" || a.role === "manager" ? 350 : 220;
      this.addDamage(`Bồi thường hạ gục ${actorName(a.id)}`, 1_500_000, a.floor, a.x, a.z);
      this.cue("ko_enemy");
      const koQuotes: Record<string, string> = {
        manager: "Thôi miễn phí khăn lạnh… anh đi đi…",
        guard: "Xỉu… ai coi cửa giùm tui 1 phút…",
        accountant: "Quên hết số bill rồi… đếm sao…",
        waiter: "Em nghỉ phép 1 phút nha đại gia…",
      };
      this.emit({ kind: "bubble", actorId: a.id, text: koQuotes[a.role] ?? "Đo ván rồi…", color: "#ffdf45" });
      this.say(`💫 HẠ GỤC ${actorName(a.id).toUpperCase()}! Rơi chiến lợi phẩm & hồi máu!`);
      // Enemy Loot & Healing Drops!
      if (a.role === "guard") {
        if (!a.weaponDropped) {
          a.weaponDropped = true;
          this.spawnWeapon("baton", a.floor, a.x - 0.35, a.z);
        }
        this.spawnHealDrop(a.floor, a.x + 0.35, a.z, 25, "drink_heal");
      } else if (a.role === "manager") {
        this.spawnWeapon("mic", a.floor, a.x - 0.35, a.z, { gold: true });
        this.spawnHealDrop(a.floor, a.x + 0.35, a.z, 30, "fruit_heal");
      } else if (a.role === "accountant") {
        this.clock += 5;
        this.spawnHealDrop(a.floor, a.x + 0.35, a.z, 20, "drink_heal");
        this.emit({ kind: "popup", floor: a.floor, x: a.x, z: a.z, text: "+5 GIÂY!", color: "#ffe578" });
      } else {
        this.spawnWeapon("beer_bottle", a.floor, a.x - 0.35, a.z);
        this.spawnHealDrop(a.floor, a.x + 0.35, a.z, 20, "fruit_heal");
      }
      this.registerChaos(`HẠ GỤC ${actorName(a.id).toUpperCase()}`, 260, 9);
    }

    this.emit({ kind: "burst", floor: a.floor, x: a.x, z: a.z, color: 0xff52b8, count: 20 });
    this.emit({ kind: "shake", power: 0.012, ms: 200 });
  }

  private reactFriendlyNPCHit(n: Actor3D, dirX: number, dirZ: number) {
    n.used = true;
    n.panicUntil = this.t + 5.0;
    this.addDamage(`Va trúng ${actorName(n.id)}`, 1_000_000, n.floor, n.x, n.z);
    const panicLines: Record<number, string> = {
      3: "Á! Đánh em rớt dép rồi!",
      4: "Đang live! Khách quánh người kìa!!",
      5: "Á á á! Lạc tông luôn rồi!",
      6: "Trời ơi xe đẩy trôi rồi!!",
      7: "Trừ lương bây giờ!",
      8: "Ghi thêm 1 triệu tiền giật mình!",
    };
    const msg = panicLines[n.id] ?? "Á! Đụng em rồi!";
    this.emit({ kind: "bubble", actorId: n.id, text: msg, color: "#ff9ac5" });
    this.say(`${actorName(n.id)}: “${msg}”`);
    this.cue("npc_hit");
    if (n.id === 4 && this.enemies[0] && this.enemies[0].koUntil <= this.t) {
      this.enemies[0].enragedUntil = Math.max(this.enemies[0].enragedUntil, this.t + 5.0);
    }
    if (n.id === 6) {
      this.sound("trolley");
      this.trolleys.push({
        id: `tr_${this.hazardSeq++}`,
        floor: n.floor,
        x: n.x,
        z: n.z,
        vx: dirX * 9.0,
        vz: dirZ * 9.0,
        until: this.t + 2.4,
      });
    }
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
    this.addHype(14);
    this.registerChaos("VỠ BÀN VIP", 120, 7);
    this.alertPursuers(obs.floor, cx, cz, 12);
    return true;
  }

  alertPursuers(floor: number, x: number, z: number, radius = 11) {
    for (const e of this.enemies) {
      if (!e.active || e.koUntil > this.t || e.until > this.t) continue;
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
    if (e.koUntil > this.t) return;
    this.systemicCombos++;
    this.sound("zap");
    this.cue("zap");
    this.addDamage("Giật điện nhân viên bằng vũng bia", 1_500_000, e.floor, e.x, e.z);
    this.emit({ kind: "zap", floor: e.floor, x: e.x, z: e.z });
    this.emit({ kind: "burst", floor: e.floor, x: e.x, z: e.z, color: 0x63fcff, count: 20 });
    this.emit({ kind: "bubble", actorId: e.id, text: "Á á á!! Tê rần cả người!!", color: "#63fcff" });
    this.damageActor(e, 45, 0, 0, 2.8, 2.0, "⚡ SỐC ĐIỆN COMBO!", { guardBreak: true });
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
      let electrifiedAny = false;
      for (const h of this.hazards) {
        if (h.kind === "puddle" && h.floor === dev.floor && h.until > this.t) {
          h.electrified = true;
          h.until = Math.max(h.until, this.t + 6.0);
          electrifiedAny = true;
          this.emit({ kind: "zap", floor: h.floor, x: h.x, z: h.z });
          for (const e of this.enemies) {
            if (e.active && e.koUntil <= this.t && e.floor === h.floor && dist2D(e, h) < h.radius + 0.7) {
              this.zapEnemy(e);
            }
          }
        }
      }
      this.say(
        electrifiedAny
          ? "CÚP CẦU DAO + VŨNG BIA = SỐC ĐIỆN!"
          : "CÚP CẦU DAO! Đèn pin bật sáng 6s!",
      );
      this.cue(electrifiedAny ? "zap" : "breaker");
    } else if (dev.kind === "dj") {
      this.djDropUntil = this.t + 5.0;
      this.boost = Math.max(this.boost, this.t + 2.8);
      this.systemicCombos++;
      this.points += 220;
      this.addHype(35);
      this.sound("dj_drop");
      this.addDamage("Hỏng bàn DJ Vinahouse", 4_500_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "dj_drop", floor: dev.floor, x: dev.x, z: dev.z });
      this.emit({ kind: "wave", floor: dev.floor, x: dev.x, z: dev.z, color: 0x63fcff, radius: 6.5 });
      this.emit({ kind: "shake", power: 0.013, ms: 260 });
      for (const e of this.enemies) {
        if (e.active && e.koUntil <= this.t && e.floor === dev.floor && dist2D(e, dev) < 6.5) {
          e.until = Math.max(e.until, this.t + 3.4);
          e.attackWindupUntil = 0;
          e.aiState = "recovery";
          this.emit({ kind: "bubble", actorId: e.id, text: "Nhạc căng quá! Chân tự quẩy!!", color: "#63fcff" });
        }
      }
      this.say("VINAHOUSE DROP! Cả sàn nhảy quên đòi nợ!");
      this.cue("dj");
      this.registerChaos("VINAHOUSE DROP", 300, 9);
    } else if (dev.kind === "disco") {
      // Group B Environmental Kill: Dropped Overhead Mirrored Disco Ball!
      this.systemicCombos++;
      this.points += 380;
      this.addHype(35);
      this.sound("disco_drop");
      this.cue("disco");
      this.addDamage("Rụng quả cầu Disco pha lê", 10_000_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "disco_drop", deviceId: dev.id, floor: dev.floor, x: dev.x, z: dev.z });
      this.emit({ kind: "wave", floor: dev.floor, x: dev.x, z: dev.z, color: 0xffdf45, radius: 3.6 });
      this.emit({ kind: "burst", floor: dev.floor, x: dev.x, z: dev.z, color: 0xffffff, count: 28 });
      this.emit({ kind: "shake", power: 0.016, ms: 300 });
      this.emit({ kind: "popup", floor: dev.floor, x: dev.x, z: dev.z, text: "🪩 RỤNG QUẢ CẦU DISCO!!", color: "#ffe074" });
      for (const a of [...this.enemies, ...this.cast]) {
        if (!a.active || a.koUntil > this.t || a.floor !== dev.floor) continue;
        if (dist2D(a, dev) < 3.6) {
          this.damageActor(a, 95, 0, 0, 2.5, 4.0, "🪩 ĐÈ BẸP DISCO!", { guardBreak: true });
        }
      }
      this.say("🪩 RỤNG QUẢ CẦU DISCO 10 TRIỆU! Quét sạch khu vực!");
      this.registerChaos("RỤNG QUẢ CẦU DISCO", 360, 10);
    } else if (dev.kind === "wine_rack") {
      // Group B Environmental Trap: Collapsing Bar Wine Rack!
      this.systemicCombos++;
      this.points += 240;
      this.addHype(25);
      this.sound("glass");
      this.addDamage("Sập kệ rượu tây Quầy Bar", 6_000_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "burst", floor: dev.floor, x: dev.x, z: dev.z, color: 0xff5a8a, count: 24 });
      this.emit({ kind: "wave", floor: dev.floor, x: dev.x, z: dev.z, color: 0xff5a8a, radius: 3.2 });
      this.emit({ kind: "shake", power: 0.014, ms: 240 });
      this.hazards.push({
        id: `hz_${this.hazardSeq++}`,
        kind: "puddle",
        floor: dev.floor,
        x: dev.x,
        z: dev.z,
        radius: 3.0,
        until: this.t + 9.0,
      });
      for (const a of [...this.enemies, ...this.cast]) {
        if (!a.active || a.koUntil > this.t || a.floor !== dev.floor) continue;
        if (dist2D(a, dev) < 3.2) {
          this.damageActor(a, 38, 0, 0, 2.2, 5.5, "🍷 SẬP KỆ RƯỢU!", { guardBreak: true });
        }
      }
      this.say("🍷 SẬP KỆ RƯỢU BAR! Cả sàn trơn trượt!");
      this.registerChaos("SẬP KỆ RƯỢU", 260, 9);
    } else {
      // Speaker feedback screech
      this.points += 150;
      this.addHype(18);
      this.sound("feedback");
      this.addDamage("Nổ dàn loa KTV", 8_000_000, dev.floor, dev.x, dev.z);
      this.emit({ kind: "wave", floor: dev.floor, x: dev.x, z: dev.z, color: 0xff52b8, radius: 5.0 });
      this.emit({ kind: "shake", power: 0.012, ms: 220 });
      for (const e of this.enemies) {
        if (e.active && e.koUntil <= this.t && e.floor === dev.floor && dist2D(e, dev) < 5.0) {
          this.damageActor(e, 26, 0, 0, 2.4, 3.0, "🔊 NỔ DÀN LOA!", { guardBreak: true });
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Thủng màng nhĩ!!", color: "#ff5c77" });
        }
      }
      this.say("RÚ MICRO DÀN LOA! Choáng & gây sát thương diện rộng!");
      this.cue("speaker");
      this.registerChaos("NỔ DÀN LOA", 180, 7);
    }
    return true;
  }

  private resolvePropImpact(pr: Prop3D) {
    pr.state = "broken";
    pr.yOffset = 0;
    const spec = WEAPON_SPECS[pr.kind];
    this.addDamage(`Vỡ ${spec.label}`, spec.cost, pr.floor, pr.x, pr.z);
    this.emit({ kind: "shake", power: 0.01, ms: 170 });

    const dirX = pr.toX - pr.fromX;
    const dirZ = pr.toZ - pr.fromZ;
    const len = Math.max(0.01, Math.hypot(dirX, dirZ));
    const nx = dirX / len;
    const nz = dirZ / len;

    const colorMap: Partial<Record<PropKind, number>> = {
      beer_bucket: 0x72e9ff,
      fruit_tray: 0xff6c8e,
      shisha: 0xd9c2ff,
      flower_pot: 0xd97642,
      extinguisher: 0xffffff,
      beer_bottle: 0x45e87a,
      broken_bottle: 0x45e87a,
      mic: 0xffdf45,
      bar_stool: 0xd99b52,
    };
    this.emit({
      kind: "burst",
      floor: pr.floor,
      x: pr.x,
      z: pr.z,
      color: colorMap[pr.kind] ?? 0xffffff,
      count: pr.kind === "flower_pot" || pr.kind === "extinguisher" ? 24 : 16,
    });
    this.sound(
      pr.kind === "shisha" || pr.kind === "extinguisher"
        ? "smoke"
        : pr.kind === "mic" || pr.kind === "mic_stand"
          ? "feedback"
          : pr.kind === "towel_basket" || pr.kind === "baton"
            ? "slap"
            : "glass",
    );

    // Check targeted overhead Disco Ball!
    if (pr.targetDiscoId) {
      const disco = this.level.devices.find((d) => d.id === pr.targetDiscoId && !d.used);
      if (disco && dist2D(disco, pr) < 2.2) {
        this.triggerDevice(disco);
      }
    }

    // Spawn weapon-specific area hazards
    if (pr.kind === "beer_bucket" || pr.kind === "fruit_tray" || pr.kind === "beer_bottle") {
      const icedStair = this.level.stairs.some(
        (st) => st.fromFloor === pr.floor && dist2D(st, pr) < 2.8,
      );
      this.hazards.push({
        id: `hz_${this.hazardSeq++}`,
        kind: "puddle",
        floor: pr.floor,
        x: pr.x,
        z: pr.z,
        radius: 1.7,
        until: this.t + (icedStair ? 8.5 : 6.5),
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
        radius: 3.5,
        until: this.t + 5.5,
      });
      this.emit({ kind: "wave", floor: pr.floor, x: pr.x, z: pr.z, color: 0xd9c2ff, radius: 3.5 });
      this.say("KHÓI SHISHA MÙ MỊT! Tàng hình 5,5s!");
    } else if (pr.kind === "extinguisher") {
      this.hazards.push({
        id: `hz_${this.hazardSeq++}`,
        kind: "foam",
        floor: pr.floor,
        x: pr.x,
        z: pr.z,
        radius: 3.8,
        until: this.t + 4.8,
      });
      this.emit({ kind: "wave", floor: pr.floor, x: pr.x, z: pr.z, color: 0xffffff, radius: 3.8 });
      this.say("🧯 NỔ BÌNH CHỮA CHÁY! Bọt trắng đẩy bay & mù mắt 4,8s!");
    } else if (pr.kind === "flower_pot") {
      this.emit({ kind: "wave", floor: pr.floor, x: pr.x, z: pr.z, color: 0xd97642, radius: 2.5 });
    }

    const hitRadius =
      pr.kind === "extinguisher"
        ? 3.6
        : pr.kind === "flower_pot" || pr.kind === "mic"
          ? 2.5
          : 1.95;
    const dmg = Math.round(spec.throwDmg * (pr.gold ? 1.2 : 1) * (this.isHypeOverdrive ? 1.25 : 1));
    const stun = pr.kind === "flower_pot" || pr.kind === "extinguisher" ? 2.1 : 1.7;

    // Impact BOTH Pursuers AND Friendly NPCs!
    for (const a of [...this.enemies, ...this.cast]) {
      if (!a.active || a.koUntil > this.t || a.floor !== pr.floor) continue;
      if (dist2D(a, pr) < hitRadius) {
        this.damageActor(a, dmg, nx, nz, stun, 6.8, `${spec.icon} ${spec.label.toUpperCase()}!`, {
          guardBreak: true,
        });
        if (a.role === "guard" && (pr.kind === "towel_basket" || pr.kind === "shisha" || pr.kind === "extinguisher")) {
          this.guardBlindUntil = Math.max(this.guardBlindUntil, this.t + 3.2);
          this.emit({ kind: "bubble", actorId: a.id, text: "Tối thui! Ai tắt đèn pin?!", color: "#ffdf45" });
        }
      }
    }

    // Impact environment devices within 2.0m
    for (const dev of this.level.devices) {
      if (!dev.used && dev.floor === pr.floor && dist2D(dev, pr) < 2.0) {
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
      (h) =>
        (h.kind === "smoke" || h.kind === "foam") &&
        h.until > this.t &&
        h.floor === pos.floor &&
        dist2D(h, pos) < h.radius,
    );
  }

  vault(): boolean {
    if (this.end) return false;
    const v = this.nearVault;
    if (!v) {
      this.vaultBufferUntil = this.t + 0.16;
      return false;
    }
    this.vaultBufferUntil = 0;
    this.vaultStart = this.t;
    this.vaultEnd = this.t + 0.42;
    this.vaultAttackUsed = false;
    this.vaultCd = this.t + (this.hero === 0 ? 0.45 : 0.8);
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
    if (dist2D(this.p, d) < 0.72) {
      this.slamBufferUntil = this.t + 0.16;
      return false;
    }
    this.slamBufferUntil = 0;
    d.state = "slammed";
    d.angle = 0;
    d.lockedUntil = this.t + 2.4;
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
      text: "SẬP CỬA! 2,4s",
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
    let slammedPursuer = false;
    for (const e of this.enemies) {
      if (e.active && e.koUntil <= this.t && e.floor === d.floor && dist2D(e, d) < 2.2) {
        e.until = Math.max(e.until, this.t + 1.5);
        e.attackWindupUntil = 0;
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
    this.alertPursuers(d.floor, d.x, d.z, 10);
    return true;
  }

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
      this.dash = this.t + 4.5;
      this.healPlayer(15, "ĐẠI GIA TỐC ĐỘ");
      this.emit({
        kind: "burst",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0xffdf45,
        count: 16,
      });
    } else if (this.hero === 1) {
      for (const e of this.enemies) {
        if (!e.active || e.koUntil > this.t) continue;
        if (e.id === 9) {
          this.damageActor(e, 35, 0, 0, 4.0, 4.0, "♫ GIỌNG CA HỦY DIỆT!", { guardBreak: true });
        } else if (e.floor === this.p.floor && dist2D(this.p, e) < 6.5) {
          this.damageActor(e, 30, 0, 0, 2.5, 4.0, "♫ GIỌNG CA HỦY DIỆT!", { guardBreak: true });
        }
      }
      this.gaSonicShatter(5.0);
      this.emit({
        kind: "wave",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0x5ff6ff,
        radius: 6.5,
      });
    } else {
      this.lurePos = { floor: this.p.floor, x: this.p.x, z: this.p.z };
      this.lure = this.t + 5.5;
      this.healPlayer(15, "MƯA TIỀN");
      this.emit({
        kind: "wave",
        floor: this.p.floor,
        x: this.p.x,
        z: this.p.z,
        color: 0x76f39c,
        radius: 5.0,
      });
    }
  }

  interact() {
    if (this.end || this.vaultEnd > this.t) return;
    if (this.apron > this.t) {
      if (this.canDeliverTray && this.deliverTray()) return;
      this.apron = 0;
      return;
    }
    const n = this.nearNPC;
    if (n) {
      n.used = true;
      this.sound("ding");
      const npcLine = [
        "Dép này hồi máu luôn nha anh!",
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
          this.rescued = false;
          this.droppedShoe = null;
          this.healPlayer(35, "DÉP TỔ ONG HỒI SỨC");
          break;
        case 4:
          if (this.enemies[0] && this.enemies[0].koUntil <= this.t)
            this.enemies[0].until = Math.max(this.enemies[0].until, this.t + 3.5);
          break;
        case 5:
          for (const e of this.enemies)
            if (e.koUntil <= this.t && e.floor === this.p.floor && dist2D(e, this.p) < 7)
              e.until = Math.max(e.until, this.t + 2.8);
          break;
        case 6:
          this.boost = Math.max(this.boost, this.t + 4.0);
          break;
        case 7:
          this.apron = this.t + 5.5;
          break;
        case 8:
          this.paper = this.t + 3.5;
          this.paperPos = { floor: this.p.floor, x: this.p.x, z: this.p.z };
          break;
      }
      return;
    }
    const bluffTarget = this.nearBluffTarget;
    if (bluffTarget) {
      this.bluffPursuer(bluffTarget);
      return;
    }
    const dev = this.nearDevice;
    if (dev && dev.kind === "dj") {
      this.triggerDevice(dev);
      return;
    }
    const tr = this.nearTrolley;
    if (tr) {
      this.pushTrolley(tr);
      return;
    }
    const d = this.nearDoor;
    const pr = this.nearProp;
    const canSlam =
      !!d && !(d.state === "slammed" && d.lockedUntil > this.t) && dist2D(this.p, d) >= 0.72;
    if (pr && (!canSlam || dist2D(this.p, pr) <= dist2D(this.p, d!))) {
      this.pickupProp();
      return;
    }
    if (canSlam) this.slamDoor();
  }

  guardSees(e: Actor3D, p: Node3D): boolean {
    if (!e.active || e.koUntil > this.t || e.until > this.t || e.floor !== p.floor) return false;
    if (this.guardBlindUntil > this.t || this.inSmoke(p) || this.inSmoke(e)) return false;
    const dx = p.x - e.x,
      dz = p.z - e.z;
    const d = Math.hypot(dx, dz);
    if (d > 8 || d < 0.1) return false;
    const fx = Math.sin(e.yaw),
      fz = Math.cos(e.yaw);
    const dot = (dx * fx + dz * fz) / d;
    return dot > 0.6 && hasLineOfSight3D(this.level, e, p, this.t);
  }

  fire(id: number) {
    this.event = id;
    this.eventUntil = this.t + [5, 4, 6, 3, 5, 3, 3, 4, 4, 4, 5, 3][id];
    this.say(events[id]);
    this.cue("event" + id);
    this.sound("event");
    if (id === 6 && this.enemies[0] && this.enemies[0].koUntil <= this.t)
      this.enemies[0].until = Math.max(this.enemies[0].until, this.eventUntil);
    if (id === 7) this.apron = Math.max(this.apron, this.eventUntil);
    if (id === 9) {
      for (const e of this.enemies)
        if (e.koUntil <= this.t && e.floor === this.p.floor && dist2D(e, this.p) < 8)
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
        .map((q) => makeActor3D(17, this.p.floor, q.x, q.z, "npc", 1));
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
    // Smooth doorway corner-sliding for the player
    if (a === this.p && !movedZ && Math.abs(dz) > 0.0005 && Math.abs(dx) < 0.001) {
      for (const d of this.level.doors) {
        if (d.floor !== a.floor || (d.state === "slammed" && d.lockedUntil > this.t)) continue;
        if (Math.abs(d.z - (a.z + Math.sign(dz) * 0.55)) < 0.8 && Math.abs(d.x - a.x) > 0.05 && Math.abs(d.x - a.x) < 1.2) {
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

  /** Apply damage from an enemy strike to the player (HP + i-frames + Second-Wind Slipper) */
  private applyPlayerDamage(attacker: Actor3D, dmg: number) {
    const t = this.t;
    if (
      this.end ||
      this.vaultEnd > t ||
      this.p.stairTransit ||
      this.dash > t ||
      this.rescueUntil > t ||
      this.hurtUntil > t
    ) {
      return;
    }
    const dx = this.p.x - attacker.x;
    const dz = this.p.z - attacker.z;
    const d = Math.max(0.05, Math.hypot(dx, dz));
    const nx = dx / d;
    const nz = dz / d;

    this.p.hp = Math.max(0, this.p.hp - dmg);
    this.hurtUntil = t + 0.75;
    this.sound("hurt");
    // Separation knockback so enemies never body-block you in a corner
    this.moveActor(this.p, nx * 0.55, nz * 0.55);
    this.emit({ kind: "player_hit", dirX: -nx, dirZ: -nz, dmg });
    this.emit({ kind: "shake", power: 0.011, ms: 190 });
    this.emit({
      kind: "popup",
      floor: this.p.floor,
      x: this.p.x,
      z: this.p.z,
      text: `-${dmg} HP`,
      color: "#ff5c77",
    });

    if (this.p.hp <= 0) {
      if (!this.rescued) {
        // One-Slipper Second Wind! Keeps 25 HP + radial stun so player never dies unfairly!
        this.rescued = true;
        this.missingShoe = true;
        this.droppedShoe = { floor: this.p.floor, x: this.p.x, z: this.p.z };
        this.p.hp = 25;
        this.rescueUntil = t + 2.2;
        this.combo = 0;
        for (const th of this.enemies) {
          if (th.active && th.koUntil <= t && th.floor === this.p.floor && dist2D(th, this.p) < 3.4) {
            th.until = Math.max(th.until, t + 2.0);
            th.attackWindupUntil = 0;
            th.nextPlan = 0;
          }
        }
        this.say("Dép ở lại, người phải đi! (+25 HP bảo mạng!)");
        this.emit({ kind: "hitstop", ms: 85 });
        this.emit({ kind: "shake", power: 0.014, ms: 260 });
        this.emit({
          kind: "wave",
          floor: this.p.floor,
          x: this.p.x,
          z: this.p.z,
          color: 0x69ffff,
          radius: 3.4,
        });
        this.emit({
          kind: "bubble",
          actorId: this.hero,
          text: "Rớt dép bảo mạng rồi!!",
          color: "#69ffff",
        });
        this.registerChaos("RỚT DÉP TỔ ONG", 80, 6);
        this.cue("rescue");
        this.sound("rescue");
      } else {
        this.end = "lose";
        this.reason = `${actorName(attacker.id)} hạ gục bạn!`;
      }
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

    // Update Hype ("Độ Quẩy") bar
    if (this.hypeOverdriveUntil > t) {
      this.hype = Math.max(0, ((this.hypeOverdriveUntil - t) / 8.0) * 100);
    } else if (t - this.lastCombatT > 5.0 && this.hype > 0) {
      this.hype = Math.max(0, this.hype - dt * 4.5);
    }

    // Unlock expired slammed doors smoothly
    for (const d of this.level.doors) {
      if (d.state === "slammed" && d.lockedUntil <= t) {
        d.state = "open";
      }
      const targetAngle = d.state === "open" ? 1.48 : 0;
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
    if (this.slamBufferUntil > t && this.nearDoor && dist2D(this.p, this.nearDoor) >= 0.72) {
      this.slamDoor();
    }

    // Record compact ghost trace every 0.25s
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

    const nextEvt = [24, 58][this.fired];
    if (nextEvt !== undefined) {
      if (t >= nextEvt) this.fire(this.queue[this.fired++]);
      else if (t >= nextEvt - 2 && t - dt < nextEvt - 2)
        this.say("Sắp tới • " + events[this.queue[this.fired]]);
    }

    // Player movement, continuous S-curve stair traversal, or Parkour Vault
    if (p.stairTransit) {
      const tr = p.stairTransit;
      const prog = Math.min(1, (t - tr.startT) / Math.max(0.01, tr.endT - tr.startT));
      p.x = tr.fromX + (tr.stair.x - tr.fromX) * prog;
      p.z = tr.fromZ + (tr.stair.landingZ - tr.fromZ) * prog;
      p.yOffset = (tr.toFloor - tr.fromFloor) * FLOOR_HEIGHT * prog;
      p.moving = true;
      if (prog >= 1) {
        p.floor = tr.toFloor;
        let lx = tr.stair.x;
        const lz = tr.stair.landingZ;
        const occupied = this.enemies.some(
          (e) => e.active && e.koUntil <= t && e.floor === p.floor && dist2D(e, { x: lx, z: lz }) < 0.9,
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
        const floorName = ["Tầng 1 · Đại Sảnh", "Tầng 2 · Đấu Trường Bar", "Tầng 3 · VIP"][p.floor];
        this.emit({
          kind: "popup",
          floor: p.floor,
          x: p.x,
          z: p.z,
          text: floorName.toUpperCase(),
          color: "#56ffb6",
        });
        if (tr.stair.isEscalator && tr.stair.escalatorDir === -1) {
          this.boost = Math.max(this.boost, t + 1.8);
        }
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
      const remix = this.event === 4 || this.djDropUntil > t ? 1.2 : 1;
      const hypeSpd = this.isHypeOverdrive ? 1.12 : 1;
      const speed =
        4.4 *
        remix *
        hypeSpd *
        (this.apron > t
          ? 0.62
          : Math.max(
              this.dash > t ? 1.65 : 1,
              this.boost > t ? 1.35 : 1,
              this.vaultBoostUntil > t ? 1.32 : 1,
              this.shoe > t ? 1.18 : 1,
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
        dist2D(this.billTrap, p) < 1.3
          ? 0.65
          : 1;

      if (this.slide > t) {
        p.moving = false;
      } else {
        this.moveActor(p, this.vx * dt * trapSlow, this.vz * dt * trapSlow);
      }

      // Check S-Curve stairs / escalators for continuous real-space floor descent
      if (t >= this.stairCooldown && !p.stairTransit) {
        for (const st of this.level.stairs) {
          if (
            p.floor === st.fromFloor &&
            Math.abs(p.x - st.x) < 1.0 &&
            Math.abs(p.z - st.z) < 1.0
          ) {
            const dur = st.isEscalator ? (st.escalatorDir === -1 ? 0.58 : 1.15) : 0.78;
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
            const floorName = ["Tầng 1 · Đại Sảnh", "Tầng 2 · Đấu Trường Bar", "Tầng 3 · VIP"][st.toFloor];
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

    // Check EXIT on Floor 0 (4m-wide glowing glass exit!)
    if (p.floor === 0 && dist2D(p, this.level.exit) < 1.9) {
      this.end = "win";
      const rank = this.computeRunRank();
      const baseEsc = 1000 + Math.floor(this.clock) * 18;
      this.points += Math.round(baseEsc * heatMultiplier(this.heat)) + rank.bonus;
      return;
    }

    // VIP 301 Singing Crowd Distraction
    if (!this.vip301PartyUsed && !p.stairTransit && p.floor === 2 && p.x <= 8.4 && p.z >= 20) {
      this.vip301PartyUsed = true;
      this.vip301PartyUntil = t + 5.5;
      this.say("Phòng VIP 301 đang nhậu! Chú Bảy giữ chân quản lý 5,5s!");
      this.emit({ kind: "popup", floor: 2, x: 4.5, z: 22, text: "🍻 VIP 301 MỜI LY!", color: "#ffdf45" });
      this.emit({ kind: "wave", floor: 2, x: 4.5, z: 22, color: 0xffdf45, radius: 3.6 });
    }

    // AUTO-PICKUP Ground Weapons into 2-Slot Inventory!
    if (!p.stairTransit && this.vaultEnd <= t) {
      for (const pr of this.props) {
        if (pr.state !== "ground" || pr.floor !== p.floor) continue;
        if (dist2D(p, pr) < 1.35) {
          if (this.tryAutoPickupWeapon(pr)) break;
        }
      }
    }

    // Collect Healing Drops from KO'd enemies & NPCs
    for (const hd of this.healDrops) {
      if (!hd.used && hd.floor === p.floor && dist2D(p, hd) < 1.25) {
        hd.used = true;
        this.healPlayer(hd.amount, hd.kind === "slipper_heal" ? "DÉP HỒI SỨC" : "ĐỒ HỒI MÁU");
      }
    }

    // Collect items & beer caps
    for (const cap of this.caps) {
      if (!cap.used && cap.floor === p.floor && dist2D(cap, p) < 1.0) {
        cap.used = true;
        this.points += 50;
        this.sound("ding");
        this.emit({ kind: "popup", floor: cap.floor, x: cap.x, z: cap.z, text: "+50", color: "#ffdf55" });
      }
    }

    for (const a of this.items) {
      if (!a.used && a.floor === p.floor && dist2D(a, p) < 1.1) {
        a.used = true;
        this.sound("ding");
        this.say(
          [
            "Mic vàng +200 (Tự trang bị nếu trống tay!)",
            "Trái cây +100 · +20 HP!",
            "Tăng lực! +15 HP · Chạy nhanh!",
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
            this.emit({ kind: "popup", floor: p.floor, x: p.x, z: p.z, text: "⚡ SẠC CHIÊU!", color: "#63fcff" });
          }
        }
        if (a.id === 12) {
          // Golden Mic also equips as a Gold Karaoke Mic weapon if a slot is open!
          if (!this.weaponSlots[this.activeSlot] || !this.weaponSlots[1 - this.activeSlot]) {
            const gmic = this.spawnWeapon("mic", a.floor, a.x, a.z, { gold: true });
            this.tryAutoPickupWeapon(gmic);
          }
          if (this.hero === 1) {
            this.gaSonicShatter(3.8);
            this.emit({ kind: "wave", floor: a.floor, x: a.x, z: a.z, color: 0x5ff6ff, radius: 3.8 });
            for (const e of this.enemies) {
              if (e.active && e.koUntil <= t && e.floor === a.floor && dist2D(e, a) < 3.8) {
                e.until = Math.max(e.until, t + 1.1);
              }
            }
          }
        }
        if (a.id === 13) {
          this.fruit++;
          this.healPlayer(20, "TRÁI CÂY");
        }
        if (a.id === 14) {
          this.boost = Math.max(this.boost, t + 3.5);
          this.healPlayer(15, "TĂNG LỰC");
        }
        if (a.id === 15 && this.clocks < 3) {
          this.clocks++;
          this.clock += 5;
          this.emit({ kind: "popup", floor: a.floor, x: a.x, z: a.z, text: "+5 GIÂY!", color: "#ffe578" });
        }
        if (a.id === 16) {
          this.slide = t + 0.65;
          this.emit({ kind: "shake", power: 0.006, ms: 160 });
        }
      }
    }

    // Update held prop & thrown props parabolic flight
    if (this.heldProp) {
      this.heldProp.floor = p.floor;
      this.heldProp.x = p.x + Math.sin(p.yaw) * 0.45;
      this.heldProp.z = p.z + Math.cos(p.yaw) * 0.45;
      this.heldProp.yOffset = 1.15 + p.yOffset;
    }
    for (const pr of this.props) {
      if (pr.state !== "thrown") continue;
      const dur = Math.max(0.01, pr.endT - pr.startT);
      const prog = Math.min(1, (t - pr.startT) / dur);
      pr.x = pr.fromX + (pr.toX - pr.fromX) * prog;
      pr.z = pr.fromZ + (pr.toZ - pr.fromZ) * prog;
      pr.yOffset = pr.targetDiscoId
        ? 1.25 + prog * 1.9
        : 0.35 + Math.sin(prog * Math.PI) * 1.45;
      const obs = this.level.cells.get(cellKey(pr.floor, Math.round(pr.x), Math.round(pr.z)));
      if (prog >= 1 || (obs && (obs.kind === "wall" || (obs.kind === "table" && !obs.broken)))) {
        this.resolvePropImpact(pr);
      }
    }

    // Expire floor hazards
    this.hazards = this.hazards.filter((h) => h.until > t);

    // Update service trolleys
    for (let i = this.trolleys.length - 1; i >= 0; i--) {
      const tr = this.trolleys[i];
      if (tr.parked) continue;
      if (tr.until <= t) {
        this.trolleys.splice(i, 1);
        continue;
      }
      const nx = tr.x + tr.vx * dt;
      const nz = tr.z + tr.vz * dt;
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
        for (const a of [...this.enemies, ...this.cast]) {
          if (a.active && a.koUntil <= t && a.floor === hitDoor.floor && dist2D(a, hitDoor) < 2.8) {
            this.damageActor(a, 50, tr.vx / sp, tr.vz / sp, 2.6, 8.0, "TÔNG BUNG CỬA!", { guardBreak: true });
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
      for (const a of [...this.enemies, ...this.cast]) {
        if (a.active && a.koUntil <= t && a.floor === tr.floor && dist2D(a, tr) < 1.25 && a.until <= t) {
          const sp = Math.max(0.01, Math.hypot(tr.vx, tr.vz));
          this.damageActor(a, 45, tr.vx / sp, tr.vz / sp, 2.4, 7.5, "ỦI BAY!", { guardBreak: true });
          this.registerChaos("XE ĐẨY ỦI BAY", 140, 8);
        }
      }
    }

    // Friendly NPCs: 60s KO revive, knockback & panic
    for (const n of this.cast) {
      if (n.koUntil > 0) {
        if (t >= n.koUntil) {
          n.koUntil = 0;
          n.until = t + 0.5;
          n.hp = Math.round(n.maxHp * 0.7);
          this.emit({ kind: "bubble", actorId: n.id, text: "Úi đau đầu quá… tỉnh rồi!", color: "#6ef4dd" });
        }
        n.moving = false;
        continue;
      }
      if (n.knockUntil > t) {
        this.moveActor(n, n.knockVx * dt, n.knockVz * dt);
        continue;
      }
      if (n.panicUntil > t) {
        const ang = Math.sin(t * 2.5 + n.id * 1.7) * Math.PI;
        this.moveActor(n, Math.sin(ang) * 2.8 * dt, Math.cos(ang) * 2.8 * dt);
        for (const e of this.enemies) {
          if (e.active && e.koUntil <= t && e.floor === n.floor && e.until <= t && dist2D(e, n) < 1.0) {
            e.until = Math.max(e.until, t + 0.85);
            this.emit({ kind: "bubble", actorId: e.id, text: "Tránh ra coi!!", color: "#ff9ac5" });
          }
        }
      } else {
        n.moving = false;
      }
    }

    // Pursuer AI across all 3 floors (6 pursuers: 2 per floor, windup attacks, 60s KO revive!)
    const remix = this.event === 4 ? 1.18 : 1;
    const escalation = this.clock <= 30 ? 1.1 : this.clock <= 65 ? 1.05 : 1;
    const floorThresholds = [2, 1, 0, 2, 1, 0];
    const clockThresholds = [120, 90, 55, 120, 88, 52];
    const baseSpeeds = [3.15, 3.25, 2.75, 3.35, 3.35, 3.15];

    for (const [i, e] of this.enemies.entries()) {
      // 60-Second KO Revive check!
      if (e.koUntil > 0) {
        e.moving = false;
        if (t >= e.koUntil) {
          e.koUntil = 0;
          e.until = t + 0.6;
          e.hp = Math.round(e.maxHp * 0.7);
          e.aiState = "investigate";
          e.investigatePos = { floor: p.floor, x: Math.round(p.x), z: Math.round(p.z) };
          e.nextPlan = 0;
          this.sound("radio");
          this.emit({
            kind: "radio",
            speaker: actorName(e.id),
            text: `Tao tỉnh lại sau 1 phút rồi! Đuổi theo khách VIP 303 tiếp!`,
          });
          this.emit({
            kind: "popup",
            floor: e.floor,
            x: e.x,
            z: e.z,
            text: `⏰ ${actorName(e.id).toUpperCase()} TỈNH LẠI!`,
            color: "#ff5c77",
          });
        }
        continue;
      }

      const wasActive = e.active;
      e.active = e.active || p.floor <= floorThresholds[i] || this.clock <= clockThresholds[i];
      if (!wasActive && e.active) {
        e.aiState = "investigate";
        e.investigatePos = { floor: e.floor, x: Math.round(p.x), z: Math.round(p.z) };
        e.nextPlan = t + i * 0.05;
      }
      e.moving = false;
      if (!e.active) continue;

      // Knockback physics (smashing into a glass table or wine rack triggers huge bonus damage!)
      if (e.knockUntil > t) {
        e.aiState = "recovery";
        const nx = e.x + e.knockVx * dt;
        const nz = e.z + e.knockVz * dt;
        const hitObs = this.level.cells.get(cellKey(e.floor, Math.round(nx), Math.round(nz)));
        if (hitObs && hitObs.kind === "table" && !hitObs.broken) {
          this.breakTable(hitObs);
          e.knockUntil = 0;
          this.damageActor(e, 35, 0, 0, 2.4, 0, "💥 ĐẬP XUYÊN BÀN VIP!", { guardBreak: true });
          this.emit({ kind: "hitstop", ms: 65 });
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Vỡ bàn VIP rồi!!", color: "#ff5c77" });
        } else if (!isCellWalkable(this.level, e.floor, Math.round(nx), Math.round(nz), t, false)) {
          e.until = Math.max(e.until, t + 0.45);
          e.knockUntil = 0;
        } else {
          e.x = nx;
          e.z = nz;
          // Check knocking enemy into Bar Wine Rack!
          for (const dev of this.level.devices) {
            if (!dev.used && dev.kind === "wine_rack" && dev.floor === e.floor && dist2D(e, dev) < 1.4) {
              this.triggerDevice(dev);
            }
          }
        }
        continue;
      }

      if (e.until > t || this.event === 5 || this.event === 11) {
        e.aiState = "recovery";
        e.attackWindupUntil = 0;
        continue;
      }

      // Slip on puddle hazard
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
          e.until = Math.max(e.until, t + 1.4);
          e.aiState = "recovery";
          e.nextPlan = 0;
          this.sound("slipper");
          this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "TRƯỢT TÉ!", color: "#72e9ff" });
          this.emit({ kind: "bubble", actorId: e.id, text: "Ái chà trơn quá!!", color: "#72e9ff" });
        }
        continue;
      }

      // VIP 301 Drunk Party Guests stall
      if (this.vip301PartyUntil > t && e.floor === 2 && e.x <= 8.4 && e.z >= 20) {
        e.until = Math.max(e.until, t + 2.0);
        e.aiState = "recovery";
        this.emit({ kind: "bubble", actorId: e.id, text: "Khoan chú Bảy, em đang đuổi khách!!", color: "#ffdf45" });
        continue;
      }

      // Blind/Smoke/Foam Friendly-Fire Collision & Blind Manager Self-Table-Smash
      const enemyBlinded = this.isBlackout || this.inSmoke(e);
      if (enemyBlinded) {
        let collided = false;
        for (const other of this.enemies) {
          if (other !== e && other.active && other.koUntil <= t && other.floor === e.floor && other.until <= t && dist2D(e, other) < 1.15) {
            e.until = Math.max(e.until, t + 1.8);
            other.until = Math.max(other.until, t + 1.8);
            e.aiState = other.aiState = "recovery";
            this.systemicCombos++;
            this.sound("slap");
            this.emit({ kind: "popup", floor: e.floor, x: e.x, z: e.z, text: "💥 TÔNG NHAU TRONG KHÓI!", color: "#ff9ef0" });
            this.emit({ kind: "bubble", actorId: e.id, text: "Ủa sếp?! Mù mịt tông trúng nhau!!", color: "#ff9ef0" });
            this.registerChaos("TÔNG NHAU TRONG KHÓI", 250, 8);
            collided = true;
            break;
          }
        }
        if (collided) continue;
        if (e.role === "manager" && (this.bossLungeUntil > t || e.enragedUntil > t)) {
          const aheadX = Math.round(e.x + Math.sin(e.yaw) * 0.95);
          const aheadZ = Math.round(e.z + Math.cos(e.yaw) * 0.95);
          const hitTbl = this.level.cells.get(cellKey(e.floor, aheadX, aheadZ));
          if (hitTbl && hitTbl.kind === "table" && !hitTbl.broken) {
            this.systemicCombos++;
            this.breakTable(hitTbl, "Quản lý tự té bể bàn (tính cho khách)");
            this.damageActor(e, 30, 0, 0, 2.4, 0, "TỰ TÈ BỂ BÀN!", { guardBreak: true });
            this.emit({ kind: "bubble", actorId: e.id, text: "Ái! Tự té bể bàn… tính cho khách luôn!!", color: "#ff5c77" });
            this.registerChaos("QUẢN LÝ TỰ PHÁ QUÁN", 300, 10);
            continue;
          }
        }
      }

      // Resolve telegraphed enemy melee attack windup!
      if (e.attackWindupUntil > 0) {
        e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
        if (t >= e.attackWindupUntil && !e.attackHitDone) {
          e.attackHitDone = true;
          e.attackWindupUntil = 0;
          const roleCd = e.role === "guard" ? 1.45 : e.role === "manager" ? 1.3 : e.role === "accountant" ? 1.3 : 1.5;
          e.attackCdUntil = t + roleCd;
          if (e.floor === p.floor && dist2D(e, p) < 1.7 && this.apron <= t && this.lure <= t) {
            const roleDmg =
              e.role === "guard"
                ? 20
                : e.role === "manager"
                  ? this.bossLungeUntil > t
                    ? 22
                    : 16
                  : e.role === "accountant"
                    ? 14
                    : 12;
            this.applyPlayerDamage(e, roleDmg);
            if (this.end) return;
          }
        }
        continue;
      }

      const playerInSmoke = this.inSmoke(p);
      const visible =
        !playerInSmoke &&
        e.floor === p.floor &&
        dist2D(p, e) < (this.isBlackout ? 5.5 : 14) &&
        hasLineOfSight3D(this.level, p, e, t);

      if (this.lure > t) {
        e.aiState = "investigate";
        e.target = { ...this.lurePos };
      } else if ((visible || this.shoe > t || this.spot > t) && this.apron <= t) {
        e.aiState = "pursuit";
        e.lastSeen = { floor: p.floor, x: Math.round(p.x), z: Math.round(p.z) };
        e.searchUntil = t + (this.clock <= 35 ? 6.0 : 4.5);
        e.investigatePos = null;
        e.target = { ...e.lastSeen };
      } else if (e.lastSeen && e.searchUntil > t && this.apron <= t) {
        e.aiState = "search";
        e.target = { ...e.lastSeen };
        if (e.floor === e.lastSeen.floor && dist2D(e, e.lastSeen) < 0.8) {
          e.searchUntil = Math.min(e.searchUntil, t + 0.8);
        }
      } else if (e.investigatePos && this.apron <= t) {
        e.aiState = "investigate";
        e.target = { ...e.investigatePos };
        if (e.floor === e.investigatePos.floor && dist2D(e, e.investigatePos) < 1.0) {
          e.investigatePos = null;
          e.aiState = "routine";
        }
      } else {
        e.lastSeen = null;
        e.aiState = "routine";
        if (e.floor === e.target.floor && dist2D(e, e.target) < 0.9) {
          e.target =
            dist2D(e.target, e.home) < 0.9
              ? { floor: e.home.floor, x: Math.min(GRID_W - 3, Math.max(2, e.home.x + (i % 2 ? -6 : 6))), z: e.home.z }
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
          e.role === "manager" &&
          chase &&
          visible &&
          t > this.bossLungeCd &&
          this.event !== 8 &&
          dist2D(p, e) < 7 &&
          dist2D(p, e) > 2.2
        ) {
          this.bossLungeUntil = t + 0.7;
          this.bossLungeCd = t + 8.0;
          this.emit({ kind: "bubble", actorId: e.id, text: "ĐỨNG LẠI!", color: "#ff5c77" });
        }

        // Guard flashlight cone alert
        if (e.role === "guard" && this.apron <= t && this.guardSees(e, p) && t > this.guardAlertCd) {
          this.guardAlertUntil = t + 2.2;
          this.guardAlertCd = t + 7.5;
          this.spot = Math.max(this.spot, t + 3.5);
          this.sound("near");
          this.emit({ kind: "bubble", actorId: e.id, text: "CÒI BÁO ĐỘNG!", color: "#ffdf45" });
        }

        // Accountant receipt tripwire
        if (
          e.role === "accountant" &&
          chase &&
          e.floor === p.floor &&
          t >= this.billTrapCd &&
          dist2D(p, e) < 6 &&
          dist2D(p, e) > 1.5
        ) {
          this.billTrap = { floor: e.floor, x: e.x, z: e.z };
          this.billTrapUntil = t + 3.5;
          this.billTrapCd = t + 8.5;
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

      // Initiate telegraphed melee attack windup when close to player (0.38s warning for Perfect Counter!)
      if (
        e.floor === p.floor &&
        !p.stairTransit &&
        dist2D(p, e) < 1.38 &&
        t >= e.attackCdUntil &&
        this.vaultEnd <= t &&
        this.apron <= t &&
        this.lure <= t &&
        this.dash <= t &&
        this.rescueUntil <= t &&
        t > 2.2
      ) {
        e.attackWindupUntil = t + 0.38;
        e.attackHitDone = false;
        e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
        e.moving = false;
        continue;
      }

      const nextNode = e.route[0];
      if (nextNode) {
        if (nextNode.floor !== e.floor) {
          const matchStair = this.level.stairs.find(
            (s) =>
              (s.fromFloor === e.floor && s.toFloor === nextNode.floor && Math.abs(s.x - e.x) < 1.8) ||
              (s.toFloor === e.floor && s.fromFloor === nextNode.floor && Math.abs(s.x - e.x) < 1.8),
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
            endT: t + 0.9,
            fromX: e.x,
            fromZ: e.z,
            fromFloor: e.floor,
            toFloor: nextNode.floor,
          };
          e.route.shift();
        } else {
          const d = dist2D(nextNode, e);
          const lunge = e.role === "manager" && this.bossLungeUntil > t ? 1.18 : 1;
          const rage = e.enragedUntil > t ? 1.1 : 1;
          const blockSlow = e.blockingUntil > t ? 0.55 : 1;
          const stateMul =
            e.aiState === "pursuit"
              ? 1
              : e.aiState === "investigate"
                ? 0.9
                : e.aiState === "search"
                  ? 0.84
                  : 0.78;
          const heatSpeed = this.heat.radioAlert ? 1.1 : 1;
          const speed =
            baseSpeeds[i] *
            stateMul *
            escalation *
            heatSpeed *
            lunge *
            rage *
            blockSlow *
            remix *
            (this.event === 8 ? 0.6 : 1);
          const stalledByPaper =
            this.paper > t &&
            this.paperPos.floor === e.floor &&
            dist2D(e, this.paperPos) < 1.8;
          if (d < 0.14) {
            e.route.shift();
          } else if (!stalledByPaper) {
            const amt = Math.min(1, (dt * speed) / d);
            this.moveActor(e, (nextNode.x - e.x) * amt, (nextNode.z - e.z) * amt);
          }
        }
      }
    }
  }
}
