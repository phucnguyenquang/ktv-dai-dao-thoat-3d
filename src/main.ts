import "@fontsource/bungee/400.css";
import "@fontsource/be-vietnam-pro/800.css";
import "./style.css";
import { assetRegistry } from "./assets";
import { KTVAudio } from "./audio";
import { joke } from "./dialogue";
import { ClubRenderer3D } from "./renderer3d";
import { GRID_D, GRID_W } from "./level3d";
import {
  Round3D,
  names,
  actorName,
  skills,
  heroPassives,
  venueNames,
  medals,
  rules,
  events,
  clubBills,
  allClubBills,
  dailyChallenge,
  propLabels,
  propIcons,
  WEAPON_SPECS,
  defaultHeat,
  heatCount,
  heatMultiplier,
  heatToMask,
  maskToHeat,
  type Actor3D,
  type GhostSample,
  type HeatModifiers,
  type RunRank,
  type Sim3DFX,
} from "./sim3d";
import { dist2D, hasLineOfSight3D } from "./nav3d";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const menu = $("main");
const modal = $<HTMLDialogElement>("dialog");
const btn = (id: string, label: string, cl = "") =>
  `<button id="${id}" class="${cl}">${label}</button>`;
const click = (id: string, fn: () => void) => ($("#" + id).onclick = fn);

const mapNames = venueNames;
const floorNames = ["Tầng 1 · Đại Sảnh", "Tầng 2 · Đấu Trường Bar", "Tầng 3 · VIP"];
const formatBill = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "Đ";

const audio = new KTVAudio();
const renderer = new ClubRenderer3D($("#game"));

let hero = 0;
let chosenMap = -1;
let isDailyRun = false;
let activeHeat: HeatModifiers = defaultHeat();
let challengeSeed: number | undefined;
let challengeBanner = "";
let coldOpenUntil = 0;
let radioText = "";
let radioUntil = 0;
let lobbySnapshotTaken = false;
let inGame = false;
// First-person view is now the DEFAULT experience!
let firstPerson = true;
let pitch = 0;
let touchMode = matchMedia("(pointer: coarse)").matches;
const mouseView = () => firstPerson && !touchMode;
let moveId = -1;
let lookId = -1;
let lastX = 0;
let lastY = 0;

// Heavy charge state for Left Mouse Button hold (>= 320ms = Heavy Charged Swing!)
let lmbHolding = false;
let lmbDownAt = 0;
let hitmarkerUntil = 0;
let hitmarkerClass = "";
let dmgArcUntil = 0;
let dmgArcAngle = 0;
let hpTrail = 100;

document.addEventListener(
  "pointerdown",
  (e) => {
    if (!inGame) touchMode = e.pointerType !== "mouse";
  },
  true,
);
const game = $("#game");
game.addEventListener("contextmenu", (e) => {
  if (inGame) e.preventDefault();
});

let paused = false;
let muted = false;
let incident = "";
let highlight = 0;
let serial = 0;
let round: Round3D;
let hitstop = 0;
let smoothedFps = 60;

let joy = [0, 0];
const keys = new Set<string>();

interface OverlayPopup {
  el: HTMLDivElement;
  floor: number;
  x: number;
  z: number;
  yOff: number;
  life: number;
  max: number;
}
interface OverlayBubble {
  el: HTMLDivElement;
  actorId: number;
  life: number;
}
interface OverheadBar {
  el: HTMLDivElement;
  nameEl: HTMLSpanElement;
  fillEl: HTMLDivElement;
  tagEl: HTMLSpanElement;
}
let popups: OverlayPopup[] = [];
const bubbles = new Map<number, OverlayBubble>();
const overheadBars = new Map<Actor3D, OverheadBar>();

const save = {
  sensitivity: 100,
  brightness: 110,
  showRadar: true,
  reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  musicVolume: 0.65,
  effectsVolume: 0.8,
  scores: [] as { hero: number; points: number; time: number }[],
  won: [] as number[],
  badges: [] as number[],
  loss: 0,
  muted: false,
  ghosts: {} as Record<string, { time: number; trace: GhostSample[] }>,
};

try {
  const prior = JSON.parse(localStorage.ktv3d_v1 || "{}");
  if (prior && typeof prior === "object") {
    Object.assign(save, prior);
    for (const k of ["won", "badges", "scores"] as const)
      if (!Array.isArray(save[k])) save[k] = [];
    if (!save.ghosts || typeof save.ghosts !== "object") save.ghosts = {};
  }
  muted = save.muted === true;
} catch {}

function parseRunHash() {
  const m = location.hash.match(/^#run=(\d+)-(\d+)-(\d+)-(\d+)$/);
  if (!m) return;
  const mapIdx = Number(m[1]);
  const seedVal = Number(m[2]);
  const heroIdx = Number(m[3]);
  const hMask = Number(m[4]);
  if (mapIdx >= 0 && mapIdx < allClubBills.length && Number.isFinite(seedVal)) {
    chosenMap = mapIdx >= 3 ? mapIdx + 1 : mapIdx;
    challengeSeed = seedVal >>> 0;
    hero = Math.max(0, Math.min(2, heroIdx));
    activeHeat = maskToHeat(hMask);
    challengeBanner = `THÁCH ĐẤU #${challengeSeed} · ${mapNames[mapIdx]}${heatCount(activeHeat) ? ` · 🔥 ×${heatMultiplier(activeHeat)}` : ""}`;
  }
}
parseRunHash();

function persist() {
  try {
    save.muted = muted;
    localStorage.ktv3d_v1 = JSON.stringify(save);
  } catch {}
}

save.sensitivity = Number.isFinite(save.sensitivity) ? Math.min(200, Math.max(25, save.sensitivity)) : 100;
save.brightness = Number.isFinite(save.brightness) ? Math.min(150, Math.max(80, save.brightness)) : 110;
save.showRadar = save.showRadar !== false;

function applyMotion() {
  renderer.setReducedMotion(save.reduceMotion === true);
  renderer.setBrightness(save.brightness / 100);
  document.body.classList.toggle("reduced", save.reduceMotion === true);
}
applyMotion();
audio.setVolumes(save.musicVolume, save.effectsVolume);
audio.setMuted(muted);
const audioOn = () => void audio.unlock();
document.addEventListener("pointerdown", audioOn, { once: true });
document.addEventListener("keydown", audioOn, { once: true });

function mixer() {
  return (
    '<div class="mix">' +
    (["musicVolume", "effectsVolume"] as const)
      .map(
        (key, i) =>
          `<label>${i ? "Hiệu ứng" : "Nhạc nền"} <input type="range" data-level="${key}" value="${save[key] * 100}" min="0" max="100"></label>`,
      )
      .join("") +
    `<label>Độ sáng <input id="brightness" type="range" min="80" max="150" step="5" value="${save.brightness}"></label>
     <label>Độ nhạy <input id="sensitivity" type="range" min="25" max="200" step="5" value="${save.sensitivity}"></label>
     <label>Mini-Radar <input id="showRadar" type="checkbox" ${save.showRadar ? "checked" : ""}></label>
     <label>Giảm chuyển động <input id="reduceMotion" type="checkbox" ${save.reduceMotion ? "checked" : ""}></label></div>`
  );
}

document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "sensitivity") {
    save.sensitivity = el.valueAsNumber;
    persist();
  } else if (el.id === "brightness") {
    save.brightness = el.valueAsNumber;
    renderer.setBrightness(save.brightness / 100);
    persist();
  } else if (el.id === "showRadar") {
    save.showRadar = el.checked;
    const rad = document.querySelector<HTMLElement>("#radarWrap");
    if (rad) rad.hidden = !save.showRadar;
    persist();
  } else if (el.id === "reduceMotion") {
    save.reduceMotion = el.checked;
    applyMotion();
    persist();
  }
  const key = el.dataset.level;
  if (key === "musicVolume" || key === "effectsVolume") {
    save[key] = el.valueAsNumber / 100;
    audio.setVolumes(save.musicVolume, save.effectsVolume);
    persist();
  }
});

function toggleMute() {
  audioOn();
  muted = !muted;
  persist();
  const s = document.querySelector("#sound");
  if (s) s.textContent = muted ? "🔇" : "🔊";
  audio.setMuted(muted);
  audio.cue("select");
}

function dialog(title: string, body: string) {
  modal.innerHTML = `<h2>${title}</h2>${body}${btn("close", "Đóng", "go")}`;
  modal.showModal();
  click("close", () => modal.close());
  modal.onclose = () => modal.replaceChildren();
}

