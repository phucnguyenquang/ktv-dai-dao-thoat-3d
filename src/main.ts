import "@fontsource/bungee/400.css";
import "@fontsource/be-vietnam-pro/800.css";
import "./style.css";
import { KTVAudio } from "./audio";
import { joke } from "./dialogue";
import { ClubRenderer3D } from "./renderer3d";
import {
  Round3D,
  names,
  skills,
  medals,
  rules,
  events,
  clubBills,
  dailyChallenge,
  propLabels,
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

const mapNames = ["Kim Cương", "Thiên Đường", "Hoàng Gia"];
const floorNames = ["Tầng 1 · Sảnh", "Tầng 2 · Karaoke", "Tầng 3 · VIP"];
const formatBill = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "Đ";

const audio = new KTVAudio();
const renderer = new ClubRenderer3D($("#game"));

let hero = 0;
let chosenMap = -1;
let isDailyRun = false;
let inGame = false;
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
  musicVolume: 0.65,
  effectsVolume: 0.8,
  scores: [] as { hero: number; points: number; time: number }[],
  won: [] as number[],
  badges: [] as number[],
  loss: 0,
  muted: false,
};

try {
  const prior = JSON.parse(localStorage.ktv3d_v1 || "{}");
  if (prior && typeof prior === "object") {
    Object.assign(save, prior);
    for (const k of ["won", "badges", "scores"] as const)
      if (!Array.isArray(save[k])) save[k] = [];
  }
  muted = save.muted === true;
} catch {}

function persist() {
  try {
    save.muted = muted;
    localStorage.ktv3d_v1 = JSON.stringify(save);
  } catch {}
}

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
    "</div>"
  );
}

document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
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

function lobby() {
  inGame = false;
  paused = false;
  serial++;
  clearOverlays();
  audio.setPaused(document.hidden);
  audio.setScene("lobby", Math.max(0, chosenMap % 3));
  const daily = dailyChallenge();
  const billFor = (c: number) =>
    clubBills[c === 3 ? daily.map : c >= 0 ? c : 0];
  renderer.mountLobby(chosenMap === 3 ? daily.map : Math.max(0, chosenMap));

  menu.innerHTML = `<section id="lobby">
    <nav>
      ${btn("record", "🏆 <span>Bảng vàng</span>")}
      <aside>${btn("help", "?")}${btn("sound", muted ? "🔇" : "🔊")}</aside>
    </nav>
    <header>
      <i>★ KTV 3D • TÒA NHÀ 3 TẦNG ★</i>
      <h1>Đại Đào Thoát 3D</h1>
      <strong id="billBanner">HÓA ĐƠN ${formatBill(billFor(chosenMap))}　/　VÍ 47.000Đ</strong>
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
        ]
          .map(
            ([v, label]) =>
              `<button class="venue${v === 3 ? " daily" : ""}" data-venue="${v}" aria-pressed="${chosenMap === v}">${label}</button>`,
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
      }</span>`;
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
      menu.querySelectorAll<HTMLButtonElement>(".venue").forEach((el) => {
        el.setAttribute("aria-pressed", String(Number(el.dataset.venue) === chosenMap));
      });
      $("#billBanner").textContent =
        (chosenMap === 3 ? "BILL HÔM NAY · " : "HÓA ĐƠN ") +
        formatBill(billFor(chosenMap)) +
        "　/　VÍ 47.000Đ";
      renderer.mountLobby(chosenMap === 3 ? daily.map : Math.max(0, chosenMap));
      audio.cue("select");
    };
  });

  click("record", trophy);
  click("sound", toggleMute);
  click("start", () => start());
  click("help", () =>
    dialog(
      "Luật xù bill 3D",
      `<p>Xuất phát ở <b>Tầng 3 (VIP)</b>, chạy qua cầu thang xuống <b>Tầng 2 (Karaoke)</b> rồi tới cửa kính <b>EXIT</b> ở <b>Tầng 1 (Sảnh)</b> trong 90 giây.</p>
       <p><b>WASD / Mũi tên / Cần ảo</b>: Di chuyển<br>
       <b>F / Chuột trái / Đập-Ném</b>: Quánh lộn đẩy lùi, nhặt & ném xô bia / đĩa trái cây / shisha / khăn lạnh, đập vỡ bàn kính VIP, cầu dao điện & dàn loa!<br>
       <b>Shift / V / Nhảy</b>: Nhảy vượt ghế sofa, bàn kính, dây nhung (Parkour)<br>
       <b>E</b>: Đóng sập cửa 3D chặn truy đuổi 2,2s hoặc nhờ chị em hỗ trợ<br>
       <b>Space</b>: Tung chiêu đại gia (đạt chuỗi ×2 sẽ sạc lại chiêu 1 lần!)</p>${mixer()}`,
    ),
  );
}

