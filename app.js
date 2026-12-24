"use strict";
const $ = (id) => document.getElementById(id);
const API = (window.API_URL || "").trim();
const NAMES = ["แดง", "เขียวลายทาง", "ครีมลายจุด", "ฟ้าเกล็ดหิมะ", "แคนดี้เคน"];
const ROTATE_MS = 15000;

// เก็บค่าในเครื่อง (บางเบราว์เซอร์ปิดไว้ จึงต้องกันข้อผิดพลาด)
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

let wishes = [], page = 0, filter = 0, mineOnly = false, reading = null, loaded = false;
let mine = store.get("mine", []);
let timer;

const SAMPLES = ["ขอให้ทุกคนในครอบครัวสุขภาพแข็งแรง", "ขอให้สอบผ่านทุกวิชา", "ขอให้ปีหน้าเป็นปีที่ใจดีกับเรา", "อยากไปเที่ยวทะเลกับเพื่อน ๆ", "ขอให้มีรอยยิ้มทุกวัน"];
const ALIASES = ["ดาวเหนือ", "หมีน้อย", "", "ต้นกล้า", "ฟ้าใส"];
function demoList() {
  const samples = Array.from({ length: 48 }, (_, i) => ({
    id: "demo" + i, alias: ALIASES[i % 5], wish: SAMPLES[i % 5], sock: (i * 3 % 5) + 1,
    time: new Date(Date.UTC(2026, 11, 23, 12) - i * 3600e3).toISOString()
  }));
  return [...store.get("demoWishes", []), ...samples];
}

async function api(options) {
  const res = await fetch(API, { ...options, signal: AbortSignal.timeout(20000) });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "server");
  return data;
}

async function load() {
  try {
    const list = API ? (await api()).wishes : demoList();
    const first = !loaded;
    const changed = list.map((w) => w.id).join() !== wishes.map((w) => w.id).join();
    wishes = list;
    loaded = true;
    $("retry").hidden = true;
    if (first || changed) render(); else setStatus();
    if (first && !$("welcome").open) openShared();
  } catch {
    if (!loaded) {
      $("status").textContent = "โหลดคำขอพรไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่";
      $("retry").hidden = false;
    }
  }
}

const visible = () => wishes.filter((w) => (!filter || w.sock === filter) && (!mineOnly || mine.includes(w.id)));

// แขวน 3 แถวทุกแนวจอ จำนวนและขนาดถุงเท้าคำนวณจากพื้นที่จริง
function layout() {
  const W = $("ropes").clientWidth, rowH = $("ropes").clientHeight / 3;
  const top = rowH < 100 ? 7 : 10, sag = Math.min(34, Math.round(rowH * 0.14));
  const usable = W - 100; // เว้นที่ให้ปุ่มเลื่อนหน้าสองข้าง
  let sh = Math.max(30, Math.min(rowH - sag - top - 6, 170));
  const per = Math.max(3, Math.min(12, Math.floor(usable / (sh * 60 / 92 * 1.85))));
  sh = Math.floor(Math.max(30, Math.min(sh, (usable / per - 8) * 92 / 60)));
  const mid = per >= 5 ? per - 1 : per;
  return { rows: [per, mid, per], sh, sw: Math.round(sh * 60 / 92), top, sag, side: 50 };
}

function setStatus() {
  if (!loaded) return;
  $("status").textContent = visible().length ? "" :
    mineOnly ? "ยังไม่มีคำขอพรของคุณบนราว" : "ยังไม่มีคำขอพร มาแขวนถุงแรกกันเลย";
}

