import "@fontsource/bungee/400.css";
import "@fontsource/be-vietnam-pro/800.css";
import "./style.css";
import { assetRegistry } from "./assets";
import { KTVAudio } from "./audio";
import { joke } from "./dialogue";
import { ClubRenderer3D } from "./renderer3d";
import {
  Round3D,
  names,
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
  defaultHeat,
  heatCount,
  heatMultiplier,
  heatToMask,
  maskToHeat,
  type GhostSample,
  type HeatModifiers,
  type RunRank,
  type Sim3DFX,
} from "./sim3d";
import { dist2D } from "./nav3d";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const menu = $("main");
const modal = $<HTMLDialogElement>("dialog");
const btn = (id: string, label: string, cl = "") =>
  `<button id="${id}" class="${cl}">${label}</button>`;
const click = (id: string, fn: () => void) => ($("#" + id).onclick = fn);

const mapNames = venueNames;
const floorNames = ["Tầng 1 · Sảnh", "Tầng 2 · Karaoke", "Tầng 3 · VIP"];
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
let firstPerson = false;
let pitch = 0;
let touchMode = matchMedia("(pointer: coarse)").matches;
const mouseView = () => firstPerson && !touchMode;
let moveId = -1;
let lookId = -1;
let lastX = 0;
let lastY = 0;
// A hybrid device can launch one round with a tap and another with a mouse.
document.addEventListener("pointerdown", e => {
  if (!inGame) touchMode = e.pointerType !== "mouse";
}, true);
const game = $("#game");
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
let popups: OverlayPopup[] = [];
const bubbles = new Map<number, OverlayBubble>();

