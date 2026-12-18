// Hayrat Dua — iPhone (ve her tarayıcı) için web sürümü.
// Android uygulamasıyla AYNI Firebase veritabanını ve aynı veri yapısını kullanır.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInAnonymously, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  EmailAuthProvider, linkWithCredential, reauthenticateWithCredential, updatePassword,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref, onValue, off, update, set, get, push, remove, runTransaction,
  increment, serverTimestamp, onDisconnect, query, orderByChild,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDhFH4fiaYaqfDXj3Q-ogT28JJeOXC6A80",
  authDomain: "sharedread-d061e.firebaseapp.com",
  databaseURL: "https://sharedread-d061e-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "sharedread-d061e",
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// ---------------------------------------------------------------- yardımcılar
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const fmt = n => Number(n || 0).toLocaleString("tr-TR");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dayKey = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const ANON = "İsimsiz okuyucu";
let uid = null;

const store = {
  get name() { return localStorage.getItem("name") || ""; },
  set name(v) { localStorage.setItem("name", v.trim()); },
  get anon() { return localStorage.getItem("anon") === "1"; },
  set anon(v) { localStorage.setItem("anon", v ? "1" : "0"); },
  get color() { return localStorage.getItem("color") || "#1E724A"; },
  set color(v) { localStorage.setItem("color", v); },
  get lastGroup() { return localStorage.getItem("lastGroup"); },
  set lastGroup(v) { v ? localStorage.setItem("lastGroup", v) : localStorage.removeItem("lastGroup"); },
  session(gid, id) { return Number(localStorage.getItem(`s_${gid}_${id}`) || 0); },
  setSession(gid, id, v) { localStorage.setItem(`s_${gid}_${id}`, String(Math.max(0, v))); },
  show(gid, id, def) { const v = localStorage.getItem(`show_${gid}_${id}`); return v === null ? def : v === "1"; },
  setShow(gid, id, v) { localStorage.setItem(`show_${gid}_${id}`, v ? "1" : "0"); },
  get font() { return Number(localStorage.getItem("font") || 20); },
  set font(v) { localStorage.setItem("font", String(v)); },
};
const contribName = () => (store.anon ? "" : store.name);

// ------------------------------------------------------------- tema rengi
const PRESETS = [["Yeşil", "#1E724A"], ["Lacivert", "#2D2B74"], ["Turkuaz", "#0F7C80"], ["Bordo", "#8E2440"],
  ["Kahve", "#7A4E2D"], ["Mor", "#5B3A8C"], ["Gece", "#2B3A4A"]];
function mix(hex, to, t) {
  const a = hex.match(/\w\w/g).map(x => parseInt(x, 16)), b = to.match(/\w\w/g).map(x => parseInt(x, 16));
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
function applyTheme() {
  const c = store.color, r = document.documentElement.style;
  r.setProperty("--primary", c);
  r.setProperty("--dark", mix(c, "#000000", .28));
  r.setProperty("--soft", mix(c, "#FFFFFF", .9));
  r.setProperty("--dua-bg", mix(c, "#FFFFFF", .965));
  r.setProperty("--dua-line", mix(c, "#FFFFFF", .87));
  document.querySelector('meta[name="theme-color"]').content = c;
}
applyTheme();

// ------------------------------------------------------------- ikonlar
const I = {
  eye: '<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>',
  star: (() => { let p = ""; for (let i = 0; i < 16; i++) { const a = (-90 + i * 22.5) * Math.PI / 180, r = i % 2 ? 5.6 : 10.2; p += (i ? "L" : "M") + (12 + r * Math.cos(a)).toFixed(2) + "," + (12 + r * Math.sin(a)).toFixed(2); } return `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${p}ZM12 10.2a1.8 1.8 0 1 0 .01 0Z"/></svg>`; })(),
  add: '<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 1 0 15 5c0 .24.04.47.09.7L8.04 9.81A2.99 2.99 0 1 0 6 15c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.08z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M19 13H5v-2h14v2z"/></svg>',
  many: '<svg viewBox="0 0 24 24"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9h-4v4h-2v-4H9V9h4V5h2v4h4v2z"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>',
  image: '<svg viewBox="0 0 24 24"><path d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>',
  pdf: '<svg viewBox="0 0 24 24"><path d="M20 2H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14a2 2 0 0 0 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z"/></svg>',
  more: '<svg viewBox="0 0 24 24"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
  people: '<svg viewBox="0 0 24 24"><path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05A4.22 4.22 0 0 1 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
  exit: '<svg viewBox="0 0 24 24"><path d="M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>',
  shieldOff: '<svg viewBox="0 0 24 24"><path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"/></svg>',
  personRemove: '<svg viewBox="0 0 24 24"><path d="M14 8a4 4 0 1 0-8 0 4 4 0 0 0 8 0zm3 2v2h6v-2h-6zM2 18v2h16v-2c0-2.66-5.33-4-8-4s-8 1.34-8 4z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M15 16h4v2h-4zm0-8h7v2h-7zm0 4h6v2h-6zM3 18a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8H3v10zM14 5h-3l-1-1H6L5 5H2v2h12z"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path fill="#5FD38D" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>',
  report: '<svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z"/></svg>',
  tick: '<svg viewBox="0 0 24 24"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path fill="#F2B84B" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>',
};

// ------------------------------------------------------------- bildirim / alt sayfa
let snackTimer;
function toast(msg, warn = /hata|amadı|emedi|bulunamadı|gerekli/i.test(msg), ms = 3000) {
  const s = $("#snack");
  s.innerHTML = (warn ? I.warn : I.ok) + `<span>${esc(msg)}</span>`;
  s.hidden = false;
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => (s.hidden = true), ms);
}
/** Ekranın ortasında küçük, belirgin bildirim penceresi; ms sonra (ya da dokununca) kapanır. */
function popup(emoji, title, msg, ms = 6000) {
  document.querySelector(".popup-wrap")?.remove();
  const w = document.createElement("div");
  w.className = "popup-wrap";
  w.innerHTML = `<div class="popup"><div class="pe">${esc(emoji)}</div><b>${esc(title)}</b><p>${esc(msg)}</p></div>`;
  const close = () => { w.classList.add("out"); setTimeout(() => w.remove(), 250); };
  w.onclick = close;
  document.body.appendChild(w);
  setTimeout(close, ms);
}
function sheet(html) {
  const wrap = $("#sheet-wrap"), sh = $("#sheet");
  sh.innerHTML = `<div class="handle"></div>${html}`;
  wrap.hidden = false;
  wrap.onclick = e => { if (e.target === wrap) closeSheet(); };
  return sh;
}
function closeSheet() { $("#sheet-wrap").hidden = true; $("#sheet").innerHTML = ""; }

/** Onay sayfası: başlık, açıklama, Vazgeç + onay düğmesi (tehlikeliyse kırmızı). */
function confirmSheet({ title, msg, ok, danger = false, cancel = "Vazgeç", emoji = "", onOk }) {
  const sh = sheet(`${emoji ? `<div style="text-align:center;font-size:44px;margin-top:12px">${emoji}</div>` : ""}
    <h2>${esc(title)}</h2><p class="s">${esc(msg)}</p>
    <div class="btnrow"><button class="soft-btn" id="cx">${esc(cancel)}</button><button class="primary ${danger ? "danger" : ""}" id="cy">${esc(ok)}</button></div>`);
  $("#cx", sh).onclick = closeSheet;
  $("#cy", sh).onclick = () => { closeSheet(); onOk(); };
}

/** Şifre alanlarına göz düğmesi: dokununca şifre açık görünür, tekrar dokununca noktalara döner. */
function addEyes(root) {
  root.querySelectorAll('input[type="password"]').forEach(inp => {
    const w = document.createElement("div");
    w.className = "pw"; w.style.marginTop = inp.style.marginTop || "18px"; inp.style.marginTop = "0";
    inp.replaceWith(w); w.appendChild(inp);
    const b = document.createElement("button");
    b.type = "button"; b.className = "eye"; b.setAttribute("aria-label", "Şifreyi göster"); b.innerHTML = I.eye;
    b.onclick = () => {
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.innerHTML = show ? I.eyeOff : I.eye; b.setAttribute("aria-label", show ? "Şifreyi gizle" : "Şifreyi göster");
    };
    w.appendChild(b);
  });
}

/** Şifre değiştirme: Firebase yakın zamanda giriş ister, bu yüzden önce mevcut şifreyle yeniden doğrulanır. */
function changePassword() {
  const u = auth.currentUser; if (!u || !u.email) return;
  const sh = sheet(`<h2>Şifremi değiştir</h2><p class="s">Yeni şifre hemen geçerli olur. Diğer cihazlarda yeniden giriş yapmanız gerekebilir.</p>
    <input class="field" type="password" id="p0" placeholder="Mevcut şifre" autocomplete="current-password">
    <input class="field" type="password" id="p1" placeholder="Yeni şifre (en az 6 karakter)" autocomplete="new-password" style="margin-top:10px">
    <input class="field" type="password" id="p2" placeholder="Yeni şifre (tekrar)" autocomplete="new-password" style="margin-top:10px">
    <div class="err"></div><div class="btnrow"><button class="soft-btn" id="cx">Vazgeç</button><button class="primary" id="cy">Kaydet</button></div>`);
  addEyes(sh);
  const err = $(".err", sh); let busy = false;
  sh.querySelectorAll("input").forEach(i => (i.oninput = () => (err.textContent = "")));
  $("#cx", sh).onclick = closeSheet;
  $("#cy", sh).onclick = async () => {
    if (busy) return;
    const c = $("#p0", sh).value, a = $("#p1", sh).value, b = $("#p2", sh).value;
    const e = !c ? "Mevcut şifrenizi yazın" : a.length < 6 ? "Şifre en az 6 karakter olmalı" : a !== b ? "Yeni şifreler aynı değil" : a === c ? "Yeni şifre eskisiyle aynı" : "";
    if (e) { err.textContent = e; return; }
    busy = true; $("#cy", sh).disabled = true;
    try {
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, c));
      await updatePassword(u, a);
      closeSheet(); toast("Şifreniz değiştirildi");
    } catch (x) {
      const k = x.code || "";
      err.textContent = /wrong-password|invalid-credential|invalid-login/.test(k) ? "Mevcut şifre yanlış"
        : k.includes("too-many-requests") ? "Çok fazla deneme, biraz sonra tekrar deneyin"
        : k.includes("network") ? "İnternet bağlantısı yok" : k.includes("weak-password") ? "Bu şifre çok zayıf" : "Şifre değiştirilemedi";
    } finally { busy = false; const y = $("#cy", sh); if (y) y.disabled = false; }
  };
}

/** Kartlı seçenek menüsü (alttan açılır). items: {icon, title, desc, danger, run} */
function menuSheet(head, items) {
  const sh = sheet(head + items.map((it, i) => `<button class="opt ${it.danger ? "danger-opt" : ""}" data-i="${i}">
      <div class="badge sm">${it.icon}</div><div class="grow"><div class="t">${esc(it.title)}</div>${it.desc ? `<div class="d">${esc(it.desc)}</div>` : ""}</div></button>`).join(""));
  sh.querySelectorAll("[data-i]").forEach(b => (b.onclick = () => { closeSheet(); setTimeout(() => items[+b.dataset.i].run(), 60); }));
}

const initials = n => { const p = n.trim().split(/\s+/).filter(Boolean); return (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || "?")[0]).toLocaleUpperCase("tr"); };

/** Tek alanlı giriş sayfası. onOk hata metni dönerse gösterir, null dönerse kapanır. */
function inputSheet({ title, sub, placeholder, button, code = false, numeric = false, value = "", onOk }) {
  const sh = sheet(`<h2>${esc(title)}</h2><p class="s">${esc(sub)}</p>
    <input class="field ${code ? "code" : ""}" ${code ? 'inputmode="numeric" maxlength="6"' : numeric ? 'inputmode="numeric" type="number" min="1"' : ""} placeholder="${esc(placeholder)}" value="${esc(value)}">
    <div class="err"></div><button class="primary">${esc(button)}</button>`);
  const inp = $("input", sh), err = $(".err", sh);
  const go = async () => { const r = await onOk(inp.value.trim()); if (r) err.textContent = r; else closeSheet(); };
  $(".primary", sh).onclick = go;
  inp.onkeydown = e => { if (e.key === "Enter") go(); };
  inp.oninput = () => (err.textContent = "");
  setTimeout(() => inp.focus(), 250);
}

// ------------------------------------------------------------- canlı dinleyiciler
let subs = [];
function listen(path, cb, q) {
  const r = q || ref(db, path);
  const unsub = onValue(r, s => cb(s), e => { console.warn(path, e); cb(null, e); });
  subs.push(unsub);
}
function clearSubs() { subs.forEach(u => u()); subs = []; leavePresence?.(); leavePresence = null; }
let leavePresence = null;

// ------------------------------------------------------------- üst çubuk
const syncBarHeight = () => document.documentElement.style.setProperty("--bar-h", $("#bar").offsetHeight + "px");
window.addEventListener("resize", syncBarHeight);
const BACK_ICON = '<svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
function setBar(title, { back = null, actions = "", menu = null } = {}) {
  $("#bar").hidden = false;
  $("#bar").classList.toggle("centered", !!menu);
  requestAnimationFrame(syncBarHeight);
  $("#title").textContent = title;
  const b = $("#back");
  b.hidden = !back && !menu;
  b.innerHTML = menu ? I.menu : BACK_ICON;
  b.setAttribute("aria-label", menu ? "Menü" : "Geri");
  b.onclick = menu ? () => openNav(menu) : back;
  $("#actions").innerHTML = actions;
}

/** ☰ menü: soldan açılan panel (Gruplarım, Yazı Takibi, Okuma Takibi, Ayarlar). */
function openNav(current) {
  closeNav();
  const items = [["groups", I.people, "Gruplarım", "#/"], ["yazi", I.pen, "Yazı Takibi", "#/yazi"], ["okuma", I.book, "Okuma Takibi", "#/okuma"], ["settings", I.gear, "Ayarlar", "#/settings"]];
  const el = document.createElement("div");
  el.id = "nav";
  el.innerHTML = `<div class="nav-panel"><div class="nav-head"><img src="icons/hayrat_logo.png" alt="">
      <div class="nav-name">${esc(store.name || "Hayrat Dua")}</div><div class="nav-user">${username() ? "@" + esc(username()) : ""}</div></div>
    <div class="nav-items">${items.map(([k, ic, t]) => `<button class="nav-item ${k === current ? "on" : ""}" data-k="${k}">${ic}<span>${t}</span></button>`).join("")}</div>
    <div class="nav-ver">Hayrat Dua · web sürümü 1.1</div></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("open"));
  el.onclick = e => { if (e.target === el) closeNav(); };
  el.querySelectorAll(".nav-item").forEach(b => (b.onclick = () => {
    const it = items.find(x => x[0] === b.dataset.k);
    closeNav();
    if (b.dataset.k !== current) go(it[3]);
  }));
}
function closeNav() { const n = document.getElementById("nav"); if (n) n.remove(); }

// ------------------------------------------------------------- yönlendirme
function go(hash) { location.hash = hash; }
window.addEventListener("hashchange", route);
function route() {
  clearSubs();
  closeSheet();
  closeNav();
  document.body.classList.remove("has-selbar");
  const user = auth.currentUser;
  if (!user || user.isAnonymous) return loginPage();
  if (!store.name) {   // başka cihazda giriş: adı profilden al
    get(ref(db, `users/${uid}/name`)).then(s => { store.name = s.val() || username(); route(); }).catch(() => { store.name = username(); route(); });
    return;
  }
  const p = location.hash.replace(/^#\/?/, "").split("/");
  document.body.classList.toggle("counter-page", p[0] === "g" && p[2] === "d");
  if (p[0] === "g" && p[1] && p[2] === "d" && p[3]) return counterPage(p[1], p[3]);
  if (p[0] === "g" && p[1] && p[2] === "h" && p[3]) return hatimPage(p[1], p[3]);
  if (p[0] === "g" && p[1] && p[2] === "hafta") return weeklyPage(p[1]);
  if (p[0] === "g" && p[1]) return duasPage(p[1]);
  if (p[0] === "settings") return settingsPage();
  if (p[0] === "yazi") return yaziPage();
  if (p[0] === "okuma") return okumaPage();
  return groupsPage();
}

// ------------------------------------------------------------- ad sorma
function askName(first) {
  setBar("Hayrat Dua");
  view.innerHTML = "";
  inputSheet({
    title: first ? "Hoş geldiniz" : "Adınızı değiştirin",
    sub: "Katkılar listesinde görünecek adınızı yazın.",
    placeholder: "Adınız", button: "Devam", value: store.name,
    onOk: v => {
      if (!v) return "Ad boş olamaz";
      store.name = v; renameEverywhere();
      setTimeout(route, 50); return null;
    },
  });
  if (first) $("#sheet-wrap").onclick = null;
}

async function renameEverywhere() {
  if (!uid) return;
  set(ref(db, `users/${uid}/name`), store.name).catch(() => {});
  const gs = await get(ref(db, `users/${uid}/groups`)).catch(() => null);
  if (!gs || !gs.exists()) return;
  for (const gid of Object.keys(gs.val())) {
    set(ref(db, `groups/${gid}/members/${uid}`), store.name).catch(() => {});
    get(ref(db, `g/${gid}/contrib`)).then(cs => {
      const upd = {};
      cs.forEach(d => { if (d.hasChild(uid)) upd[`g/${gid}/contrib/${d.key}/${uid}/name`] = contribName(); });
      if (Object.keys(upd).length) update(ref(db), upd);
    }).catch(() => {});
    // hatimlerde aldığı cüz / parçalardaki ad da güncellensin
    get(ref(db, `g/${gid}/hatim`)).then(hs => {
      const upd = {};
      hs.forEach(h => { h.child("parts").forEach(p => { if (p.child("uid").val() === uid) upd[`g/${gid}/hatim/${h.key}/parts/${p.key}/name`] = store.name; }); });
      if (Object.keys(upd).length) update(ref(db), upd);
    }).catch(() => {});
  }
}

// ============================================================= GRUPLARIM
function groupsPage() {
  setBar("Hayrat Dua", { menu: "groups" });
  const groups = {};
  const draw = () => {
    const list = Object.values(groups).sort((a, b) => a.name.localeCompare(b.name, "tr"));
    view.innerHTML = `${greetCard()}
      <div class="section">${list.length ? "GRUPLARIM · " + list.length : ""}</div>
      ${list.map(g => `<div class="card tap row" data-g="${g.id}">
          <div class="badge">${I.star}</div>
          <div class="grow"><div class="name">${esc(g.name)}</div>
            <div class="sub">👥 ${g.members} üye &nbsp;<span class="pill">Kod ${esc(g.code)}</span></div></div>${I.chev}</div>`).join("")}
      ${list.length ? "" : `<div class="empty">Henüz bir grubunuz yok.<br>Sağ alttaki “Grup ekle” ile yeni grup kurun<br>ya da davet koduyla katılın.</div>`}
      <button class="fab" id="fab">${I.add}Grup ekle</button>`;
    view.querySelectorAll("[data-g]").forEach(el => (el.onclick = () => go(`#/g/${el.dataset.g}`)));
    $("#fab").onclick = addGroupSheet;
  };
  draw();
  const groupUnsubs = {};
  listen(`creators/${uid}`, s => { canCreate = s?.val() === true; });
  listen(`users/${uid}/groups`, s => {
    const ids = s && s.exists() ? Object.keys(s.val()) : [];
    for (const gid of Object.keys(groupUnsubs)) if (!ids.includes(gid)) { groupUnsubs[gid](); delete groupUnsubs[gid]; delete groups[gid]; }
    for (const gid of ids) if (!groupUnsubs[gid]) {
      groupUnsubs[gid] = onValue(ref(db, `groups/${gid}`), gs => {
        if (!gs.exists()) { delete groups[gid]; remove(ref(db, `users/${uid}/groups/${gid}`)).catch(() => {}); draw(); return; }
        groups[gid] = { id: gid, name: gs.child("info/name").val() || "Grup", code: gs.child("info/code").val() || "", members: gs.child("members").size };
        draw();
      }, () => { delete groups[gid]; remove(ref(db, `users/${uid}/groups/${gid}`)).catch(() => {}); draw(); });
      subs.push(() => groupUnsubs[gid]?.());
    }
    draw();
  });
}