function render() {
  if (!loaded) return;
  const list = visible(), { rows, sh, sw, top, sag, side } = layout(), size = rows.reduce((a, b) => a + b);
  const pages = Math.max(1, Math.ceil(list.length / size));
  page = ((page % pages) + pages) % pages;
  const items = list.slice(page * size, (page + 1) * size);
  setStatus();
  // นับทุกคำขอพรที่แสดงได้ ไม่ขึ้นกับตัวกรอง
  $("total").textContent = `💌 คำขอพรทั้งหมด ${wishes.length.toLocaleString("th-TH")} รายการ`;
  $("total").hidden = false;

  const box = $("ropes");
  box.textContent = "";
  const W = box.clientWidth, most = Math.max(...rows);
  let n = 0;
  rows.forEach((count, r) => {
    const group = items.slice(n, n + count);
    n += count;
    const rope = document.createElement("div");
    rope.className = "rope";
    rope.style.width = W + "px";
    rope.style.height = sh + sag + top + 6 + "px";
    rope.innerHTML = ropeSVG(W, top, sag);
    group.forEach((wish, i) => {
      // แถวที่ไม่เต็มจะรวมกันตรงกลางราว
      const span = (W - side * 2) / most;
      const x = W / 2 + (i - (group.length - 1) / 2) * span * (count < most ? 1.08 : 1);
      const t = x / W, y = top + sag * 4 * t * (1 - t);
      const b = document.createElement("button");
      b.className = "sock" + (mine.includes(wish.id) ? " mine" : "");
      b.setAttribute("aria-label", "เปิดอ่านคำขอพร ถุงเท้า" + NAMES[wish.sock - 1]);
      const tilt = (0.5 - t) * 10 + ((i + r) % 2 ? 3 : -3);
      b.style.cssText = `left:${x - sw / 2}px;top:${y - 4}px;width:${sw}px;height:${sh}px;--r:${tilt}deg;animation-delay:${-(i + r * 2) * 0.7}s`;
      b.innerHTML = `<svg viewBox="0 0 60 92" aria-hidden="true"><path d="M27 1H47V20H27Z" fill="#fffdf5"/><use href="#s${wish.sock}" width="60" height="92"/><rect x="31" y="0" width="8" height="15" rx="2" fill="#d9a866"/></svg>`;
      b.onclick = () => openWish(wish.id);
      rope.append(b);
    });
    box.append(rope);
  });
  $("pageLabel").textContent = `หน้า ${page + 1} / ${pages}`;
  $("prev").disabled = $("next").disabled = pages < 2;
}

// ราวเชือกโค้ง พร้อมใบสนและโบว์ที่ปลายราว
function ropeSVG(W, top, sag) {
  let leaves = "";
  for (let x = 6; x < W; x += 13) {
    const t = x / W, y = top + sag * 4 * t * (1 - t);
    leaves += `<ellipse cx="${x}" cy="${y}" rx="10" ry="4" fill="${x % 2 ? "#2f7d55" : "#3f9a69"}" transform="rotate(${x % 2 ? 30 : -30} ${x} ${y})"/>`;
    if (x % 5 === 0) leaves += `<circle cx="${x}" cy="${y + 2}" r="3" fill="#e0454f"/>`;
  }
  const bow = (x) => `<path d="M${x} ${top}l-13 -8v16zM${x} ${top}l13 -8v16zM${x} ${top}l-6 18M${x} ${top}l6 18" fill="#c8323c" stroke="#c8323c" stroke-width="4" stroke-linejoin="round"/>`;
  return `<svg width="${W}" height="${top + sag + 10}" aria-hidden="true"><path d="M0 ${top}Q${W / 2} ${top + sag * 2} ${W} ${top}" stroke="#d9a866" stroke-width="3" fill="none"/>${leaves}${bow(16)}${bow(W - 16)}</svg>`;
}

// หมุนหน้าอัตโนมัติทุก 15 วินาที และหยุดระหว่างเปิดหน้าต่าง
function restartTimer() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (document.hidden || document.querySelector("dialog[open]")) return;
    const size = layout().rows.reduce((a, b) => a + b);
    if (visible().length > size) turn(1);
  }, ROTATE_MS);
}
function turn(step) {
  $("ropes").classList.add("fade");
  setTimeout(() => { page += step; render(); $("ropes").classList.remove("fade"); }, 400);
}