function trophy() {
  dialog(
    "Bảng vàng 3D",
    (save.scores
      .map(
        (r, i) =>
          `<p>#${i + 1}　${names[r.hero]} · ${r.time}s <b>${r.points} đ</b></p>`,
      )
      .join("") || "<p>Chưa ai thoát khỏi tòa nhà KTV 3 tầng!</p>") +
      `<h3>Thành tích · ${save.badges.length}/7</h3>` +
      medals
        .map(
          (m, i) =>
            `<p>${save.badges.includes(i) ? "★" : "☆"} ${m}<small>${rules[i]}</small></p>`,
        )
        .join(""),
  );
}

function clearOverlays() {
  popups.forEach((p) => p.el.remove());
  popups = [];
  bubbles.forEach((b) => b.el.remove());
  bubbles.clear();
  overheadBars.forEach((b) => b.el.remove());
  overheadBars.clear();
}

function openHeatModal() {
  const mk = (id: keyof HeatModifiers, name: string, desc: string) =>
    `<label class="heatRow"><span><b>${name}</b><small>${desc}</small></span><input type="checkbox" data-heat="${id}" ${activeHeat[id] ? "checked" : ""}></label>`;
  dialog(
    "🔥 Lý Do Chưa Trả (Độ khó)",
    `<p>Bật thêm thử thách để nhân điểm thưởng (hiện tại: <b id="heatMultModal">×${heatMultiplier(activeHeat)}</b>).</p>
     <div class="heatList">
       ${mk("drunk", "Say 70%", "Camera lắc lư nhẹ · Đánh hất văng mạnh hơn +30%")}
       ${mk("oneSlipper", "Mất sẵn 1 dép", "Không còn cứu mạng rớt dép khi HP về 0")}
       ${mk("blackout", "Cúp điện toàn quán", "Chạy đèn pin điện thoại suốt cả 3 tầng")}
       ${mk("radioAlert", "Bộ đàm truy nã", "Quản lý · Bảo vệ · Kế toán báo nhau toàn quán (+10% tốc)")}
     </div>`,
  );
  modal.querySelectorAll<HTMLInputElement>("input[data-heat]").forEach((inp) => {
    inp.onchange = () => {
      const k = inp.dataset.heat as keyof HeatModifiers;
      activeHeat[k] = inp.checked;
      const multEl = modal.querySelector("#heatMultModal");
      if (multEl) multEl.textContent = `×${heatMultiplier(activeHeat)}`;
      const btnEl = document.querySelector("#heatBtn");
      if (btnEl) {
        const cnt = heatCount(activeHeat);
        btnEl.textContent = cnt ? `🔥 ×${heatMultiplier(activeHeat)}` : "🔥";
        btnEl.setAttribute("aria-pressed", String(cnt > 0));
      }
      audio.cue("select");
    };
  });
}

function lobbyStartLabel() {
  return firstPerson
    ? touchMode
      ? "Vào Quán (FPS) ▶"
      : "Vào Quán (FPS Chuột) ▶"
    : "Chạy góc nhìn 45° ▶";
}

function frameHeroes() {
  const stage = document.getElementById("heroStage");
  if (stage) renderer.frameLobby(stage.getBoundingClientRect());
}

// Font loading, line wrapping and venue changes can resize the stage independently of the viewport.
const stageObserver = new ResizeObserver(frameHeroes);

function lobby() {
  inGame = false;
  releaseMouse();
  firstPerson = true; // Default back to First-Person mode
  renderer.setFirstPerson(false);
  paused = false;
  lmbHolding = false;
  serial++;
  clearOverlays();
  audio.setPaused(document.hidden);
  const daily = dailyChallenge();
  const venueToMap = (c: number) =>
    c === 3 ? daily.map : c >= 4 ? c - 1 : c >= 0 ? c : 0;
  const billFor = (c: number) => allClubBills[venueToMap(c)] ?? clubBills[0];
  audio.setScene("lobby", venueToMap(chosenMap));
  renderer.mountLobby(venueToMap(chosenMap));
  const hCnt = heatCount(activeHeat);

  menu.innerHTML = `<section id="lobby">
    <nav>
      ${btn("record", "🏆 <span>Bảng vàng</span>")}
      <aside>
        <button id="heatBtn" title="Lý do chưa trả (Độ khó)" aria-pressed="${hCnt > 0}">${hCnt ? `🔥 ×${heatMultiplier(activeHeat)}` : "🔥"}</button>
        <button id="viewMode" aria-pressed="true">Góc nhìn thứ nhất</button>
        ${btn("help", "?")}${btn("sound", muted ? "🔇" : "🔊")}</aside>
    </nav>
    <header>
      <i>${challengeBanner || "★ KTV FPS 3D • HÀNH ĐỘNG 3 TẦNG ★"}</i>
      <h1>Đại Đào Thoát 3D</h1>
      <strong id="billBanner">${chosenMap === 3 ? "BILL HÔM NAY · " : "HÓA ĐƠN "}${formatBill(billFor(chosenMap))}　/　VÍ 47.000Đ</strong>
    </header>
    <div id="heroStage" aria-hidden="true"></div>
    <div class="trio">
      ${skills
        .map(
          (s, i) =>
            `<button id="pick${i}" class="pick" aria-pressed="${hero === i}">
              <b>${names[i]}</b>
              <span>${s}</span>
            </button>`,
        )
        .join("")}
    </div>
    <footer>
      <div class="venues" role="group" aria-label="Chọn quán">
        ${[
          [-1, "Ngẫu nhiên"],
          [0, "Kim Cương"],
          [1, "Thiên Đường"],
          [2, "Hoàng Gia"],
          [3, "★ Bill Hôm Nay"],
          [4, "Quán Hẻm"],
          [5, "Đế Vương"],
        ]
          .map(
            ([v, label]) =>
              `<button class="venue${v === 3 ? " daily" : v === 5 ? " vip" : ""}" data-venue="${v}" aria-pressed="${chosenMap === v}">${label}</button>`,
          )
          .join("")}
      </div>
      <div id="desc"></div>
      ${btn("start", lobbyStartLabel(), "go")}
    </footer>
  </section>`;

  stageObserver.disconnect();
  stageObserver.observe($("#heroStage"));
  function selectHero(i: number) {
    hero = i;
    skills.forEach((_, j) =>
      $("#pick" + j).setAttribute("aria-pressed", String(i === j)),
    );
    $("#desc").innerHTML =
      `“${joke("pick" + i)}” <span>${
        [
          "100 HP · Tăng tốc + Hồi máu + Né bắt",
          "115 HP · Hét gây sát thương & vỡ bàn kính",
          "100 HP · Tung tiền dụ địch + Hồi máu",
        ][i]
      } · <em>${heroPassives[i]}</em></span>`;
  }
  selectHero(hero);

  skills.forEach((_, i) =>
    click("pick" + i, () => {
      selectHero(i);
      audio.cue("select");
    }),
  );

  menu.querySelectorAll<HTMLButtonElement>(".venue").forEach((b) => {
    b.onclick = () => {
      chosenMap = Number(b.dataset.venue);
      challengeSeed = undefined;
      challengeBanner = "";
      menu.querySelectorAll<HTMLButtonElement>(".venue").forEach((el) => {
        el.setAttribute("aria-pressed", String(Number(el.dataset.venue) === chosenMap));
      });
      $("#billBanner").textContent =
        (chosenMap === 3 ? "BILL HÔM NAY · " : "HÓA ĐƠN ") +
        formatBill(billFor(chosenMap)) +
        "　/　VÍ 47.000Đ";
      renderer.mountLobby(venueToMap(chosenMap));
      audio.cue("select");
    };
  });

  click("record", trophy);
  click("heatBtn", openHeatModal);
  click("sound", toggleMute);
  click("viewMode", () => {
    firstPerson = !firstPerson;
    const vm = $("#viewMode");
    vm.setAttribute("aria-pressed", String(firstPerson));
    vm.textContent = firstPerson ? "Góc nhìn thứ nhất" : "Góc nhìn 45°";
    $("#start").textContent = lobbyStartLabel();
  });
  click("start", () => start(undefined, challengeSeed));
  click("help", () =>
    dialog(
      "Luật KTV FPS 3D",
      `<p>Góc nhìn thứ nhất là mặc định! Lướt ngang <b>Micro, Chậu hoa, Chai bia, Ghế bar, Bình chữa cháy</b> để <b>tự động nhặt</b> vào 2 ô vũ khí. Đánh gục cả <b>Địch lẫn NPC</b> để nhặt đồ + hồi máu (họ sẽ tỉnh lại sau <b>60 giây</b>), hoặc trốn sạch <b>0Đ</b> thành <b>Bóng Ma S+</b>!</p>
       ${
         touchMode
           ? `<p>Cần trái để chạy, vuốt nửa phải để xoay góc nhìn. Dùng các nút <b>Đánh</b>, <b>Ném</b>, <b>Đá</b>, <b>Nhảy</b>, <b>Đổi</b> và <b>Tương tác</b> để chiến đấu & thoát ra cửa EXIT!</p>`
           : `<p><b>WASD</b>: Di chuyển · <b>Chuột</b>: Ngắm nhìn<br>
       <b>Chuột trái / F</b>: Đánh cận chiến (<b>Giữ chuột trái</b>: Đòn Tụ Lực phá giáp! · <b>Đánh khi đang nhảy</b>: Bay Đạp Không Trung!)<br>
       <b>Chuột phải / G</b>: Ném vũ khí đang cầm (ném lên trần làm <b>rụng Quả cầu Disco</b>!)<br>
       <b>C</b>: <b>Cú Đá Thành Long</b> — Đạp bung cửa, phá thế đỡ Bảo vệ, sút văng chậu hoa & xe đẩy!<br>
       <b>Q / Lăn chuột / 1-2</b>: Đổi giữa 2 ô vũ khí tự nhặt<br>
       <b>E</b>: Sập cửa, nhờ NPC giúp (0Đ), quẩy DJ, đổi vũ khí khi đầy 2 ô<br>
       <b>Shift / V</b>: Nhảy Parkour · <b>Space</b>: Chiêu Đại Gia</p>`
       }${mixer()}`,
    ),
  );
}