function greetCard() {
  // Simetrik süsleme: pastel zemin + Selçuklu yıldızı filigranı, yazı ortada, iki yanda altın yıldızlar
  const W = 360, H = 150, cx = 180, cy = 75, G = "#C9A35A";
  const sq = (x, y, R, rot) => { let p = ""; for (let i = 0; i < 4; i++) { const a = (rot + 45 + i * 90) * Math.PI / 180; p += (i ? "L" : "M") + (x + R * Math.cos(a)).toFixed(1) + "," + (y + R * Math.sin(a)).toFixed(1); } return p + "Z"; };
  const sel = (x, y, R) => sq(x, y, R, 0) + sq(x, y, R, 45);
  const star = (x, y, R, r) => { let p = ""; for (let i = 0; i < 16; i++) { const a = (-90 + i * 22.5) * Math.PI / 180, rr = i % 2 ? r : R; p += (i ? "L" : "M") + (x + rr * Math.cos(a)).toFixed(1) + "," + (y + rr * Math.sin(a)).toFixed(1); } return p + "Z"; };
  let pat = "";
  const st = 34;
  for (let j = -2; j <= 2; j++) for (let i = -7; i <= 7; i++) pat += sel(cx + i * st + (j % 2 ? st / 2 : 0), cy + j * st * .86, st * .4);
  const hw = W * .35, sr = H * .14;
  const gs = x => `<path d="${sq(x, cy, sr, 0)}${sq(x, cy, sr, 45)}" fill="var(--soft)"/><path d="${sel(x, cy, sr)}" fill="none" stroke="${G}" stroke-width="1.5" stroke-opacity=".86"/>
    <path d="${sel(x, cy, sr * .52)}" fill="none" stroke="${G}" stroke-opacity=".55"/><circle cx="${x}" cy="${cy}" r="${sr * .13}" fill="${G}"/>`;
  return `<div class="greet"><svg class="orn" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--soft)"/><stop offset=".3" stop-color="#FBF4E6"/><stop offset=".5" stop-color="#F6E4E6"/><stop offset=".7" stop-color="#FBF4E6"/><stop offset="1" stop-color="var(--soft)"/></linearGradient>
      <radialGradient id="gl"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <clipPath id="gc"><rect width="${W}" height="${H}" rx="26"/></clipPath></defs>
    <g clip-path="url(#gc)"><rect width="${W}" height="${H}" fill="url(#gg)"/><ellipse cx="${cx}" cy="${cy}" rx="170" ry="110" fill="url(#gl)"/>
      <path d="${pat}" fill="none" stroke="var(--primary)" stroke-opacity=".09" stroke-width="1"/></g>
    <rect x="7" y="7" width="${W - 14}" height="${H - 14}" rx="20" fill="none" stroke="${G}" stroke-opacity=".66" stroke-width="1.4"/>
    <rect x="11" y="11" width="${W - 22}" height="${H - 22}" rx="16" fill="none" stroke="var(--primary)" stroke-opacity=".18"/>
    ${gs(cx - hw - sr * .55)}${gs(cx + hw + sr * .55)}
    <path d="${star(22, 22, 6, 3)}${star(W - 22, 22, 6, 3)}${star(22, H - 22, 6, 3)}${star(W - 22, H - 22, 6, 3)}" fill="${G}" fill-opacity=".66"/>
  </svg><div class="selam" role="img" aria-label="Esselâmu aleyküm"></div></div>`;
}

let canCreate = false;
function addGroupSheet() {
  const sh = sheet(`<h2>Grup ekle</h2><p class="s">Bir gruba katılın ya da yenisini kurun.</p>
    <button class="opt" id="o1"><div class="badge">${I.share}</div><div class="grow"><div class="t">Davet koduyla katıl</div><div class="d">Arkadaşınızdan aldığınız 6 haneli kodu girin.</div></div>${I.chev}</button>
    <button class="opt" id="o2"><div class="badge">${I.add}</div><div class="grow"><div class="t">Yeni grup kur</div><div class="d">Kendi grubunuzu kurun, davet kodunu paylaşın.</div></div>${I.chev}</button>`);
  $("#o1", sh).onclick = () => inputSheet({
    title: "Davet koduyla katıl", sub: "Arkadaşınızdan aldığınız 6 haneli kodu girin.", placeholder: "••••••",
    button: "Gruba katıl", code: true, onOk: c => (c.length !== 6 ? "Kod 6 haneli olmalı" : join(c)),
  });
  if (!canCreate) {
    $("#o2", sh).style.opacity = .45;
    $("#o2", sh).onclick = () => toast("Grup kurma yetkiniz yok. Yetki için yöneticiye başvurun", true);
    return;
  }
  $("#o2", sh).onclick = () => inputSheet({
    title: "Yeni grup kur", sub: "Grubu kurduktan sonra davet kodunu arkadaşlarınızla paylaşın.",
    placeholder: "Grup adı (örn. Perşembe Halkası)", button: "Grubu kur",
    onOk: n => (n ? (createGroup(n), null) : "Grup adı gerekli"),
  });
}

async function join(code) {
  try {
    const s = await get(ref(db, `codes/${code}`));
    const gid = s.val();
    if (!gid) return "Bu kodla bir grup bulunamadı";
    await update(ref(db), { [`groups/${gid}/members/${uid}`]: store.name, [`users/${uid}/groups/${gid}`]: true });
    toast("Gruba katıldınız");
    setTimeout(() => go(`#/g/${gid}`), 50);
    return null;
  } catch (e) { return "Katılınamadı: " + e.message; }
}

async function createGroup(name, attempt = 0) {
  if (attempt > 5) return toast("Kod üretilemedi, tekrar deneyin", true);
  const gid = push(ref(db, "groups")).key;
  const code = String(100000 + Math.floor(Math.random() * 900000));
  try {
    const t = await runTransaction(ref(db, `codes/${code}`), cur => (cur === null ? gid : undefined));
    if (!t.committed) return createGroup(name, attempt + 1);
  } catch { return createGroup(name, attempt + 1); }
  try {
    await update(ref(db), {
      [`groups/${gid}/info`]: { name, code, createdBy: uid, createdAt: serverTimestamp() },
      [`groups/${gid}/members/${uid}`]: store.name,
      [`users/${uid}/groups/${gid}`]: true,
    });
    const sh = sheet(`<h2 style="text-align:center">Grup kuruldu</h2><p class="s" style="text-align:center">“${esc(name)}” grubunun davet kodu</p>
      <div class="codebox">${code}</div><p class="s" style="text-align:center;margin-top:8px">Arkadaşlarınız “Grup ekle → Davet koduyla katıl” diyerek bu kodu girsin.</p>
      <div class="btnrow"><button class="outline" id="cp">Kopyala</button><button class="primary" id="sh">Paylaş</button></div>`);
    $("#cp", sh).onclick = () => navigator.clipboard?.writeText(code).then(() => toast("Davet kodu kopyalandı"));
    $("#sh", sh).onclick = () => shareInvite(name, code);
  } catch (e) { toast("Grup kurulamadı: " + e.message, true); }
}

function shareInvite(groupName, code) {
  const text = `"${groupName}" dua grubumuza katıl 🤲\n\nHayrat Dua uygulamasında "Grup ekle → Davet koduyla katıl" de ve şu kodu gir:\n\n${code}\n\niPhone ya da tarayıcıdan katılmak için:\n${location.origin + location.pathname}?kod=${code}`;
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => toast("Davet metni kopyalandı"));
}

// ============================================================= DUA LİSTESİ
function duasPage(gid) {
  store.lastGroup = gid;
  setBar("Grup", { back: () => { store.lastGroup = null; go("#/"); }, actions: `<button class="icon-btn" id="sh" aria-label="Davet">${I.share}</button><button class="icon-btn" id="wk" aria-label="Haftalık rapor" title="Haftalık rapor" hidden>${I.report}</button><button class="icon-btn" id="mm" aria-label="Menü">${I.more}</button>` });
  let info = {}, members = 0, duas = [], hatims = [], online = {}, memberList = [], owner = "", admins = new Set(), globalOwner = false;
  // grup içi sıra: g/{gid}/order/{id} = sıra no; kurucu ve yöneticiler "Sıralamayı düzenle" ile değiştirir
  let order = {}, sorting = false, dragging = false;
  get(ref(db, `owners/${uid}`)).then(s => { globalOwner = s.exists(); draw(); }).catch(() => {});
  const isAdmin = u => u === owner || admins.has(u);
  // dua / zikir / hatim ekleme: sadece kurucu, grup yöneticileri ve baş yönetici
  const canAdd = () => isAdmin(uid) || globalOwner;
  const draw = () => {
    if (dragging) return;   // sürüklerken yeniden çizme
    const total = duas.reduce((a, d) => a + d.rounds * d.target + d.count, 0);
    const on = Object.values(online).reduce((a, b) => a + b, 0);
    view.innerHTML = `<div class="hero motif">
        <div class="label">GRUBUN TOPLAM OKUMASI</div><div class="big">${fmt(total)}</div>
        <div class="glass"><div><b>${duas.length}</b><span>DUA</span></div><div><b>${members}</b><span>ÜYE</span></div><div><b>${on}</b><span>OKUYOR</span></div></div>
        <div class="invite"><div class="grow">${info.code ? "Davet kodu&nbsp; " + esc(info.code) : ""}</div><button class="btn-white" id="inv">Davet et</button></div>
      </div>
      ${sorting ? `<div class="sortbar"><span>Kartları sağdaki ${DRAG} tutamağından sürükleyip bırakın.</span><button class="primary" id="sdone">Bitti</button></div>`
        : `<div style="height:12px"></div>`}
      <div id="glist">${entries().map(e => { const html = e.h ? hatimCard(e.h) : duaCard(e.d); return sorting ? html.replace(I.chev, `<span class="drag" aria-label="Sürükle">${DRAG}</span>`).replace("card tap row", "card row sorting") : html; }).join("")}</div>
      ${duas.length || hatims.length ? "" : `<div class="empty">Bu grupta henüz dua ya da hatim yok.<br>${canAdd() ? "Sağ alttaki “Ekle” ile ilk duayı ya da hatmi ekleyin." : "Grup yöneticileri ekledikçe burada görünecek."}</div>`}
      ${canAdd() && !sorting ? `<button class="fab" id="fab">${I.add}Ekle</button>` : ""}`;
    if (sorting) { $("#sdone").onclick = () => { sorting = false; draw(); }; bindDrag(); }
    else {
      view.querySelectorAll("[data-d]").forEach(el => (el.onclick = () => go(`#/g/${gid}/d/${el.dataset.d}`)));
      view.querySelectorAll("[data-h]").forEach(el => (el.onclick = () => go(`#/g/${gid}/h/${el.dataset.h}`)));
    }
    $("#inv").onclick = () => shareInvite(info.name, info.code);
    $("#wk").hidden = !(hatims.length || duas.length);
    if ($("#fab")) $("#fab").onclick = () => addChooser(gid);
  };
  const rank = id => (order[id] ?? Infinity);
  const entries = () => [...duas.map(d => ({ d, id: d.id, at: d.createdAt })), ...hatims.map(h => ({ h, id: h.id, at: h.createdAt }))]
    .sort((a, b) => rank(a.id) - rank(b.id) || a.at - b.at);
  const DRAG = '<svg viewBox="0 0 24 24"><path d="M4 5h16v2H4zm0 4h16v2H4zm0 4h16v2H4zm0 4h16v2H4z"/></svg>';
  /** Sıralama modunda tutamaktan sürükle-bırak; bırakınca sıra herkes için kaydedilir. */
  function bindDrag() {
    const list = $("#glist");
    list.querySelectorAll(".drag").forEach(hd => {
      hd.onpointerdown = e => {
        e.preventDefault();
        const card = hd.closest(".dua-row"), before = card.previousElementSibling;
        dragging = true; card.classList.add("dragging");
        let startY = e.clientY;
        const sy0 = window.scrollY;
        // kart parmağı izler; komşu kartlar yer değiştirirken kayarak yerine gider (Android'deki gibi)
        const slide = el => {
          const r0 = el.getBoundingClientRect().top;
          return () => {
            const d = r0 - el.getBoundingClientRect().top;
            if (d) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 180, easing: "ease-out" });
          };
        };
        // olaylar pencereden dinlenir: kart DOM'da yer değiştirince tutamak pointer capture'ı kaybediyor
        const move = ev => {
          const dy = ev.clientY - startY + (window.scrollY - sy0);   // sayfa kayarsa kart parmakta kalsın
          card.style.transform = `translateY(${dy}px) scale(1.03)`;
          const sib = dy > 0 ? card.nextElementSibling : card.previousElementSibling;
          if (sib) {
            const r = sib.getBoundingClientRect(), c = card.getBoundingClientRect();
            const cross = dy > 0 ? c.bottom > r.top + r.height / 2 : c.top < r.bottom - r.height / 2;
            if (cross) {
              const done = slide(sib), top0 = card.offsetTop;
              list.insertBefore(card, dy > 0 ? sib.nextSibling : sib);
              startY += card.offsetTop - top0;   // kart yeni yerinde parmağın altında kalsın
              card.style.transform = `translateY(${ev.clientY - startY + (window.scrollY - sy0)}px) scale(1.03)`;
              done();
            }
          }
          // kenara yaklaşınca sayfayı kaydır
          if (ev.clientY < 90) window.scrollBy(0, -12); else if (ev.clientY > innerHeight - 90) window.scrollBy(0, 12);
        };
        const up = () => {
          window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
          const dy = parseFloat((card.style.transform.match(/translateY\((-?[\d.]+)px/) || [])[1] || 0);
          card.style.transform = "";
          card.animate([{ transform: `translateY(${dy}px) scale(1.03)` }, { transform: "none" }], { duration: 160, easing: "ease-out" });
          card.classList.remove("dragging"); dragging = false;
          if (card.previousElementSibling === before) return;   // yer değişmediyse kaydetme
          const m = {};
          [...list.children].forEach((el, i) => { const id = el.dataset.d || el.dataset.h; if (id) m[id] = i; });
          set(ref(db, `g/${gid}/order`), m).catch(err => { toast("Sıra kaydedilemedi: " + err.message, true); draw(); });
        };
        window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
      };
    });
  }
  const sectionLabel = () => {
    const n = duas.length + hatims.length;
    if (!n) return "";
    return (duas.length && hatims.length ? "DUALAR VE HATİMLER" : hatims.length ? "HATİMLER" : "DUALAR") + " · " + n;
  };
  $("#sh").onclick = () => shareInvite(info.name, info.code);
  $("#wk").onclick = () => go(`#/g/${gid}/hafta`);
  $("#mm").onclick = () => {
    const items = [{ icon: I.people, title: "Üyeler ve yöneticiler", desc: `${memberList.length} kişi`, run: showMembers }];
    if (canAdd() && duas.length + hatims.length > 1)
      items.push({ icon: I.refresh, title: "Sıralamayı düzenle", desc: "Dua ve hatimleri sürükleyerek sıralayın", run: () => { sorting = true; draw(); } });
    if (isAdmin(uid)) items.push({ icon: I.edit, title: "Grup adını değiştir", desc: "Yeni ad bütün üyelerde görünür", run: renameGroup });
    items.push({ icon: I.exit, title: "Gruptan çık", desc: "Grup listenizden kalkar", danger: true, run: leaveGroup });
    if (uid === owner || globalOwner) items.push({ icon: I.trash, title: "Grubu sil", desc: "Herkes için kalıcı olarak silinir", danger: true, run: deleteGroup });
    menuSheet(`<h2>${esc(info.name)}</h2><p class="s">Davet kodu ${esc(info.code)}</p>`, items);
  };

  function renameGroup() {
    inputSheet({ title: "Grup adını değiştir", sub: "Yeni ad bütün üyelerde görünür.", placeholder: "Grup adı", button: "Kaydet", value: info.name,
      onOk: n => { if (!n) return "Grup adı gerekli"; set(ref(db, `groups/${gid}/info/name`), n).then(() => toast("Grup adı değiştirildi")).catch(e => toast("Değiştirilemedi: " + e.message, true)); return null; } });
  }
  /** Grubu tamamen siler (kurucu ya da baş yönetici). Yanlışlıkla silinmesin diye adını yazmak gerekir. */
  function deleteGroup() {
    const total = duas.reduce((a, d) => a + d.rounds * d.target + d.count, 0);
    const sh = sheet(`<h2>"${esc(info.name)}" silinsin mi?</h2>
      <p class="s">Grup herkes için kalıcı olarak silinir: dualar, sayaçlar, okuyanlar, geçmiş ve davet kodu. Bu işlem geri alınamaz.</p>
      <div class="glass soft" style="margin-top:14px"><div><b>${duas.length}</b><span>DUA</span></div><div><b>${memberList.length}</b><span>ÜYE</span></div><div><b>${fmt(total)}</b><span>OKUMA</span></div></div>
      <p class="s" style="margin-top:14px;color:var(--text)">Onaylamak için grubun adını aynen yazın: <b>${esc(info.name)}</b></p>
      <input class="field" id="dn" placeholder="Grubun adı" autocomplete="off">
      <div class="btnrow"><button class="soft-btn" id="dx">Vazgeç</button><button class="primary danger" id="dy" disabled>Kalıcı olarak sil</button></div>`);
    const norm = x => x.trim().toLocaleLowerCase("tr");
    $("#dn", sh).oninput = e => ($("#dy", sh).disabled = norm(e.target.value) !== norm(info.name));
    $("#dx", sh).onclick = closeSheet;
    $("#dy", sh).onclick = async () => {
      closeSheet(); clearSubs();
      const u = { [`g/${gid}`]: null, [`groups/${gid}`]: null, [`users/${uid}/groups/${gid}`]: null };
      if (info.code) u[`codes/${info.code}`] = null;
      try { await update(ref(db), u); toast(`"${info.name}" silindi`); }
      catch (e) { toast("Silinemedi: " + e.message, true); }
      store.lastGroup = null; go("#/");
    };
  }

  function leaveGroup() {
    // Grupta başka kimse yoksa: çıkarken grup da silinsin (sahipsiz grup kalmasın)
    if (!memberList.some(m => m.uid !== uid)) {
      return confirmSheet({ title: "Grupta başka kimse kalmadı",
        msg: `"${info.name}" grubunun son üyesisiniz. Çıkarsanız grup; duaları, sayaçları, geçmişi ve davet koduyla birlikte kalıcı olarak silinir.`,
        ok: "Grubu sil ve çık", danger: true, onOk: async () => {
          clearSubs();
          try {
            await update(ref(db), { [`g/${gid}`]: null, [`users/${uid}/groups/${gid}`]: null });
            await remove(ref(db, `groups/${gid}/members/${uid}`));
            const u = { [`groups/${gid}`]: null };
            if (info.code) u[`codes/${info.code}`] = null;
            await update(ref(db), u);
            toast(`"${info.name}" silindi`);
          } catch (e) { toast("Gruptan çıkıldı, ancak grup silinemedi: " + e.message, true); }
          store.lastGroup = null; go("#/");
        } });
    }
    confirmSheet({ title: "Gruptan çıkılsın mı?", msg: `"${info.name}" grubu listenizden kalkar. Tekrar katılmak için davet kodu gerekir. Okumalarınız grupta kalır.`,
      ok: "Gruptan çık", danger: true, onOk: async () => {
        clearSubs();
        await update(ref(db), { [`groups/${gid}/members/${uid}`]: null, [`users/${uid}/groups/${gid}`]: null }).catch(e => toast("Çıkılamadı: " + e.message, true));
        store.lastGroup = null; go("#/");
      } });
  }

  const avatar = (u, name, big = false) => {
    const c = u === owner ? "var(--gold)" : "var(--primary)";
    return `<div class="av ${big ? "big" : ""}" style="color:${c};background:color-mix(in srgb, ${c} 14%, transparent)">${esc(initials(name))}</div>`;
  };
  function showMembers() {
    const sorted = [...memberList].sort((a, b) => (b.uid === owner) - (a.uid === owner) || isAdmin(b.uid) - isAdmin(a.uid) || (b.uid === uid) - (a.uid === uid) || a.name.localeCompare(b.name, "tr"));
    const nAdm = memberList.filter(m => isAdmin(m.uid) && m.uid !== owner).length;
    const can = m => isAdmin(uid) && m.uid !== uid && m.uid !== owner && (uid === owner || !isAdmin(m.uid));
    const sh = sheet(`<div class="row" style="margin-top:16px"><h2 class="grow" style="margin:0">Üyeler</h2><span class="cnt">${memberList.length} kişi</span></div>
      <p class="s" style="margin-top:4px">${isAdmin(uid) ? "Bir üyenin yanındaki ⋮ simgesine dokunarak yönetici yapabilir ya da gruptan çıkarabilirsiniz." : "Grubu kuran kişi ve yöneticiler duaları düzenleyebilir, sayacı düzeltebilir."}</p>
      <div class="glass soft"><div><b>1</b><span>KURUCU</span></div><div><b>${nAdm}</b><span>YÖNETİCİ</span></div><div><b>${Math.max(0, memberList.length - nAdm - 1)}</b><span>ÜYE</span></div></div>
      <div class="mlist">${sorted.map((m, i) => `<div class="mrow ${can(m) ? "tap" : ""}" data-m="${i}">${avatar(m.uid, m.name)}
        <div class="grow"><div class="name" style="font-size:16px">${esc(m.name)}</div><div class="chips" style="margin-top:4px">
        ${m.uid === owner ? chip("Kurucu", "var(--gold)") : isAdmin(m.uid) ? chip("Yönetici", "var(--primary)") : ""}${m.uid === uid ? chip("Siz", "var(--muted)") : ""}</div></div>
        ${can(m) ? `<span class="more">${I.more}</span>` : ""}</div>`).join("")}</div>`);
    sh.querySelectorAll(".mrow.tap").forEach(el => (el.onclick = () => { const m = sorted[+el.dataset.m]; closeSheet(); setTimeout(() => memberActions(m), 60); }));
  }
  function memberActions(m) {
    const items = [];
    if (uid === owner) items.push(isAdmin(m.uid)
      ? { icon: I.shieldOff, title: "Yöneticilikten al", desc: "Artık duaları düzenleyemez, üye çıkaramaz.", run: () => remove(ref(db, `groups/${gid}/admins/${m.uid}`)).then(() => toast(`${m.name} artık yönetici değil`)) }
      : { icon: I.shield, title: "Yönetici yap", desc: "Duaları düzenleyebilir, sayacı düzeltebilir, üye çıkarabilir.", run: () => set(ref(db, `groups/${gid}/admins/${m.uid}`), true).then(() => toast(`${m.name} artık grup yöneticisi`)) });
    items.push({ icon: I.personRemove, title: "Gruptan çıkar", desc: "Grubu artık göremez. Okumaları sayaçta kalır.", danger: true,
      run: () => confirmSheet({ title: `${m.name} çıkarılsın mı?`, msg: "Davet koduyla tekrar katılabilir.", ok: "Çıkar", danger: true, onOk: () => {
        const u = { [`groups/${gid}/members/${m.uid}`]: null };
        if (uid === owner) u[`groups/${gid}/admins/${m.uid}`] = null;
        update(ref(db), u).then(() => toast(`${m.name} gruptan çıkarıldı`)).catch(e => toast("Çıkarılamadı: " + e.message, true));
      } }) });
    menuSheet(`<div class="row" style="margin-top:16px">${avatar(m.uid, m.name, true)}<div class="grow"><h2 style="margin:0">${esc(m.name)}</h2><p class="s">${isAdmin(m.uid) ? "Grup yöneticisi" : "Grup üyesi"}</p></div></div>`, items);
  }

  listen(`groups/${gid}`, (s, err) => {
    if (err || !s) { store.lastGroup = null; toast("Bu gruba erişilemiyor", true); go("#/"); return; }
    info = { name: s.child("info/name").val() || "Grup", code: s.child("info/code").val() || "" };
    members = s.child("members").size;
    owner = s.child("info/createdBy").val() || "";
    admins = new Set(Object.keys(s.child("admins").val() || {}));
    memberList = []; s.child("members").forEach(m => { memberList.push({ uid: m.key, name: m.val() || "?" }); });
    $("#title").textContent = info.name;
    draw();
  });
  listen(null, s => { duas = []; s?.forEach(c => { duas.push(toDua(c)); }); draw(); }, query(ref(db, `g/${gid}/duas`), orderByChild("createdAt")));
  listen(`g/${gid}/hatim`, s => { hatims = []; s?.forEach(c => { hatims.push(toHatim(c)); }); draw(); });
  listen(`g/${gid}/presence`, s => { online = {}; s?.forEach(c => { online[c.key] = c.size; }); draw(); });
  listen(`g/${gid}/order`, s => { order = (s && s.val()) || {}; draw(); });
}