function resetInput() {
  keys.clear();
  joy = [0, 0];
  const dot = document.querySelector<HTMLElement>("#stick i");
  if (dot) dot.style.transform = "";
}

function pause(val: boolean) {
  if (!inGame || paused === val) return;
  paused = val;
  audio.setPaused(val);
  resetInput();
  const layer = document.querySelector<HTMLElement>("#pauseLayer");
  if (layer) layer.hidden = !val;
  if (!val) audioOn();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause(true);
  audio.setPaused(document.hidden || paused);
});
window.addEventListener("blur", () => pause(true));
window.addEventListener("resize", () => renderer.resize());

window.addEventListener("keydown", (e) => {
  if (!inGame || e.repeat) return;
  if (e.key === "Escape") pause(!paused);
  if (paused) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  keys.add(e.code);
  if (e.code === "Space") round.skill();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyV")
    round.vault();
  if (e.code === "KeyE") round.interact();
  if (e.code === "KeyF") round.brawlOrThrow();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
$("#game").addEventListener("pointerdown", (e) => {
  if (!inGame || paused || e.button !== 0) return;
  round.brawlOrThrow();
});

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
    } else {
      map = Math.floor(Math.random() * 3);
      isDailyRun = false;
    }
  } else {
    isDailyRun = dailyFlag;
  }

  round = new Round3D(hero, map, seed);
  incident = "";
  highlight = 0;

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
  audio.update({ danger: 0, remaining: 90, remix: false });
  audio.setScene("run", round.map);
  renderer.mountRound(round);

  menu.innerHTML = `<div id="hud">
    <div id="vignette"></div>
    <div id="fxLayer"></div>
    <div id="top">
      <div id="stats"></div>
      <div id="damageBill"></div>
      ${btn("sound", muted ? "🔇" : "🔊")}
      ${btn("pause", "Ⅱ")}
    </div>
    <div id="chain"></div>
    <div id="toast"></div>
    <div id="call" hidden>Mẹ gọi video… ${btn("reject", "Từ chối")}</div>
    <div id="stick"><i></i></div>
    <div class="actions">
      ${btn("brawl", "Đập · F")}
      ${btn("vault", "Nhảy · Shift")}
      ${btn("use", "Sập cửa · E")}
      ${btn("power", "")}
    </div>
    <div id="pauseLayer" class="cover" hidden>
      <h2>Tạm dừng</h2>
      ${mixer()}
      ${btn("resume", "Chạy tiếp", "go")}
      ${btn("back", "Về phòng VIP")}
    </div>
  </div>`;

  click("sound", toggleMute);
  click("pause", () => pause(true));
  click("resume", () => pause(false));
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
  let pointerId = -1;
  pad.onpointerdown = (e) => {
    if (pointerId !== -1 || paused) return;
    pointerId = e.pointerId;
    pad.setPointerCapture(pointerId);
    moveJoy(e);
  };
  function moveJoy(e: PointerEvent) {
    if (pointerId !== e.pointerId || paused) return;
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
  pad.onlostpointercapture = () => {
    pointerId = -1;
    resetInput();
  };

  inGame = true;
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

  const brawlBtn = $("#brawl");
  if (r.heldProp) {
    brawlBtn.textContent = `Ném ${propLabels[r.heldProp.kind]} · F`;
    brawlBtn.classList.add("lit");
    brawlBtn.style.opacity = "1";
  } else if (r.nearProp) {
    brawlBtn.textContent = `Nhặt ${propLabels[r.nearProp.kind]} · F`;
    brawlBtn.classList.add("lit");
    brawlBtn.style.opacity = "1";
  } else {
    brawlBtn.textContent = "Đập / Xô · F";
    brawlBtn.classList.toggle("lit", r.t >= r.meleeCd);
    brawlBtn.style.opacity = r.t >= r.meleeCd ? "1" : "0.5";
  }

  const chainEl = $("#chain");
  chainEl.textContent = r.combo
    ? ["", "Khách thường ×1", "Khách VIP ×1,5", "Khách xù bill ×2"][r.combo] +
      ` · ${Math.ceil(r.comboUntil - t)}s`
    : "";

  const toastEl = $("#toast");
  toastEl.textContent =
    r.rescueUntil > t
      ? "Dép ở lại. Người phải đi!"
      : t < r.expire
        ? r.notice
        : r.event >= 0
          ? events[r.event]
          : "";

  $("#call").hidden = r.event !== 3;

  const powerBtn = $("#power");
  powerBtn.textContent = !r.skillReady
    ? "Đã dùng"
    : ["⚡ Tăng tốc", "♫ Hét", "₫ Tung tiền"][hero] + " · Space";
  powerBtn.style.opacity = r.skillReady ? "1" : "0.4";
  powerBtn.classList.toggle("recharged", r.skillRecharged && r.skillReady);

  const vaultBtn = $("#vault");
  const canVault = !!r.nearVault;
  vaultBtn.classList.toggle("lit", canVault);
  vaultBtn.style.opacity = canVault ? "1" : "0.48";

  const useBtn = $("#use");
  const n = r.nearNPC;
  const d = r.nearDoor;
  if (r.apron > t) {
    useBtn.hidden = false;
    useBtn.textContent = "Cởi tạp dề · E";
  } else if (n) {
    useBtn.hidden = false;
    useBtn.textContent = `${names[n.id].split(" ")[0]} · E`;
  } else if (d && !(d.state === "slammed" && d.lockedUntil > t)) {
    useBtn.hidden = false;
    useBtn.textContent = "Sập cửa · E";
  } else {
    useBtn.hidden = true;
  }
}