function resetInput() {
  keys.clear();
  lmbHolding = false;
  moveId = lookId = -1;
  resetStick();
}

function resetStick() {
  joy = [0, 0];
  const dot = document.querySelector<HTMLElement>("#stick i");
  if (dot) dot.style.transform = "";
}

function releaseMouse() {
  if (document.pointerLockElement === game) document.exitPointerLock();
}

function lockDenied() {
  if (!inGame || !mouseView() || document.pointerLockElement === game) return;
  pause(true);
  $("#lockHint").textContent = "Chưa khóa được chuột. Nhấn Chạy tiếp hoặc chuyển góc nhìn 45°.";
}

function captureMouse() {
  if (!mouseView()) return;
  $("#lockHint").textContent = "Di chuột để nhìn quanh · LMB Đánh · RMB Ném · C Đá · Esc Tạm dừng";
  try {
    game.requestPointerLock()?.catch(lockDenied);
  } catch {
    lockDenied();
  }
}

document.addEventListener("pointerlockerror", lockDenied);
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === game) {
    if (!inGame || paused || !mouseView()) releaseMouse();
  } else if (inGame && mouseView()) {
    pause(true);
  }
});
document.addEventListener("mousemove", (event) => {
  if (!inGame || paused || !mouseView() || document.pointerLockElement !== game) return;
  turn(event.movementX, event.movementY, 0.0024);
});

function turn(dx: number, dy: number, scale: number) {
  const gain = (scale * save.sensitivity) / 100;
  round.p.yaw -= dx * gain;
  pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * gain));
}

function pause(val: boolean) {
  if (!inGame || paused === val) return;
  paused = val;
  audio.setPaused(val);
  resetInput();
  const layer = document.querySelector<HTMLElement>("#pauseLayer");
  if (layer) layer.hidden = !val;
  if (val) releaseMouse();
  else {
    audioOn();
    captureMouse();
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause(true);
  audio.setPaused(document.hidden || paused);
});
window.addEventListener("blur", () => pause(true));
window.addEventListener("resize", () => {
  resetInput();
  renderer.resize();
  frameHeroes();
});

window.addEventListener("keydown", (e) => {
  if (!inGame || e.repeat) return;
  if (e.key === "Escape") {
    pause(mouseView() || !paused);
    return;
  }
  if (paused) return;
  if (mouseView() && document.pointerLockElement !== game) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyR" && round.event === 3) $("#reject").click();
  if (e.code === "Space") round.skill();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyV") round.vault();
  if (e.code === "KeyE") round.interact();
  if (e.code === "KeyF") round.melee(false);
  if (e.code === "KeyG") round.throwProp(pitch);
  if (e.code === "KeyC") round.kick();
  if (e.code === "KeyQ") round.swapSlot();
  if (e.code === "Digit1") round.swapSlot(0);
  if (e.code === "Digit2") round.swapSlot(1);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

window.addEventListener("wheel", (e) => {
  if (!inGame || paused) return;
  if (mouseView() && document.pointerLockElement !== game) return;
  if (Math.abs(e.deltaY) > 4) round.swapSlot();
});

game.addEventListener("pointerdown", (e) => {
  if (!inGame || paused) return;
  if (e.pointerType !== "mouse") {
    if (e.button !== 0) return;
    if (!touchMode || !firstPerson || lookId !== -1 || e.clientX < innerWidth * 0.35) return;
    game.setPointerCapture(e.pointerId);
    lookId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    return;
  }
  if (firstPerson && document.pointerLockElement !== game) return;
  if (e.button === 0) {
    lmbHolding = true;
    lmbDownAt = performance.now();
  } else if (e.button === 2) {
    lmbHolding = false;
    round.throwProp(pitch);
  }
});

window.addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse" && e.button === 0 && lmbHolding && inGame && !paused) {
    const heldMs = performance.now() - lmbDownAt;
    lmbHolding = false;
    if (!firstPerson || document.pointerLockElement === game) {
      round.melee(heldMs >= 320);
    }
  }
});