function toDua(s) {
  const v = s.val() || {};
  return { id: s.key, name: v.name || "Dua", text: v.text || "", target: v.target || 0, count: v.count || 0, rounds: v.rounds || 0,
    intent: v.intent || "", deadline: v.deadline || 0, createdAt: v.createdAt || 0, hasImage: !!v.hasImage, showText: v.showText !== false, createdBy: v.createdBy || "" };
}
const reached = d => d.target > 0 && d.count >= d.target;
function daysLeft(d) { if (!d.deadline) return null; const now = Date.now(); if (now > d.deadline) return -1; return Math.floor((d.deadline - now) / 864e5) + 1; }

function miniRing(frac, done) {
  const r = 26, c = 2 * Math.PI * r, col = done ? "var(--gold)" : "var(--primary)";
  return `<svg class="mini" viewBox="0 0 60 60"><circle cx="30" cy="30" r="${r}" fill="none" stroke="${done ? "#F3E6CC" : "var(--soft)"}" stroke-width="5"/>
    <circle cx="30" cy="30" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - (done ? 1 : frac))}" transform="rotate(-90 30 30)"/>
    <text x="30" y="34.5" text-anchor="middle" fill="${col}" style="font-size:${done ? 20 : 12.5}px">${done ? "✓" : "%" + Math.floor(frac * 100)}</text></svg>`;
}
function chip(text, color) { return `<span class="chip" style="color:${color};background:color-mix(in srgb, ${color} 11%, transparent)">${esc(text)}</span>`; }

function duaCard(d) {
  const frac = d.target ? Math.min(1, d.count / d.target) : 0, done = reached(d);
  return `<div class="card tap row dua-row" style="${TYPE_STYLE.dua}" data-d="${d.id}">${miniRing(frac, done)}
    <div class="grow"><div class="name">${esc(d.name)}</div><div class="sub">${fmt(d.count)} / ${fmt(d.target)}</div></div>${I.chev}</div>`;
}

/**
 * Dua görselini Android ile aynı biçime getirir: en fazla 1080 px genişlik, beyaz zemin, JPEG,
 * ~450 KB'ı aşmayacak kalite. Döner: base64 (önek olmadan) ya da null.
 */
function encodeImage(file) {
  return new Promise(res => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const w = Math.min(1080, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.drawImage(im, 0, 0, w, h);
      let q = 0.85, b64;
      do { b64 = cv.toDataURL("image/jpeg", q).split(",")[1]; q -= 0.1; } while (b64.length * 3 / 4 > 450000 && q >= 0.45);
      res(b64);
    };
    im.onerror = () => { URL.revokeObjectURL(url); res(null); };
    im.src = url;
  });
}

/** Dua ekleme / düzenleme formu (Android ile aynı alanlar). d verilirse düzenleme. */
function duaForm(gid, d = null) {
  const ymd = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const sh = sheet(`<h2>${d ? "Duayı düzenle" : "Yeni dua"}</h2>
    <input class="field" id="n" placeholder="Dua adı (örn. Salâten Nâriye)" value="${esc(d?.name || "")}">
    <input class="field" id="t" inputmode="numeric" placeholder="Hedef sayı" value="${d ? d.target : 1000}">
    <input class="field" id="i" placeholder="Niyet (isteğe bağlı)" value="${esc(d?.intent || "")}">
    <label class="flabel">Son tarih (isteğe bağlı)</label>
    <div class="row" style="gap:10px"><input class="field grow" id="dl" type="date" min="${ymd(Date.now())}" value="${d?.deadline ? ymd(d.deadline) : ""}" style="margin-top:0">
      <button class="soft-btn" id="dlx" type="button" style="flex:0 0 auto;padding:0 16px;height:52px">Kaldır</button></div>
    <textarea class="field" id="tx" rows="3" placeholder="Dua metni (isteğe bağlı, yazı olarak)">${esc(d?.text || "")}</textarea>
    <input type="file" id="imf" accept="image/*" hidden>
    <div class="row" style="gap:10px;margin-top:18px"><button class="soft-btn grow" id="imb" type="button" style="height:52px"></button>
      <button class="soft-btn" id="imx" type="button" style="flex:0 0 auto;padding:0 16px;height:52px">Görseli kaldır</button></div>
    <img id="imp" alt="" style="display:none;width:100%;max-height:220px;object-fit:contain;margin-top:10px;border-radius:12px;background:#fff">
    <label class="check"><input type="checkbox" id="sw" ${d?.showText === false ? "" : "checked"}> Okurken dua metni / görseli açık gelsin</label>
    <div class="err"></div><div class="btnrow"><button class="soft-btn" id="cx">Vazgeç</button><button class="primary" id="cy">Kaydet</button></div>`);
  // görsel durumu: image = null değişmedi, "" kaldır, diğer = yeni base64
  let image = null, hasImage = !!d?.hasImage;
  const showImg = () => {
    const nw = image && image !== "";
    $("#imb", sh).textContent = nw ? "✓ Yeni görsel seçildi (değiştir)" : hasImage && image === null ? "✓ Görsel var (değiştir)" : "Dua görseli seç (Arapça metin)";
    $("#imx", sh).hidden = !(nw || (hasImage && image === null));
    const p = $("#imp", sh); p.style.display = nw ? "block" : "none"; if (nw) p.src = "data:image/jpeg;base64," + image;
  };
  showImg();
  $("#imb", sh).onclick = () => $("#imf", sh).click();
  $("#imf", sh).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    $("#imb", sh).textContent = "Görsel hazırlanıyor…";
    const b = await encodeImage(f);
    if (b) image = b; else toast("Görsel okunamadı");
    e.target.value = ""; showImg();
  };
  $("#imx", sh).onclick = () => { image = ""; hasImage = false; showImg(); };
  $("#dlx", sh).onclick = () => ($("#dl", sh).value = "");
  $("#cx", sh).onclick = closeSheet;
  let busy = false;
  $("#cy", sh).onclick = async () => {
    if (busy) return;
    const err = $(".err", sh), name = $("#n", sh).value.trim(), target = parseInt($("#t", sh).value, 10) || 0;
    if (!name) return (err.textContent = "Ad gerekli");
    if (target <= 0) return (err.textContent = "Hedef 0'dan büyük olmalı");
    const dv = $("#dl", sh).value;   // son günün sonu (Android ile aynı: 23:59:59.999)
    const deadline = dv ? new Date(+dv.slice(0, 4), +dv.slice(5, 7) - 1, +dv.slice(8, 10), 23, 59, 59, 999).getTime() : null;
    const id = d ? d.id : push(ref(db, `g/${gid}/duas`)).key, b = `g/${gid}/duas/${id}`;
    const m = { [`${b}/name`]: name, [`${b}/target`]: target, [`${b}/text`]: $("#tx", sh).value.trim(),
      [`${b}/intent`]: $("#i", sh).value.trim() || null, [`${b}/deadline`]: deadline, [`${b}/showText`]: $("#sw", sh).checked };
    if (!d) Object.assign(m, { [`${b}/count`]: 0, [`${b}/rounds`]: 0, [`${b}/createdBy`]: uid, [`${b}/createdAt`]: serverTimestamp() });
    if (image === "") Object.assign(m, { [`g/${gid}/img/${id}`]: null, [`${b}/hasImage`]: null });
    else if (image) Object.assign(m, { [`g/${gid}/img/${id}`]: image, [`${b}/hasImage`]: true });
    busy = true; $("#cy", sh).disabled = true;
    await update(ref(db), m).then(() => { closeSheet(); toast(d ? "Kaydedildi" : "Dua eklendi"); })
      .catch(e => { err.textContent = "Kaydedilemedi: " + e.message; busy = false; $("#cy", sh).disabled = false; });
  };
}

// ============================================================= HATİMLER
// Android ile aynı veri: g/{gid}/hatim/{hid} = { kind, title, intent, deadline, round, createdBy, createdAt,
//   parts/{1..N} = { uid, name, read, at }, log/{round}/at }. round = okunan hatmin sırası (1'den başlar).
const CUZ = 30, KIND_QURAN = "quran", KIND_CEVSEN = "cevsen", KIND_CEVSEN_MINI = "cevsenmini";
/** Parçalı Kur'an hatmi: her cüz iki parça (sh. 1–10 ve 11–20) → 60 parça. */
const KIND_QURAN_PART = "quranpart", QURAN_PARTS = 60;
/** Cuma hatmi: yedi sûre, her biri hedef adet (varsayılan 41) okunur. cuma/{1..7}/{uid} = {name, n, r, at} */
const KIND_CUMA = "cuma", CUMA_TARGET = 41;
const CUMA_SURAS = ["Yâsîn Sûresi", "Kehf Sûresi", "Nebe' Sûresi", "Mülk Sûresi", "Rahmân Sûresi", "Vâkıa Sûresi", "Cum'a Sûresi"];
const partCuz = i => Math.floor((i + 1) / 2), partPages = i => (i % 2 === 1 ? "Sh. 1–10" : "Sh. 11–20");
/** Cevşenü'l-Kebîr parçaları (sıra Android ile aynı). [başlık, kısım, not] */
const CEVSEN = [
  ["Fâtiha Sûresi"], ["Elif, Lâm, Mîm"], ["Âyetü'l-Kürsî"], ["Bakara Sûresi'nden"], ["Kehf Sûresi"], ["Yâ-Sîn Sûresi"],
  ["Duhân Sûresi"], ["Fetih Sûresi"], ["Rahmân Sûresi"], ["Vâkıa Sûresi"], ["Haşr Sûresi'nden"], ["Cum'a Sûresi"],
  ["Tahrîm Sûresi'nden"], ["Mülk Sûresi"], ["Kıyâme Sûresi"], ["Nebe' Sûresi"], ["Tekâsür Sûresi"], ["Fîl Sûresi"],
  ["Kureyş Sûresi"], ["Mâûn Sûresi"], ["Kevser Sûresi"], ["Kâfirûn Sûresi"], ["Nasr Sûresi"], ["Tebbet Sûresi"],
  ["İhlâs Sûresi"], ["Felak Sûresi"], ["Nâs Sûresi"], ["Duâ"],
  ["Duâ-yı Cevşenü'l-Kebîr", 1, "1–25. bab"], ["Duâ-yı Cevşenü'l-Kebîr", 2, "26–50. bab"],
  ["Duâ-yı Cevşenü'l-Kebîr", 3, "51–75. bab"], ["Duâ-yı Cevşenü'l-Kebîr", 4, "76–100. bab"],
  ["Evrâd-ı Kudsiye", 1, "sh. 1–9"], ["Evrâd-ı Kudsiye", 2, "sh. 10–17"],
  ["Delâilü'n-Nûr", 1, "sh. 1–8"], ["Delâilü'n-Nûr", 2, "sh. 9–16"],
  ["Sekîne"], ["İsm-i A'zam Mertebesinde Bir Duâ"], ["Münâcât-ı Üveys-el Karanî"], ["Duâ-yı İsm-i A'zam"],
  ["Duâ-yı Tercümân-ı İsm-i A'zam"],
  ["Münâcâtü'l-Kur'ân", 1, "sh. 1–11"], ["Münâcâtü'l-Kur'ân", 2, "sh. 12–22"], ["Münâcâtü'l-Kur'ân", 3, "sh. 23–33"],
  ["Tahmîdiye", 1, "sh. 1–7"], ["Tahmîdiye", 2, "sh. 8–14"],
  ["Hulâsatü'l-Hulâsa", 1, "sh. 1–8"], ["Hulâsatü'l-Hulâsa", 2, "sh. 9–15"],
  ["Kasîde-i Celcelûtiye", 1, "sh. 1–7"], ["Kasîde-i Celcelûtiye", 2, "sh. 8–13"],
  ["Münâcâtlar"],
];
/* Muhtasar Cevşen: büyük listenin çok okunan kısımları; Cevşen duası 10 kısım (her biri 10 bab). */
const CEVSEN_MINI_TITLES = ["Duâ-yı Cevşenü'l-Kebîr", "Evrâd-ı Kudsiye", "Delâilü'n-Nûr", "Sekîne", "Tahmîdiye"];
// Evrâd-ı Kudsiye, Delâilü'n-Nûr ve Tahmîdiye muhtasarda 3'er kısım
const CEVSEN_MINI_SPLIT = { "Evrâd-ı Kudsiye": ["sh. 1–6", "sh. 7–12", "sh. 13–17"], "Delâilü'n-Nûr": ["sh. 1–6", "sh. 7–12", "sh. 13–16"], "Tahmîdiye": ["sh. 1–5", "sh. 6–10", "sh. 11–14"] };
const CEVSEN_MINI = CEVSEN.filter(p => CEVSEN_MINI_TITLES.includes(p[0])).flatMap(p =>
  CEVSEN_MINI_SPLIT[p[0]] ? (p[1] === 1 ? CEVSEN_MINI_SPLIT[p[0]].map((r, k) => [p[0], k + 1, r]) : []) :
  p[0] !== CEVSEN_MINI_TITLES[0] ? [p] : p[1] === 1 ? Array.from({ length: 10 }, (_, k) => [p[0], k + 1, `${k * 10 + 1}–${k * 10 + 10}. bab`]) : []);
const cevsenList = kind => (kind === KIND_CEVSEN_MINI ? CEVSEN_MINI : CEVSEN);
const totalParts = kind => (kind === KIND_CEVSEN ? CEVSEN.length : kind === KIND_CEVSEN_MINI ? CEVSEN_MINI.length : kind === KIND_QURAN_PART ? QURAN_PARTS : kind === KIND_CUMA ? CUMA_SURAS.length : CUZ);
const TR_DATE = ms => new Date(ms).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });

/** Eklenen n okumayı turlara böler: sayacın count..count+n aralığı hedef büyüklüğünde dilimlere
 *  ayrılır, her dilim kendi turuna yazılır (Android'deki roundSplit ile aynı). */
function roundSplit(count, target, round, n) {
  if (!(target > 0) || !(n > 0)) return [[round, n]];
  const start = Math.max(0, count), end = start + n, out = [];
  for (let k = Math.floor(start / target); k * target < end; k++) {
    const part = Math.min(end, (k + 1) * target) - Math.max(start, k * target);
    if (part > 0) out.push([round + k, part]);
  }
  return out;
}
/** parts düğümü → {i: {uid, name, read, at}} */
function toParts(raw) {
  const parts = {};
  for (const [k, p] of Object.entries(raw || {})) {
    const i = parseInt(k, 10);
    if (i > 0 && p && p.uid) parts[i] = { uid: p.uid, name: p.name || "?", read: p.read === true, at: p.at || 0 };
  }
  return parts;
}
const toHatim = s => toHatimV(s.key, s.val() || {});
/* Paralel hatimler (sadece Kur'an türleri): parts = en eski açık hatim (no = round); yönetici sonrakileri
   açar: next/{no}/{at, parts}. Biten hatmin parçaları log/{no}/parts altında saklanır (sola kaydırınca görülür). */
function toHatimV(key, v) {
  const parts = toParts(v.parts);
  const kind = v.kind || KIND_QURAN, list = Object.values(parts), isCuma = kind === KIND_CUMA;
  const target = v.target > 0 ? v.target : CUMA_TARGET;
  // cuma hatmi: sûre → [{uid, name, n, r, at}]
  const cuma = {};
  if (isCuma) for (let s = 1; s <= CUMA_SURAS.length; s++)
    cuma[s] = Object.entries((v.cuma || {})[s] || {}).filter(([, t]) => t && t.n > 0)
      .map(([u, t]) => ({ uid: u, name: t.name || "?", n: t.n || 0, r: Math.min(t.r || 0, t.n || 0), at: t.at || 0 }));
  const sumOf = (s, f) => cuma[s].reduce((a, t) => a + t[f], 0);
  const total = isCuma ? CUMA_SURAS.length * target : totalParts(kind);
  const readCount = isCuma ? Object.keys(cuma).reduce((a, s) => a + Math.min(sumOf(s, "r"), target), 0) : list.filter(p => p.read).length;
  const takenAll = isCuma ? Object.keys(cuma).reduce((a, s) => a + Math.min(sumOf(s, "n"), target), 0) : list.length;
  // bitiş anları: geçmiş turlar (log/{tur}: done = son parçanın okunduğu an, yoksa at) + şu an bitmiş olan
  const completions = Object.values(v.log || {}).map(l => (l && (l.done || l.at)) || 0).filter(t => t > 0);
  const ats = isCuma ? Object.values(cuma).flat().map(t => t.at) : list.map(p => p.at || 0);
  if (readCount >= total && ats.length) { const last = Math.max(...ats); if (last > 0) completions.push(last); }
  const round = Math.max(1, v.round || 1), isQuranKind = kind === KIND_QURAN || kind === KIND_QURAN_PART;
  const next = {}, archive = {};
  for (const [k, n] of Object.entries(v.next || {})) { const r = +k; if (r > round && n) next[r] = n.parts || {}; }
  for (const [k, l] of Object.entries(v.log || {})) if (l && l.parts) archive[+k] = { done: l.done || l.at || 0, parts: l.parts };
  const nextNos = Object.keys(next).map(Number).sort((a, b) => a - b);
  return { id: key, kind, title: v.title || "Hatm-i Şerif", intent: v.intent || "", deadline: v.deadline || 0,
    round, createdBy: v.createdBy || "", createdAt: v.createdAt || 0, parts, raw: v,
    isQuranKind, next, nextNos, archive, lastOpen: nextNos.length ? nextNos[nextNos.length - 1] : round,
    isCevsen: kind === KIND_CEVSEN || kind === KIND_CEVSEN_MINI, isCevsenMini: kind === KIND_CEVSEN_MINI, isPart: kind === KIND_QURAN_PART,
    isList: kind === KIND_CEVSEN || kind === KIND_CEVSEN_MINI || kind === KIND_QURAN_PART,
    isCuma, target, cuma, suraTaken: s => sumOf(s, "n"), suraRead: s => sumOf(s, "r"),
    total, unit: kind === KIND_QURAN ? "cüz" : isCuma ? "okuma" : "parça",
    readCount, takenCount: takenAll - readCount, freeCount: total - takenAll, finished: readCount >= total, completions };
}
/** "7. cüz" ya da "Evrâd-ı Kudsiye (Kısım 1)" */
function partLabel(h, i) {
  if (h.isPart) return `${partCuz(i)}. Cüz (${partPages(i)})`;
  if (!h.isCevsen) return `${i}. cüz`;
  const p = cevsenList(h.kind)[i - 1];
  return p ? (p[1] ? `${p[0]} (Kısım ${p[1]})` : p[0]) : `${i}. parça`;
}
/** Listedeki satır: [başlık, kısım, not] */
const listPart = (h, i) => (h.isPart ? [`${partCuz(i)}. Cüz`, 0, partPages(i)] : cevsenList(h.kind)[i - 1]);
/** Rozetteki numara: parçalı hatimde cüz numarası */
const partBadge = (h, i) => (h.isPart ? partCuz(i) : i);
function deadlineLine(h) {
  if (!h.deadline) return "";
  const days = Math.floor((h.deadline - Date.now()) / 864e5);
  return days < 0 ? `Süre doldu (${TR_DATE(h.deadline)})` : days === 0 ? "Son gün bugün" : `Son tarih ${TR_DATE(h.deadline)} · ${days} gün kaldı`;
}

/** Türüne göre soft zemin ve kenar rengi (Android ile aynı tonlar). */
const TYPE_STYLE = {
  dua: "background:var(--dua-bg);border-color:var(--dua-line)",
  quran: "background:#FDF9EF;border-color:#F3E7CC",
  cevsen: "background:#F5FAF3;border-color:#DCEDD7",
  cevsenmini: "background:#F5FAF3;border-color:#DCEDD7",
  cuma: "background:#F7F9EA;border-color:#E2E9C3",
};