async function exportReceipt(
  r: Round3D,
  title: string,
  win: boolean,
  bonus: number,
  unlock: string[],
) {
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 960;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, "#1c0b38");
  bg.addColorStop(1, "#0b051c");
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);

  g.fillStyle = "#fff5d6";
  g.fillRect(56, 48, 608, 864);
  g.fillStyle = "#2b133d";
  g.textAlign = "center";
  g.font = "800 32px 'Be Vietnam Pro', sans-serif";
  g.fillText("★ KTV ĐẠI ĐÀO THOÁT 3D ★", 360, 118);
  g.font = "800 20px 'Be Vietnam Pro', sans-serif";
  g.fillStyle = "#8a2758";
  const daily = dailyChallenge();
  g.fillText(
    `QUÁN ${mapNames[r.map].toUpperCase()} · ${isDailyRun ? "BILL HÔM NAY " + daily.key : "TÒA NHÀ 3 TẦNG"}`,
    360,
    154,
  );

  g.save();
  g.translate(360, 240);
  g.rotate(-0.06);
  g.strokeStyle = win ? "#0c8f5a" : "#c6244b";
  g.lineWidth = 5;
  g.strokeRect(-220, -34, 440, 62);
  g.fillStyle = win ? "#0c8f5a" : "#c6244b";
  g.font = "800 32px 'Be Vietnam Pro', sans-serif";
  g.fillText(title.toUpperCase(), 0, 8);
  g.restore();

  const totalBill = clubBills[r.map] + r.damageBill;
  const rows: [string, string][] = [
    ["Đại gia", names[hero]],
    ["Hóa đơn gốc", formatBill(clubBills[r.map])],
    ["Tiền đền bù đập quán", formatBill(r.damageBill)],
    ["TỔNG BILL XÙ", formatBill(totalBill)],
    ["Trạng thái", win ? `THOÁT TRONG ${Math.round(r.t)}s` : r.reason],
    ["Parkour / Sập cửa", `${r.vaults} nhảy · ${r.slams} sập cửa`],
    ["Quánh lộn / Ném đồ", `${r.meleeCount} đập · ${r.throwCount} ném · ${r.brokenTables} bàn vỡ`],
    ["Thưởng thoát", `+${bonus} đ`],
  ];
  g.font = "800 22px 'Be Vietnam Pro', sans-serif";
  rows.forEach(([k, v], idx) => {
    const y = 350 + idx * 46;
    g.textAlign = "left";
    g.fillStyle = "#5b3a66";
    g.fillText(k, 96, y);
    g.textAlign = "right";
    g.fillStyle = "#1b0b2d";
    g.fillText(v, 624, y);
  });

  g.textAlign = "left";
  g.fillStyle = "#8a2758";
  g.font = "800 28px 'Be Vietnam Pro', sans-serif";
  g.fillText("TỔNG ĐIỂM", 96, 770);
  g.textAlign = "right";
  g.fillText(`${r.points} Đ`, 624, 770);

  g.textAlign = "center";
  g.fillStyle = "#5b3a66";
  g.font = "800 18px 'Be Vietnam Pro', sans-serif";
  g.fillText(`“${incident || "Cả nhóm còn đúng 47.000đ!"}”`, 360, 830, 540);
  if (unlock.length) {
    g.fillStyle = "#b06500";
    g.fillText("★ " + unlock.join(" • "), 360, 870, 540);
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
  clearOverlays();
  const r = round;
  const win = r.end === "win";
  const unlock: string[] = [];
  audio.setScene(win ? "win" : "lose");

  if (win) {
    if (!save.won.includes(hero)) save.won.push(hero);
    save.scores.push({ hero, points: r.points, time: Math.round(r.t) });
    save.scores.sort((a, b) => b.points - a.points || a.time - b.time);
    save.scores.length = Math.min(5, save.scores.length);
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
  const bonus = win ? 1000 + Math.floor(r.clock) * 20 : 0;

  menu.innerHTML = `<section class="cover result">
    <h2>${title}</h2>
    <article>
      <b>${Math.ceil(r.clock)}s còn lại</b> · ${mapNames[r.map]}${isDailyRun ? " · ★ Bill Hôm Nay" : ""} · ${Math.round(r.t)}s<br>
      ${win ? "Đã thoát khỏi Tầng 1" : r.reason} · <b>${r.points} điểm</b><br>
      Bill xù: <b>${formatBill(clubBills[r.map] + r.damageBill)}</b>${r.damageBill > 0 ? ` (Đền bù +${formatBill(r.damageBill)})` : ""}<br>
      Parkour: ${r.vaults} · Sập cửa: ${r.slams} · Đập/Ném: ${r.meleeCount + r.throwCount} · Vỡ bàn: ${r.brokenTables}<hr>
      <small>${incident || "Cả nhóm còn đúng 47.000đ!"}</small>
    </article>
    ${unlock.length ? `<p class="unlock">★ ${unlock.join(" • ")}</p>` : ""}
    <div class="resultBtns">
      ${btn("again", "Chạy lại ↻", "go")}
      ${btn("share", "Lưu hóa đơn 📸")}
    </div>
    ${btn("home", "Về phòng VIP")}
  </section>`;

  click("again", () =>
    isDailyRun ? start(r.map, r.seed, true) : start(r.map),
  );
  click("share", async () => {
    const b = $("#share");
    b.textContent = "Đang in…";
    await exportReceipt(r, title, win, bonus, unlock);
    b.textContent = "Đã lưu hóa đơn ✓";
  });
  click("home", lobby);
}

// Main 60Hz animation loop
let lastFrame = performance.now();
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
  if (paused) return;

  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  // Rotate input by +45° to align screen WASD/stick with the 45° diorama camera
  const rawX = joy[0] + key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
  const rawY = joy[1] + key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
  const cos = Math.SQRT1_2;
  const ix = rawX * cos + rawY * cos;
  const iz = -rawX * cos + rawY * cos;

  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - dt);
  } else {
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) round.step(dt / steps, ix, iz);
  }

  if (round.end) {
    finish();
    return;
  }

  const fx = round.drainFX();
  renderer.spawnFX(fx);
  spawnOverlayFX(fx);
  renderer.update(round, dt, ix, iz);
  updateOverlays(dt);

  const sameFloorEnemies = round.enemies.filter(
    (e) => e.active && e.until <= round.t && e.floor === round.p.floor,
  );
  const minD = sameFloorEnemies.length
    ? Math.min(...sameFloorEnemies.map((e) => dist2D(e, round.p)))
    : 20;
  const dangerLevel = Math.max(0, Math.min(1, 1 - minD / 10));
  audio.update({
    remaining: round.clock,
    remix: round.event === 4,
    danger: dangerLevel,
    percussion: round.event === 8,
  });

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
      get round() {
        return round;
      },
      get audio() {
        return audio.status;
      },
      get fps() {
        return Math.round(smoothedFps);
      },
    },
  });
}

lobby();
requestAnimationFrame(tickLoop);