game.addEventListener("pointermove", (e) => {
  if (e.pointerId !== lookId || paused || !inGame) return;
  turn(e.clientX - lastX, e.clientY - lastY, Math.PI / Math.min(innerWidth, innerHeight));
  lastX = e.clientX;
  lastY = e.clientY;
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
  game.addEventListener(event, (e) => {
    if (e.pointerId === lookId) lookId = -1;
  });
}

function spawnOverlayFX(list: Sim3DFX[]) {
  const layer = document.querySelector<HTMLElement>("#fxLayer");
  if (!layer) return;
  for (const ev of list) {
    if (ev.kind === "hitstop") {
      hitstop = Math.max(hitstop, ev.ms / 1000);
    } else if (ev.kind === "hitmarker") {
      hitmarkerUntil = round.t + 0.18;
      hitmarkerClass = ev.ko ? "ko" : ev.crit ? "crit" : "hit";
    } else if (ev.kind === "player_hit") {
      dmgArcUntil = round.t + 0.55;
      const hitYaw = Math.atan2(ev.dirX, ev.dirZ);
      dmgArcAngle = round.p.yaw - hitYaw;
    } else if (ev.kind === "popup") {
      const el = document.createElement("div");
      el.className = "popup3d";
      el.textContent = ev.text;
      el.style.color = ev.color;
      layer.appendChild(el);
      popups.push({
        el,
        floor: ev.floor,
        x: ev.x,
        z: ev.z,
        yOff: 1.95,
        life: 0.95,
        max: 0.95,
      });
    } else if (ev.kind === "bubble") {
      const prev = bubbles.get(ev.actorId);
      if (prev) prev.el.remove();
      const el = document.createElement("div");
      el.className = "bubble3d";
      el.textContent = ev.text;
      if (ev.color) el.style.background = ev.color;
      layer.appendChild(el);
      bubbles.set(ev.actorId, { el, actorId: ev.actorId, life: 1.7 });
      audio.playBark(ev.actorId);
    } else if (ev.kind === "radio") {
      radioText = `📻 ${ev.speaker}: “${ev.text}”`;
      radioUntil = round.t + 4.0;
    } else if (ev.kind === "snapshot") {
      renderer.requestCCTVSnapshot(ev.label, round.p.floor, round.t);
    }
  }
}

function updateOverlays(dt: number) {
  for (let i = popups.length - 1; i >= 0; i--) {
    const pp = popups[i];
    pp.life -= dt;
    if (pp.life <= 0) {
      pp.el.remove();
      popups.splice(i, 1);
      continue;
    }
    pp.yOff += dt * 1.1;
    const pos = renderer.projectToScreen(pp.floor, pp.x, pp.yOff, pp.z);
    pp.el.style.display = pos.visible ? "block" : "none";
    pp.el.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -50%)`;
    pp.el.style.opacity = String(Math.min(1, (pp.life / pp.max) * 1.4));
  }

  for (const [id, b] of bubbles) {
    b.life -= dt;
    if (b.life <= 0) {
      b.el.remove();
      bubbles.delete(id);
      continue;
    }
    const actor =
      id === round.p.id
        ? round.p
        : round.enemies.find((e) => e.id === id) ||
          round.cast.find((c) => c.id === id);
    if (actor && actor.floor === round.p.floor) {
      const pos = renderer.projectToScreen(
        actor.floor,
        actor.x,
        (actor.koUntil > round.t ? 1.1 : 2.38) + actor.yOffset,
        actor.z,
      );
      b.el.style.display = pos.visible ? "block" : "none";
      b.el.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -100%)`;
      b.el.style.opacity = String(Math.min(1, b.life * 2.2));
    } else {
      b.el.style.display = "none";
    }
  }

  // Update Overhead Health Bars for ALL Enemies & Friendly NPCs on the current floor!
  const hpLayer = document.querySelector<HTMLElement>("#hpLayer");
  if (!hpLayer) return;
  const allTargets = [...round.enemies, ...round.cast];
  for (const a of allTargets) {
    let bar = overheadBars.get(a);
    if (!bar) {
      const el = document.createElement("div");
      el.className = `overheadHp ${a.role === "npc" ? "npc" : "enemy"}`;
      const head = document.createElement("div");
      head.className = "ohHead";
      const nameEl = document.createElement("span");
      nameEl.textContent = actorName(a.id);
      const tagEl = document.createElement("span");
      tagEl.className = "ohTag";
      head.append(nameEl, tagEl);
      const track = document.createElement("div");
      track.className = "ohTrack";
      const fillEl = document.createElement("div");
      fillEl.className = "ohFill";
      track.appendChild(fillEl);
      el.append(head, track);
      hpLayer.appendChild(el);
      bar = { el, nameEl, fillEl, tagEl };
      overheadBars.set(a, bar);
    }

    const d = dist2D(a, round.p);
    const sameFloor = a.active && a.floor === round.p.floor;
    const visible =
      sameFloor &&
      d < 17 &&
      (a.hp < a.maxHp || a.koUntil > round.t || hasLineOfSight3D(round.level, round.p, a, round.t));
    if (!visible) {
      bar.el.style.display = "none";
      continue;
    }

    const isKO = a.koUntil > round.t;
    const pos = renderer.projectToScreen(
      a.floor,
      a.x,
      (isKO ? 0.95 : 2.02) + a.yOffset,
      a.z,
    );
    if (!pos.visible || pos.x < -80 || pos.x > innerWidth + 80 || pos.y < -40 || pos.y > innerHeight + 40) {
      bar.el.style.display = "none";
      continue;
    }

    bar.el.style.display = "block";
    bar.el.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -100%)`;
    const pct = Math.max(0, Math.min(100, (a.hp / Math.max(1, a.maxHp)) * 100));
    bar.fillEl.style.width = `${pct}%`;
    bar.el.classList.toggle("ko", isKO);
    bar.el.classList.toggle("windup", !isKO && a.attackWindupUntil > round.t);
    bar.el.classList.toggle("blocking", !isKO && a.blockingUntil > round.t);
    if (isKO) {
      bar.tagEl.textContent = `💤 ${Math.ceil(a.koUntil - round.t)}s`;
    } else if (a.attackWindupUntil > round.t) {
      bar.tagEl.textContent = "⚠️ PHẢN ĐÒN!";
    } else if (a.blockingUntil > round.t) {
      bar.tagEl.textContent = "🛡 ĐỠ ĐÒN";
    } else {
      bar.tagEl.textContent = `${a.hp}/${a.maxHp}`;
    }
  }
}

/** Circular rotating FPS Mini-Radar showing walls, stairs/EXIT, enemies, NPCs, weapons & heal packs */
function drawMiniRadar() {
  if (!save.showRadar) return;
  const canvas = document.querySelector<HTMLCanvasElement>("#radarCanvas");
  if (!canvas) return;
  const g = canvas.getContext("2d");
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const R = W / 2 - 4;
  const scale = 3.4; // pixels per meter (covers ~16m radius around player!)

  g.clearRect(0, 0, W, H);
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.clip();

  // Dark radar disc background
  g.fillStyle = "rgba(12, 10, 26, 0.84)";
  g.fillRect(0, 0, W, H);

  // Subtle range circles
  g.strokeStyle = "rgba(110, 235, 255, 0.16)";
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, R * 0.5, 0, Math.PI * 2);
  g.stroke();

  // Player FOV cone pointing UP (forward) in FPS
  if (firstPerson) {
    g.fillStyle = "rgba(99, 252, 255, 0.12)";
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, R, -Math.PI * 0.72, -Math.PI * 0.28);
    g.closePath();
    g.fill();
  }

  const p = round.p;
  const rot = firstPerson ? p.yaw - Math.PI : 0;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const toRadar = (wx: number, wz: number) => {
    const dx = wx - p.x;
    const dz = wz - p.z;
    // Rotate world delta so player's forward faces UP (-y on canvas)
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    return [cx + rx * scale, cy + rz * scale] as const;
  };

  // Draw walls & pillars on current floor
  g.fillStyle = "rgba(148, 134, 200, 0.45)";
  for (let x = 0; x < GRID_W; x++) {
    for (let z = 0; z < GRID_D; z++) {
      const obs = round.level.cells.get(`${p.floor}:${x}:${z}`);
      if (!obs || (obs.kind !== "wall" && obs.kind !== "pillar" && obs.kind !== "bar")) continue;
      if (Math.abs(x - p.x) > 18 || Math.abs(z - p.z) > 18) continue;
      const [rx, ry] = toRadar(x, z);
      g.fillRect(rx - scale * 0.5, ry - scale * 0.5, scale, scale);
    }
  }

  // Stairs / EXIT markers (bright emerald)
  g.fillStyle = "#56ffb6";
  if (p.floor === 0) {
    const [ex, ey] = toRadar(round.level.exit.x, round.level.exit.z);
    g.fillRect(ex - 5, ey - 3, 10, 6);
  } else {
    for (const st of round.level.stairs) {
      if (st.fromFloor !== p.floor) continue;
      const [sx, sy] = toRadar(st.x, st.z);
      g.beginPath();
      g.arc(sx, sy, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Ground Weapons (warm gold dots)
  g.fillStyle = "#ffdf45";
  for (const pr of round.props) {
    if (pr.state !== "ground" || pr.floor !== p.floor) continue;
    const [px, py] = toRadar(pr.x, pr.z);
    g.fillRect(px - 2, py - 2, 4, 4);
  }

  // Healing Drops (bright green plus)
  g.fillStyle = "#56ffb6";
  for (const hd of round.healDrops) {
    if (hd.used || hd.floor !== p.floor) continue;
    const [hx, hy] = toRadar(hd.x, hd.z);
    g.fillRect(hx - 3, hy - 1, 6, 2);
    g.fillRect(hx - 1, hy - 3, 2, 6);
  }

  // Friendly NPCs (mint dots, dim grey if KO)
  for (const n of round.cast) {
    if (n.floor !== p.floor) continue;
    const [nx, ny] = toRadar(n.x, n.z);
    g.fillStyle = n.koUntil > round.t ? "#6c6a80" : "#5ff6ff";
    g.beginPath();
    g.arc(nx, ny, 3.2, 0, Math.PI * 2);
    g.fill();
  }

  // Enemies (crimson dots, grey outline if KO)
  for (const e of round.enemies) {
    if (!e.active || e.floor !== p.floor) continue;
    const [ex, ey] = toRadar(e.x, e.z);
    if (e.koUntil > round.t) {
      g.strokeStyle = "#9490a8";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(ex, ey, 3.5, 0, Math.PI * 2);
      g.stroke();
    } else {
      g.fillStyle = e.attackWindupUntil > round.t ? "#ffdf45" : "#ff3b5c";
      g.beginPath();
      g.arc(ex, ey, 4.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Player center chevron
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.moveTo(cx, cy - 5.5);
  g.lineTo(cx + 4.2, cy + 4);
  g.lineTo(cx, cy + 1.8);
  g.lineTo(cx - 4.2, cy + 4);
  g.closePath();
  g.fill();

  g.restore();

  // Outer radar border ring
  g.strokeStyle = round.isHypeOverdrive ? "#ff52b8" : "rgba(110, 235, 255, 0.72)";
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.stroke();
}

function start(map?: number, seed?: number, dailyFlag = false) {
  stageObserver.disconnect();
  audioOn();
  serial++;
  resetInput();
  clearOverlays();
  paused = false;
  hitstop = 0;

  if (map === undefined) {
    if (chosenMap === 3) {
      const d = dailyChallenge();
      map = d.map;
      seed = d.seed;
      isDailyRun = true;
    } else if (chosenMap >= 0 && chosenMap <= 2) {
      map = chosenMap;
      isDailyRun = false;
    } else if (chosenMap >= 4 && chosenMap <= 5) {
      map = chosenMap - 1;
      isDailyRun = false;
    } else {
      map = Math.floor(Math.random() * 5);
      isDailyRun = false;
    }
  } else {
    isDailyRun = dailyFlag;
  }

  round = new Round3D(hero, map, seed, activeHeat);
  round.independentFacing = firstPerson;
  hpTrail = round.p.maxHp;
  pitch = 0;
  hitmarkerUntil = 0;
  dmgArcUntil = 0;
  renderer.setFirstPerson(firstPerson);
  const ghostRec = save.ghosts[String(round.map)];
  renderer.setGhostTrace(ghostRec?.trace ?? []);
  incident = "";
  highlight = 0;
  coldOpenUntil = 2.8;
  radioText = "";
  radioUntil = 0;
  lobbySnapshotTaken = false;

  round.sound = (s) => {
    audio.cue(s === "combo" ? "cash" : s === "rescue" ? "slipper" : s);
  };
  round.cue = (key) => {
    const pri = key === "rescue" || key === "finisher" ? 5 : key.startsWith("npc") ? 4 : 3;
    const line = joke(key === "skill" ? key + hero : key);
    if (line && pri >= highlight) {
      incident = line;
      highlight = pri;
    }
  };

  audio.setPaused(false);
  audio.update({ danger: 0, remaining: round.clock, remix: false, rain: 0, djDrop: false });
  audio.setScene("run", round.map);
  audio.cue("receipt_print");
  setTimeout(() => {
    if (inGame && !paused && round.t < 2.2) audio.cue("door_knock");
  }, 550);
  renderer.mountRound(round);

  const openBill = formatBill(allClubBills[round.map] ?? clubBills[0]);
  menu.innerHTML = `<div id="hud" class="${firstPerson ? "eyes" : ""} ${touchMode ? "touch" : ""}">
    <div id="bearing" aria-hidden="true"></div>
    <div id="vignette"></div>
    <div id="dmgArc" aria-hidden="true"></div>
    <div id="hpLayer"></div>
    <div id="fxLayer"></div>
    <div id="crosshair" aria-hidden="true">
      <div id="xhRing"></div>
      <div id="xhDot"></div>
      <div id="hitmarker">×</div>
      <div id="xhLabel"></div>
    </div>
    <div id="coldOpen" aria-hidden="true">
      <div class="coReceipt">
        <b>KTV VIP 303 · HÓA ĐƠN</b>
        <span>Khăn lạnh ×48 · Trái cây · Giờ hát</span>
        <strong>${openBill}</strong>
      </div>
      <div class="coWallet">
        <i>VÍ TIỀN</i>
        <span>20K + 20K + 5K + 2K = <b>47.000Đ</b></span>
        <em>🎤 Lướt qua Micro & Chậu hoa để tự nhặt vũ khí!</em>
      </div>
    </div>
    <div id="top">
      <div id="stats"></div>
      <div id="damageBill"></div>
      ${btn("sound", muted ? "🔇" : "🔊")}
      ${btn("pause", "Ⅱ")}
    </div>
    <div id="radarWrap" ${save.showRadar ? "" : "hidden"}>
      <canvas id="radarCanvas" width="116" height="116"></canvas>
      <span id="radarTag">RADAR</span>
    </div>
    <div id="chain"></div>
    <div id="chaosBanner"></div>
    <div id="radioTicker"></div>
    <div id="toast" role="status" aria-live="polite"></div>
    <div id="call" hidden>Mẹ gọi video… ${btn("reject", "Từ chối")}</div>
    <div id="hpPanel">
      <div class="hpRow">
        <span id="hpText">❤️ 100/100</span>
        <span id="slipperTag">🩴 Dép bảo mạng</span>
      </div>
      <div class="hpTrack">
        <div id="hpTrail"></div>
        <div id="hpFill"></div>
      </div>
      <div class="hypeRow">
        <span id="hypeText">🔥 Độ Quẩy 0%</span>
        <div class="hypeTrack"><div id="hypeFill"></div></div>
      </div>
    </div>
    <div id="stick"><i></i></div>
    <div id="weaponDock">
      <button id="slot0" class="wSlot active" type="button"></button>
      <button id="slot1" class="wSlot" type="button"></button>
    </div>
    <div class="actions">
      <div class="actRow">
        ${btn("brawl", "Đánh · LMB")}
        ${btn("throwBtn", "Ném · RMB")}
        ${btn("kickBtn", "Đá · C")}
      </div>
      <div class="actRow">
        ${btn("vault", "Nhảy · Shift")}
        ${btn("use", "Sập cửa")}
        ${btn("power", "")}
      </div>
    </div>
    <div id="pauseLayer" class="cover" hidden>
      <h2>Tạm dừng</h2>
      <div id="lockHint"></div>
      ${mixer()}
      ${btn("resume", "Chạy tiếp", "go")}
      ${btn("diorama", firstPerson ? "Chuyển góc nhìn 45°" : "Chuyển Góc nhìn thứ nhất")}
      ${btn("back", "Về phòng VIP")}
    </div>
  </div>`;

  click("sound", toggleMute);
  click("pause", () => pause(true));
  click("resume", () => pause(false));
  click("diorama", () => {
    firstPerson = !firstPerson;
    round.independentFacing = firstPerson;
    renderer.setFirstPerson(firstPerson);
    $("#hud").classList.toggle("eyes", firstPerson);
    $("#diorama").textContent = firstPerson ? "Chuyển góc nhìn 45°" : "Chuyển Góc nhìn thứ nhất";
    $("#reject").textContent = firstPerson && !touchMode ? "Từ chối · R" : "Từ chối";
    round.say(firstPerson ? "Góc nhìn thứ nhất (FPS)" : "Góc nhìn 45°");
    pause(false);
  });
  click("back", lobby);
  click("reject", () => {
    round.spot = round.t + 4;
    round.event = -1;
    audio.cue("event");
    round.say("Mẹ gọi lại to hơn!");
  });

  $("#slot0").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.swapSlot(0);
  };
  $("#slot1").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.swapSlot(1);
  };
  $("#brawl").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.melee(false);
  };
  $("#throwBtn").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.throwProp(pitch);
  };
  $("#kickBtn").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.kick();
  };
  $("#power").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.skill();
  };
  $("#vault").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.vault();
  };
  $("#use").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.interact();
  };

  const pad = $("#stick");
  pad.onpointerdown = (e) => {
    if (moveId !== -1 || paused) return;
    moveId = e.pointerId;
    pad.setPointerCapture(moveId);
    moveJoy(e);
  };
  function moveJoy(e: PointerEvent) {
    if (moveId !== e.pointerId || paused) return;
    const b = pad.getBoundingClientRect();
    const x = e.clientX - b.x - b.width / 2;
    const y = e.clientY - b.y - b.height / 2;
    const k = Math.max(Math.hypot(x, y), b.width * 0.25);
    if (Math.hypot(x, y) < b.width * 0.05) {
      joy = [0, 0];
      $("#stick i").style.transform = "";
      return;
    }
    joy = [x / k, y / k];
    $("#stick i").style.transform = `translate(${joy[0] * b.width * 0.3}px, ${joy[1] * b.width * 0.3}px)`;
  }
  pad.onpointermove = moveJoy;
  pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = (e: PointerEvent) => {
    if (e.pointerId !== moveId) return;
    moveId = -1;
    resetStick();
  };

  inGame = true;
  lastStepSfx = 0;
  approachCue = "";
  if (firstPerson && !touchMode) {
    $("#reject").textContent = "Từ chối · R";
    captureMouse();
  }
  updateHud();
}

function updateHud() {
  const r = round;
  const t = r.t;
  $("#stats").textContent =
    `${Math.ceil(r.clock)}s  ★ ${r.points}  ${floorNames[r.p.floor]}${r.koCount > 0 ? `  💫 K.O. ${r.koCount}` : ""}`;
  $("#stats").style.color = r.clock < 15 ? "#ff737b" : "#fff";

  const dmgEl = $("#damageBill");
  dmgEl.textContent = r.damageBill > 0 ? `ĐỀN BÙ +${formatBill(r.damageBill)}` : "";

  // Player Health Bar & Hype Bar
  const hpPct = Math.max(0, Math.min(100, (r.p.hp / r.p.maxHp) * 100));
  hpTrail = Math.max(r.p.hp, hpTrail - 1.6);
  const trailPct = Math.max(hpPct, Math.min(100, (hpTrail / r.p.maxHp) * 100));
  $("#hpText").textContent = `❤️ ${r.p.hp}/${r.p.maxHp}`;
  const hpFill = $("#hpFill");
  hpFill.style.width = `${hpPct}%`;
  hpFill.className = hpPct <= 30 ? "low" : hpPct <= 60 ? "mid" : "high";
  $("#hpTrail").style.width = `${trailPct}%`;
  const slTag = $("#slipperTag");
  slTag.textContent = r.rescued ? "🦶 Đã rớt dép" : "🩴 Dép bảo mạng";
  slTag.classList.toggle("lost", r.rescued);

  const hypeFill = $("#hypeFill");
  hypeFill.style.width = `${Math.round(r.hype)}%`;
  hypeFill.classList.toggle("overdrive", r.isHypeOverdrive);
  $("#hypeText").textContent = r.isHypeOverdrive
    ? `🔥 CHÁY PHỐ! ${Math.ceil(r.hypeOverdriveUntil - t)}s`
    : `🔥 Độ Quẩy ${Math.round(r.hype)}%`;

  // 2-Slot Weapon Dock
  for (const idx of [0, 1] as const) {
    const el = $("#slot" + idx);
    const w = r.weaponSlots[idx];
    el.classList.toggle("active", r.activeSlot === idx);
    if (w) {
      const pips = "●".repeat(w.durability) + "○".repeat(Math.max(0, w.maxDurability - w.durability));
      el.innerHTML = `<span class="wsKey">${idx + 1}</span><b>${propIcons[w.kind]} ${propLabels[w.kind]}</b><small>${pips}</small>`;
    } else {
      el.innerHTML = `<span class="wsKey">${idx + 1}</span><b>${idx === r.activeSlot ? "✊ Tay không" : "Trống (Tự nhặt)"}</b><small>${idx === r.activeSlot ? "Đấm / Xô" : "Lướt qua đồ"}</small>`;
    }
  }

  // Dynamic FPS Crosshair + Hitmarker + Target Tag
  const xh = document.querySelector<HTMLElement>("#crosshair");
  if (xh) {
    const tgt = firstPerson ? r.getCrosshairTarget() : null;
    xh.className = tgt ? tgt.kind : "";
    if (tgt?.finisherReady) xh.classList.add("finisher");
    if (tgt?.counterWindow) xh.classList.add("counter");
    const lbl = $("#xhLabel");
    if (tgt?.finisherReady) lbl.textContent = "💥 CHỐT HẠ! (+15 HP)";
    else if (tgt?.counterWindow) lbl.textContent = "⚡ PHẢN ĐÒN NGAY!";
    else if (tgt?.blocking) lbl.textContent = "🛡 ĐỠ ĐÒN · BẤM [C] ĐÁ PHÁ GIÁP";
    else if (tgt) lbl.textContent = tgt.label;
    else lbl.textContent = "";

    const hm = $("#hitmarker");
    hm.className = hitmarkerUntil > t ? hitmarkerClass : "";
  }

  const hint = (label: string, key: string) => (touchMode ? label : `${label} · ${key}`);
  const brawlBtn = $("#brawl");
  if (r.heldProp) {
    brawlBtn.textContent = hint(`Đánh ${propIcons[r.heldProp.kind]}`, "LMB");
  } else {
    brawlBtn.textContent = hint("Đấm / Xô", "LMB");
  }
  brawlBtn.classList.toggle("lit", r.t >= r.meleeCd);
  brawlBtn.style.opacity = r.t >= r.meleeCd ? "1" : "0.5";

  const throwBtn = $("#throwBtn");
  throwBtn.textContent = r.heldProp ? hint(`Ném ${propIcons[r.heldProp.kind]}`, "RMB") : hint("Ném", "RMB");
  throwBtn.classList.toggle("lit", !!r.heldProp);
  throwBtn.style.opacity = r.heldProp ? "1" : "0.35";

  const kickBtn = $("#kickBtn");
  kickBtn.textContent = hint("Đá 🦵", "C");
  kickBtn.classList.toggle("lit", r.t >= r.kickCd);
  kickBtn.style.opacity = r.t >= r.kickCd ? "1" : "0.5";

  const chainEl = $("#chain");
  chainEl.textContent = r.combo
    ? ["", "Khách thường ×1", "Khách VIP ×1,5", "Khách xù bill ×2"][r.combo] +
      ` · ${Math.ceil(r.comboUntil - t)}s`
    : "";

  const chaosEl = document.querySelector<HTMLElement>("#chaosBanner");
  if (chaosEl) {
    chaosEl.textContent =
      r.chaosCombo >= 2 && r.chaosUntil > t
        ? `🔥 THÀNH LONG ×${r.chaosCombo}! · ${Math.ceil(r.chaosUntil - t)}s`
        : "";
  }

  const radioEl = document.querySelector<HTMLElement>("#radioTicker");
  if (radioEl) {
    radioEl.textContent = radioUntil > t ? radioText : "";
  }

  const coldEl = document.querySelector<HTMLElement>("#coldOpen");
  if (coldEl) {
    coldEl.hidden = t >= coldOpenUntil || r.meleeCount > 0 || r.slams > 0 || r.vaults > 0 || r.kickCount > 0;
  }

  const toastEl = $("#toast");
  toastEl.textContent =
    r.rescueUntil > t
      ? "Dép ở lại, người phải đi! (+25 HP)"
      : t < r.expire
        ? r.notice
        : r.event >= 0
          ? events[r.event]
          : approachCue;

  $("#call").hidden = r.event !== 3;

  const powerBtn = $("#power");
  powerBtn.textContent = !r.skillReady
    ? "Đã dùng"
    : hint(["⚡ Tăng tốc", "♫ Hét", "₫ Tung tiền"][hero], "Space");
  powerBtn.style.opacity = r.skillReady ? "1" : "0.4";
  powerBtn.classList.toggle("recharged", r.skillRecharged && r.skillReady);

  const vaultBtn = $("#vault");
  vaultBtn.textContent = hint("Nhảy", "Shift");
  const canVault = !!r.nearVault;
  vaultBtn.classList.toggle("lit", canVault);
  vaultBtn.style.opacity = canVault ? "1" : "0.48";

  const useBtn = $("#use");
  const n = r.nearNPC;
  const bluff = r.nearBluffTarget;
  const dev = r.nearDevice;
  const tr = r.nearTrolley;
  const d = r.nearDoor;
  const pr = r.nearProp;
  const bothSlotsFull = !!(r.weaponSlots[0] && r.weaponSlots[1]);
  const canSlam = !!d && !(d.state === "slammed" && d.lockedUntil > t) && dist2D(r.p, d) >= 0.72;
  const swapFirst = bothSlotsFull && !!pr && (!canSlam || dist2D(r.p, pr) <= dist2D(r.p, d!));
  if (r.apron > t) {
    useBtn.hidden = false;
    useBtn.textContent = hint(r.canDeliverTray ? "Giao khay 5★" : "Cởi tạp dề", "E");
  } else if (n) {
    useBtn.hidden = false;
    useBtn.textContent = hint(`Nhờ ${actorName(n.id).split(" ")[0]}`, "E");
  } else if (bluff) {
    useBtn.hidden = false;
    useBtn.textContent = hint("Đưa thẻ đen", "E");
  } else if (dev && dev.kind === "dj") {
    useBtn.hidden = false;
    useBtn.textContent = hint("Quẩy DJ", "E");
  } else if (tr) {
    useBtn.hidden = false;
    useBtn.textContent = hint("Đẩy xe phục vụ", "E");
  } else if (swapFirst) {
    useBtn.hidden = false;
    useBtn.textContent = hint(`Đổi ${propIcons[pr.kind]} ${propLabels[pr.kind]}`, "E");
  } else if (canSlam) {
    useBtn.hidden = false;
    useBtn.textContent = hint("Sập cửa", "E");
  } else {
    useBtn.hidden = true;
  }
}

function buildChallengeHash(r: Round3D) {
  return `#run=${r.map}-${r.seed}-${r.hero}-${heatToMask(r.heat)}`;
}