function hatimCard(h) {
  return `<div class="card tap row dua-row" style="${TYPE_STYLE[h.kind] || TYPE_STYLE.quran}" data-h="${h.id}">${miniRing(h.readCount / h.total, h.finished)}
    <div class="grow"><div class="name">${esc(h.title)}</div><div class="sub">${h.finished
      ? `Hatim tamamlandı · ${h.round}. hatim`
      : h.nextNos.length ? `${h.round}. hatim: ${h.readCount}/${h.total} okundu · ${h.round + 1}${h.nextNos.length > 1 ? "–" + h.lastOpen : ""}. hatim açık`
      : `${h.readCount}/${h.total}${h.isCuma ? "" : " " + h.unit} okundu · ${h.takenCount} okunacak`}</div></div>${I.chev}</div>`;
}

/** "Ekle" düğmesi: Dua / Kur'an hatmi / Cevşen hatmi */
function addChooser(gid) {
  // sade ve kompakt: açıklama yok, hepsi aynı açık nane yeşili
  const opt = (id, title) => `<button class="opt tinted compact mint" id="${id}"><div class="badge sm">${I.add}</div><div class="grow"><div class="t">${title}</div></div></button>`;
  const sh = sheet(`<h2>Ekle</h2><p class="s">Gruba ne eklemek istersiniz?</p>
    ${opt("a1", "Dua / Zikir")}${opt("a2", "Kur'ân-ı Kerîm Hatmi")}${opt("a4", "Parçalı Kur'ân-ı Kerîm Hatmi")}${opt("a3", "Cevşenü'l-Kebîr Hatmi")}${opt("a6", "Muhtasar Cevşen Hatmi")}${opt("a5", "Cuma Hatmi")}`);
  const later = f => () => { closeSheet(); setTimeout(f, 60); };
  $("#a1", sh).onclick = later(() => duaForm(gid));
  $("#a2", sh).onclick = later(() => hatimForm(gid, KIND_QURAN));
  $("#a3", sh).onclick = later(() => hatimForm(gid, KIND_CEVSEN));
  $("#a6", sh).onclick = later(() => hatimForm(gid, KIND_CEVSEN_MINI));
  $("#a4", sh).onclick = later(() => hatimForm(gid, KIND_QURAN_PART));
  $("#a5", sh).onclick = later(() => hatimForm(gid, KIND_CUMA));
}

/** Yeni hatim / düzenleme formu. */
function hatimForm(gid, kind, h = null) {
  const mini = kind === KIND_CEVSEN_MINI, cevsen = kind === KIND_CEVSEN || mini, part = kind === KIND_QURAN_PART, cuma = kind === KIND_CUMA;
  const pad = n => String(n).padStart(2, "0");
  const dval = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const info = cuma
    ? "Yâsîn, Kehf, Nebe', Mülk, Rahmân, Vâkıa, Cum'a sûreleri. Her üye bir sûreden okumak istediği kadar adet alır, okuyunca işaretler. Her sûreden hedef kadar okununca Cuma hatmi tamamlanır."
    : mini
    ? `${CEVSEN_MINI.length} parça: Duâ-yı Cevşenü'l-Kebîr (10 kısım, her biri 10 bab), Evrâd-ı Kudsiye (3 kısım), Delâilü'n-Nûr (3 kısım), Sekîne ve Tahmîdiye (3 kısım). Her üye okumak istediği parçaları kendisi seçer, okuyunca işaretler. Hepsi bitince hatim tamamlanır.`
    : cevsen
    ? `${CEVSEN.length} parça (uzun bölümler kısımlara ayrıldı). Her üye okumak istediği parçaları kendisi seçer, okuyunca işaretler. Hepsi bitince hatim tamamlanır.`
    : part ? "60 parça: her cüz iki parçaya bölündü (sh. 1–10 ve sh. 11–20). Her üye okumak istediği parçaları kendisi seçer, okuyunca işaretler. Hepsi bitince hatim tamamlanır."
    : "30 cüz. Her üye okumak istediği cüzü kendisi seçer, okuyunca işaretler. 30 cüz bitince hatim tamamlanır.";
  const sh = sheet(`<h2>${h ? "Hatmi düzenle" : cuma ? "Cuma hatmi" : mini ? "Muhtasar Cevşen hatmi" : cevsen ? "Cevşenü'l-Kebîr hatmi" : part ? "Parçalı Kur'ân hatmi" : "Kur'ân-ı Kerim hatmi"}</h2>
    <input class="field" id="ht" placeholder="Başlık" value="${esc(h ? h.title : cuma ? "Cuma Hatmi" : mini ? "Muhtasar Cevşen Hatmi" : cevsen ? "Cevşenü'l-Kebîr Hatmi" : part ? "Parçalı Hatm-i Şerif" : "Hatm-i Şerif")}">
    ${cuma ? `<label class="flabel">Her sûre için hedef adet</label><input class="field" style="margin-top:0" id="hg" inputmode="numeric" type="number" min="1" value="${h?.target || CUMA_TARGET}">` : ""}
    <input class="field" id="hi" placeholder="Niyet (isteğe bağlı)" value="${esc(h?.intent || "")}">
    <label class="date-row"><span>Son tarih <small>(isteğe bağlı)</small></span>
      <input type="date" id="hd" min="${dval(Date.now())}" value="${h?.deadline ? dval(h.deadline) : ""}"></label>
    <div class="hinfo">${cevsen || cuma ? "" : '<img src="icons/quran.png" alt="">'}<span>${info}</span></div>
    <div class="err"></div><button class="primary">${h ? "Kaydet" : "Hatmi başlat"}</button>`);
  $(".primary", sh).onclick = async () => {
    const title = $("#ht", sh).value.trim(), intent = $("#hi", sh).value.trim(), dv = $("#hd", sh).value;
    if (!title) return ($(".err", sh).textContent = "Başlık gerekli");
    const target = cuma ? parseInt($("#hg", sh).value, 10) || 0 : 0;
    if (cuma && target <= 0) return ($(".err", sh).textContent = "Hedef adet 1 ya da daha fazla olmalı");
    let deadline = 0;
    if (dv) { const [y, m, d] = dv.split("-").map(Number); deadline = new Date(y, m - 1, d, 23, 59, 59, 999).getTime(); }
    try {
      if (h) await update(ref(db, `g/${gid}/hatim/${h.id}`), cuma ? { title, intent, deadline, target } : { title, intent, deadline });
      else await set(push(ref(db, `g/${gid}/hatim`)), { kind, title, intent, deadline, round: 1, createdBy: uid, createdAt: serverTimestamp(), ...(cuma ? { target } : {}) });
      closeSheet();
    } catch (e) { $(".err", sh).textContent = (h ? "Kaydedilemedi: " : "Eklenemedi: ") + e.message; }
  };
}