function showWish(wish) {
  reading = wish.id;
  $("readSock").querySelector("use").setAttribute("href", "#s" + wish.sock);
  $("readName").textContent = wish.alias || "ผู้ไม่ประสงค์ออกนาม";
  $("readText").textContent = wish.wish;
  const who = wish.alias ? ` "${wish.alias}"` : "";
  $("readBless").textContent = `🎅 คำขอพรของคุณ${who} ได้รับการอนุมัติและอวยพรโดยซานต้าแล้ว`;
}
function openWish(id) {
  const wish = wishes.find((w) => w.id === id);
  if (!wish) return;
  showWish(wish);
  if (!$("readDlg").open) $("readDlg").showModal();
}
function step(d) {
  const list = visible().length ? visible() : wishes;
  if (!list.length) return;
  const i = list.findIndex((w) => w.id === reading);
  showWish(list[(i + d + list.length) % list.length]);
}
function openShared() {
  const id = new URLSearchParams(location.search).get("w");
  if (id) openWish(id);
}

let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 4000);
}

// ตัวกรองและตัวเลือกถุงเท้า
const sockIcon = (n) => `<svg viewBox="0 0 60 92" aria-hidden="true"><use href="#s${n}" width="60" height="92"/></svg>`;
[0, 1, 2, 3, 4, 5].forEach((n) => {
  const b = document.createElement("button");
  b.className = "chip";
  b.innerHTML = n ? sockIcon(n) : "ทั้งหมด";
  if (n) b.setAttribute("aria-label", "ดูเฉพาะถุงเท้า" + NAMES[n - 1]);
  b.setAttribute("aria-pressed", n === 0);
  b.onclick = () => {
    filter = n; page = 0;
    [...$("filters").children].forEach((c, i) => c.setAttribute("aria-pressed", i === n));
    render(); restartTimer();
  };
  $("filters").append(b);
});
$("picker").innerHTML = NAMES.map((name, i) =>
  `<label><input type="radio" name="sock" value="${i + 1}" aria-label="ถุงเท้า${name}" ${i ? "" : "checked"}>${sockIcon(i + 1)}</label>`).join("");

$("prev").onclick = () => { turn(-1); restartTimer(); };
$("next").onclick = () => { turn(1); restartTimer(); };
$("retry").onclick = load;
$("mineBtn").onclick = () => {
  mineOnly = !mineOnly; page = 0;
  $("mineBtn").setAttribute("aria-pressed", mineOnly);
  render();
};
$("randomBtn").onclick = () => {
  const list = visible();
  if (list.length) openWish(list[Math.floor(Math.random() * list.length)].id);
  else toast("ยังไม่มีถุงเท้าให้หยิบ");
};
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("readPrev").onclick = () => step(-1);
$("readNext").onclick = () => step(1);
$("shareBtn").onclick = async () => {
  const url = location.origin + location.pathname + "?w=" + encodeURIComponent(reading);
  try { await navigator.clipboard.writeText(url); $("shareBtn").textContent = "คัดลอกแล้ว ✓"; }
  catch { prompt("คัดลอกลิงก์นี้", url); }
  setTimeout(() => ($("shareBtn").textContent = "คัดลอกลิงก์"), 2000);
};

// ส่งคำขอพร
let pendingId = null;
$("wishBtn").onclick = () => { $("formError").textContent = ""; $("formDlg").showModal(); };
$("wish").oninput = () => ($("count").textContent = `${$("wish").value.length} / 200`);
$("form").onsubmit = async (e) => {
  e.preventDefault();
  if ($("sendBtn").disabled) return;
  const text = $("wish").value.trim();
  const fail = (m) => ($("formError").textContent = m);
  if (!text) return fail("กรุณาเขียนคำขอพรก่อน");
  if ($("website").value) return;
  const wait = Math.ceil((store.get("lastSent", 0) + 30000 - Date.now()) / 1000);
  if (wait > 0) return fail(`รออีก ${wait} วินาที แล้วค่อยส่งใหม่`);

  // ใช้รหัสเดิมเมื่อกดส่งซ้ำ เพื่อไม่ให้บันทึกสองครั้ง
  pendingId = pendingId || Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const wish = {
    id: pendingId, alias: $("alias").value.trim(), wish: text,
    sock: Number(new FormData($("form")).get("sock")), time: new Date().toISOString()
  };
  $("sendBtn").disabled = true;
  $("sendBtn").textContent = "กำลังแขวน…";
  fail("");
  try {
    if (API) await api({ method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(wish) });
    else store.set("demoWishes", [wish, ...store.get("demoWishes", [])]);
    pendingId = null;
    mine.push(wish.id);
    store.set("mine", mine);
    store.set("lastSent", Date.now());
    wishes = [wish, ...wishes.filter((w) => w.id !== wish.id)];
    filter = 0; page = 0; mineOnly = false;
    $("mineBtn").setAttribute("aria-pressed", false);
    [...$("filters").children].forEach((c, i) => c.setAttribute("aria-pressed", i === 0));
    $("form").reset();
    $("count").textContent = "0 / 200";
    $("formDlg").close();
    render(); restartTimer();
    $("flyer").classList.remove("go");
    void $("flyer").offsetWidth;
    $("flyer").classList.add("go");
    toast("แขวนถุงเท้าแล้ว ขอให้คำขอพรเป็นจริง 🎄");
  } catch (err) {
    fail(err.message === "busy" ? "มีคนส่งพร้อมกันมาก ลองใหม่อีกครั้ง" : "ส่งไม่สำเร็จ ข้อความยังอยู่ ลองกดส่งอีกครั้ง");
  } finally {
    $("sendBtn").disabled = false;
    $("sendBtn").textContent = "แขวนถุงเท้า";
  }
};