async function exportReceipt(
  r: Round3D,
  title: string,
  win: boolean,
  bonus: number,
  unlock: string[],
  rank: RunRank,
) {
  const grouped = new Map<string, { count: number; cost: number }>();
  for (const item of r.damageLog) {
    const cur = grouped.get(item.label) ?? { count: 0, cost: 0 };
    cur.count++;
    cur.cost += item.cost;
    grouped.set(item.label, cur);
  }
  const dmgLines = [...grouped.entries()].slice(0, 6);
  const hasPhoto = !!renderer.lastSnapshotCanvas;
  const extraRows = Math.max(1, dmgLines.length) + (r.missingShoe ? 1 : 0) + (unlock.length ? 1 : 0);
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 780 + (hasPhoto ? 232 : 0) + extraRows * 32;
  const g = c.getContext("2d")!;

  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, "#1c0b38");
  bg.addColorStop(1, "#0b051c");
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);

  const topY = 44;
  const botY = c.height - 44;
  g.fillStyle = "#fff5d8";
  g.beginPath();
  g.moveTo(52, topY + 12);
  for (let x = 52; x < 668; x += 22) {
    g.lineTo(x + 11, topY);
    g.lineTo(x + 22, topY + 12);
  }
  g.lineTo(668, botY - 12);
  for (let x = 668; x > 52; x -= 22) {
    g.lineTo(x - 11, botY);
    g.lineTo(x - 22, botY - 12);
  }
  g.closePath();
  g.fill();

  let y = topY + 62;
  g.fillStyle = "#2b133d";
  g.textAlign = "center";
  g.font = "800 30px 'Be Vietnam Pro', sans-serif";
  g.fillText("★ KTV ĐẠI ĐÀO THOÁT 3D (FPS) ★", 360, y);
  y += 34;
  g.font = "800 18px 'Be Vietnam Pro', sans-serif";
  g.fillStyle = "#8a2758";
  const daily = dailyChallenge();
  const hCnt = heatCount(r.heat);
  g.fillText(
    `QUÁN ${(mapNames[r.map] ?? "KTV").toUpperCase()} · ${isDailyRun ? "BILL HÔM NAY " + daily.key : "TÒA NHÀ 3 TẦNG"}${hCnt ? ` · 🔥×${heatMultiplier(r.heat)}` : ""}`,
    360,
    y,
    580,
  );

  y += 72;
  g.save();
  g.translate(360, y);
  g.rotate(-0.045);
  const stampCol = win ? (rank.grade === "S+" ? "#b35b00" : "#0c8f5a") : "#c6244b";
  g.strokeStyle = stampCol;
  g.lineWidth = 5;
  g.strokeRect(-260, -40, 520, 74);
  g.fillStyle = stampCol;
  g.font = "800 28px 'Be Vietnam Pro', sans-serif";
  g.fillText(`${rank.grade} · ${rank.archetype}`, 0, -2, 496);
  g.font = "800 16px 'Be Vietnam Pro', sans-serif";
  g.fillText(
    `${title.toUpperCase()}${rank.parMedal ? " · 🏅 " + rank.parMedal.toUpperCase() : ""}`,
    0,
    24,
    496,
  );
  g.restore();
  y += 66;

  if (renderer.lastSnapshotCanvas) {
    g.save();
    g.translate(360, y + 104);
    g.rotate(0.02);
    g.fillStyle = "#ffffff";
    g.shadowColor = "rgba(0,0,0,0.28)";
    g.shadowBlur = 12;
    g.fillRect(-170, -104, 340, 214);
    g.shadowBlur = 0;
    g.drawImage(renderer.lastSnapshotCanvas, -160, -96, 320, 196);
    g.fillStyle = "rgba(255, 224, 130, 0.72)";
    g.fillRect(-46, -112, 92, 20);
    g.restore();
    y += 232;
  }

  const baseBill = allClubBills[r.map] ?? clubBills[0];
  const slipperCredit = r.missingShoe ? 15_000 : 0;
  const totalBill = baseBill + r.damageBill - slipperCredit;

  const drawRule = (ry: number) => {
    g.strokeStyle = "#caa97a";
    g.setLineDash([7, 6]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(86, ry);
    g.lineTo(634, ry);
    g.stroke();
    g.setLineDash([]);
  };
  drawRule(y);
  y += 32;

  const summaryRows: [string, string][] = [
    ["Đại gia", `${names[hero]} (${r.koCount} K.O. · ${r.parryCount} phản đòn · ${r.vaults} nhảy)`],
    ["Hóa đơn phòng VIP 303", formatBill(baseBill)],
    ["Trạng thái", win ? `THOÁT TRONG ${r.t.toFixed(1)}s` : r.reason],
  ];
  g.font = "800 18px 'Be Vietnam Pro', sans-serif";
  for (const [k, v] of summaryRows) {
    g.textAlign = "left";
    g.fillStyle = "#5b3a66";
    g.fillText(k, 88, y);
    g.textAlign = "right";
    g.fillStyle = "#1b0b2d";
    g.fillText(v, 632, y);
    y += 36;
  }

  drawRule(y - 12);
  y += 20;
  g.textAlign = "left";
  g.fillStyle = "#8a2758";
  g.font = "800 17px 'Be Vietnam Pro', sans-serif";
  g.fillText("CHI TIẾT THIỆT HẠI & BỒI THƯỜNG", 88, y);
  y += 28;
  if (dmgLines.length === 0) {
    g.fillStyle = "#0c8f5a";
    g.fillText(win ? "★ Bóng ma lịch sự (0Đ đập phá!)" : "• Chưa đập đồ nào (ngoan hiền)", 88, y);
    g.textAlign = "right";
    g.fillText("0Đ", 632, y);
    y += 32;
  } else {
    for (const [label, entry] of dmgLines) {
      g.textAlign = "left";
      g.fillStyle = "#3a1e47";
      g.fillText(`${entry.count}× ${label}`, 88, y, 390);
      g.textAlign = "right";
      g.fillStyle = "#b02045";
      g.fillText("+" + formatBill(entry.cost), 632, y);
      y += 32;
    }
  }
  if (r.missingShoe) {
    g.textAlign = "left";
    g.fillStyle = "#0c7a56";
    g.fillText("• Trừ 1 chiếc dép tổ ong để lại làm tin", 88, y, 400);
    g.textAlign = "right";
    g.fillText("-15.000Đ", 632, y);
    y += 32;
  }

  drawRule(y - 6);
  y += 32;
  g.textAlign = "left";
  g.fillStyle = "#1b0b2d";
  g.font = "800 24px 'Be Vietnam Pro', sans-serif";
  g.fillText("TỔNG BILL XÙ", 88, y);
  g.textAlign = "right";
  g.fillStyle = "#c6244b";
  g.fillText(formatBill(totalBill), 632, y);
  y += 40;

  g.textAlign = "left";
  g.fillStyle = "#8a2758";
  g.font = "800 24px 'Be Vietnam Pro', sans-serif";
  g.fillText("TỔNG ĐIỂM", 88, y);
  g.textAlign = "right";
  g.fillText(`${r.points} Đ (+${bonus})`, 632, y);
  y += 46;

  g.textAlign = "center";
  g.fillStyle = "#5b3a66";
  g.font = "800 17px 'Be Vietnam Pro', sans-serif";
  g.fillText(`“${incident || "Cả nhóm còn đúng 47.000đ!"}”`, 360, y, 540);
  y += 30;
  if (unlock.length) {
    g.fillStyle = "#b06500";
    g.fillText("★ " + unlock.join(" • "), 360, y, 540);
    y += 28;
  }
  g.fillStyle = "#7a5b82";
  g.font = "800 14px monospace";
  g.fillText(`MÃ THÁCH ĐẤU: ${buildChallengeHash(r)}`, 360, y + 6);

  const barY = botY - 68;
  g.fillStyle = "#2b133d";
  for (let i = 0; i < 62; i++) {
    const bw = 1 + ((r.seed + i * 7) % 4);
    g.fillRect(140 + i * 7, barY, bw, 36);
  }

  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ktv3d-hoa-don-${r.seed}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function finish() {
  inGame = false;
  lmbHolding = false;
  releaseMouse();
  clearOverlays();
  const r = round;
  const win = r.end === "win";
  const rank = r.computeRunRank();
  const unlock: string[] = [];
  audio.setScene(win ? "win" : "lose");
  audio.cue("receipt_print");

  if (win) {
    if (!save.won.includes(hero)) save.won.push(hero);
    save.scores.push({ hero, points: r.points, time: Math.round(r.t) });
    save.scores.sort((a, b) => b.points - a.points || a.time - b.time);
    save.scores.length = Math.min(5, save.scores.length);
    const prevGhost = save.ghosts[String(r.map)];
    if (!prevGhost || r.t < prevGhost.time) {
      save.ghosts[String(r.map)] = { time: Number(r.t.toFixed(2)), trace: r.ghostTrace.slice(0, 360) };
    }
  } else if (r.reason !== "Hết giờ") {
    save.loss++;
  }

  [
    win && r.shoe > r.t,
    win && r.apron > r.t,
    r.vaults >= 3,
    r.slams >= 1,
    win && !r.used,
    save.loss >= 10,
    save.won.length === 3,
  ].forEach((ok, i) => {
    if (ok && !save.badges.includes(i)) {
      save.badges.push(i);
      unlock.push(medals[i]);
    }
  });
  persist();

  const title = win
    ? r.apron > r.t
      ? "Nhân viên xuất sắc"
      : r.koCount >= 4
        ? "Chiến thần KTV 3D"
        : r.missingShoe
          ? "Chân trần đại hiệp"
          : "Thoát nạn 3D"
    : r.reason === "Hết giờ"
      ? "Gia hạn phòng"
      : "Ở lại rửa ly";
  const bonus = win ? 1000 + Math.floor(r.clock) * 18 + rank.bonus : 0;
  const baseBill = allClubBills[r.map] ?? clubBills[0];
  const challengeUrl = `${location.origin}${location.pathname}${buildChallengeHash(r)}`;

  menu.innerHTML = `<section class="cover result">
    <div class="gradeBadge ${win ? "win" : "lose"}">${rank.grade} · ${rank.archetype}${rank.parMedal ? ` · 🏅 ${rank.parMedal}` : ""}</div>
    <h2>${title}</h2>
    <article>
      <div id="cctvSlot"></div>
      <b>${Math.ceil(r.clock)}s còn lại</b> · ${mapNames[r.map]}${isDailyRun ? " · ★ Bill Hôm Nay" : ""} · ${r.t.toFixed(1)}s<br>
      ${win ? "Đã thoát khỏi Tầng 1" : r.reason} · <b>${r.points} điểm</b> · HP còn: <b>${r.p.hp}/${r.p.maxHp}</b><br>
      Bill xù: <b>${formatBill(baseBill + r.damageBill)}</b>${r.damageBill > 0 ? ` (Đền bù +${formatBill(r.damageBill)})` : ""}<br>
      Hạ gục: <b>${r.koCount}</b> · Phản đòn: <b>${r.parryCount}</b> · Chốt hạ: <b>${r.finisherCount}</b> · Đá: ${r.kickCount}<hr>
      <small>${incident || "Cả nhóm còn đúng 47.000đ!"}</small>
    </article>
    ${unlock.length ? `<p class="unlock">★ ${unlock.join(" • ")}</p>` : ""}
    <div class="resultBtns">
      ${btn("again", "Chạy lại ↻", "go")}
      ${btn("share", "Lưu hóa đơn 📸")}
      ${btn("copyLink", "Thách đấu 🔗")}
    </div>
    ${btn("home", "Về phòng VIP")}
  </section>`;

  if (renderer.lastSnapshotCanvas) {
    const slot = document.querySelector("#cctvSlot");
    if (slot) {
      const img = document.createElement("img");
      img.className = "cctvPreview";
      img.alt = "Ảnh CCTV hiện trường";
      img.src = renderer.lastSnapshotCanvas.toDataURL("image/png");
      slot.appendChild(img);
    }
  }

  click("again", () => (isDailyRun ? start(r.map, r.seed, true) : start(r.map)));
  click("share", async () => {
    const b = $("#share");
    b.textContent = "Đang in…";
    await exportReceipt(r, title, win, bonus, unlock, rank);
    b.textContent = "Đã lưu hóa đơn ✓";
  });
  click("copyLink", async () => {
    const b = $("#copyLink");
    try {
      await navigator.clipboard.writeText(challengeUrl);
      b.textContent = "Đã chép link ✓";
    } catch {
      location.hash = buildChallengeHash(r);
      b.textContent = "Đã gắn mã URL ✓";
    }
  });
  click("home", lobby);
}

let lastFrame = performance.now();
let lastStepSfx = 0;
let approachCue = "";
let lastHud = 0;

function tickLoop(now: number) {
  requestAnimationFrame(tickLoop);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (dt > 0) smoothedFps = smoothedFps * 0.9 + (1 / dt) * 0.1;

  if (!inGame) {
    renderer.renderLobby(dt, hero);
    return;
  }
  if (paused || (mouseView() && document.pointerLockElement !== game)) return;

  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const rawX = joy[0] + key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
  const rawY = joy[1] + key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
  const cos = Math.SQRT1_2;
  const { x: ix, z: iz } = firstPerson
    ? round.viewMovement(rawX, -rawY)
    : { x: (rawX + rawY) * cos, z: (rawY - rawX) * cos };

  if (Math.hypot(ix, iz) > 0.1) coldOpenUntil = 0;

  const chargeRatio = lmbHolding ? Math.min(1, Math.max(0, (now - lmbDownAt - 80) / 280)) : 0;
  const xhRing = document.querySelector<HTMLElement>("#xhRing");
  if (xhRing) {
    xhRing.style.transform = `translate(-50%, -50%) scale(${1 + chargeRatio * 0.65})`;
    xhRing.style.borderColor = chargeRatio >= 0.85 ? "#ff52b8" : "rgba(255,255,255,0.55)";
  }

  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - dt);
  } else {
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) round.step(dt / steps, ix, iz);
  }

  if (!lobbySnapshotTaken && !renderer.lastSnapshotCanvas && round.p.floor === 0 && round.p.z < 17) {
    lobbySnapshotTaken = true;
    renderer.requestCCTVSnapshot("LAO TỚI CỬA KÍNH EXIT", 0, round.t);
  }

  if (round.end) {
    finish();
    return;
  }

  const fx = round.drainFX();
  renderer.spawnFX(fx);
  spawnOverlayFX(fx);
  renderer.update(round, dt, ix, iz, pitch, chargeRatio);
  if (firstPerson && round.guide) {
    const angle = Math.atan2(round.guide.x - round.p.x, round.guide.z - round.p.z);
    $("#bearing").style.transform = `rotate(${round.p.yaw - angle}rad)`;
  }
  updateOverlays(dt);
  drawMiniRadar();

  // Directional damage flash indicator
  const arc = document.querySelector<HTMLElement>("#dmgArc");
  if (arc) {
    const rem = Math.max(0, (dmgArcUntil - round.t) / 0.55);
    arc.style.opacity = String(rem);
    if (rem > 0) arc.style.transform = `translate(-50%, -50%) rotate(${dmgArcAngle}rad)`;
  }

  const sameFloorEnemies = round.enemies.filter(
    (e) => e.active && e.koUntil <= round.t && e.until <= round.t && e.floor === round.p.floor,
  );
  let nearEnemy = sameFloorEnemies[0];
  let minD = 24;
  for (const e of sameFloorEnemies) {
    const d = dist2D(e, round.p);
    if (d < minD) {
      minD = d;
      nearEnemy = e;
    }
  }
  const dangerLevel = Math.max(0, Math.min(1, 1 - minD / 12));
  const inVipRoom =
    round.p.floor === 2 && round.p.x >= 9 && round.p.x <= 18 && round.p.z >= 19.5;
  const inBarCenter =
    round.p.floor === 1 && round.p.x >= 8 && round.p.x <= 20 && round.p.z >= 9 && round.p.z <= 19;
  const muffle = inVipRoom ? 0.15 : inBarCenter ? 0.05 : 0.72;
  const rain =
    round.p.floor === 0
      ? Math.max(0.25, Math.min(1, 1 - round.p.z / 20))
      : round.p.floor === 1
        ? 0.06
        : 0;
  audio.update({
    remaining: round.clock,
    remix: round.event === 4 || round.isHypeOverdrive,
    danger: dangerLevel,
    percussion: round.event === 8,
    muffle,
    rain,
    djDrop: round.djDropUntil > round.t || round.isHypeOverdrive,
  });

  if (nearEnemy && minD < 12) {
    const dx = nearEnemy.x - round.p.x;
    const dz = nearEnemy.z - round.p.z;
    const fxv = Math.sin(round.p.yaw);
    const fzv = Math.cos(round.p.yaw);
    const rightDot = (dx * -fzv + dz * fxv) / Math.max(0.1, minD);
    const fwdDot = (dx * fxv + dz * fzv) / Math.max(0.1, minD);
    if (nearEnemy.moving && round.t - lastStepSfx >= 0.38) {
      lastStepSfx = round.t;
      audio.playFootstep(rightDot, Math.max(0, 1 - minD / 12));
    }
    const dirLabel =
      Math.abs(rightDot) > 0.55
        ? rightDot > 0
          ? "bên phải"
          : "bên trái"
        : fwdDot >= 0
          ? "phía trước"
          : "phía sau";
    approachCue = `${actorName(nearEnemy.id)} đang tới (${dirLabel})`;
  } else {
    approachCue = "";
  }

  const vig = document.querySelector<HTMLElement>("#vignette");
  if (vig) {
    const lowHpPulse = round.p.hp <= 30 ? 0.42 + 0.18 * Math.sin(round.t * 8) : 0;
    const dangerPulse =
      dangerLevel > 0.45 ? (dangerLevel - 0.45) * (0.65 + 0.25 * Math.sin(round.t * 9)) : 0;
    vig.style.opacity = String(Math.min(0.8, Math.max(lowHpPulse, dangerPulse)));
  }

  if (now - lastHud > 70) {
    updateHud();
    lastHud = now;
  }
}

if (import.meta.env.DEV) {
  Object.assign(window, {
    debugKTV3D: {
      start,
      assets: assetRegistry,
      get firstPerson() {
        return firstPerson;
      },
      get scene() {
        return renderer.scene;
      },
      get camera() {
        return renderer.camera;
      },
      get round() {
        return round;
      },
      get audio() {
        return audio.status;
      },
      get fps() {
        return Math.round(smoothedFps);
      },
      get fpHandState() {
        return renderer.fpHandState;
      },
      get fpHandsLoaded() {
        return renderer.fpHandsLoaded;
      },
      get hasCCTVSnapshot() {
        return !!renderer.lastSnapshotCanvas;
      },
      get activeHeat() {
        return activeHeat;
      },
      get weaponSpecs() {
        return WEAPON_SPECS;
      },
      get renderInfo() {
        const info = renderer.renderer.info.render;
        const mem = renderer.renderer.info.memory;
        return {
          calls: info.calls,
          triangles: info.triangles,
          geometries: mem.geometries,
          textures: mem.textures,
        };
      },
    },
  });
}

lobby();
setTimeout(() => audio.prewarm(), 250);
requestAnimationFrame(tickLoop);