// ------------------------------------------------------------- hatim sayfası
function hatimPage(gid, hid) {
  setBar("Hatim", { back: () => go(`#/g/${gid}`), actions: `<button class="icon-btn" id="hm" aria-label="Menü" hidden>${I.more}</button>` });
  // h: ekrandaki hatim (paralel hatimlerde seçilenin görünümü), full: veritabanındaki hatmin tamamı
  let h = null, full = null, viewRound = 0, lastRound = 0, advancing = false;
  let owner = "", admins = new Set(), filter = 0, wasFinished = null, iJustRead = false;
  const selected = new Set();
  const canManage = () => !!h && (h.createdBy === uid || uid === owner || admins.has(uid));
  const isAdmin = () => uid === owner || admins.has(uid);
  const partsPath = () => (h && full && h.round > full.round ? `g/${gid}/hatim/${hid}/next/${h.round}/parts` : `g/${gid}/hatim/${hid}/parts`);
  const partPath = i => `${partsPath()}/${i}`;
  const myName = () => store.name || "İsimsiz";
  const R = 48, C = 2 * Math.PI * R;
  view.innerHTML = `<div class="hero motif hhead">
      <div class="hring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="9"/>
        <circle class="arc" id="harc" cx="60" cy="60" r="${R}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <div class="mid"><div class="num" id="hcount">0</div><div class="unit" id="hunit"></div></div></div>
      <div class="grow"><span class="glass-chip" id="hround"></span><div class="htitle" id="htitle"></div>
        <div class="hintent" id="hintent"></div><div class="hstats" id="hstats"></div><div class="hdl" id="hdl"></div></div></div>
    <div class="rbar" id="hrbar" hidden></div>
    <div class="card done-box" id="hdone" hidden><div class="t">Hatim tamamlandı 🤲</div><div class="s" id="hdonemsg"></div>
      <button class="primary" id="hnew">Yeni hatme başla</button></div>
    <div class="legend" id="hlegend" hidden><i class="lg-free"></i>Boş<i class="lg-taken"></i>Okunacak<i class="lg-read"></i>Okundu</div>
    <div class="cuz-grid" id="hgrid" hidden></div>
    <div class="fchips" id="hfilter" hidden></div>
    <div id="hlist" hidden></div>
    <p class="hhint" id="hhint"></p>
    <div class="section" id="hminet" hidden>BENİM CÜZLERİM</div><div id="hmine"></div>
    <div class="selbar" id="hsel" hidden><button class="soft-btn" id="hclr">Temizle</button><button class="primary" id="htake"></button></div>`;

  $("#hnew").onclick = newRound;
  $("#hclr").onclick = () => { selected.clear(); render(); };
  $("#htake").onclick = () => claimMany([...selected]);
  $("#hm").onclick = () => menuSheet(`<h2>${esc(h.title)}</h2>`, [
    { icon: I.edit, title: "Hatmi düzenle", run: () => hatimForm(gid, h.kind, h) },
    ...(h.archived ? [] : [{ icon: I.refresh, title: "Dağılımı sıfırla", run: resetParts }]),
    { icon: I.trash, title: "Hatmi sil", danger: true, run: deleteHatim },
  ]);

  function render() {
    if (!h) return;
    $("#title").textContent = h.title;
    $("#hm").hidden = !canManage();
    $("#hcount").textContent = h.readCount;
    $("#hunit").textContent = `/ ${h.total} ${h.unit}`;
    $("#harc").style.strokeDashoffset = C * (1 - h.readCount / h.total);
    $("#hround").textContent = h.archived ? `${h.round}. hatim · tamamlandı` : `${h.round}. hatim`;
    $("#htitle").textContent = h.title;
    $("#hintent").textContent = h.intent; $("#hintent").hidden = !h.intent;
    const doneN = (full || h).round - 1;
    $("#hstats").innerHTML = `${h.takenCount} okunacak · ${h.freeCount} boş${doneN > 0 ? `<br>${doneN} hatim tamamlandı` : ""}`;
    const dl = deadlineLine(h); $("#hdl").textContent = dl; $("#hdl").hidden = !dl;
    $("#hdone").hidden = !h.finished;
    $("#hdonemsg").textContent = h.isCuma ? `Yedi sûrenin hepsi ${h.target}'er kez okundu. Allah kabul etsin.`
      : h.isList ? "Bütün parçalar okundu. Allah kabul etsin." : "30 cüzün hepsi okundu. Allah kabul etsin.";
    const f = full || h, waiting = h.round > f.round;
    $("#hnew").hidden = !!(h.archived || waiting || f.next[h.round + 1]);
    if (h.archived) $("#hdonemsg").textContent = `${h.round}. hatim tamamlandı. Allah kabul etsin.`;
    else if (waiting) $("#hdonemsg").textContent = "Bu hatimde bütün cüzler okundu. Önceki hatim bitince kayda geçer.";
    renderRoundBar();
    $("#hhint").hidden = h.finished;
    if (h.isCuma) {
      $("#hlegend").hidden = $("#hgrid").hidden = $("#hfilter").hidden = $("#hminet").hidden = true;
      $("#hmine").innerHTML = ""; $("#hlist").hidden = false;
      $("#hhint").textContent = "\"Bir tane al\" her basışta bir adet ayırır. Her okuyuşunuzda \"Okudum\"a basın. Kimde kaç tane olduğunu görmek için sûreye dokunun.";
      selected.clear(); renderSelectBar();
      return renderCuma();
    }
    $("#hlegend").hidden = $("#hgrid").hidden = h.isList;
    $("#hfilter").hidden = $("#hlist").hidden = !h.isList;
    if (h.isList) {
      $("#hhint").textContent = "Okumak istediğiniz parçaları işaretleyin, sonra alttaki düğmeyle alın.";
      for (const i of [...selected]) if (h.parts[i]) selected.delete(i);
      renderFilter(); renderList(); renderSelectBar();
      $("#hminet").hidden = true; $("#hmine").innerHTML = "";
    } else {
      $("#hhint").textContent = "Okumak istediğiniz cüze dokunun; size ayrılır.";
      renderGrid(); renderMine();
    }
  }

  // ---- Cuma hatmi: 7 sûre, her biri hedef adet
  const cumaPath = s => `g/${gid}/hatim/${hid}/cuma/${s}`;
  function renderCuma() {
    const t = h.target;
    $("#hlist").innerHTML = CUMA_SURAS.map((name, k) => {
      const s = k + 1, taken = h.suraTaken(s), read = h.suraRead(s), done = read >= t, free = Math.max(0, t - taken);
      const mine = h.cuma[s].find(x => x.uid === uid), left = mine ? mine.n - mine.r : 0;
      const mineTxt = !mine ? "" : !left ? `Sizdeki ${mine.n} okundu ✓` : mine.r ? `Sizde ${left} kaldı · ${mine.r} ✓` : `Sizde ${mine.n} adet`;
      const pct = x => Math.min(100, (x / t) * 100).toFixed(1);
      return `<div class="scard${done ? " done" : ""}" data-s="${s}"><div class="srow">
        <span class="pnum sm ${done ? "read" : ""}">${done ? "✓" : s}</span>
        <div class="grow"><b>${name}</b><div class="ssub">${done ? `${t} / ${t} · Tamamlandı` : `${Math.min(read, t)} / ${t} okundu · ${free ? `${free} boş` : "hepsi alındı"}`}</div>
          ${mine ? `<div class="smine">${mineTxt}</div>` : ""}</div>
        ${left ? `<button class="okbtn sm" data-ok="${s}">Okudum</button>` : ""}
        ${free && !h.finished ? `<button class="okbtn sm${left ? " ghost" : ""}" data-al="${s}">Bir tane al</button>` : ""}</div>
        <div class="sbar"><i class="t" style="width:${pct(taken)}%"></i><i class="r" style="width:${pct(read)}%"></i></div></div>`;
    }).join("");
    const box = $("#hlist");
    box.querySelectorAll("[data-al]").forEach(b => (b.onclick = e => { e.stopPropagation(); takeOne(+b.dataset.al); }));
    box.querySelectorAll("[data-ok]").forEach(b => (b.onclick = e => { e.stopPropagation(); readOne(+b.dataset.ok); }));
    box.querySelectorAll("[data-s]").forEach(c => (c.onclick = () => suraDetails(+c.dataset.s)));
  }
  /** Kendi kaydınızı transaction ile değiştirir: f(n, r, kullanılan) → [n, r] ya da undefined (vazgeç). */
  async function changeMine(s, f) {
    let res;
    try {
      const r = await runTransaction(ref(db, cumaPath(s)), cur => {
        cur = cur || {};
        const used = Object.values(cur).reduce((a, x) => a + ((x && x.n) || 0), 0);
        const my = cur[uid] || {}, v = f(my.n || 0, my.r || 0, used);
        if (!v) return undefined;
        cur[uid] = v[0] > 0 ? { name: myName(), n: v[0], r: v[1], at: Date.now() } : null;
        res = v; return cur;
      });
      return r.committed ? res : null;
    } catch (e) { toast("Kaydedilemedi: " + e.message, true); return null; }
  }
  async function takeOne(s) {
    const target = h.target, v = await changeMine(s, (n, r, used) => (used >= target ? undefined : [n + 1, r]));
    toast(v ? `${CUMA_SURAS[s - 1]}: 1 adet aldınız · sizde ${v[0]}` : "Bu sûrede boş adet kalmadı");
  }
  async function readOne(s) {
    iJustRead = true;
    const v = await changeMine(s, (n, r) => (r >= n ? undefined : [n, r + 1]));
    if (v && !h.finished) toast(v[1] >= v[0] ? `${CUMA_SURAS[s - 1]}: hepsini okudunuz · Allah kabul etsin` : `1 okuma işaretlendi · ${v[0] - v[1]} kaldı`);
  }
  function suraDetails(s) {
    const list = [...h.cuma[s]].sort((a, b) => b.n - a.n), mine = list.find(x => x.uid === uid);
    const who = list.length ? list.map(x => `${x.uid === uid ? "Siz" : esc(x.name)}: ${x.n} adet${x.r >= x.n ? " · okundu ✓" : x.r ? ` · ${x.r} okundu` : ""}`).join("<br>") : "Henüz kimse almadı";
    const items = [];
    if (mine) {
      const left = mine.n - mine.r;
      if (left > 1) items.push({ icon: I.check, title: "Hepsini okudum", desc: `Kalan ${left} adedin hepsini okundu işaretle.`, run: () => { iJustRead = true; changeMine(s, n => [n, n]); } });
      if (mine.r > 0) items.push({ icon: I.refresh, title: "Bir okumayı geri al", desc: "Yanlışlıkla işaretlendiyse.", run: () => changeMine(s, (n, r) => (r > 0 ? [n, r - 1] : undefined)) });
      if (left > 0) items.push({ icon: I.personRemove, title: "Bir tanesini bırak", desc: "Okumayacağınız bir adedi başkası alabilsin.", run: () => changeMine(s, (n, r) => (n > r ? [n - 1, r] : undefined)) });
      if (left > 1) items.push({ icon: I.personRemove, title: "Okumadıklarımı bırak", danger: true, desc: `${left} adedi boşa çıkar.`, run: () => changeMine(s, (n, r) => [r, r]) });
    }
    menuSheet(`<div class="row" style="margin-top:16px;align-items:flex-start"><div class="badge"><b style="color:var(--primary);font-size:18px">${s}</b></div>
      <div class="grow"><h2 style="margin:0">${CUMA_SURAS[s - 1]}</h2><p class="s" style="line-height:1.5">${who}</p></div></div>`, items);
  }

  // ---- Cevşen: liste
  function renderFilter() {
    const mine = Object.values(h.parts).filter(p => p.uid === uid).length;
    const labels = [`Tümü · ${h.total}`, `Boş · ${h.total - Object.keys(h.parts).length}`, `Benim · ${mine}`];
    $("#hfilter").innerHTML = labels.map((l, i) => `<button class="${i === filter ? "on" : ""}" data-f="${i}">${l}</button>`).join("");
    $("#hfilter").querySelectorAll("[data-f]").forEach(b => (b.onclick = () => { filter = +b.dataset.f; render(); }));
  }
  function renderList() {
    const shown = [];
    for (let i = 1; i <= h.total; i++) {
      const p = h.parts[i];
      if (filter === 1 && p) continue;
      if (filter === 2 && p?.uid !== uid) continue;
      shown.push(i);
    }
    const box = $("#hlist");
    if (shown.length && h.isPart) return renderHalves(box, shown);
    if (!shown.length) { box.innerHTML = `<div class="empty" style="padding:28px">${filter === 2 ? "Henüz parça almadınız." : "Boş parça kalmadı."}</div>`; return; }
    box.innerHTML = shown.map(i => {
      const [title, kisim, note] = listPart(h, i), p = h.parts[i], mine = p?.uid === uid, sel = selected.has(i);
      const status = !p ? (sel ? "Seçildi" : "Boş") : mine ? (p.read ? "Okudunuz" : "Sizde") : p.read ? `${p.name} okudu` : `${p.name} okuyor`;
      const stCls = (!p && !sel) || p?.read ? "" : "on";
      const cls = ["prow", sel ? "sel" : "", mine && !p.read ? "minep" : ""].join(" ");
      const right = !p ? `<span class="pick ${sel ? "on" : ""}">${sel ? "✓" : ""}</span>`
        : mine && !p.read ? `<button class="okbtn" data-ok="${i}">Okudum</button>` : "";
      return `<div class="${cls}" data-p="${i}"><span class="pnum ${p?.read ? "read" : ""}">${p?.read ? "✓" : partBadge(h, i)}</span>
        <div class="grow"><div class="pt">${esc(title)}${kisim ? ` <span class="kisim">(Kısım ${kisim})</span>` : ""}</div>
        <div class="ps ${stCls}">${note ? esc(note) + " · " : ""}${esc(status)}</div></div>${right}</div>`;
    }).join("");
    box.querySelectorAll("[data-p]").forEach(el => (el.onclick = () => tapPart(+el.dataset.p)));
    box.querySelectorAll("[data-ok]").forEach(b => (b.onclick = e => { e.stopPropagation(); markRead(+b.dataset.ok, true); }));
  }
  // ---- Parçalı hatim: her satırda bir cüz, solda Sh. 1–10, sağda Sh. 11–20
  function renderHalves(box, shown) {
    const cell = i => {
      const p = h.parts[i], mine = p?.uid === uid, sel = selected.has(i), read = p?.read === true;
      const status = !p ? (sel ? "Seçildi" : "Boş") : mine ? (read ? "Okudunuz" : "Sizde") : `${p.name} ${read ? "okudu" : "okuyor"}`;
      const cls = ["half", read ? "read" : "", sel ? "sel" : "", p && !read ? "taken" : "", mine && !read ? "minep" : ""].join(" ");
      const mark = !p || read ? `<i class="hmark">${sel || read ? "✓" : ""}</i>` : "";
      return `<div class="${cls}" data-p="${i}"><div class="grow"><b>${partPages(i)}</b><span>${esc(status)}</span></div>${mark}</div>`;
    };
    const cuzs = [...new Set(shown.map(partCuz))];
    box.innerHTML = cuzs.map(c => {
      const a = 2 * c - 1, b = 2 * c, readN = [a, b].filter(i => h.parts[i]?.read).length, both = readN === 2;
      const bar = i => `<i class="${h.parts[i]?.read ? "r" : h.parts[i] ? "t" : ""}"></i>`;
      return `<div class="ccard${both ? " done" : ""}"><div class="chead"><span class="pnum sm ${both ? "read" : ""}">${both ? "✓" : c}</span>
        <b class="grow">${c}. Cüz</b><span class="cbars">${bar(a)}${bar(b)}</span><span class="cprog${readN ? " on" : ""}">${both ? "Okundu" : readN + "/2"}</span></div>
        <div class="chalves">${cell(a)}${cell(b)}</div></div>`;
    }).join("");
    box.querySelectorAll("[data-p]").forEach(el => (el.onclick = () => tapPart(+el.dataset.p)));
  }
  function renderSelectBar() {
    $("#hsel").hidden = !selected.size;
    document.body.classList.toggle("has-selbar", selected.size > 0);
    $("#htake").textContent = selected.size === 1 ? "Seçilen parçayı al" : `Seçilen ${selected.size} parçayı al`;
  }
  function tapPart(i) {
    const p = h.parts[i];
    if (!p) {
      if (h.finished) return toast("Bu hatim tamamlandı");
      selected.has(i) ? selected.delete(i) : selected.add(i);
      return render();
    }
    if (p.uid === uid || canManage()) return partActions(i);
    toast(`${partLabel(h, i)}: ${p.name} ${p.read ? "okudu" : "okuyor"}`);
  }
  async function claimMany(list) {
    if (!list.length) return;
    let ok = 0, lost = 0;
    await Promise.all(list.map(i => runTransaction(ref(db, partPath(i)),
      cur => (cur === null ? { uid, name: myName(), read: false, at: Date.now() } : undefined))
      .then(r => (r.committed ? ok++ : lost++)).catch(() => lost++)));
    selected.clear(); render();
    toast(lost ? `${ok} parça sizde. ${lost} parçayı bu arada başkası aldı.` : `${ok} parça sizde. Hayırlı okumalar`);
  }

  // ---- Kur'an: 30 cüz tablosu
  function renderGrid() {
    const first = n => n.trim().split(/\s+/)[0] || "?";
    let html = "";
    for (let i = 1; i <= CUZ; i++) {
      const p = h.parts[i], mine = p?.uid === uid;
      const sub = !p ? "cüz" : mine ? (p.read ? "✓ siz" : "siz") : (p.read ? "✓ " : "") + first(p.name);
      const fs = sub.length <= 6 ? 12 : sub.length <= 8 ? 10.5 : sub.length <= 10 ? 9 : 8;
      const cls = !p ? "" : p.read ? "read" : mine ? "taken mine" : "taken";
      html += `<button class="cuz ${cls}" data-c="${i}"><b>${i}</b><span style="font-size:${fs}px">${esc(sub)}</span></button>`;
    }
    $("#hgrid").innerHTML = html;
    $("#hgrid").querySelectorAll("[data-c]").forEach(b => (b.onclick = () => tapCell(+b.dataset.c)));
  }
  function renderMine() {
    const mine = Object.entries(h.parts).filter(([, p]) => p.uid === uid).map(([i, p]) => [+i, p]).sort((a, b) => a[0] - b[0]);
    $("#hminet").hidden = !mine.length;
    $("#hmine").innerHTML = mine.map(([i, p]) => `<div class="card row mrow2"><div class="grow"><div class="name">${i}. Cüz</div>
      <div class="sub">${p.read ? "Okundu · Allah kabul etsin" : "Sizde · okuyunca işaretleyin"}</div></div>
      ${p.read ? `<button class="okbtn soft" data-a="${i}">✓ Okundu</button>` : `<button class="okbtn" data-ok="${i}">Okudum</button>`}</div>`).join("");
    $("#hmine").querySelectorAll("[data-ok]").forEach(b => (b.onclick = () => markRead(+b.dataset.ok, true)));
    $("#hmine").querySelectorAll("[data-a]").forEach(b => (b.onclick = () => partActions(+b.dataset.a)));
  }
  function tapCell(i) {
    const p = h.parts[i];
    if (!p) {
      if (h.finished) return toast("Bu hatim tamamlandı");
      return confirmSheet({ title: `${i}. cüzü siz mi okuyacaksınız?`, msg: "Cüz size ayrılır; diğer üyeler bu cüzün sizde olduğunu görür.",
        ok: "Cüzü al", emoji: '<img src="icons/quran.png" alt="" style="height:64px">', onOk: () => claim(i) });
    }
    if (p.uid === uid || canManage()) return partActions(i);
    toast(`${i}. cüzü ${p.name} ${p.read ? "okudu" : "okuyor"}`);
  }
  async function claim(i) {
    try {
      const r = await runTransaction(ref(db, partPath(i)), cur => (cur === null ? { uid, name: myName(), read: false, at: Date.now() } : undefined));
      toast(r.committed ? `${i}. cüz sizde. Hayırlı okumalar` : `Bu cüzü az önce ${r.snapshot.child("name").val() || "başka biri"} aldı`);
    } catch (e) { toast("Alınamadı: " + e.message, true); }
  }

  // ---- ortak işlemler
  function partActions(i) {
    const p = h.parts[i]; if (!p) return;
    if (h.archived) return toast("Bu hatim tamamlandı");
    const mine = p.uid === uid, obj = h.isList ? "Parçayı" : "Cüzü";
    const items = [p.read
      ? { icon: I.refresh, title: "Okunmadı olarak işaretle", desc: "Yanlışlıkla işaretlendiyse geri alın.", run: () => markRead(i, false) }
      : { icon: I.check, title: "Okundu olarak işaretle", desc: mine ? `${obj} okudunuz.` : `${p.name} okudu olarak işaretlenir.`, run: () => markRead(i, true) },
      { icon: I.personRemove, title: mine ? `${obj} bırak` : `${obj} boşa çıkar`, danger: true,
        desc: mine ? "Başka biri alabilsin diye boşa çıkar." : `${p.name} bunu artık okumayacak.`,
        run: () => remove(ref(db, partPath(i))).catch(e => toast("Bırakılamadı: " + e.message, true)) }];
    const sub = mine ? (p.read ? "Okudunuz" : "Sizde") : `${p.name} ${p.read ? "okudu" : "okuyor"}`;
    menuSheet(`<div class="row" style="margin-top:16px"><div class="badge"><b style="color:var(--primary);font-size:18px">${partBadge(h, i)}</b></div>
      <div class="grow"><h2 style="margin:0">${esc(h.isList ? partLabel(h, i).replace(/^./, c => c.toLocaleUpperCase("tr")) : `${i}. Cüz`)}</h2><p class="s">${esc(sub)}</p></div></div>`, items);
  }
  function markRead(i, read) {
    if (read) iJustRead = true;
    update(ref(db, partPath(i)), { read, at: Date.now() })
      .then(() => { if (read && !h.finished) toast(`${partLabel(h, i)} okundu · Allah kabul etsin`); })
      .catch(e => { iJustRead = false; toast("Kaydedilemedi: " + e.message, true); });
  }
  function celebrate() {
    navigator.vibrate?.(400);
    if (full && (h.round > full.round || full.next[full.round + 1]))   // sıradaki hatim zaten açık: geçiş kendiliğinden
      return confirmSheet({ title: "Hatim tamamlandı", emoji: "🤲", ok: "Tamam", cancel: "Kapat", onOk: () => {},
        msg: `"${h.title}" — ${h.round}. hatimde ${h.isList ? "bütün parçalar" : "30 cüzün hepsi"} okundu. Allah kabul etsin.` });
    confirmSheet({ title: "Hatim tamamlandı", emoji: "🤲",
      msg: `"${h.title}" — ${h.isCuma ? "yedi sûrenin hepsi" : h.isList ? "bütün parçalar" : "30 cüzün hepsi"} okundu. Allah kabul etsin.`,
      ok: "Yeni hatme başla", cancel: "Kapat", onOk: newRound });
  }
  async function newRound() {
    try {
      const r = await runTransaction(ref(db, `g/${gid}/hatim/${hid}`), cur => {
        if (cur === null) return cur;
        let done;
        if ((cur.kind || KIND_QURAN) === KIND_CUMA) {
          // her sûreden hedef kadar okunmuş olmalı
          const target = cur.target > 0 ? cur.target : CUMA_TARGET, c = cur.cuma || {};
          const ok = CUMA_SURAS.every((_, k) => Object.values(c[k + 1] || {}).reduce((a, t) => a + ((t && t.r) || 0), 0) >= target);
          if (!ok) return undefined;
          done = Math.max(0, ...Object.values(c).flatMap(x => Object.values(x || {})).map(t => (t && t.at) || 0));
          cur.cuma = null;
        } else {
          const read = Object.values(cur.parts || {}).filter(p => p && p.read === true).length;
          if (read < totalParts(cur.kind || KIND_QURAN)) return undefined;
          done = Math.max(0, ...Object.values(cur.parts || {}).map(p => (p && p.at) || 0));
        }
        const round = cur.round || 1, kind = cur.kind || KIND_QURAN;
        cur.log = cur.log || {}; cur.log[round] = done > 0 ? { at: Date.now(), done } : { at: Date.now() };
        if (kind === KIND_QURAN || kind === KIND_QURAN_PART) {
          // parçaları sakla (sola kaydırınca eski hatim görülsün), sıradaki açık hatmi öne al
          cur.log[round].parts = cur.parts || null;
          const nx = (cur.next || {})[round + 1];
          cur.parts = (nx && nx.parts) || null;
          if (cur.next) delete cur.next[round + 1];
        } else if (kind !== KIND_CUMA) cur.parts = null;
        cur.round = round + 1;
        return cur;
      });
      const wasAuto = advancing; advancing = false;
      if (r.committed) toast(wasAuto ? "Hatim kayda geçti; sıradaki hatme geçildi" : "Yeni hatim başladı");
    } catch (e) { advancing = false; toast("Başlatılamadı: " + e.message, true); }
  }

  // ---- Paralel hatimler (Kur'an): ‹ önceki · "2. hatim" · sonraki › ya da "+ yeni hatim"
  function viewOf(f) {
    if (!f.isQuranKind) return f;
    const r = viewRound || f.round;
    if (f.next[r]) return { ...toHatimV(hid, { ...f.raw, parts: f.next[r], round: r }), next: f.next, nextNos: f.nextNos, archive: f.archive, lastOpen: f.lastOpen };
    if (f.archive[r]) return { ...toHatimV(hid, { ...f.raw, parts: f.archive[r].parts, round: r }), next: f.next, nextNos: f.nextNos, archive: f.archive, lastOpen: f.lastOpen, archived: true };
    viewRound = 0;
    return f;
  }
  const roundList = f => [...Object.keys(f.archive).map(Number).sort((a, b) => a - b).slice(-10), f.round, ...f.nextNos];
  function canOpenNext(f) {
    if (!f.isQuranKind || !isAdmin()) return false;
    const last = f.lastOpen === f.round ? f.parts : toParts(f.next[f.lastOpen]);
    return Object.keys(last).length >= totalParts(f.kind);
  }
  function showRound(r, dir) {
    viewRound = r; selected.clear();
    h = viewOf(full); wasFinished = h.finished; render();
    const b = $("#hgrid").parentElement;
    b.animate?.([{ transform: `translateX(${dir * 40}px)`, opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "ease-out" });
  }
  function stepRound(dir) {
    if (!full || !full.isQuranKind) return;
    const list = roundList(full), j = list.indexOf(h.round) + dir;
    if (j >= 0 && j < list.length) return showRound(list[j], dir);
    if (dir > 0 && canOpenNext(full)) return confirmOpenNext();
    toast(dir > 0 ? (isAdmin() ? "Yeni hatim, bütün cüzler alınınca açılabilir" : "Sonraki hatmi yönetici açar") : "Daha eski hatim yok");
  }
  function confirmOpenNext() {
    const n = full.lastOpen + 1;
    confirmSheet({ title: `${n}. hatim açılsın mı?`, ok: "Hatmi aç",
      msg: "Önceki hatimdeki bütün cüzler alındı. Yeni hatim açılınca üyeler oradan cüz alabilir; önceki hatimde okumalar devam eder.",
      onOk: () => set(ref(db, `g/${gid}/hatim/${hid}/next/${n}/at`), serverTimestamp())
        .then(() => { showRound(n, 1); toast(`${n}. hatim açıldı`); }).catch(e => toast("Açılamadı: " + e.message, true)) });
  }
  /** Eski sürümün geride bıraktığı sıradaki hatim düğümünü "parts"a taşır. */
  function tidyNext() {
    runTransaction(ref(db, `g/${gid}/hatim/${hid}`), cur => {
      if (cur === null) return cur;
      const round = cur.round || 1; let changed = false;
      for (const k of Object.keys(cur.next || {})) {
        if (+k > round) continue;
        if (+k === round && !cur.parts) cur.parts = (cur.next[k] && cur.next[k].parts) || null;
        delete cur.next[k]; changed = true;
      }
      return changed ? cur : undefined;
    }).catch(() => {});
  }
  function renderRoundBar() {
    const f = full || h, bar = $("#hrbar");
    const list = f.isQuranKind ? roundList(f) : [], canOpen = canOpenNext(f);
    if (list.length <= 1 && !canOpen) return (bar.hidden = true);
    bar.hidden = false;
    const i = list.indexOf(h.round), openIdx = list.indexOf(f.round);
    const label = h.archived ? "TAMAMLANDI" + (f.archive[h.round]?.done ? " · " + new Date(f.archive[h.round].done).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : "")
      : `AÇIK HATİM ${i - openIdx + 1} / ${list.length - openIdx}`;
    const last = i === list.length - 1;
    bar.innerHTML = `<button class="rnav prev" ${i > 0 ? "" : "disabled"} aria-label="Önceki hatim">${I.chev}</button>
      <button class="rmid"><small>${label}</small><b>${h.round}. hatim</b></button>
      ${last && canOpen ? `<button class="primary rnew">+ ${f.lastOpen + 1}. hatim</button>`
        : `<button class="rnav" ${last ? "disabled" : ""} aria-label="Sonraki hatim">${I.chev}</button>`}`;
    bar.querySelector(".prev").onclick = () => stepRound(-1);
    bar.querySelector(".rnav:not(.prev)")?.addEventListener("click", () => stepRound(1));
    bar.querySelector(".rnew")?.addEventListener("click", confirmOpenNext);
    bar.querySelector(".rmid").onclick = () => { if (h.round !== f.round) showRound(f.round, h.round > f.round ? -1 : 1); };
  }
  // dokunmatik kaydırma: sola sürükle = sonraki (yeni) hatim, sağa sürükle = önceki hatim
  // (atama ile: her hatim sayfası öncekinin dinleyicisinin yerine geçer; başka sayfada çalışmaz)
  let tx = 0, ty = 0;
  view.ontouchstart = e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; };
  view.ontouchend = e => {
    if (!full?.isQuranKind || !$("#hrbar")) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) stepRound(dx < 0 ? 1 : -1);
  };
  function resetParts() {
    confirmSheet({ title: "Dağılım sıfırlansın mı?", danger: true, ok: "Sıfırla",
      msg: `Bu hatimdeki bütün ${h.isCuma ? "alınan adetler" : h.isList ? "parçalar" : "cüzler"} boşa çıkar (okunanlar dahil). Tamamlanan hatim sayısı değişmez.`,
      onOk: () => (h.round > full.round ? remove(ref(db, partsPath())) : update(ref(db, `g/${gid}/hatim/${hid}`), { parts: null, cuma: null }))
        .catch(e => toast("Sıfırlanamadı: " + e.message, true)) });
  }
  function deleteHatim() {
    confirmSheet({ title: `"${h.title}" silinsin mi?`, danger: true, ok: "Sil",
      msg: "Hatim, dağılımı ve geçmişi herkes için silinecek. Bu işlem geri alınamaz.",
      onOk: async () => {
        clearSubs();
        try { await remove(ref(db, `g/${gid}/hatim/${hid}`)); toast("Hatim silindi"); } catch (e) { toast("Silinemedi: " + e.message, true); }
        go(`#/g/${gid}`);
      } });
  }

  listen(`groups/${gid}`, s => {
    if (!s) return;
    owner = s.child("info/createdBy").val() || "";
    admins = new Set(Object.keys(s.child("admins").val() || {}));
    render();
  });
  listen(`g/${gid}/hatim/${hid}`, (s, err) => {
    if (err || !s || !s.exists()) { go(`#/g/${gid}`); return; }
    const f = toHatim(s);
    // biten hatim kayda geçince ona bakan kişi yeni en eski hatme geçer
    if (lastRound && f.round !== lastRound && viewRound === lastRound) viewRound = f.round;
    lastRound = f.round;
    full = f; h = viewOf(f);
    render();
    if (wasFinished === false && h.finished && iJustRead && !h.archived) celebrate();   // son parçayı okuyan kişide kutlama
    wasFinished = h.finished;
    iJustRead = false;
    // eski sürüm "yeni hatme başla" dediyse sıradaki hatim düğümü geride kalmış olabilir
    if (Object.keys(f.raw.next || {}).some(k => +k <= f.round)) tidyNext();
    // en eski hatim bittiyse ve sırada açık hatim varsa kendiliğinden ona geç
    else if (f.isQuranKind && f.finished && f.next[f.round + 1] && !advancing) { advancing = true; newRound(); }
  });
}