// เพลง
$("musicBtn").onclick = async () => {
  const a = $("bgm");
  if (a.paused) {
    try { await a.play(); } catch { return toast("เล่นเพลงไม่ได้ ตรวจว่ามีไฟล์ christmas-bgm.m4a"); }
  } else a.pause();
};
for (const type of ["play", "pause"]) $("bgm").addEventListener(type, () => {
  const on = !$("bgm").paused;
  $("musicBtn").textContent = on ? "🔊" : "🔇";
  $("musicBtn").setAttribute("aria-pressed", on);
  $("musicBtn").setAttribute("aria-label", on ? "ปิดเพลง" : "เปิดเพลง");
});

// เล่นเพลงทันทีเมื่อเปิดเว็บ ถ้าเบราว์เซอร์ไม่อนุญาต ให้แตะหน้าต้อนรับก่อน
$("bgm").play().then(() => $("bgm").dispatchEvent(new Event("play"))).catch((err) => {
  if (err.name === "NotAllowedError") $("welcome").showModal();
});
$("enterBtn").onclick = () => {
  $("bgm").play().catch(() => {});
  $("welcome").close();
};
$("welcome").addEventListener("close", () => { if (loaded) openShared(); });

// QR code
$("qrBtn").onclick = () => {
  const box = $("qr");
  box.textContent = "";
  if (!location.protocol.startsWith("http")) box.textContent = "QR จะใช้ได้หลังนำเว็บขึ้นออนไลน์";
  else if (!window.QRCode) box.textContent = "โหลดตัวสร้าง QR ไม่สำเร็จ";
  else new QRCode(box, { text: location.origin + location.pathname, width: 220, height: 220 });
  $("qrDlg").showModal();
};

// หิมะ
(function snow() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = $("snow"), g = c.getContext("2d");
  let flakes = [];
  const size = () => {
    c.width = innerWidth; c.height = innerHeight;
    flakes = Array.from({ length: Math.min(90, innerWidth / 12) }, () => ({
      x: Math.random() * c.width, y: Math.random() * c.height, r: Math.random() * 2 + 1
    }));
  };
  size();
  addEventListener("resize", size);
  (function draw() {
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "rgba(255,255,255,.7)";
    for (const f of flakes) {
      f.y += f.r * 0.3; f.x += Math.sin(f.y / 40) * 0.3;
      if (f.y > c.height) f.y = -5;
      g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill();
    }
    requestAnimationFrame(draw);
  })();
})();

$("credit").textContent = window.MUSIC_CREDIT || "";
$("demo").hidden = !!API;
// วาดใหม่เมื่อพื้นที่แขวนถุงเท้าเปลี่ยนขนาด (หมุนจอ ย่อขยายหน้าต่าง)
new ResizeObserver(() => render()).observe($("ropes"));
setInterval(() => { if (!document.hidden) load(); }, 60000);
restartTimer();
load();