const save = {
  sensitivity: 100,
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

// Parse shareable challenge link `#run=<map>-<seed>-<hero>-<heatMask>`
function parseRunHash() {
  const m = location.hash.match(/^#run=(\d+)-(\d+)-(\d+)-(\d+)$/);
  if (!m) return;
  const mapIdx = Number(m[1]);
  const seedVal = Number(m[2]);
  const heroIdx = Number(m[3]);
  const hMask = Number(m[4]);
  if (mapIdx >= 0 && mapIdx < allClubBills.length && Number.isFinite(seedVal)) {
    chosenMap = mapIdx >= 3 ? mapIdx + 1 : mapIdx; // UI data-venue: 0..2, 3=daily, 4=map3, 5=map4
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
function applyMotion() {
  renderer.setReducedMotion(save.reduceMotion === true);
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
    `<label>Độ nhạy <input id="sensitivity" type="range" min="25" max="200" step="5" value="${save.sensitivity}"></label>
     <label>Giảm chuyển động <input id="reduceMotion" type="checkbox" ${save.reduceMotion ? "checked" : ""}></label></div>`
  );
}

document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "sensitivity") {
    save.sensitivity = el.valueAsNumber;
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
}

function openHeatModal() {
  const mk = (id: keyof HeatModifiers, name: string, desc: string) =>
    `<label class="heatRow"><span><b>${name}</b><small>${desc}</small></span><input type="checkbox" data-heat="${id}" ${activeHeat[id] ? "checked" : ""}></label>`;
  dialog(
    "🔥 Lý Do Chưa Trả (Độ khó)",
    `<p>Bật thêm thử thách để nhân điểm thưởng (hiện tại: <b id="heatMultModal">×${heatMultiplier(activeHeat)}</b>).</p>
     <div class="heatList">
       ${mk("drunk", "Say 70%", "Camera lắc lư nhẹ · Xô đẩy mạnh hơn +35%")}
       ${mk("oneSlipper", "Mất sẵn 1 dép", "Bị tóm 1 lần là rửa ly ngay (không cứu dép)")}
       ${mk("blackout", "Cúp điện toàn quán", "Chạy đèn pin điện thoại suốt cả 3 tầng")}
       ${mk("radioAlert", "Bộ đàm truy nã", "Quản lý · Bảo vệ · Kế toán báo nhau toàn quán (+12% tốc)")}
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

function lobby() {
  inGame = false;
  releaseMouse();
  firstPerson = false;
  renderer.setFirstPerson(false);
  paused = false;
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
        <button id="viewMode" aria-pressed="false">Góc nhìn thứ nhất</button>
        ${btn("help", "?")}${btn("sound", muted ? "🔇" : "🔊")}</aside>
    </nav>
    <header>
      <i>${challengeBanner || "★ KTV 3D • TÒA NHÀ 3 TẦNG ★"}</i>
      <h1>Đại Đào Thoát 3D</h1>
      <strong id="billBanner">${chosenMap === 3 ? "BILL HÔM NAY · " : "HÓA ĐƠN "}${formatBill(billFor(chosenMap))}　/　VÍ 47.000Đ</strong>
    </header>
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
      ${btn("start", "Chạy xuống Tầng 1 ▶", "go")}
    </footer>
  </section>`;

  function selectHero(i: number) {
    hero = i;
    skills.forEach((_, j) =>
      $("#pick" + j).setAttribute("aria-pressed", String(i === j)),
    );
    $("#desc").innerHTML =
      `“${joke("pick" + i)}” <span>${
        [
          "Tăng tốc 80% + né bắt 4s",
          "Choáng quản lý 4s, người gần 2s",
          "Dụ cả đội đuổi theo tiền 5s",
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
    $("#viewMode").setAttribute("aria-pressed", String(firstPerson));
    $("#start").textContent = firstPerson ? (touchMode ? "Bắt đầu ▶" : "Bắt đầu với chuột ▶") : "Chạy xuống Tầng 1 ▶";
  });
  click("start", () => start(undefined, challengeSeed));
  click("help", () =>
    dialog(
      "Luật xù bill 3D",
      `<p>Xuất phát ở <b>Tầng 3 (VIP)</b>, chạy qua cầu thang xuống <b>Tầng 2 (Karaoke & Quầy DJ)</b> rồi tới cửa kính <b>EXIT</b> ở <b>Tầng 1 (Sảnh)</b>. Thoát sạch <b>0Đ thiệt hại</b> thành <b>Bóng Ma S+</b> hoặc đập phá chuỗi combo thành <b>Thành Long S+</b>!</p>
       ${touchMode ? `<p>Giữ cần bên trái để di chuyển. Trong góc nhìn thứ nhất, vuốt bên phải để nhìn quanh. Chạm Nhảy để vượt vật cản, Sập cửa để chặn người đuổi theo. Nút hành động thay đổi theo đồ vật ở gần.</p>` : `<p><b>WASD / Mũi tên / Cần ảo</b>: Di chuyển<br>
       <b>F / Chuột trái</b>: Quánh lộn, đập bàn kính VIP, cầu dao (giật điện vũng bia!), dàn loa, bàn DJ & ném đồ!<br>
       <b>Shift / V / Nhảy</b>: Nhảy vượt sofa, bàn kính, dây nhung (Phúc nối đà tăng tốc!)<br>
       <b>E</b>: Sập cửa 2,2s, đẩy xe phục vụ (tông bung cửa!), nhặt đồ, quẩy DJ, đưa thẻ đen (Bon) hoặc giao khay cải trang<br>
       <b>Space</b>: Tung chiêu đại gia (đạt chuỗi ×2 sẽ sạc lại chiêu 1 lần!)</p>`}${mixer()}`,
    ),
  );
}

function resetInput() {
  keys.clear();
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
  $("#lockHint").textContent = "Chưa khóa được chuột. Thử lại hoặc chọn góc nhìn 45°.";
}

function captureMouse() {
  if (!mouseView()) return;
  $("#lockHint").textContent = "Di chuột để nhìn quanh · Esc để tạm dừng";
  try {
    // Some browsers signal failure only through pointerlockerror.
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
  turn(event.movementX, event.movementY, 0.0025);
});

function turn(dx: number, dy: number, scale: number) {
  const gain = scale * save.sensitivity / 100;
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
});

window.addEventListener("keydown", (e) => {
  if (!inGame || e.repeat) return;
  if (e.key === "Escape") {
    // The browser may already have released the lock and paused this run.
    pause(mouseView() || !paused);
    return;
  }
  if (paused) return;
  if (mouseView() && document.pointerLockElement !== game) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyR" && round.event === 3) $("#reject").click();
  if (e.code === "Space") round.skill();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyV")
    round.vault();
  if (e.code === "KeyE") round.interact();
  if (e.code === "KeyF") round.brawlOrThrow();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
game.addEventListener("pointerdown", (e) => {
  if (!inGame || paused || e.button !== 0) return;
  if (e.pointerType !== "mouse") {
    if (!touchMode || !firstPerson || lookId !== -1 || e.clientX < innerWidth * 0.35) return;
    game.setPointerCapture(e.pointerId);
    lookId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    return;
  }
  if (!firstPerson || document.pointerLockElement === game) round.brawlOrThrow();
});
game.addEventListener("pointermove", e => {
  if (e.pointerId !== lookId || paused || !inGame) return;
  turn(e.clientX - lastX, e.clientY - lastY, Math.PI / Math.min(innerWidth, innerHeight));
  lastX = e.clientX;
  lastY = e.clientY;
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
  game.addEventListener(event, e => {
    if (e.pointerId === lookId) lookId = -1;
  });
}

function spawnOverlayFX(list: Sim3DFX[]) {
  const layer = document.querySelector<HTMLElement>("#fxLayer");
  if (!layer) return;
  for (const ev of list) {
    if (ev.kind === "hitstop") {
      hitstop = Math.max(hitstop, ev.ms / 1000);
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
        yOff: 1.9,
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
      radioUntil = round.t + 3.8;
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
    if (actor && actor.floor <= round.p.floor) {
      const pos = renderer.projectToScreen(
        actor.floor,
        actor.x,
        2.25 + actor.yOffset,
        actor.z,
      );
      b.el.style.display = pos.visible ? "block" : "none";
      b.el.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -100%)`;
      b.el.style.opacity = String(Math.min(1, b.life * 2.2));
    } else {
      b.el.style.display = "none";
    }
  }
}

function start(map?: number, seed?: number, dailyFlag = false) {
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
  pitch = 0;
  renderer.setFirstPerson(firstPerson);
  // Load saved personal-best ghost runner for this venue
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
    const pri = key === "rescue" ? 5 : key.startsWith("npc") ? 4 : 3;
    const line = joke(key === "skill" ? key + hero : key);
    if (line && pri >= highlight) {
      incident = line;
      highlight = pri;
    }
  };

  audio.setPaused(false);
  audio.update({ danger: 0, remaining: round.clock, remix: false, rain: 0, djDrop: false });
  audio.setScene("run", round.map);
  // Diegetic VIP 303 cold-open foley: receipt printing + Manager knocking on door!
  audio.cue("receipt_print");
  setTimeout(() => {
    if (inGame && !paused && round.t < 2.2) audio.cue("door_knock");
  }, 550);
  renderer.mountRound(round);

  const openBill = formatBill(allClubBills[round.map] ?? clubBills[0]);
  menu.innerHTML = `<div id="hud" class="${firstPerson ? "eyes" : ""} ${touchMode ? "touch" : ""}">
    <div id="bearing" aria-hidden="true"></div>
    <div id="vignette"></div>
    <div id="fxLayer"></div>
    <div id="coldOpen" aria-hidden="true">
      <div class="coReceipt">
        <b>KTV VIP 303 · HÓA ĐƠN</b>
        <span>Khăn lạnh ×48 · Trái cây · Giờ hát</span>
        <strong>${openBill}</strong>
      </div>
      <div class="coWallet">
        <i>VÍ TIỀN</i>
        <span>20K + 20K + 5K + 2K = <b>47.000Đ</b></span>
        <em>✊ CỘC CỘC! Quản lý đang tới!</em>
      </div>
    </div>
    <div id="top">
      <div id="stats"></div>
      <div id="damageBill"></div>
      ${btn("sound", muted ? "🔇" : "🔊")}
      ${btn("pause", "Ⅱ")}
    </div>
    <div id="chain"></div>
    <div id="chaosBanner"></div>
    <div id="radioTicker"></div>
    <div id="toast" role="status" aria-live="polite"></div>
    <div id="call" hidden>Mẹ gọi video… ${btn("reject", "Từ chối")}</div>
    <div id="stick"><i></i></div>
    <div class="actions">
      ${btn("brawl", "Đập · F")}
      ${btn("vault", "Nhảy · Shift")}
      ${btn("use", "Sập cửa")}
      ${btn("power", "")}
    </div>
    <div id="pauseLayer" class="cover" hidden>
      <h2>Tạm dừng</h2>
      <div id="lockHint"></div>
      ${mixer()}
      ${btn("resume", "Chạy tiếp", "go")}
      ${btn("diorama", "Chơi tiếp ở góc nhìn 45°")}
      ${btn("back", "Về phòng VIP")}
    </div>
  </div>`;

  click("sound", toggleMute);
  click("pause", () => pause(true));
  click("resume", () => pause(false));
  click("diorama", () => {
    firstPerson = false;
    round.independentFacing = false;
    renderer.setFirstPerson(false);
    $("#hud").classList.remove("eyes");
    $("#reject").textContent = "Từ chối";
    round.say("Góc nhìn 45°");
    pause(false);
  });
  click("back", lobby);
  click("reject", () => {
    round.spot = round.t + 4;
    round.event = -1;
    audio.cue("event");
    round.say("Mẹ gọi lại to hơn!");
  });

  $("#brawl").onpointerdown = (e) => {
    e.preventDefault();
    if (!paused) round.brawlOrThrow();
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
    `${Math.ceil(r.clock)}s  ★ ${r.points}  ${floorNames[r.p.floor]}`;
  $("#stats").style.color = r.clock < 10 ? "#ff737b" : "#fff";

  const dmgEl = $("#damageBill");
  dmgEl.textContent = r.damageBill > 0 ? `ĐỀN BÙ +${formatBill(r.damageBill)}` : "";

  const hint = (label: string, key: string) => touchMode ? label : `${label} · ${key}`;
  const brawlBtn = $("#brawl");
  if (r.heldProp) {
    brawlBtn.textContent = hint(`Ném ${propLabels[r.heldProp.kind]}`, "F");
    brawlBtn.classList.add("lit");
    brawlBtn.style.opacity = "1";
  } else {
    brawlBtn.textContent = hint("Đập / Xô", "F");
    brawlBtn.classList.toggle("lit", r.t >= r.meleeCd);
    brawlBtn.style.opacity = r.t >= r.meleeCd ? "1" : "0.5";
  }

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
    coldEl.hidden = t >= coldOpenUntil || r.meleeCount > 0 || r.slams > 0 || r.vaults > 0;
  }

  const toastEl = $("#toast");
  toastEl.textContent =
    r.rescueUntil > t
      ? "Dép ở lại. Người phải đi!"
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
  const canSlam = !!d && !(d.state === "slammed" && d.lockedUntil > t) && dist2D(r.p, d) >= 0.65;
  const pickFirst = !!pr && (!canSlam || dist2D(r.p, pr) <= dist2D(r.p, d!));
  if (r.apron > t) {
    useBtn.hidden = false;
    useBtn.textContent = hint(r.canDeliverTray ? "Giao khay 5★" : "Cởi tạp dề", "E");
  } else if (n) {
    useBtn.hidden = false;
    useBtn.textContent = hint(`${names[n.id].split(" ")[0]}`, "E");
  } else if (bluff) {
    useBtn.hidden = false;
    useBtn.textContent = hint("Đưa thẻ đen", "E");
  } else if (dev && dev.kind === "dj") {
    useBtn.hidden = false;
    useBtn.textContent = hint("Quẩy DJ", "E");
  } else if (tr) {
    useBtn.hidden = false;
    useBtn.textContent = hint("Đẩy xe phục vụ", "E");
  } else if (pickFirst) {
    useBtn.hidden = false;
    useBtn.textContent = hint(`Nhặt ${propLabels[pr.kind]}`, "E");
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
  // Group itemized damageLog for authentic Vietnamese thermal KTV bill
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
  c.height = 770 + (hasPhoto ? 232 : 0) + extraRows * 32;
  const g = c.getContext("2d")!;

  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, "#1c0b38");
  bg.addColorStop(1, "#0b051c");
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);

  // Authentic serrated thermal receipt paper silhouette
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

  // Subtle horizontal paper creases
  g.fillStyle = "rgba(138, 92, 54, 0.05)";
  g.fillRect(52, topY + 260, 616, 4);
  g.fillRect(52, botY - 260, 616, 4);

  let y = topY + 62;
  g.fillStyle = "#2b133d";
  g.textAlign = "center";
  g.font = "800 30px 'Be Vietnam Pro', sans-serif";
  g.fillText("★ KTV ĐẠI ĐÀO THOÁT 3D ★", 360, y);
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

  // Big angled Grade + Archetype Rubber Stamp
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

  // Live 3D CCTV Polaroid Snapshot pasted onto receipt!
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
    // Tape strip at top
    g.fillStyle = "rgba(255, 224, 130, 0.72)";
    g.fillRect(-46, -112, 92, 20);
    g.restore();
    y += 232;
  }

  const baseBill = allClubBills[r.map] ?? clubBills[0];
  const slipperCredit = r.missingShoe ? 15_000 : 0;
  const totalBill = baseBill + r.damageBill - slipperCredit;

  // Dashed divider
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
    ["Đại gia", `${names[hero]} (${r.vaults} nhảy · ${r.slams} sập cửa)`],
    ["Hóa đơn phòng VIP 303", formatBill(baseBill)],
    ["Trạng thái", win ? `THOÁT TRONG ${r.t.toFixed(1)}s` : r.reason],
  ];
  g.font = "800 19px 'Be Vietnam Pro', sans-serif";
  for (const [k, v] of summaryRows) {
    g.textAlign = "left";
    g.fillStyle = "#5b3a66";
    g.fillText(k, 88, y);
    g.textAlign = "right";
    g.fillStyle = "#1b0b2d";
    g.fillText(v, 632, y);
    y += 36;
  }

  // Itemized Damage Log section!
  drawRule(y - 12);
  y += 20;
  g.textAlign = "left";
  g.fillStyle = "#8a2758";
  g.font = "800 17px 'Be Vietnam Pro', sans-serif";
  g.fillText("CHI TIẾT THIỆT HẠI & PHỤ THU", 88, y);
  y += 28;
  g.font = "800 17px 'Be Vietnam Pro', sans-serif";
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
  // Crisp thermal barcode at bottom
  const barY = botY - 68;
  g.fillStyle = "#2b133d";
  for (let i = 0; i < 62; i++) {
    const bw = 1 + ((r.seed + i * 7) % 4);
    g.fillRect(140 + i * 7, barY, bw, 36);
  }

  const blob = await new Promise<Blob | null>((res) =>
    c.toBlob(res, "image/png"),
  );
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
    // Save personal-best ghost trace for this venue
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
      : r.missingShoe
        ? "Chân trần đại hiệp"
        : "Thoát nạn 3D"
    : r.reason === "Hết giờ"
      ? "Gia hạn phòng"
      : "Ở lại rửa ly";
  const bonus = win ? 1000 + Math.floor(r.clock) * 20 + rank.bonus : 0;
  const baseBill = allClubBills[r.map] ?? clubBills[0];
  const challengeUrl = `${location.origin}${location.pathname}${buildChallengeHash(r)}`;

  menu.innerHTML = `<section class="cover result">
    <div class="gradeBadge ${win ? "win" : "lose"}">${rank.grade} · ${rank.archetype}${rank.parMedal ? ` · 🏅 ${rank.parMedal}` : ""}</div>
    <h2>${title}</h2>
    <article>
      <div id="cctvSlot"></div>
      <b>${Math.ceil(r.clock)}s còn lại</b> · ${mapNames[r.map]}${isDailyRun ? " · ★ Bill Hôm Nay" : ""} · ${r.t.toFixed(1)}s<br>
      ${win ? "Đã thoát khỏi Tầng 1" : r.reason} · <b>${r.points} điểm</b><br>
      Bill xù: <b>${formatBill(baseBill + r.damageBill)}</b>${r.damageBill > 0 ? ` (Đền bù +${formatBill(r.damageBill)})` : ""}<br>
      Parkour: ${r.vaults} · Sập cửa: ${r.slams} · Đập/Ném: ${r.meleeCount + r.throwCount} · Combo: ×${Math.max(1, r.maxChaosCombo)}<hr>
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

  click("again", () =>
    isDailyRun ? start(r.map, r.seed, true) : start(r.map),
  );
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

// Main 60Hz animation loop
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
    renderer.renderLobby(dt);
    return;
  }
  if (paused || (mouseView() && document.pointerLockElement !== game)) return;

  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  // Rotate input by +45° to align screen WASD/stick with the 45° diorama camera
  const rawX = joy[0] + key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
  const rawY = joy[1] + key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
  const cos = Math.SQRT1_2;
  const { x: ix, z: iz } = firstPerson
    ? round.viewMovement(rawX, -rawY)
    : { x: (rawX + rawY) * cos, z: (rawY - rawX) * cos };

  if (Math.hypot(ix, iz) > 0.1) coldOpenUntil = 0;

  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - dt);
  } else {
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) round.step(dt / steps, ix, iz);
  }

  // Fallback CCTV snapshot when entering Tầng 1 grand lobby if no chaos snapshot fired yet
  if (!lobbySnapshotTaken && !renderer.lastSnapshotCanvas && round.p.floor === 0 && round.p.z < 14) {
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
  renderer.update(round, dt, ix, iz, pitch);
  if (firstPerson && round.guide) {
    const angle = Math.atan2(round.guide.x - round.p.x, round.guide.z - round.p.z);
    $("#bearing").style.transform = `rotate(${round.p.yaw - angle}rad)`;
  }
  updateOverlays(dt);

  const sameFloorEnemies = round.enemies.filter(
    (e) => e.active && e.until <= round.t && e.floor === round.p.floor,
  );
  let nearEnemy = sameFloorEnemies[0];
  let minD = 20;
  for (const e of sameFloorEnemies) {
    const d = dist2D(e, round.p);
    if (d < minD) {
      minD = d;
      nearEnemy = e;
    }
  }
  const dangerLevel = Math.max(0, Math.min(1, 1 - minD / 10));
  const inVipRoom =
    round.p.floor === 2 && round.p.x >= 6 && round.p.x <= 14 && round.p.z >= 16.5;
  const inBarCenter =
    round.p.floor === 1 && round.p.x >= 5 && round.p.x <= 14 && round.p.z >= 10 && round.p.z <= 17;
  const muffle = inVipRoom ? 0.15 : inBarCenter ? 0.05 : 0.85;
  const rain =
    round.p.floor === 0
      ? Math.max(0.25, Math.min(1, 1 - round.p.z / 16))
      : round.p.floor === 1
        ? 0.06
        : 0;
  audio.update({
    remaining: round.clock,
    remix: round.event === 4,
    danger: dangerLevel,
    percussion: round.event === 8,
    muffle,
    rain,
    djDrop: round.djDropUntil > round.t,
  });

  // Spatial footsteps & muted-friendly directional approach caption
  if (nearEnemy && minD < 10.5) {
    const dx = nearEnemy.x - round.p.x;
    const dz = nearEnemy.z - round.p.z;
    const fx = Math.sin(round.p.yaw);
    const fz = Math.cos(round.p.yaw);
    const rightDot = (dx * -fz + dz * fx) / Math.max(0.1, minD);
    const fwdDot = (dx * fx + dz * fz) / Math.max(0.1, minD);
    if (nearEnemy.moving && round.t - lastStepSfx >= 0.38) {
      lastStepSfx = round.t;
      audio.playFootstep(rightDot, Math.max(0, 1 - minD / 10.5));
    }
    const dirLabel =
      Math.abs(rightDot) > 0.55
        ? rightDot > 0 ? "bên phải" : "bên trái"
        : fwdDot >= 0 ? "phía trước" : "phía sau";
    approachCue = `${names[nearEnemy.id]} đang tới (${dirLabel})`;
  } else {
    approachCue = "";
  }

  const vig = document.querySelector<HTMLElement>("#vignette");
  if (vig) {
    const pulse =
      dangerLevel > 0.35
        ? (dangerLevel - 0.35) * (0.85 + 0.3 * Math.sin(round.t * 9))
        : 0;
    vig.style.opacity = String(Math.min(0.85, pulse));
  }

  if (now - lastHud > 80) {
    updateHud();
    lastHud = now;
  }
}

if (import.meta.env.DEV) {
  Object.assign(window, {
    debugKTV3D: {
      start,
      assets: assetRegistry,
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
requestAnimationFrame(tickLoop);