// ============================================================= OKUMA SAYFASI
function counterPage(gid, id) {
  setBar("", { back: () => go(`#/g/${gid}`), actions: `<button class="icon-btn" id="cm" aria-label="Menü" hidden>${I.more}</button>` });
  let gOwner = "", gAdmins = new Set();
  const amAdmin = () => uid === gOwner || gAdmins.has(uid);
  listen(`groups/${gid}`, s => {
    if (!s) return;
    gOwner = s.child("info/createdBy").val() || "";
    gAdmins = new Set(Object.keys(s.child("admins").val() || {}));
    const b = $("#cm"); if (b) b.hidden = !(amAdmin() || (d && d.createdBy === uid));
  });
  let d = null, all = [], round = [], mine = 0, roundMine = 0, showRound = true, roundUnsub = null, listenedRound = -1, img = null, lastCount = null, lastRounds = null;
  let sessionAdded = 0;
  const R = 63, C = 2 * Math.PI * R;
  view.innerHTML = `<div class="counter-wrap">
    <div class="c-head"><div class="top">
      <div class="ring"><svg viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="${R}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="11"/>
        <circle class="arc" id="arc" cx="75" cy="75" r="${R}" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <div class="mid"><div class="num" id="num">0</div><div class="pct" id="pct">%0</div></div></div>
      <div class="kv grow"><div class="k">HEDEF</div><div class="v" id="goal">–</div><div class="k">KALAN</div><div class="v" id="left">–</div>
        <span class="glass-chip" id="on">● Sadece siz</span><span class="glass-chip" id="rounds" hidden></span></div></div>
      <div class="intent" id="intent" hidden></div><div class="deadline" id="dl" hidden></div>
      <button class="newround" id="nr" hidden>Hedefe ulaşıldı 🤲 Yeni tura başla</button></div>
    <div class="c-mid">
      <div class="card dua-card" id="dcard" hidden><div class="toggle"><button id="tg" style="color:inherit;font-weight:700"></button>
        <span class="font-btns" id="fb"><button id="fm">A−</button><button id="fp" style="font-size:19px">A+</button></span></div>
        <div id="dbody"><img id="dimg" hidden alt=""><div class="txt" id="dtxt"></div></div></div>
      <div class="mine" id="mine"></div>
      <div class="card"><div class="row" style="justify-content:space-between"><b>Okuyanlar</b><div class="tabs" id="tabs" hidden><button id="t1">Bu tur</button><button id="t2">Tüm zamanlar</button></div></div>
        <div id="clist" style="margin-top:6px"></div></div>
    </div>
    <div class="c-bottom">
      <button class="okudum" id="ok">OKUDUM</button>
      <div class="two"><button class="tonal" id="undo">${I.minus}Azalt</button><button class="tonal" id="bulk">${I.many}Toplu ekle</button></div>
      <div class="session"><span class="l">Bu oturumda</span><span class="n" id="sess">0</span><button id="sreset">${I.refresh}Sıfırla</button></div>
    </div></div>`;

  const drawSession = () => ($("#sess").textContent = fmt(store.session(gid, id)));
  drawSession();
  $("#sreset").onclick = () => { store.setSession(gid, id, 0); drawSession(); };
  $("#ok").onclick = () => add(1);
  $("#undo").onclick = undo;
  $("#bulk").onclick = bulkSheet;
  $("#t1").onclick = () => { showRound = true; drawList(); };
  $("#t2").onclick = () => { showRound = false; drawList(); };
  $("#tg").onclick = () => { store.setShow(gid, id, !store.show(gid, id, d.showText)); drawText(); };
  $("#fm").onclick = () => { store.font = Math.max(14, store.font - 2); drawText(); };
  $("#fp").onclick = () => { store.font = Math.min(40, store.font + 2); drawText(); };
  $("#nr").onclick = () => { const k = d.target > 0 ? Math.floor(d.count / d.target) : 0; confirmSheet({ title: "Yeni tura başlansın mı?",
    msg: k > 1 ? `Sayaçta ${k} turluk okuma var: ${k} tur birden tamamlanır, kalan ${fmt(d.count - k * d.target)} okumayla yeni tur başlar.`
      : `Sayaç ${fmt(d.target)} azaltılacak ve tamamlanan tur sayısı 1 artacak. Hedefin üstündeki okumalar yeni tura aktarılır.`, ok: "Başlat", onOk: newRound }); };
  $("#cm").onclick = () => {
    const items = [];
    if (amAdmin() || d.createdBy === uid) items.push({ icon: I.edit, title: "Duayı düzenle", desc: "Ad, hedef, niyet, son tarih, metin ve görsel", run: () => duaForm(gid, d) });
    if (amAdmin()) {
      items.push({ icon: I.edit, title: "Sayacı düzelt", desc: "Ortak sayacı elle ayarlayın", run: fixCount });
      if (d.rounds > 0) items.push({ icon: I.refresh, title: "Tamamlanan turları temizle", desc: "Devam eden tura dokunmadan", run: confirmClearRounds });
      items.push({ icon: I.refresh, title: "Sıfırla / baştan başla", desc: "Sayaç, turlar ve okuyanlar", run: resetSheet });
    }
    if (amAdmin() || d.createdBy === uid) items.push({ icon: I.trash, title: "Duayı sil", desc: "Sayaç, katkı ve geçmişle birlikte", danger: true, run: deleteDua });
    menuSheet(`<h2>${esc(d.name)}</h2><p class="s">Yönetici işlemleri</p>`, items);
  };
  function fixCount() {
    inputSheet({ title: "Sayacı düzelt", sub: "Bu turun ortak sayacı herkes için bu değere ayarlanır. Kişi katkıları değişmez.", placeholder: "Doğru sayı", button: "Ayarla", value: String(d.count),
      onOk: v => { const n = parseInt(v, 10); if (!(n >= 0)) return "Geçerli bir sayı girin"; set(ref(db, `g/${gid}/duas/${id}/count`), n).then(() => toast("Sayaç ayarlandı")); return null; } });
  }
  function resetSheet() {
    let choice = -1;
    const sh = sheet(`<h2>Ne sıfırlansın?</h2><p class="s">Bu işlem gruptaki herkes için geçerlidir.</p>
      <button class="opt" data-c="0"><div class="badge sm">${I.refresh}</div><div class="grow"><div class="t">Sadece ortak sayaç</div><div class="d">Ortak sayaç sıfırlanır. Okuyanlar listesi ve tamamlanan turlar kalır.</div></div></button>
      <button class="opt danger-opt" data-c="1"><div class="badge sm">${I.trash}</div><div class="grow"><div class="t">Her şey (baştan başla)</div><div class="d">Ortak sayaç, tamamlanan turlar ve okuyanlar listesi sıfırlanır. Dua, görsel ve hedef kalır. Önceki dönemin özeti Geçmiş'e kaydedilir.</div></div></button>
      <div class="btnrow"><button class="soft-btn" id="rx">Vazgeç</button><button class="primary" id="ry" disabled>Sıfırla</button></div>`);
    sh.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => {
      choice = +b.dataset.c;
      sh.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("sel", x === b));
      const y = $("#ry", sh); y.disabled = false; y.textContent = choice ? "Baştan başla" : "Sayacı sıfırla"; y.classList.toggle("danger", choice === 1);
    }));
    $("#rx", sh).onclick = closeSheet;
    $("#ry", sh).onclick = async () => {
      closeSheet();
      if (choice === 0) return set(ref(db, `g/${gid}/duas/${id}/count`), 0).then(() => toast("Ortak sayaç sıfırlandı"));
      const total = all.reduce((a, r) => a + r.count, 0), hKey = push(ref(db, `g/${gid}/history/${id}`)).key;
      await update(ref(db), {
        [`g/${gid}/history/${id}/${hKey}`]: { type: "reset", total, people: all.length, rounds: d.rounds, count: d.count, completedAt: serverTimestamp(), by: store.name },
        [`g/${gid}/duas/${id}/count`]: 0, [`g/${gid}/duas/${id}/rounds`]: 0, [`g/${gid}/contrib/${id}`]: null, [`g/${gid}/rc/${id}`]: null,
      }).then(() => toast("Baştan başlandı. Önceki dönemin özeti kaydedildi.")).catch(e => toast("Sıfırlanamadı: " + e.message, true));
    };
  }
  // Tamamlanan turları temizler: tur sayısı 0, Geçmiş silinir; devam eden tur (sayaç, toplamlar, bu turun listesi) kalır.
  function confirmClearRounds() {
    if (!(d.rounds > 0)) return toast("Temizlenecek tamamlanmış tur yok");
    confirmSheet({ title: "Tamamlanan turlar temizlensin mi?", danger: true, ok: "Temizle",
      msg: `${d.rounds} tamamlanmış tur ve bu duanın Geçmiş kayıtları herkes için silinir; haftalık rapordan da düşer. Devam eden tur (${fmt(d.count)} / ${fmt(d.target)}) kalır; Okuyanlar listesinde sadece bu tura okuyanlar görünür, önceki turlardaki okumaları silinir. Bu işlem geri alınamaz.`,
      onOk: async () => {
        try {
          const b = `g/${gid}`, rc = (await get(ref(db, `${b}/rc/${id}`))).val() || {};
          // devam eden turun ve ileriki turlara yazılmış listeler yeni numaralarına taşınır (k -> k - rounds)
          const cur = rc[d.rounds], keep = {};
          for (const [k, v] of Object.entries(rc)) if (+k >= d.rounds && v) keep[+k - d.rounds] = v;
          // Okuyanlar listesi (contrib): önceki turların toplamları silinir, sadece devam eden turun okumaları kalır
          await update(ref(db), { [`${b}/duas/${id}/rounds`]: 0, [`${b}/history/${id}`]: null, [`${b}/rc/${id}`]: Object.keys(keep).length ? keep : null,
            [`${b}/contrib/${id}`]: cur || null });
          toast("Tamamlanan turlar temizlendi");
        } catch (e) { toast("Temizlenemedi: " + e.message, true); }
      } });
  }
  function deleteDua() {
    confirmSheet({ title: `"${d.name}" silinsin mi?`, msg: "Duanın sayacı, katkıları ve geçmişi herkes için silinecek. Bu işlem geri alınamaz.", ok: "Sil", danger: true,
      onOk: () => { const b = `g/${gid}`; clearSubs(); update(ref(db), { [`${b}/duas/${id}`]: null, [`${b}/contrib/${id}`]: null, [`${b}/history/${id}`]: null,
        [`${b}/stats/${id}`]: null, [`${b}/presence/${id}`]: null, [`${b}/img/${id}`]: null, [`${b}/rc/${id}`]: null }).then(() => go(`#/g/${gid}`)); } });
  }

  function add(n) {
    if (!d) return;
    const b = `g/${gid}`, nm = contribName();
    const m = {
      [`${b}/duas/${id}/count`]: increment(n),
      [`${b}/contrib/${id}/${uid}/count`]: increment(n), [`${b}/contrib/${id}/${uid}/name`]: nm,
      [`${b}/stats/${id}/${dayKey()}`]: increment(n),
    };
    // okumalar tur tur bölünür: hedefi birkaç kat aşan toplu eklemede her tura kendi payı yazılır
    // update() yerel dinleyiciyi hemen tetikleyip d'yi değiştirebilir: bölmeyi ve turu önceden al
    const parts = roundSplit(d.count, d.target, d.rounds, n), round0 = d.rounds;
    for (const [r, k] of parts) {
      m[`${b}/rc/${id}/${r}/${uid}/count`] = increment(k); m[`${b}/rc/${id}/${r}/${uid}/name`] = nm;
    }
    const crosses = parts.some(p => p[0] > round0) || (d.target > 0 && d.count + n >= d.target);
    update(ref(db), m).then(() => { if (crosses) newRound(); });
    sessionAdded += n;
    store.setSession(gid, id, store.session(gid, id) + n); drawSession();
    if (n > 1 && !crosses) toast(`${fmt(n)} okuma eklendi. Allah kabul etsin.`);
    navigator.vibrate?.(30);
  }
  function undo() {
    if (!d || mine <= 0 || d.count <= 0) return toast("Geri alınacak okumanız yok", true);
    const b = `g/${gid}`, m = { [`${b}/duas/${id}/count`]: increment(-1), [`${b}/contrib/${id}/${uid}/count`]: increment(-1) };
    if (sessionAdded > 0) { m[`${b}/stats/${id}/${dayKey()}`] = increment(-1); sessionAdded--; }
    const cur = `${b}/rc/${id}/${d.rounds}/${uid}/count`;
    if (d.target > 0 && d.count > d.target) {
      // sayaç hedefin üstünde: son okuma ileriki bir turun listesine yazılmıştı (roundSplit), oradan düş
      const nxt = `${b}/rc/${id}/${d.rounds + Math.floor((d.count - 1) / d.target)}/${uid}/count`;
      get(ref(db, nxt)).then(s => { if ((s.val() || 0) > 0) m[nxt] = increment(-1); else if (roundMine > 0) m[cur] = increment(-1); })
        .catch(() => {}).finally(() => update(ref(db), m));
    } else {
      if (roundMine > 0) m[cur] = increment(-1);
      update(ref(db), m);
    }
    store.setSession(gid, id, store.session(gid, id) - 1); drawSession();
    toast("1 okuma geri alındı");
  }
  function bulkSheet() {
    const sh = sheet(`<h2>Toplu ekle</h2><p class="s">Tesbihle ya da başka yerde okuduklarınızı tek seferde ekleyin.</p>
      <input class="field" inputmode="numeric" placeholder="Kaç kere okudunuz?"><div class="quick">${[33, 99, 100, 1000].map(x => `<button>${x}</button>`).join("")}</div>
      <div class="err"></div><button class="primary">Ekle</button>`);
    const inp = $("input", sh);
    sh.querySelectorAll(".quick button").forEach(b => (b.onclick = () => (inp.value = b.textContent)));
    $(".primary", sh).onclick = () => {
      const n = parseInt(inp.value, 10) || 0;
      if (n <= 0) return ($(".err", sh).textContent = "1 veya daha büyük bir sayı girin");
      if (n > 100000) return ($(".err", sh).textContent = "En fazla 100.000");
      closeSheet(); add(n);
    };
    setTimeout(() => inp.focus(), 250);
  }
  async function newRound() {
    // hedefi birkaç kat aşan sayaçta tamamlanan turların hepsi birden kapanır, kalan yeni tura geçer
    let done = 0;
    const r = await runTransaction(ref(db, `g/${gid}/duas/${id}`), v => {
      if (!v || !v.target || (v.count || 0) < v.target) return undefined;
      done = Math.floor(v.count / v.target);
      v.count -= done * v.target; v.rounds = (v.rounds || 0) + done; return v;
    }).catch(e => toast("Hata: " + e.message, true));
    if (r?.committed) {
      const v = r.snapshot.val();
      for (let k = v.rounds - done + 1; k <= v.rounds; k++)
        push(ref(db, `g/${gid}/history/${id}`), { round: k, target: v.target, completedAt: serverTimestamp(), by: store.name });
    }
  }

  function drawHead() {
    $("#title").textContent = d.name;
    const num = $("#num"), f = d.target ? d.count / d.target : 0;
    if (num.textContent !== fmt(d.count)) { num.textContent = fmt(d.count); num.classList.remove("pulse"); void num.offsetWidth; num.classList.add("pulse"); }
    num.style.fontSize = fmt(d.count).length > 6 ? "26px" : "";
    $("#pct").textContent = "%" + Math.min(100, Math.floor(f * 100));
    $("#arc").style.strokeDashoffset = C * (1 - Math.min(1, f));
    $("#goal").textContent = fmt(d.target);
    $("#left").textContent = reached(d) ? "Tamam ✓" : fmt(Math.max(0, d.target - d.count));
    const rs = $("#rounds"); rs.hidden = !(d.rounds > 0); rs.textContent = `${d.rounds}. tur bitti`;
    const it = $("#intent"); it.hidden = !d.intent; it.textContent = `“${d.intent}”`;
    const dl = daysLeft(d), dle = $("#dl");
    dle.hidden = dl === null;
    if (dl !== null) {
      const date = new Date(d.deadline).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
      dle.textContent = reached(d) ? `Son tarih: ${date} · Hedefe ulaşıldı` : dl < 0 ? `Son tarih: ${date} · Süre doldu`
        : `Son tarih: ${date} · ${dl} gün kaldı · günde ~${fmt(Math.ceil(Math.max(0, d.target - d.count) / dl))}`;
    }
    $("#nr").hidden = !reached(d);
  }
  function drawText() {
    const has = !!d.text.trim(), hasImg = d.hasImage && img;
    $("#dcard").hidden = !(has || d.hasImage);
    const shown = store.show(gid, id, d.showText);
    $("#tg").textContent = shown ? "▾  Duayı gizle" : "▸  Duayı göster";
    $("#dbody").hidden = !shown;
    $("#fb").style.visibility = shown && has ? "visible" : "hidden";
    const im = $("#dimg"); im.hidden = !hasImg; if (hasImg && im.src !== img) im.src = img;
    const tx = $("#dtxt"); tx.hidden = !has; tx.textContent = d.text; tx.style.fontSize = store.font + "px";
  }
  function drawList() {
    const hasR = d && d.rounds > 0, rm = hasR && showRound, list = rm ? round : all;
    $("#tabs").hidden = !hasR;
    $("#t1").classList.toggle("on", rm); $("#t2").classList.toggle("on", !rm);
    $("#mine").textContent = (hasR ? `Bu turda: ${fmt(roundMine)}  ·  Toplam katkım: ${fmt(mine)}` : `Toplam katkım: ${fmt(mine)}`) + (store.anon ? "  (adım gizli)" : "");
    $("#clist").innerHTML = list.length ? list.slice(0, 100).map((r, i) => `<div class="contrib ${r.id === uid ? "me" : ""}"><span>${i + 1}. ${esc(r.name)}${r.id === uid ? " (siz)" : ""}</span><span class="n">${fmt(r.count)}</span></div>`).join("")
      : `<div class="sub">${rm ? "Bu turda henüz kimse okumadı." : "Henüz kimse okumadı."}</div>`;
  }
  const rows = s => { const out = []; s?.forEach(c => { const v = c.val() || {}; if ((v.count || 0) > 0) out.push({ id: c.key, name: v.name || ANON, count: v.count }); }); return out.sort((a, b) => b.count - a.count); };

  listen(`g/${gid}/duas/${id}`, s => {
    if (!s || !s.exists()) { toast("Bu dua silinmiş", true); go(`#/g/${gid}`); return; }
    const prevRounds = lastRounds;
    d = toDua(s); lastCount = d.count; lastRounds = d.rounds;
    drawHead(); drawText(); drawList();
    if (d.rounds !== listenedRound) {
      listenedRound = d.rounds; roundUnsub?.();
      roundUnsub = onValue(ref(db, `g/${gid}/rc/${id}/${d.rounds}`), rs => { round = rows(rs); roundMine = rs.child(uid).child("count").val() || 0; drawList(); });
    }
    $("#cm").hidden = !(amAdmin() || d.createdBy === uid);
    // Hedefe ulaşıldıysa turlar kendiliğinden kapanır (eski sürümden gelen okumalar için de)
    if (d.target > 0 && d.count >= d.target) newRound();
    // Tur(lar) kapandıysa bu duayı açık tutan herkese ortada kısa bir pencere
    if (prevRounds !== null && d.rounds > prevRounds) {
      const done = d.rounds - prevRounds;
      navigator.vibrate?.(300);
      popup("🤲", done > 1 ? `${done} tur tamamlandı` : `${d.rounds}. tur tamamlandı`,
        `"${d.name}" ${fmt(done * d.target)} kere okundu. Allah kabul etsin.\n${d.rounds + 1}. tur ${fmt(d.count)} okumayla başladı.`);
    }
  });
  subs.push(() => roundUnsub?.());
  listen(`g/${gid}/img/${id}`, s => { const v = s?.val(); img = v ? "data:image/jpeg;base64," + v : null; if (d) drawText(); });
  listen(`g/${gid}/contrib/${id}`, s => { all = rows(s); mine = s?.child(uid).child("count").val() || 0; if (d) drawList(); });
  listen(`g/${gid}/presence/${id}`, s => { const n = s?.size || 0; $("#on").textContent = n <= 1 ? "●  Sadece siz" : `●  ${n} kişi okuyor`; });

  // çevrimiçi kaydı
  const me = ref(db, `g/${gid}/presence/${id}/${uid}`);
  onDisconnect(me).remove();
  set(me, contribName());
  const onVis = () => (document.hidden ? remove(me) : set(me, contribName()));
  document.addEventListener("visibilitychange", onVis);
  leavePresence = () => { remove(me); document.removeEventListener("visibilitychange", onVis); };
}


// ============================================================= YAZI TAKİBİ (kişisel)
// Kayıt: users/{uid}/yazi/{yyyyMM}/{dd} = true — Android ile aynı yer.
const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
function yaziPage() {
  setBar("Yazı Takibi", { back: () => go("#/") });
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth(), written = new Set(), unsub = null;
  const key = () => `${y}${String(m + 1).padStart(2, "0")}`;
  const dim = () => new Date(y, m + 1, 0).getDate();
  const sameMonth = () => y === now.getFullYear() && m === now.getMonth();
  const today = () => (sameMonth() ? now.getDate() : -1);
  const isFuture = d => (sameMonth() ? d > now.getDate() : new Date(y, m, 1) > now);
  const countable = () => (sameMonth() ? now.getDate() : new Date(y, m, 1) < now ? dim() : 0);
  const best = () => { let b = 0, c = 0; for (let d = 1; d <= dim(); d++) { if (written.has(d)) { c++; b = Math.max(b, c); } else c = 0; } return b; };
  const streakEnding = e => { let n = 0; while (e >= 1 && written.has(e)) { n++; e--; } return n; };
  const current = () => { if (!sameMonth()) return streakEnding(dim()); let d = now.getDate(); if (!written.has(d)) d--; return streakEnding(d); };
  const title = () => `${TR_MONTHS[m]} ${y}`;

  const draw = () => {
    const n = written.size, c = countable();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    let cells = "";
    for (let i = 0; i < offset; i++) cells += `<div></div>`;
    for (let d = 1; d <= dim(); d++) {
      const done = written.has(d), fut = isFuture(d);
      cells += `<button class="day ${done ? "done" : ""} ${d === today() && !done ? "today" : ""}" ${fut ? "disabled" : ""} data-d="${d}">
        <span>${done ? "✓" : d}</span>${done ? `<small>${d}</small>` : ""}</button>`;
    }
    const todayDone = sameMonth() && written.has(now.getDate());
    view.innerHTML = `<div class="yazi">
      <div class="hero motif"><div class="mnav"><button class="icon-btn" id="pm">${I.left}</button><b>${title()}</b><button class="icon-btn" id="nm">${I.right}</button></div>
</div>
      <div class="card cal"><div class="wd">${["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map(x => `<span>${x}</span>`).join("")}</div>
        <div class="days">${cells}</div><p class="sub" style="text-align:center;margin:8px 0 2px">Bir güne dokunarak yazdım / yazmadım olarak işaretleyin</p></div>
      <div class="quote"><img src="icons/yazi_alinti.png" alt="Risale-i Nur'u yazmanın ehemmiyeti hakkında Osmanlıca alıntı"></div>
      <div style="height:90px"></div>
      <button class="fab" id="sr">${I.share}Raporu paylaş</button></div>`;
    $("#pm").onclick = () => { m--; if (m < 0) { m = 11; y--; } load(); };
    $("#nm").onclick = () => { m++; if (m > 11) { m = 0; y++; } load(); };
    view.querySelectorAll(".day:not([disabled])").forEach(b => (b.onclick = () => toggle(+b.dataset.d)));
    $("#sr").onclick = shareSheet;
  };
  function setDay(d, on) {
    on ? written.add(d) : written.delete(d);
    draw();
    set(ref(db, `users/${uid}/yazi/${key()}/${String(d).padStart(2, "0")}`), on ? true : null).catch(e => toast("Kaydedilemedi: " + e.message, true));
  }
  function toggle(d) {
    const on = !written.has(d);
    setDay(d, on);
    toast(`${d} ${TR_MONTHS[m]}: ${on ? "yazdım olarak işaretlendi" : "işaret kaldırıldı"}`);
  }
  function load() {
    unsub?.(); written = new Set(); draw();
    unsub = onValue(ref(db, `users/${uid}/yazi/${key()}`), s => {
      written = new Set(); s.forEach(c => { if (c.val() === true) written.add(+c.key); }); draw();
    });
  }
  subs.push(() => unsub?.());
  load();

  // ---------- rapor
  function shareSheet() {
    menuSheet(`<h2>Raporu paylaş</h2><p class="s">${title()} raporu nasıl paylaşılsın?</p>`, [
      { icon: I.image, title: "Görsel olarak", desc: "Takvim ve özet tek bir resim olarak gider.", run: () => share(false) },
      { icon: I.pdf, title: "PDF olarak", desc: "Yazdırmaya uygun belge olarak gider.", run: () => share(true) },
    ]);
  }
  async function share(pdf) {
    const W = 1080, H = 1320, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const c = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
    const primary = css.getPropertyValue("--primary").trim(), dark = css.getPropertyValue("--dark").trim(), soft = css.getPropertyValue("--soft").trim();
    const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    c.fillStyle = "#FBFAF7"; c.fillRect(0, 0, W, H);
    // başlık: ekrandaki üst kartlarla (.hero.motif) aynı degrade + Selçuklu yıldızı filigranı
    const g = c.createLinearGradient(48, 48, 48 + (W - 96) * .35, 470);
    g.addColorStop(0, primary); g.addColorStop(.55, mix(primary, dark, .6)); g.addColorStop(1, dark + "CD");
    c.save(); rr(48, 48, W - 96, 422, 48); c.clip();
    c.fillStyle = g; c.fillRect(48, 48, W - 96, 422);
    const sel = (x, y, R) => { for (const rot of [0, 45]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (rot + 45 + i * 90) * Math.PI / 180; c[i ? "lineTo" : "moveTo"](x + R * Math.cos(a), y + R * Math.sin(a)); } c.closePath(); c.stroke(); } };
    const k = 2.75, st = 46 * k;
    c.strokeStyle = "rgba(255,255,255,.065)"; c.lineWidth = k;
    for (let row = 0, y = 48 + st / 2; y < 470 + st; y += st * .86, row++) for (let x = 48 + (row % 2 ? 0 : st / 2); x < W - 48 + st; x += st) sel(x, y, st * .4);
    const big = 422 * .62, bx = W - 48 - big * .35, by = 48 + 422 * .48;
    c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 2 * k; sel(bx, by, big);
    c.strokeStyle = "rgba(255,255,255,.09)"; c.lineWidth = 1.4 * k; sel(bx, by, big * .66); sel(bx, by, big * .36);
    c.beginPath(); c.arc(bx, by, big * .12, 0, 7); c.stroke();
    c.restore();
    const logo = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = "icons/hayrat_logo.png"; });
    if (logo) { c.fillStyle = "#fff"; c.beginPath(); c.arc(W - 158, 158, 70, 0, 7); c.fill(); c.drawImage(logo, W - 218, 98, 120, 120); }
    c.fillStyle = "rgba(255,255,255,.75)"; c.font = "bold 30px sans-serif"; c.letterSpacing = "4px"; c.fillText("OSMANLICA YAZI TAKİBİ", 96, 130);
    c.letterSpacing = "0px"; c.fillStyle = "#fff"; c.font = "bold 54px sans-serif"; c.fillText(store.name || "Hayrat Dua", 96, 206);
    c.fillStyle = "rgba(255,255,255,.86)"; c.font = "500 38px sans-serif"; c.fillText(title(), 96, 262);
    c.fillStyle = "#fff"; c.font = "500 120px sans-serif"; const nTxt = String(written.size); c.fillText(nTxt, 92, 400);
    const nw = c.measureText(nTxt).width; c.font = "38px sans-serif"; c.fillStyle = "rgba(255,255,255,.82)"; c.fillText(`/ ${dim()} gün yazıldı`, 110 + nw, 392);
    c.fillStyle = "rgba(255,255,255,.25)"; rr(96, 424, W - 192, 16, 8); c.fill();
    c.fillStyle = "#fff"; rr(96, 424, (W - 192) * written.size / dim(), 16, 8); c.fill();
    c.fillStyle = "#fff"; rr(48, 510, W - 96, 720, 44); c.fill(); c.strokeStyle = "#E3E7E4"; c.lineWidth = 3; c.stroke();
    const colW = (W - 96 - 60) / 7, x0 = 78; c.textAlign = "center";
    c.fillStyle = "#6B746E"; c.font = "bold 30px sans-serif";
    ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].forEach((t, i) => c.fillText(t, x0 + colW * i + colW / 2, 580));
    const off = (new Date(y, m, 1).getDay() + 6) % 7;
    for (let d = 1; d <= dim(); d++) {
      const i = off + d - 1, cx = x0 + colW * (i % 7) + colW / 2, cy = 610 + 100 * Math.floor(i / 7) + 50;
      c.beginPath(); c.arc(cx, cy, 40, 0, 7);
      if (written.has(d)) { c.fillStyle = primary; c.fill(); c.fillStyle = "#fff"; c.font = "bold 40px sans-serif"; c.fillText("✓", cx, cy + 14); }
      else { c.fillStyle = soft; c.fill(); c.fillStyle = "#1F2A24"; c.font = "32px sans-serif"; c.fillText(d, cx, cy + 11); }
    }
    c.fillStyle = "#6B746E"; c.font = "26px sans-serif"; c.fillText("Hayrat Dua uygulaması ile hazırlandı", W / 2, H - 40);

    const base = `yazi-takibi-${key()}`, text = `${title()} Osmanlıca yazı takibi: ${written.size} gün yazıldı.`;
    let file;
    if (pdf) {
      if (!window.jspdf) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); })
        .catch(() => toast("PDF hazırlanamadı (internet?)", true));
      if (!window.jspdf) return;
      const doc = new window.jspdf.jsPDF({ unit: "pt", format: "a4" }), pw = 595, ph = 842, sc = Math.min(pw / W, ph / H);
      doc.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", (pw - W * sc) / 2, (ph - H * sc) / 2, W * sc, H * sc);
      file = new File([doc.output("blob")], base + ".pdf", { type: "application/pdf" });
    } else {
      const blob = await new Promise(r => cv.toBlob(r, "image/png"));
      file = new File([blob], base + ".png", { type: "image/png" });
    }
    // Telefonun paylaşım menüsü (WhatsApp vb.); desteklenmezse dosyayı indir
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    toast("Rapor indirildi; WhatsApp'tan ekleyerek gönderebilirsiniz");
  }
}

// ============================================================= HAFTALIK RAPOR
// Cuma 12:00'den bir sonraki cuma 12:00'ye kadar tamamlananlar: Kur'an hatimleri (30 cüzlük ve parçalı),
// Cevşen hatimleri ve dua/zikir turları (Android ile aynı).
const WEEK = 7 * 864e5;
/** t anını içeren haftanın başı: en son cuma 12:00 */
function weekStart(t) {
  const d = new Date(t);
  d.setDate(d.getDate() - ((d.getDay() - 5 + 7) % 7)); d.setHours(12, 0, 0, 0);
  if (d.getTime() > t) d.setDate(d.getDate() - 7);
  return d.getTime();
}
const K_QURAN = 0, K_CEVSEN = 1, K_CUMA = 2, K_DUA = 3, WK_KINDS = [0, 1, 2, 3];
const WK_SECTION = ["KUR'ÂN-I KERÎM HATİMLERİ", "CEVŞENÜ'L-KEBÎR HATİMLERİ", "CUMA HATİMLERİ", "DUA VE ZİKİR TURLARI"];
const WK_UNIT = ["Kur'an hatmi", "Cevşen hatmi", "Cuma hatmi", "dua/zikir turu"];
const WK_LABEL = [["KUR'AN", "HATMİ"], ["CEVŞEN", "HATMİ"], ["CUMA", "HATMİ"], ["DUA / ZİKİR", "TURU"]];
const WK_TINT = ["background:#FDF9EF;border-color:#F3E7CC", "background:#F5FAF3;border-color:#DCEDD7", "background:#F7F9EA;border-color:#E2E9C3", "background:var(--dua-bg);border-color:var(--dua-line)"];
const wkKind = h => (h.isCevsen ? K_CEVSEN : h.isCuma ? K_CUMA : K_QURAN);
const hatimType = h => (h.isCevsenMini ? `Muhtasar · ${CEVSEN_MINI.length} parça` : h.isCevsen ? `${CEVSEN.length} parça` : h.isCuma ? `${CUMA_SURAS.length} sûre × ${h.target}` : h.isPart ? "Parçalı · 60 parça" : "30 cüz");
const hatimSub = h => hatimType(h) + (h.intent ? " · " + h.intent : "");
const duaSub = d => `Hedef ${fmt(d.target)}` + (d.intent ? " · " + d.intent : "");
const dayMonth = t => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
function weekRange(st) {
  const a = new Date(st), b = new Date(st + WEEK);
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${dayMonth(b)}` : `${dayMonth(a)} – ${dayMonth(b)}`;
}
const weekLong = st => `${TR_DATE(st)} Cuma 12:00 – ${TR_DATE(st + WEEK)} Cuma 12:00`;
const whenShort = t => { const d = new Date(t);
  return `${d.getDate()} ${d.toLocaleDateString("tr-TR", { month: "short" })} ${d.toLocaleDateString("tr-TR", { weekday: "short" })} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const wkCount = it => it.times.length + (it.waiting ? 1 : 0);
const wkLines = it => [...it.times.map(whenShort), ...(it.waiting ? ["yeni tur bekliyor"] : [])];   // her tamamlanma ayrı satırda
const wkLine = it => wkLines(it).join("\n");
/**
 * [st, st+7 gün) içinde tamamlananlar. Dua turları geçmiş kaydından (yeni tura geçiş anı);
 * içinde bulunulan haftada hedefe ulaşıp yeni turu başlatılmamış dua da sayılır.
 */
function weekCompleted(hatims, duas, hist, st) {
  const inW = t => t >= st && t < st + WEEK, current = st === weekStart(Date.now());
  const hs = hatims.map(h => ({ kind: wkKind(h), hid: h.id, title: h.title, sub: hatimSub(h),
    times: h.completions.filter(inW).sort((a, b) => a - b), waiting: false })).filter(it => it.times.length);
  const ds = duas.map(d => ({ kind: K_DUA, did: d.id, title: d.name, sub: duaSub(d),
    times: (hist[d.id] || []).filter(inW).sort((a, b) => a - b), waiting: current && reached(d) })).filter(it => wkCount(it));
  return [...hs, ...ds].sort((a, b) => a.kind - b.kind || wkCount(b) - wkCount(a));
}
function weekOngoing(hatims, duas) {
  // tek satır: hedef · okunan · oran (niyet/açıklama yok, liste sade kalsın)
  const hs = hatims.filter(h => !h.finished).map(h => ({ kind: wkKind(h), hid: h.id, title: h.title,
    prog: `${h.isCuma ? hatimType(h) : `${h.total} ${h.unit}`} · ${h.readCount} okundu · %${Math.floor(h.readCount * 100 / h.total)}` }));
  const ds = duas.filter(d => !reached(d)).map(d => ({ kind: K_DUA, did: d.id, title: d.name,
    prog: `Hedef ${fmt(d.target)} · ${fmt(d.count)} okundu` + (d.target > 0 ? ` · %${Math.floor(d.count * 100 / d.target)}` : "") }));
  return [...hs, ...ds].sort((a, b) => a.kind - b.kind);
}

function weeklyPage(gid) {
  setBar("Haftalık rapor", { back: () => go(`#/g/${gid}`), actions: `<button class="icon-btn" id="wsh" aria-label="Paylaş">${I.share}</button>` });
  let hatims = [], duas = [], hist = {}, week = 0, gname = "";
  const got = new Set(), loaded = () => got.size === 3;
  const start = () => weekStart(Date.now()) - week * WEEK;
  view.innerHTML = `<div class="weekly">
    <div class="hero motif"><div class="label">HAFTANIN TAMAMLANANLARI</div><div class="osub" id="wr" style="margin-top:4px"></div>
      <div class="glass wstats">${WK_LABEL.map((l, k) => `<div><b id="w${k}">…</b><span>${l.join("<br>")}</span></div>`).join("")}</div></div>
    <div class="wnav"><button id="wp" class="prev" aria-label="Önceki hafta">${I.chev}</button><div class="wmid" id="wm"><small id="wg"></small><b id="wt"></b></div><button id="wx" aria-label="Sonraki hafta">${I.chev}</button></div>
    <div id="wb"></div>
    <p class="onote">Hafta, cuma 12:00'den bir sonraki cuma 12:00'ye kadar sayılır. Dua ve zikirlerde tur, “yeni tura başla” ile kaydedildiği an sayılır.</p></div>`;
  const slide = dir => { const m = $("#wm"); m.classList.remove("in", "l", "r"); void m.offsetWidth; m.classList.add("in", dir); };   // tarih kısmı ok yönünde kayar
  $("#wp").onclick = () => { week++; draw(); slide("l"); };
  $("#wx").onclick = () => { if (week) { week--; draw(); slide("r"); } };
  $("#wm").onclick = () => { if (week) { week = 0; draw(); slide("r"); } };   // ortaya dokununca bu haftaya dön
  $("#wsh").onclick = () => { if (loaded()) share(); };
  const row = (it, done) => `<div class="card tap row wrow${done ? " done" : ""}" style="${done ? WK_TINT[it.kind] : ""}" ${it.hid ? `data-h="${it.hid}"` : `data-d="${it.did}"`}>
    <div class="grow"><div class="name">${esc(it.title)}</div>${done ? `<div class="sub">${esc(it.sub)}</div>` : ""}<div class="wl${done ? " dates" : ""}">${esc(done ? wkLine(it) : it.prog)}</div></div>
    ${done ? `<span class="wcount">${wkCount(it)}</span>` : ""}</div>`;
  function draw() {
    const st = start();
    $("#wr").textContent = weekLong(st);
    $("#wg").textContent = week === 0 ? "BU HAFTA" : week === 1 ? "GEÇEN HAFTA" : `${week} HAFTA ÖNCE  ·  BUGÜNE DÖN`;
    $("#wt").textContent = weekRange(st);
    $("#wx").disabled = week === 0;
    if (!loaded()) return;
    const done = weekCompleted(hatims, duas, hist, st);
    WK_KINDS.forEach(k => ($("#w" + k).textContent = done.filter(it => it.kind === k).reduce((a, it) => a + wkCount(it), 0)));
    let html = done.length ? "" : `<div class="empty" style="padding:26px 10px 10px">${week ? "Bu hafta tamamlanan hatim ya da tur yok." : "Bu hafta henüz tamamlanan hatim ya da tur yok."}</div>`;
    if (done.length) html += `<div class="whead">Tamamlananlar <span>${done.reduce((a, it) => a + wkCount(it), 0)}</span></div>`;
    for (const k of WK_KINDS) {
      const items = done.filter(it => it.kind === k);
      if (items.length) html += `<div class="section">${WK_SECTION[k]} · ${items.reduce((a, it) => a + wkCount(it), 0)}</div>` + items.map(it => row(it, true)).join("");
    }
    if (week === 0) {
      const going = weekOngoing(hatims, duas);
      if (going.length) html += `<div class="whead" style="margin-bottom:14px">Devam edenler <span>${going.length}</span></div>` + going.map(it => row(it, false)).join("");
    }
    $("#wb").innerHTML = html;
    $("#wb").querySelectorAll("[data-h]").forEach(el => (el.onclick = () => go(`#/g/${gid}/h/${el.dataset.h}`)));
    $("#wb").querySelectorAll("[data-d]").forEach(el => (el.onclick = () => go(`#/g/${gid}/d/${el.dataset.d}`)));
  }
  draw();
  get(ref(db, `groups/${gid}/info/name`)).then(s => (gname = s.val() || "")).catch(() => {});
  listen(`g/${gid}/hatim`, s => { hatims = []; s?.forEach(c => { hatims.push(toHatim(c)); }); got.add("h"); draw(); });
  listen(`g/${gid}/duas`, s => { duas = []; s?.forEach(c => { duas.push(toDua(c)); }); got.add("d"); draw(); });
  listen(`g/${gid}/history`, s => {
    hist = {};
    s?.forEach(d => { const t = []; d.forEach(e => { const v = e.val() || {}; if (v.type !== "reset" && v.completedAt > 0) t.push(v.completedAt); }); hist[d.key] = t; });
    got.add("x"); draw();
  });

  // ---- paylaşım görseli (Android ile aynı düzen)
  async function share() {
    const st = start(), done = weekCompleted(hatims, duas, hist, st);
    const groups = WK_KINDS.map(k => done.filter(it => it.kind === k)).filter(g => g.length);
    const Wd = 1080, secH = 84, listTop = 600, lineH = 40, hOf = it => 92 + wkLines(it).length * lineH;
    const bodyH = groups.length ? groups.reduce((a, g) => a + secH + g.reduce((s, it) => s + hOf(it), 0), 0) + 30 : 160, H = listTop + bodyH + 150;
    const cv = document.createElement("canvas"); cv.width = Wd; cv.height = H;
    const c = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
    const primary = css.getPropertyValue("--primary").trim(), dark = css.getPropertyValue("--dark").trim();
    const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    const fit = (t, max) => { if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
    c.fillStyle = "#FBFAF7"; c.fillRect(0, 0, Wd, H);
    const hh = 504;
    const g = c.createLinearGradient(48, 48, 48 + (Wd - 96) * .35, 48 + hh);
    g.addColorStop(0, primary); g.addColorStop(.55, mix(primary, dark, .6)); g.addColorStop(1, dark + "CD");
    c.save(); rr(48, 48, Wd - 96, hh, 48); c.clip();
    c.fillStyle = g; c.fillRect(48, 48, Wd - 96, hh);
    const sel = (x, y, R) => { for (const rot of [0, 45]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = (rot + 45 + i * 90) * Math.PI / 180; c[i ? "lineTo" : "moveTo"](x + R * Math.cos(a), y + R * Math.sin(a)); } c.closePath(); c.stroke(); } };
    const k = 2.75, stp = 46 * k;
    c.strokeStyle = "rgba(255,255,255,.065)"; c.lineWidth = k;
    for (let r = 0, y = 48 + stp / 2; y < 48 + hh + stp; y += stp * .86, r++) for (let x = 48 + (r % 2 ? 0 : stp / 2); x < Wd - 48 + stp; x += stp) sel(x, y, stp * .4);
    const big = hh * .62, bx = Wd - 48 - big * .35, by = 48 + hh * .48;
    c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 2 * k; sel(bx, by, big);
    c.strokeStyle = "rgba(255,255,255,.09)"; c.lineWidth = 1.4 * k; sel(bx, by, big * .66); sel(bx, by, big * .36);
    c.beginPath(); c.arc(bx, by, big * .12, 0, 7); c.stroke();
    c.restore();
    const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    const logo = await img("icons/hayrat_logo.png");
    if (logo) { c.fillStyle = "#fff"; c.beginPath(); c.arc(Wd - 158, 158, 70, 0, 7); c.fill(); c.drawImage(logo, Wd - 218, 98, 120, 120); }
    c.fillStyle = "rgba(255,255,255,.75)"; c.font = "bold 30px sans-serif"; c.letterSpacing = "4px"; c.fillText("HAFTALIK RAPOR", 96, 130);
    c.letterSpacing = "0px"; c.fillStyle = "#fff"; c.font = "bold 54px sans-serif"; c.fillText(fit(gname || "Hayrat Dua", Wd - 400), 96, 206);
    c.fillStyle = "rgba(255,255,255,.86)"; c.font = "500 34px sans-serif"; c.fillText(weekRange(st) + " (cuma 12:00 – cuma 12:00)", 96, 262);
    // üç sayı: cam şerit
    const gx = 88, gy = 310, gw = Wd - 176, gh = 202, colW = gw / 4;
    c.fillStyle = "rgba(255,255,255,.14)"; rr(gx, gy, gw, gh, 34); c.fill();
    c.textAlign = "center";
    WK_LABEL.forEach((l, kk) => {
      const cx = gx + colW * kk + colW / 2;
      if (kk) { c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(gx + colW * kk - 1.5, gy + 40, 3, gh - 80); }
      c.fillStyle = "#fff"; c.font = "500 84px sans-serif";
      c.fillText(String(done.filter(it => it.kind === kk).reduce((a, it) => a + wkCount(it), 0)), cx, gy + 108);
      c.fillStyle = "rgba(255,255,255,.75)"; c.font = "bold 24px sans-serif"; c.letterSpacing = "1.5px";
      l.forEach((w, j) => c.fillText(w, cx, gy + 150 + j * 30)); c.letterSpacing = "0px";
    });
    c.textAlign = "left";
    c.fillStyle = "#fff"; rr(48, listTop, Wd - 96, bodyH, 44); c.fill(); c.strokeStyle = "#E3E7E4"; c.lineWidth = 3; c.stroke();
    if (!groups.length) { c.textAlign = "center"; c.fillStyle = "#6B746E"; c.font = "36px sans-serif"; c.fillText("Bu hafta tamamlanan hatim ya da tur yok.", Wd / 2, listTop + bodyH / 2 + 12); c.textAlign = "left"; }
    let y = listTop + 14;
    groups.forEach(items => {
      const kk = items[0].kind;
      c.fillStyle = primary; c.font = "bold 28px sans-serif"; c.letterSpacing = "2px";
      c.fillText(`${WK_SECTION[kk]} · ${items.reduce((a, it) => a + wkCount(it), 0)}`, 92, y + 58); c.letterSpacing = "0px";
      y += secH;
      items.forEach(it => {
        const rowH = hOf(it);
        const x = 92;
        const maxW = Wd - 48 - 150 - x;
        c.fillStyle = "#1F2A24"; c.font = "bold 38px sans-serif"; c.fillText(fit(it.title, maxW), x, y + 58);
        c.fillStyle = "#6B746E"; c.font = "29px sans-serif"; wkLines(it).forEach((l, j) => c.fillText(l, x, y + 102 + j * lineH));
        c.fillStyle = primary; c.beginPath(); c.arc(Wd - 48 - 84, y + rowH / 2, 40, 0, 7); c.fill();
        c.fillStyle = "#fff"; c.font = "bold 38px sans-serif"; c.textAlign = "center"; c.fillText(String(wkCount(it)), Wd - 48 - 84, y + rowH / 2 + 13); c.textAlign = "left";
        y += rowH;
      });
    });
    c.textAlign = "center"; c.fillStyle = "#6B746E"; c.font = "30px sans-serif"; c.fillText("Allah kabul etsin.", Wd / 2, H - 82);
    c.font = "26px sans-serif"; c.fillText("Hayrat Dua uygulaması ile hazırlandı", Wd / 2, H - 40);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    const file = new File([blob], "haftalik-rapor.png", { type: "image/png" });
    const parts = WK_KINDS.map(kk => [kk, done.filter(it => it.kind === kk).reduce((a, it) => a + wkCount(it), 0)]).filter(([, n]) => n).map(([kk, n]) => `${n} ${WK_UNIT[kk]}`);
    const text = `${weekRange(st)} haftasında tamamlananlar: ${parts.length ? parts.join(", ") : "yok"}. Allah kabul etsin.`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    toast("Rapor indirildi; WhatsApp'tan ekleyerek gönderebilirsiniz");
  }
}

// ============================================================= OKUMA TAKİBİ (kişisel)
// Kayıt: users/{uid}/okuma/{eser} = { page, count, doneAt, updatedAt } — Android ile aynı yer.
// Sayfa sayıları Hayrat Neşriyat orta boy (18 satır) Osmanlıca baskıya göre; kapaklar covers/{slug}.webp
const ESERLER = [
  ["sozler", "Sözler", 664], ["lemalar", "Lem'alar", 743],
  ["sualar", "Şuâlar - 1", 544], ["sualar-2", "Şuâlar - 2", 752],
  ["mektubat", "Mektûbat - 1", 544], ["mektubat-2", "Mektûbat - 2", 448],
  ["zulfikar", "Zülfikār", 817], ["tilsimlar", "Tılsımlar", 320], ["siracun-nur", "Sirâcü'n-Nûr", 624],
  ["asa-yi-musa", "Asâ-yı Mûsâ", 576], ["mesnevi-i-nuriye", "Mesnevî-i Nûriye", 458],
  ["sikke-i-tasdik-i-gaybi", "Sikke-i Tasdîk-i Gaybî", 522], ["isaratul-i-caz", "İşârâtü'l-İ'câz", 528],
  ["genclik-rehberi", "Gençlik Rehberi", 96], ["hanimlar-rehberi", "Hanımlar Rehberi", 192], ["bes-risale", "Beş Risâle", 112],
  ["barla-lahikasi", "Barla Lâhikası", 617], ["kastamonu-lahikasi", "Kastamonu Lâhikası", 608],
  ["emirdag-lahikasi-1", "Emirdağ Lâhikası - 1", 512], ["emirdag-lahikasi-2", "Emirdağ Lâhikası - 2", 530],
  ["emirdag-lahikasi-3", "Emirdağ Lâhikası - 3", 460], ["emirdag-lahikasi-4", "Emirdağ Lâhikası - 4", 640],
  ["secme-lahikalar", "Seçme Lâhikalar", 316], ["muhakemat", "Muhâkemât", 320],
  ["nurun-ilk-kapisi", "Nur'un İlk Kapısı", 192], ["lahikaya-parlak-bir-zeyl", "Lâhikaya Parlak Bir Zeyl", 240],
].map(([slug, title, pages]) => ({ slug, title, pages }));

/** Türkçe harf ve şapkalardan bağımsız arama anahtarı: "Şuâlar" -> "sualar". */
const normTr = t => t.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c")
  .replace(/ö/g, "o").replace(/ü/g, "u").normalize("NFD").replace(/\p{M}+/gu, "");
const fmtDay = ms => new Date(ms).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });

function okumaPage() {
  setBar("Okuma Takibi", { back: () => go("#/") });
  let data = {}, q = "";
  const base = `users/${uid}/okuma`;
  const rec = e => data[e.slug];
  const isReading = r => (r?.page || 0) > 0;
  const pct = (e, p) => Math.max(0, Math.min(100, Math.floor(p * 100 / e.pages)));
  const cover = (e, cls) => `<img class="${cls}" src="covers/${e.slug}.webp" alt="" loading="lazy">`;
  const status = (e, r) => !r || (!isReading(r) && !(r.count > 0)) ? `${e.pages} sayfa`
    : isReading(r) ? `Sayfa ${r.page} / ${e.pages}`
    : "Okundu" + (r.doneAt ? ` · ${fmtDay(r.doneAt)}` : "") + (r.count > 1 ? ` · ${r.count} kez` : "");

  view.innerHTML = `<div class="okuma">
    <div class="hero motif"><div class="label">OKUNAN ESERLER</div><div class="big" id="ob"></div>
      <div class="ybar"><i id="obar"></i></div><div class="osub" id="os"></div></div>
    <div class="osearch">${I.search}<input id="oq" type="search" placeholder="Eser ara" autocomplete="off" spellcheck="false"><button id="ox" aria-label="Temizle" hidden>✕</button></div>
    <div id="orw"><div class="section" id="ort"></div><div id="orb"></div></div>
    <div class="section" id="oat"></div><div id="oab"></div>
    <p class="onote">Sayfa sayıları Hayrat Neşriyat orta boy (18 satır) Osmanlıca baskıya göredir.</p></div>`;
  const inp = $("#oq"), clr = $("#ox");
  inp.oninput = () => { q = inp.value.trim(); clr.hidden = !q; draw(); };
  inp.onkeydown = e => { if (e.key === "Enter") inp.blur(); };
  clr.onclick = () => { inp.value = ""; q = ""; clr.hidden = true; draw(); };

  function draw() {
    const done = ESERLER.filter(e => (rec(e)?.count || 0) > 0).length;
    const reading = ESERLER.filter(e => isReading(rec(e))).sort((a, b) => (rec(b).updatedAt || 0) - (rec(a).updatedAt || 0));
    const finishes = ESERLER.reduce((s, e) => s + (rec(e)?.count || 0), 0);
    $("#ob").textContent = `${done} / ${ESERLER.length}`;
    $("#obar").style.width = (done * 100 / ESERLER.length) + "%";
    $("#os").textContent = (reading.length ? `Şu an ${reading.length} eser okunuyor` : "Şu an okunan eser yok")
      + (finishes > done ? ` · toplam ${finishes} kez bitirildi` : "");

    // arama sırasında yalnızca sonuçlar görünsün
    $("#orw").hidden = !!q;
    $("#ort").textContent = "ŞU AN OKUDUKLARIM" + (reading.length ? ` · ${reading.length}` : "");
    $("#orb").innerHTML = reading.length ? reading.map(e => {
      const r = rec(e);
      return `<div class="card ocard tap" data-s="${e.slug}">${cover(e, "ocov lg")}<div class="grow">
        <div class="ot">${esc(e.title)}</div>
        <div class="sub">Sayfa ${r.page} / ${e.pages} · %${pct(e, r.page)}${r.count > 0 ? ` · daha önce ${r.count} kez okundu` : ""}</div>
        <div class="opb"><i style="width:${pct(e, r.page)}%"></i></div>
        <div class="obtns"><button class="tonal" data-p="${e.slug}">Sayfayı güncelle</button><button class="primary" data-f="${e.slug}">Bitirdim</button></div>
      </div></div>`;
    }).join("") : `<p class="sub" style="margin:8px 4px 0">Aşağıdaki listeden bir esere dokunup "Okumaya başla" deyin.</p>`;

    const nq = normTr(q);
    const shown = ESERLER.map((e, i) => [e, i]).filter(([e]) => !nq || normTr(e.title).includes(nq));
    $("#oat").textContent = q ? `ARAMA SONUÇLARI · ${shown.length}` : `TÜM ESERLER · ${ESERLER.length}`;
    $("#oab").innerHTML = shown.map(([e]) => {
      const r = rec(e), rd = isReading(r), dn = (r?.count || 0) > 0;
      const badge = rd ? `<span class="obadge pct">%${pct(e, r.page)}</span>` : dn ? `<span class="obadge ok">${I.tick}</span>` : "";
      return `<div class="orow tap ${rd ? "reading" : dn ? "done" : ""}" data-s="${e.slug}">${cover(e, "ocov")}
        <div class="grow"><div class="ot">${esc(e.title)}</div><div class="ost">${esc(status(e, r))}</div>
        ${rd ? `<div class="opb thin"><i style="width:${pct(e, r.page)}%"></i></div>` : ""}</div>${badge}</div>`;
    }).join("") || `<p class="sub" style="margin:8px 4px 0">"${esc(q)}" ile eşleşen eser yok.</p>`;

    const bySlug = s => ESERLER.find(e => e.slug === s);
    view.querySelectorAll("[data-s]").forEach(el => (el.onclick = () => actions(bySlug(el.dataset.s))));
    view.querySelectorAll("[data-p]").forEach(b => (b.onclick = ev => { ev.stopPropagation(); askPage(bySlug(b.dataset.p)); }));
    view.querySelectorAll("[data-f]").forEach(b => (b.onclick = ev => { ev.stopPropagation(); confirmFinish(bySlug(b.dataset.f)); }));
  }

  const save = (e, obj) => update(ref(db, `${base}/${e.slug}`), obj).catch(err => { toast("Kaydedilemedi: " + err.message, true); throw err; });
  const fail = err => toast("Kaydedilemedi: " + err.message, true);

  function actions(e) {
    const r = rec(e), count = r?.count || 0, again = count > 0 ? `${count + 1}. kez okunmuş olarak kaydedilir.` : null;
    const items = isReading(r) ? [
      { icon: I.edit, title: "Sayfa numarasını güncelle", desc: `Şu an ${r.page}. sayfadasınız.`, run: () => askPage(e) },
      { icon: I.check, title: "Bitirdim", desc: again || "Okundu olarak işaretlenir.", run: () => markDone(e) },
      { icon: I.refresh, title: "Okumayı bırak", desc: "Sayfa bilgisi silinir; okunma sayısı değişmez.", danger: true, run: () => stop(e) },
    ] : [
      { icon: I.book, title: count > 0 ? "Tekrar okumaya başla" : "Okumaya başla", desc: "Kaçıncı sayfada olduğunuzu yazın.", run: () => askPage(e) },
      { icon: I.check, title: "Okudum olarak işaretle", desc: again || "Daha önce okuduysanız işaretleyin.", run: () => markDone(e) },
    ];
    if (count > 0) items.push({ icon: I.minus, title: "Okunma sayısını azalt", desc: `Yanlışlıkla işaretlendiyse: ${count} → ${count - 1}`, danger: true, run: () => decrease(e) });
    menuSheet(`<div class="row" style="margin-top:16px">${cover(e, "ocov")}<div class="grow"><h2 style="margin:0">${esc(e.title)}</h2><p class="s">${esc(status(e, r))}</p></div></div>`, items);
  }

  function askPage(e) {
    const r = rec(e);
    inputSheet({
      title: e.title, sub: `Kaçıncı sayfadasınız? (Hayrat orta boy, ${e.pages} sayfa)`,
      placeholder: `Sayfa (1–${e.pages})`, button: "Kaydet", value: isReading(r) ? String(r.page) : "",
      onOk: v => {
        const n = Number(v);
        if (!/^\d+$/.test(v) || n < 1 || n > e.pages) return `1 ile ${e.pages} arasında bir sayı yazın`;
        save(e, { page: n, updatedAt: serverTimestamp() }).then(() => { if (n === e.pages) confirmFinish(e); }).catch(() => {});
        return null;
      },
    });
    const f = $("#sheet input"); f.inputMode = "numeric"; f.setAttribute("pattern", "[0-9]*");
  }

  function confirmFinish(e) {
    const count = rec(e)?.count || 0;
    confirmSheet({ title: `${e.title} bitti mi?`, ok: "Bitirdim",
      msg: count > 0 ? `Eser ${count + 1}. kez okunmuş olarak kaydedilir.` : "Eser okundu olarak işaretlenir.",
      onOk: () => markDone(e) });
  }
  function markDone(e) {
    const count = rec(e)?.count || 0;
    save(e, { page: null, count: count + 1, doneAt: serverTimestamp(), updatedAt: serverTimestamp() })
      .then(() => toast(`${e.title} okundu. Hayırlı olsun`)).catch(() => {});
  }
  function stop(e) {
    const count = rec(e)?.count || 0;
    (count === 0 ? remove(ref(db, `${base}/${e.slug}`)) : update(ref(db, `${base}/${e.slug}`), { page: null, updatedAt: serverTimestamp() })).catch(fail);
  }
  function decrease(e) {
    const r = rec(e); if (!r) return;
    (r.count <= 1 && !isReading(r) ? remove(ref(db, `${base}/${e.slug}`))
      : update(ref(db, `${base}/${e.slug}`), { count: Math.max(0, r.count - 1), doneAt: r.count <= 1 ? null : r.doneAt })).catch(fail);
  }

  draw();
  listen(base, (s, err) => {
    if (err) { toast("Okunamadı: " + err.message, true); return; }
    data = {};
    s.forEach(c => { const v = c.val() || {}; data[c.key] = { page: +v.page || 0, count: +v.count || 0, doneAt: +v.doneAt || 0, updatedAt: +v.updatedAt || 0 }; });
    draw();
  });
}

// ============================================================= AYARLAR
function settingsPage() {
  setBar("Ayarlar", { back: () => go("#/") });
  const draw = () => {
    const cur = store.color;
    view.innerHTML = `<div class="section">TEMA RENGİ</div><div class="card"><div class="sub">Uygulamanın ana rengini seçin</div>
      <div class="swatches">${PRESETS.map(([n, c]) => `<button class="sw ${c === cur ? "on" : ""}" data-c="${c}" style="${c === cur ? "color:" + c : ""}"><i style="background:${c}">${c === cur ? "✓" : ""}</i>${n}</button>`).join("")}
      <label class="sw ${PRESETS.some(p => p[1] === cur) ? "" : "on"}" style="position:relative"><i style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"></i>Özel renk
      <input type="color" id="cc" value="${cur}" style="position:absolute;inset:0;opacity:0"></label></div></div>
      <div class="section">PROFİL</div><div class="card">
        <div class="switch-row tap" id="rn"><div><div>Adınız</div><div class="sub">${esc(store.name)}</div></div>${I.chev}</div>
        <div class="switch-row tap" id="an"><div><div>Katkılarda adımı gizle</div><div class="sub">${store.anon ? `Listede “${ANON}” görünür` : "Katkılar listesinde adınız görünür"}</div></div><span class="tog ${store.anon ? "on" : ""}"></span></div></div>
      <div class="section">HESAP</div><div class="card">
        <div class="switch-row"><div><div>Kullanıcı adı</div><div class="sub">${esc(username())}</div></div></div>
        ${auth.currentUser && !auth.currentUser.isAnonymous ? `<div class="switch-row tap" id="pw"><div><div>Şifremi değiştir</div><div class="sub">Mevcut şifrenizle yeni şifre belirleyin</div></div>${I.chev}</div>` : ""}
        <div class="switch-row tap" id="lo"><div><div>Çıkış yap</div><div class="sub">Bu cihazdan hesabınızdan çıkın</div></div>${I.chev}</div></div>
      <div class="sub" style="text-align:center;margin-top:28px">Hayrat Dua · web sürümü 1.1</div>`;
    if ($("#pw")) $("#pw").onclick = changePassword;
    $("#lo").onclick = async () => {
      confirmSheet({ title: "Çıkış yapılsın mı?", msg: "Tekrar girmek için kullanıcı adınız ve şifreniz gerekir.", ok: "Çıkış yap", danger: true,
        onOk: async () => { await signOut(auth); store.name = ""; store.lastGroup = null; location.hash = ""; route(); } });
    };
    view.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => { store.color = b.dataset.c; applyTheme(); draw(); }));
    $("#cc").onchange = e => { store.color = e.target.value; applyTheme(); draw(); };
    $("#rn").onclick = () => inputSheet({ title: "Adınızı değiştirin", sub: "Katkılar listesinde görünecek adınız.", placeholder: "Adınız", button: "Kaydet", value: store.name,
      onOk: v => { if (!v) return "Ad boş olamaz"; store.name = v; renameEverywhere(); setTimeout(draw, 50); return null; } });
    $("#an").onclick = () => { store.anon = !store.anon; renameEverywhere(); toast(store.anon ? `Katkı listelerinde adınız gizlenecek` : "Katkı listelerinde adınız görünecek"); draw(); };
  };
  draw();
}


// ============================================================= GİRİŞ / KAYIT
// Kullanıcı adı + şifre (Firebase e-posta/şifre; e-posta = ad@hayratdua.app).
// Kayıt için geçerli bir davet kodu gerekir. Grup kurmak yalnızca yetkililere açık.
const DOMAIN = "hayratdua.app";
let loginBusy = false;
const username = () => (auth.currentUser?.email || "").split("@")[0];
function cleanUser(raw) {
  const m = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", I: "i", İ: "i", Ö: "o", Ş: "s", Ü: "u" };
  return [...raw.trim()].map(ch => m[ch] ?? ch.toLowerCase()).join("").replace(/ /g, ".").replace(/[^a-z0-9._-]/g, "");
}
function authMsg(e) {
  const c = (e && (e.code || e.message)) || "";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "Kullanıcı adı ya da şifre hatalı";
  if (/email-already-in-use|credential-already-in-use/.test(c)) return "Bu kullanıcı adı alınmış";
  if (/weak-password/.test(c)) return "Şifre en az 6 karakter olmalı";
  if (/network/.test(c)) return "İnternet bağlantısı yok";
  if (/too-many-requests/.test(c)) return "Çok fazla deneme yapıldı, biraz sonra tekrar deneyin";
  if (/operation-not-allowed|configuration-not-found/.test(c)) return "Kullanıcı adı ile giriş henüz açılmamış (Firebase ayarı)";
  return c;
}

function loginPage(mode = new URLSearchParams(location.search).get("kod") ? "register" : "login") {
  document.body.classList.remove("counter-page");
  $("#bar").hidden = true;
  const code0 = new URLSearchParams(location.search).get("kod") || "";
  const reg = mode === "register";
  view.innerHTML = `<div class="login-hero"><img src="icons/hayrat_logo.png" alt=""><div class="selam" role="img" aria-label="Esselâmu aleyküm"></div><div class="brand">HAYRAT DUA</div></div>
    <div class="login-card">
      <div class="seg"><button class="${reg ? "" : "on"}" id="tl">Giriş yap</button><button class="${reg ? "on" : ""}" id="tr">Kayıt ol</button></div>
      <h2>${reg ? "Kayıt ol" : "Hoş geldiniz"}</h2>
      <p class="s">${reg ? "Kayıt için bir grubun davet kodu gerekir. Kodu grubu kuran kişiden alın." : "Kullanıcı adınız ve şifrenizle giriş yapın."}</p>
      ${reg ? `<input class="field" id="fn" placeholder="Adınız (listelerde görünür)" autocomplete="name">` : ""}
      <input class="field" id="fu" placeholder="Kullanıcı adı" autocapitalize="none" autocorrect="off" autocomplete="username">
      <input class="field" id="fp" type="password" placeholder="Şifre (en az 6 karakter)" autocomplete="${reg ? "new-password" : "current-password"}">
      ${reg ? `<input class="field code" id="fc" inputmode="numeric" maxlength="6" placeholder="Davet kodu" value="${esc(code0)}">` : ""}
      <div class="err" id="fe"></div>
      <button class="primary" id="go">${reg ? "Kayıt ol ve gruba katıl" : "Giriş yap"}</button>
      <p class="s" style="text-align:center;margin-top:14px;font-size:12.5px">${reg ? "Kullanıcı adınızı ve şifrenizi unutmayın; başka cihazda da bunlarla girersiniz." : "Hesabınız yoksa “Kayıt ol” sekmesinden, aldığınız davet koduyla kayıt olun."}</p>
    </div>`;
  addEyes(view);
  $("#tl").onclick = () => loginPage("login");
  $("#tr").onclick = () => loginPage("register");
  const err = $("#fe");
  $("#go").onclick = async () => {
    err.textContent = "";
    const name = reg ? $("#fn").value.trim() : "";
    const u = cleanUser($("#fu").value), p = $("#fp").value, code = reg ? $("#fc").value.trim() : "";
    if (u.length < 3) return (err.textContent = "Kullanıcı adı en az 3 karakter olmalı");
    if (p.length < 6) return (err.textContent = "Şifre en az 6 karakter olmalı");
    if (reg && !name) return (err.textContent = "Adınızı yazın");
    if (reg && code.length !== 6) return (err.textContent = "Davet kodu 6 haneli olmalı");
    $("#go").disabled = true; loginBusy = true;
    try {
      if (!reg) {
        if (auth.currentUser?.isAnonymous) await signOut(auth);
        const r = await signInWithEmailAndPassword(auth, `${u}@${DOMAIN}`, p);
        uid = r.user.uid;
        const s = await get(ref(db, `users/${uid}/name`)).catch(() => null);
        store.name = s?.val() || u;
        store.lastGroup = null;
      } else {
        if (!auth.currentUser) await signInAnonymously(auth);
        const gid = (await get(ref(db, `codes/${code}`))).val();
        if (!gid) throw { code: "x", message: "Bu davet kodu geçersiz" };
        if ((await get(ref(db, `usernames/${u}`))).exists()) throw { code: "auth/email-already-in-use" };
        const cred = EmailAuthProvider.credential(`${u}@${DOMAIN}`, p);
        const r = await linkWithCredential(auth.currentUser, cred);
        await r.user.getIdToken(true);
        uid = r.user.uid;
        await update(ref(db), {
          [`usernames/${u}`]: uid, [`users/${uid}/name`]: name, [`users/${uid}/username`]: u,
          [`groups/${gid}/members/${uid}`]: name, [`users/${uid}/groups/${gid}`]: true,
        });
        store.name = name; store.lastGroup = gid;
      }
      loginBusy = false;
      $("#bar").hidden = false;
      if (location.search) history.replaceState(null, "", location.pathname);
      location.hash = store.lastGroup ? `#/g/${store.lastGroup}` : "#/";
      route();
    } catch (e) {
      loginBusy = false; $("#go").disabled = false;
      err.textContent = e.code === "x" ? e.message : authMsg(e);
    }
  };
}

// ============================================================= başlangıç
view.innerHTML = `<div class="empty">Bağlanıyor…</div>`;
onAuthStateChanged(auth, user => {
  uid = user ? user.uid : null;
  if (user && !user.isAnonymous && !location.hash && store.lastGroup) location.hash = `#/g/${store.lastGroup}`;
  if (!loginBusy) route();
});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
