import { FIREBASE_CONFIG } from './config.js';
import { makeStore } from './store.js';
import * as K from './golf.js';
import * as A from './analysis.js';
import * as S from './sidegames.js';
import qrcode from './vendor/qrcode.mjs';
import { initLang, tr, shortDate } from './i18n.js';
import { createMap, createReplay, satLayer, nativeZoom, srcTpl, chosenSource, sourceNz, findSources, CLUB_MAIN, CLUB_SUB, CLUB_ORDER, clubCat, SAT, personIcon, searchCourses, importOSM } from './map.js';

const APPVER = '2.36.0';
const $app = document.getElementById('app');
const Q = new URLSearchParams(location.search), MOCK = Q.has('mock');
const DEV = MOCK ? sessionStorage : localStorage;   // ตัวตนของเครื่อง (mock = แยกต่อแท็บเพื่อทดสอบ)
const { hk } = K;
let ST = null, UID = null, G = null, CODE = null, ME = null, unsub = null, online = true, firstSnap = true, pending = false, mapObj = null, gps = null, gpsWatch = null, lastPosSent = 0, lastPos = null, LOCS = {}, locUnsub = null, liveMap = null;
const UI = { view: 'loading', tab: 'hole', cur: 0, editPid: null, sortBy: 'gross', joinMeta: null, pinOk: false, courses: {} };

/* ---------- local storage helpers ---------- */
const jget = (s, k, d) => { try { return JSON.parse(s.getItem(k)) ?? d; } catch (e) { return d; } };
const jset = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch (e) {} };
const ids = () => jget(DEV, 'golf2_ids', {}), setId = (c, v) => { const o = ids(); if (v) o[c] = v; else delete o[c]; jset(DEV, 'golf2_ids', o); };
const myGames = () => jget(DEV, 'golf2_games', []);
// ลบก๊วนออกจากเครื่องนี้ (รายการล่าสุด + ข้อมูลที่เก็บไว้)
function forgetGame(code) {
  jset(DEV, 'golf2_games', myGames().filter(x => x.code !== code)); setId(code, null);
  ['golf2_cache_', 'golf2_outbox_', 'golf2_geo_', 'golf2_geop_', 'golf2_cur_', 'golf2_pin_', 'golf2_seen_'].forEach(k => DEV.removeItem(k + code));
  const a = jget(DEV, 'golf2_active', null); if (a && a.code === code) jset(DEV, 'golf2_active', null);
}
const addMyGame = g => { const a = myGames().filter(x => x.code !== g.code); a.unshift(g); jset(DEV, 'golf2_games', a.slice(0, 15)); };
const PREF = { unit: 'y', sun: false, wake: true, sat: true, shots: true, ...jget(localStorage, 'golf2_prefs', {}) };
const setPref = (k, v) => { PREF[k] = v; jset(localStorage, 'golf2_prefs', PREF); };
let HIST = jget(localStorage, 'golf2_hist', []);

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function thDate(s) { return shortDate(s); }
function ago(t) { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'เมื่อกี้' : s < 3600 ? Math.round(s / 60) + ' นาทีที่แล้ว' : Math.round(s / 3600) + ' ชม.ที่แล้ว'; }
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const COLORS = ['#2e7d32', '#ef6c00', '#6a1b9a', '#1565c0', '#c62828', '#00838f', '#5d4037', '#ad1457', '#558b2f', '#283593', '#f9a825', '#4527a0', '#00695c', '#d84315', '#37474f', '#8e24aa', '#0277bd', '#9e9d24', '#6d4c41', '#e91e63'];
function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', a = new Uint32Array(6); crypto.getRandomValues(a); return [...a].map(x => A[x % A.length]).join(''); }
const slug = s => s.trim().toLowerCase().replace(/[.#$\[\]\/\s]+/g, '-').slice(0, 60);

/* ---------- dialogs ---------- */
function dlg(html, bind) { const d = document.createElement('div'); d.className = 'dlg'; d.innerHTML = `<div class="dlgbox">${html}</div>`; document.body.appendChild(d); bind && bind(d); return d; }
function ask(msg) { return new Promise(res => { dlg(`<p>${esc(msg)}</p><div class="grid2"><button class="btn sec" data-r="0">ยกเลิก</button><button class="btn" data-r="1">ตกลง</button></div>`, d => d.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; d.remove(); res(b.dataset.r === '1'); })); }); }
function info(title, html) { dlg(`<h3 style="margin:0 0 10px;color:#1b5e20">${title}</h3><div style="text-align:left;font-size:15px;line-height:1.6">${html}</div><button class="btn full" data-r>ปิด</button>`, d => d.addEventListener('click', e => { if (e.target.closest('[data-r]')) d.remove(); })); }
function choose(title, opts) { return new Promise(res => { dlg(`<p><b>${title}</b></p>${opts.map(([v, t]) => `<button class="btn sec full" data-v="${v}">${t}</button>`).join('')}<button class="btn red full" data-v="">ยกเลิก</button>`, d => d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; d.remove(); res(b.dataset.v || null); })); }); }
// เลือกไม้ 2 ขั้น: ประเภท → เบอร์ (จำเบอร์ล่าสุดของแต่ละประเภท)
function chooseClub(title = 'ตีด้วยไม้อะไร?') { return new Promise(res => {
  const last = jget(localStorage, 'golf2_lastclub', {}), d = dlg(''), box = d.querySelector('.dlgbox');
  const step1 = () => { box.innerHTML = `<p><b>${title}</b></p><div class="cmain">${CLUB_MAIN.map(([c, t]) => `<button data-c="${c}"><b>${c}</b><small>${CLUB_SUB[c] ? (last[c] ? 'ล่าสุด ' + last[c] + ' ›' : 'เลือกเบอร์ ›') : t}</small></button>`).join('')}</div><button class="btn red full" data-x="1">ยกเลิก</button>`; };
  const step2 = c => { box.innerHTML = `<p><b>${c} · เบอร์อะไร?</b></p><div class="cnum">${CLUB_SUB[c].map(n => `<button data-v="${n}" class="${last[c] === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <button class="btn sec full" data-v="${c}">ไม่ระบุเบอร์ (${c})</button><button class="btn sec full" data-back="1">‹ เปลี่ยนประเภทไม้</button>`; };
  step1();
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x) { d.remove(); res(null); return; }
    if (b.dataset.back) { step1(); return; }
    if (b.dataset.c) { const c = b.dataset.c; if (CLUB_SUB[c]) step2(c); else { d.remove(); res(c); } return; }
    if (b.dataset.v) { const v = b.dataset.v, cat = clubCat(v); if (v !== cat) { last[cat] = v; jset(localStorage, 'golf2_lastclub', last); } d.remove(); res(v); } });
}); }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }

/* ---------- กันหลุด: แคชก๊วนไว้ในเครื่อง + คิวรอส่ง (ส่งซ้ำจนเซิร์ฟเวอร์ยืนยัน) ---------- */
let OUT = {}, cacheTimer = null;
const ckey = () => 'golf2_cache_' + CODE, okey = () => 'golf2_outbox_' + CODE;
function loadOutbox() { OUT = jget(DEV, okey(), {}); }
function saveOutbox() { jset(DEV, okey(), OUT); hdr(); }
function saveCache() { clearTimeout(cacheTimer); const code = CODE, g = G; cacheTimer = setTimeout(() => { if (g && code) jset(DEV, 'golf2_cache_' + code, g); }, 300); }
function setIn(o, rel, v) { const ks = rel.split('/'); let x = o; ks.slice(0, -1).forEach(k => { if (typeof x[k] !== 'object' || x[k] === null) x[k] = {}; x = x[k]; }); const l = ks[ks.length - 1]; if (v === null || v === undefined) delete x[l]; else x[l] = JSON.parse(JSON.stringify(v)); }
// เขียนข้อมูลก๊วน: แสดงผลทันที → เก็บในคิวในเครื่อง → ส่งขึ้นเซิร์ฟเวอร์ (ปิดแอป/เน็ตหลุด ก็ส่งต่อเองเมื่อกลับมา)
function gw(rel, v) {
  if (rel.startsWith('meta/') && G && !isHost()) return; // ข้อมูลก๊วน แก้ได้เฉพาะคนสร้าง
  OUT[rel] = { v: v ?? null, seq: Date.now() + Math.random() }; saveOutbox();
  if (G) { setIn(G, rel, v); saveCache(); refresh(); }
  push(rel);
}
function push(rel) {
  const e = OUT[rel], code = CODE; if (!e || !ST) return;
  ST.set(`games/${code}/${rel}`, e.v).then(() => { if (CODE === code && OUT[rel] && OUT[rel].seq === e.seq) { delete OUT[rel]; saveOutbox(); } }).catch(err => {
    // เซิร์ฟเวอร์ไม่ให้แก้ (ไม่ใช่ข้อมูลของเรา) → ทิ้งรายการนี้ แล้วดึงค่าจริงกลับมาแสดง
    if (!/permission/i.test(err?.code || err?.message || '') || CODE !== code) return;
    delete OUT[rel]; saveOutbox(); toast('แก้ได้เฉพาะข้อมูลของตัวเอง');
    ST.get('games/' + code).then(g => { if (CODE === code && g) onGame(g); }).catch(() => {});
  });
}
function flushOutbox() { Object.keys(OUT).forEach(push); }
function refresh() {
  if (UI.view !== 'game' || !G) return;
  if (UI.tab === 'map' && mapObj) { mapObj.update(false); hdr(); return; }
  if (document.activeElement && document.activeElement.matches('#app input,#app textarea,#app select')) { pending = true; hdr(); return; }
  render();
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
// กลับมาที่แอป (เปิดจอ/สลับแอปกลับมา/เน็ตกลับมา): ต่อเน็ตใหม่ ส่งของค้าง เปิด GPS ใหม่
function onResume() {
  if (document.visibilityState === 'hidden') { stopGps(); return; } // พับจอ/สลับแอป → ปิด GPS ประหยัดแบต
  if (document.visibilityState !== 'visible') return;
  lastTouch = Date.now(); keepAwake(); if (!ST) return;
  ST.reconnect(); flushOutbox();
  if (UI.view === 'game' && G) { stopGps(); startGps(); sendLoc(true); autoDraw(); refresh(); }
}
document.addEventListener('visibilitychange', onResume);
addEventListener('pageshow', onResume); addEventListener('focus', onResume); addEventListener('online', onResume);
const ACTIVE_MS = 36 * 3600e3;
function setActive(code) { jset(DEV, 'golf2_active', code ? { code, t: Date.now() } : null); }

/* ---------- สแกน QR ในแอป (ใช้ได้ทั้ง iPhone/Android, แอปบนหน้าจอโฮมด้วย) ---------- */
function loadScript(src) { return new Promise((res, rej) => { if (window.jsQR) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function parseGangCode(t) {
  try { const u = new URL(t); const g = u.searchParams.get('g'); if (g) return g.toUpperCase().slice(0, 6); } catch (e) {}
  const m = String(t).trim().toUpperCase().match(/^[A-Z0-9]{6}$/); return m ? m[0] : null;
}
async function scanQR() {
  let stream = null;
  const d = dlg(`<p><b>📷 สแกน QR ก๊วน</b></p><div class="qrscan"><video playsinline muted autoplay></video><div class="qrframe"></div></div><p class="muted" id="qrmsg"></p><button class="btn red full" data-x="1">ปิด</button>`);
  const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); d.remove(); };
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) stop(); });
  try { await loadScript('vendor/jsQR.js'); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (e) { const m = d.querySelector('#qrmsg'); if (m) m.textContent = 'เปิดกล้องไม่ได้ · กดอนุญาตให้ใช้กล้อง หรือพิมพ์รหัสก๊วนแทน'; return; }
  if (!d.isConnected) { stream.getTracks().forEach(t => t.stop()); return; }
  const v = d.querySelector('video'); v.srcObject = stream; try { await v.play(); } catch (e) {}
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const tick = () => {
    if (!d.isConnected) return;
    if (v.readyState >= 2 && v.videoWidth) {
      const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = v.videoWidth * k; c.height = v.videoHeight * k;
      x.drawImage(v, 0, 0, c.width, c.height);
      const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
      if (r && r.data) { const code = parseGangCode(r.data); if (code) { stop(); toast('เจอก๊วน ' + code + ' ✓'); go(code); return; } }
    }
    requestAnimationFrame(tick);
  };
  tick();
}

// สีแท่นที: แดง เหลือง ขาว น้ำเงิน ดำ
const TEES = [['Red', '#e53935', 'แดง'], ['Gold', '#fdd835', 'เหลือง'], ['White', '#ffffff', 'ขาว'], ['Blue', '#1e88e5', 'น้ำเงิน'], ['Black', '#212121', 'ดำ']];
const teeIs = (cur, v) => { const c = String(cur || '').trim().toLowerCase(); return c === v.toLowerCase() || (v === 'Gold' && c === 'yellow'); };
function teePick(cur, attrs) { return `<div class="teepick">${TEES.map(([v, c, l]) => `<button type="button" ${attrs(v)} class="${teeIs(cur, v) ? 'on' : ''}"><i style="background:${c}"></i>${l}</button>`).join('')}</div>`; }
/* ---------- boot / routing ---------- */
async function boot() {
  initLang(PREF.lang); applyPrefs();
  try { ST = await makeStore(FIREBASE_CONFIG); } catch (e) { ST = null; }
  if (!ST) { UI.view = 'nocfg'; render(); return; }
  try { UID = await ST.auth(); } catch (e) {
    const c = String(e.code || e.message || '');
    UI.err = c.includes('configuration-not-found') || c.includes('operation-not-allowed') ? 'ระบบยังตั้งค่าไม่เสร็จ: ต้องเปิด Anonymous ใน Firebase Authentication ก่อน (คนสร้างแอป)'
      : c.includes('network') ? 'ยังเชื่อมต่ออินเทอร์เน็ตไม่ได้ · เปิดแอปครั้งแรกต้องมีเน็ต' : e.message;
    UI.view = 'err'; render(); return; }
  ST.online(v => { const was = online; online = v; hdr(); if (v && !was) onResume(); });
  CODE = (Q.get('g') || '').toUpperCase() || null;
  if (!CODE) { // เปิดแอปใหม่ (เช่น iPhone ปิดแอปไปเอง) → กลับเข้าก๊วนที่เล่นอยู่ทันที
    const a = jget(DEV, 'golf2_active', null);
    if (a && Date.now() - a.t < ACTIVE_MS && ids()[a.code]) { CODE = a.code; const u = new URL(location.href); u.searchParams.set('g', CODE); history.replaceState({}, '', u); }
  }
  if (CODE) history.pushState({}, '', location.href); // กันปุ่มย้อนกลับของ Android หลุดออกจากแอป
  route();
}
function setUrl(code) { const u = new URL(location.href); if (code) u.searchParams.set('g', code); else u.searchParams.delete('g'); history.pushState({}, '', u); }
function go(code) { if (!code) setActive(null); setUrl(code); CODE = code; route(); }
// ปุ่มย้อนกลับ (Android): ปิดหน้าต่าง → กลับแท็บจดสกอร์ → ไม่หลุดออกจากก๊วน
addEventListener('popstate', () => {
  const nc = (new URLSearchParams(location.search).get('g') || '').toUpperCase() || null;
  const keep = () => { const u = new URL(location.href); u.searchParams.set('g', CODE); history.pushState({}, '', u); };
  if (UI.liveFull) { UI.liveFull = false; document.body.classList.remove('noscroll'); if (UI.view === 'game' && CODE) keep(); render(); return; }
  if (window.__hvClose) { window.__hvClose(); if (UI.view === 'game' && CODE) keep(); return; } // ปิดมุมมองหลุมเต็มจอ
  const d = document.querySelector('.dlg');
  if (d && UI.view === 'game') { d.remove(); keep(); return; }
  if (UI.view === 'game' && CODE) { keep(); if (UI.tab !== 'hole') { UI.tab = 'hole'; jset(DEV, 'golf2_tab', 'hole'); render(); scrollTo(0, 0); } else toast('ยังอยู่ในก๊วน · กลับหน้าแรกได้ที่แท็บ 👥 ก๊วน'); return; }
  CODE = nc; route();
});
async function route() {
  if (locUnsub) { locUnsub(); locUnsub = null; LOCS = {}; } if (liveMap) { liveMap.m.remove(); liveMap = null; }
  if (unsub) { unsub(); unsub = null; } if (geoUnsub) { geoUnsub(); geoUnsub = null; geoCache = null; } if (mapObj) { mapObj.destroy(); mapObj = null; } G = null; firstSnap = true; stopGps();
  if (!CODE) { UI.view = 'home'; render(); ST.get('courses').then(c => { UI.courses = c || {}; if (UI.view === 'home' || UI.view === 'create') render(); }).catch(() => {}); return; }
  const id = ids()[CODE], cached = id ? jget(DEV, ckey(), null) : null;
  loadOutbox();
  if (id && cached && cached.meta && cached.players?.[id.pid]) { // มีข้อมูลในเครื่อง → เปิดได้ทันทีแม้ไม่มีเน็ต
    ME = id.pid; UI.editPid = ME; UI.view = 'game'; UI.tab = jget(DEV, 'golf2_tab', 'hole');
    G = cached; G.meta.code = CODE; for (const r in OUT) setIn(G, r, OUT[r].v);
    UI.cur = Math.min(jget(DEV, 'golf2_cur_' + CODE, 0), K.nHoles(G) - 1); setActive(CODE); render();
  } else {
    UI.view = 'loading'; render();
    let meta = null, err = null; try { meta = await withTimeout(ST.get('games/' + CODE + '/meta'), 12000); } catch (e) { err = e; }
    if (!meta) { UI.view = err ? 'nonet' : 'notfound'; render(); return; }
    if (!id) { // PIN already on this device (e.g. put there by an event page on this site) → skip asking for it
      const sp = jget(DEV, 'golf2_pin_' + CODE, null);
      UI.view = 'join'; UI.joinMeta = meta; UI.pinOk = !!sp && (await sha(CODE + ':' + sp)) === meta.pinHash; render(); return;
    }
    ME = id.pid; UI.editPid = ME; UI.view = 'game'; UI.tab = jget(DEV, 'golf2_tab', 'hole');
    UI.cur = jget(DEV, 'golf2_cur_' + CODE, 0); setActive(CODE);
  }
  flushOutbox();
  unsub = ST.on('games/' + CODE, g => onGame(g));
  locUnsub = ST.on('locs/' + CODE, v => { LOCS = v || {}; if (mapObj) mapObj.people(); updateLiveMap(); });
  geoCache = jget(DEV, 'golf2_geo_' + CODE, null); geoChanged();
  geoUnsub = ST.on('geos/' + CODE, v => {
    const pend = jget(DEV, 'golf2_geop_' + CODE, 0);
    if (pend && geoCache && (v?.t || 0) < (geoCache.t || 0)) { ST.set('geos/' + CODE, geoCache).then(() => jset(DEV, 'golf2_geop_' + CODE, 0)); return; } // ของในเครื่องใหม่กว่า → ส่งขึ้น
    geoCache = v; jset(DEV, 'golf2_geo_' + CODE, v); geoChanged();
  });
}
function onGame(g) {
  if (!g || !g.meta) { if (!Object.keys(OUT).length) forgetGame(CODE); UI.view = 'notfound'; render(); return; }
  for (const r in OUT) setIn(g, r, OUT[r].v); // ของที่ยังส่งไม่สำเร็จ ให้แสดงค่าล่าสุดของเครื่องนี้
  g.meta.code = CODE; G = g; saveCache(); setActive(CODE);
  if (!G.players?.[ME]) { setId(CODE, null); toast('คุณไม่ได้อยู่ในก๊วนนี้แล้ว'); route(); return; }
  if (firstSnap && !amWatch()) { const p = G.pos?.[ME]; if (p && p.hole == null) sendHole(UI.cur); else if (!p) sendHole(UI.cur); UI.cur = Math.min(UI.cur, K.nHoles(G) - 1); }
  addMyGame({ code: CODE, name: G.meta.course || 'รอบกอล์ฟ', date: G.meta.date });
  autoDraw(); drawPopups();
  firstSnap = false;
  refresh();
}
document.addEventListener('focusout', () => setTimeout(() => { if (pending && !(document.activeElement && document.activeElement.matches('#app input,#app textarea'))) { pending = false; render(); } }, 50));

/* ---------- money draw (ทุกเครื่องพยายามสุ่ม แต่ transaction ให้ผลเดียว) ---------- */
// สุ่มเมื่อทุกคนจดครบ และไม่มีใครแก้คะแนนหลุมนั้นมา 20 วินาที (เผื่อแก้ตัวเลข)
const DRAW_DELAY = Q.has('fast') ? 0 : 20000;
function lastEdit(i) { return Math.max(0, ...K.players(G).map(p => K.ent(G, p.id, i)?.t || 0)); }
function autoDraw() {
  if (!G) return;
  const n = K.players(G).length; if (n < 2 || !K.moneyOn(G)) return;
  for (let i = 0; i < K.nHoles(G); i++) if (K.holeDone(G, i) && !G.draws?.[hk(i)] && Date.now() - lastEdit(i) >= DRAW_DELAY)
    ST.txn(`games/${CODE}/draws/${hk(i)}`, cur => cur || K.newDraw(G, n)).catch(() => {});
}
setInterval(() => { if (UI.view === 'game') autoDraw(); }, 4000);
function drawPopups() {
  const key = 'golf2_seen_' + CODE, seen = jget(DEV, key, {});
  const fresh = Object.keys(G.draws || {}).filter(h => !seen[h]);
  fresh.forEach(h => seen[h] = 1); jset(DEV, key, seen);
  if (firstSnap || !fresh.length || !K.moneyOn(G)) return;
  fresh.forEach(h => showDraw(+h.slice(1)));
}
// ชื่อช่องเงิน: L ช่องแรก = อันดับท้าย, ที่เหลือ = สุ่มครั้งที่ 1..R
function mlab(L, R, k) {
  if (k < L) return k === 0 ? 'อันดับสุดท้าย' : k === 1 ? 'รองสุดท้าย' : `<span>อันดับท้ายที่</span> ${k + 1}`;
  return R === 1 ? '🎲 สุ่ม 1 อันดับ' : `🎲 <span>สุ่มครั้งที่</span> ${k - L + 1}`;
}
// คำอธิบายสุ่มซวย เช่น "2 อันดับท้ายเสีย + สุ่มอีก 1 อันดับจากทุกคน · จ่ายสูงสุด 300 บาท/คน"
function kinDesc(L, R, cap) {
  const t = L && R ? `${L} <span>อันดับท้ายเสีย</span> + <span>สุ่มอีก</span> ${R} <span>อันดับจากทุกคน</span>` : L ? `${L} <span>อันดับท้ายเสียทุกหลุม</span>` : R ? `<span>สุ่ม</span> ${R} <span>อันดับทุกหลุม</span>` : '<span>ยังไม่ได้เลือกจำนวนคนซวย</span>';
  return t + (cap ? ` · 🔒 <span>จ่ายสูงสุด</span> ${cap} <span>บาท/คน</span>` : '');
}
function hitLabel(h, mo) {
  if (h.kind === 'last') return `${mlab(99, 0, h.j)} <span class="muted">(${h.rank})</span>`;
  return mo.picks.length === 1 ? `<span>🎲 สุ่มได้อันดับ</span> <b>${h.rank}</b>` : `<span>ครั้งที่</span> ${h.k + 1}: <span>อันดับ</span> <b>${h.rank}</b>`;
}
// ปุ่ม − ตัวเลข ＋ (จำนวนคนซวย)
const stepBox = (lab, attrs, v, dis = '') => `<div><label class="lb" style="margin-top:0">${lab}</label><div class="cnt"><button type="button" ${dis} ${attrs} data-d="-1">−</button><b>${v}</b><button type="button" ${dis} ${attrs} data-d="1">＋</button></div></div>`;
function showDraw(i) {
  const d = dlg(`<p><b>🎲 สุ่มเงินหลุม ${i + 1}</b></p><div class="dice">🎲</div><p class="muted">กำลังสุ่ม...</p>`);
  setTimeout(() => {
    const mo = K.holeMoney(G, i), P = G.players || {}, cap = K.kinCap(G), my = mo.pay[ME] || 0;
    const before = i ? K.kinTotal(G, ME, i - 1).paid : 0, after = K.kinTotal(G, ME, i).paid, real = after - before;
    const mine = amWatch() ? '<p>👀 ลุ้นอย่างเดียว</p>' : !my ? '<p>คุณรอด 😎</p>'
      : cap && real < my ? `<p class="pay">คุณโดน ${my} บาท</p><p>🔒 <span>ครบเพดาน</span> ${cap} <span>บาทแล้ว</span> · ${real ? `<span>จ่ายจริง</span> ${real} <span>บาท</span>` : '<span>ไม่ต้องจ่ายเพิ่ม</span> 😎'}</p>`
      : `<p class="pay">คุณเสีย ${my} บาท 😅</p>${cap ? `<p class="muted" style="font-size:12px">🔒 <span>รวมแล้ว</span> ${after}/${cap} <span>บาท</span></p>` : ''}`;
    d.querySelector('.dlgbox').innerHTML = `<p><b>${mo.picks.length ? '🎲 ผลสุ่มหลุม' : '💸 คนซวยหลุม'} ${i + 1}</b></p>${mo.hits.map(h => `<div class="pick"><span>${hitLabel(h, mo)}<br><b>${h.who.map(id => esc(P[id]?.name)).join(', ')}</b></span><span class="pay">${h.amount}฿</span></div>`).join('') || '<p class="muted">ไม่มีใครโดน</p>'}
      ${mine}<button class="btn full" data-r>ตกลง</button>`;
    d.addEventListener('click', e => { if (e.target.closest('[data-r]')) d.remove(); });
  }, 1400);
}

/* ---------- GPS ---------- */
// ปกติ: ติดตาม GPS ต่อเนื่อง · โหมดประหยัดแบต: ขอตำแหน่งทุก 1 นาที (ยกเว้นหน้าแผนที่ที่ต้องวัดระยะสด)
let gpsPoll = null;
// GPS ให้นิ่งและแม่นขึ้น: เก็บค่าที่อ่านได้ช่วง 5 วิล่าสุด ทิ้งค่าที่คลาดเคลื่อนมาก แล้วเฉลี่ยถ่วงน้ำหนักตามความแม่น (1/acc²)
let fixes = [];
function fuse(list) {
  const best = Math.min(...list.map(f => f.acc)), use = list.filter(f => f.acc <= Math.max(12, best * 2.5));
  let w = 0, la = 0, ln = 0; use.forEach(f => { const k = 1 / Math.max(3, f.acc) ** 2; w += k; la += f.lat * k; ln += f.lng * k; });
  return { lat: la / w, lng: ln / w, acc: Math.max(2, Math.round(1 / Math.sqrt(w))), n: use.length };
}
function onFix(p) {
  const now = Date.now(), f = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy || 99, t: now };
  fixes = fixes.filter(x => now - x.t < 5000 && K.dist([x.lat, x.lng], [f.lat, f.lng]) < Math.max(15, x.acc + f.acc)); fixes.push(f);
  gps = { ...fuse(fixes), raw: f.acc, t: now };
  checkLeftGreen();
  if (mapObj) mapObj.gps();
  if (UI.tab === 'hole') { const el = document.getElementById('gpsd'); if (el) el.innerHTML = gpsLine(); }
  sendLoc();
}
function startGps() {
  if (gpsWatch != null || gpsPoll != null || !navigator.geolocation || document.visibilityState === 'hidden') return;
  const opt = { enableHighAccuracy: true, maximumAge: PREF.eco ? 30000 : 5000, timeout: 20000 };
  if (PREF.eco && UI.tab !== 'map') {
    const once = () => navigator.geolocation.getCurrentPosition(onFix, () => {}, opt);
    once(); gpsPoll = setInterval(once, 60000);
  } else gpsWatch = navigator.geolocation.watchPosition(onFix, () => {}, opt);
}
// ส่งตำแหน่งตัวเองให้เพื่อนเห็น: ทุก ~5 วิเมื่อขยับเกิน 5 ม. และอย่างน้อยทุก 30 วิ (ประหยัดแบต: 1 นาที / 10 ม. / 2 นาที)
function sendLoc(force) {
  if (!CODE || !ME || !gps || UI.view !== 'game' || amWatch()) return;
  const now = Date.now(), moved = lastPos ? K.dist([lastPos.lat, lastPos.lng], [gps.lat, gps.lng]) : 1e9;
  const [gap, mv, beat] = PREF.eco ? [60000, 10, 120000] : [5000, 5, 30000];
  if (!force && (now - lastPosSent < gap || (moved < mv && now - lastPosSent < beat))) return;
  lastPosSent = now; lastPos = { ...gps };
  ST.set(`locs/${CODE}/${ME}`, { lat: +gps.lat.toFixed(6), lng: +gps.lng.toFixed(6), acc: Math.round(gps.acc || 0), gt: now });
}
setInterval(() => sendLoc(), 10000);
function stopGps() { if (gpsWatch != null) { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; } if (gpsPoll != null) { clearInterval(gpsPoll); gpsPoll = null; } }
let geoCache = null, geoUnsub = null; // แผนที่สนามของก๊วน (เก็บในเครื่องด้วย ใช้ได้ตอนไม่มีเน็ต)
window.__wiz = () => { UI.tab = 'map'; jset(DEV, 'golf2_tab', 'map'); render(); setTimeout(() => mapObj && mapObj.wizard(), 300); };
function geoChanged() { autoTiles(); const el = document.getElementById('gpsd'); if (el) el.innerHTML = gpsLine(); if (mapObj) mapObj.setGeo(geoCache); updateLiveMap(); if (UI.view === 'game' && UI.tab === 'gang') refresh(); }
function saveGeo(g) {
  if (g) g.t = Date.now();
  geoCache = g; jset(DEV, 'golf2_geo_' + CODE, g); jset(DEV, 'golf2_geop_' + CODE, 1); geoChanged();
  const code = CODE; ST.set('geos/' + code, g).then(() => { if (CODE === code) jset(DEV, 'golf2_geop_' + code, 0); }).catch(() => {});
}
const geoStat = g => { const nh = Object.values(g?.holes || {}).filter(h => h.green).length, nf = (g?.features || []).length; return { nh, nf, ok: nh > 0 || nf > 0 }; };

/* ---------- ค้นหา / ดาวน์โหลดแผนที่สนาม ---------- */
function courseSearchDialog(initial) { return new Promise(res => {
  const d = dlg(`<p><b>🔎 ค้นหาสนามกอล์ฟ</b></p><div style="display:flex;gap:6px"><input id="cs_q" value="${esc(initial || '')}" placeholder="เช่น ปัญญาอินทรา, Alpine"><button class="btn" id="cs_go" style="flex:none">ค้นหา</button></div>
    <div id="cs_res" style="text-align:left;margin-top:10px"></div><button class="btn red full" data-x="1">ยกเลิก</button>`);
  let results = [];
  const run = async () => { const q = d.querySelector('#cs_q').value.trim(); if (!q) return; const box = d.querySelector('#cs_res');
    box.innerHTML = '<p class="muted center">กำลังค้นหา...</p>';
    const lib = await libSearch(q); let osm = [], fail = false;
    try { osm = await searchCourses(q); } catch (e) { fail = true; }
    osm = osm.filter(r => !lib.some(l => l.cid === r.cid)).map(r => ({ ...r, lib: !!UI.courses?.[r.cid] }));
    results = [...lib, ...osm];
    if (!results.length && fail) { box.innerHTML = '<p class="muted center">ค้นหาไม่ได้ ต้องมีอินเทอร์เน็ต</p>'; return; }
    box.innerHTML = results.length ? results.map((r, k) => `<button class="btn sec full" style="text-align:left" data-k="${k}">${r.lib ? '⭐' : r.golf ? '⛳' : '📍'} <b>${esc(r.name)}</b><br><span class="muted">${esc(r.addr)}</span></button>`).join('')
      : '<p class="muted center">ไม่พบ ลองพิมพ์ชื่อภาษาอังกฤษหรือไทยแบบอื่น</p>'; };
  d.querySelector('#cs_go').onclick = run; d.querySelector('#cs_q').addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  d.addEventListener('click', e => { const b = e.target.closest('[data-k],[data-x]'); if (!b) return; d.remove(); res(b.dataset.x ? null : results[+b.dataset.k]); });
  if (initial) run(); else setTimeout(() => d.querySelector('#cs_q').focus(), 50);
}); }
// คลังสนามของแอป (สนามที่มีข้อมูลครบ เช่น Mountain Shadow, Bonanza, Starry Valley)
async function libSearch(q) {
  if (!UI.courses || !Object.keys(UI.courses).length) UI.courses = (await withTimeout(ST.get('courses'), 6000).catch(() => null)) || {};
  const n = s => String(s || '').toLowerCase().replace(/[\s&'’.-]+/g, '');
  const k = n(q); if (!k) return [];
  return Object.entries(UI.courses).filter(([, c]) => [c.name, ...(c.aliases || [])].some(x => n(x).includes(k) || (k.length >= 4 && k.includes(n(x)))))
    .map(([cid, c]) => ({ cid, name: c.name, addr: `ข้อมูลครบ ${c.holes || 18} หลุม`, lat: c.center?.[0], lng: c.center?.[1], radius: 1600, golf: true, lib: true }));
}
async function fetchCourse(at) {
  const w = dlg(`<p><b>⬇️ กำลังดาวน์โหลดแผนที่สนาม...</b></p><div class="dice">⛳</div><p class="muted">${esc(at.name || '')}</p>`);
  try {
    let d;
    const osmOk = at.lat != null && !(at.lib && at.cid && !String(at.cid).startsWith('osm-'));
    try { d = osmOk ? await importOSM(at.lat, at.lng, at.radius || 2000) : null; } catch (e) { if (!at.lib) throw e; }
    if (!d) d = { name: at.name, holes: {}, features: [], center: at.lat != null ? [at.lat, at.lng] : null };
    if (at.name && (!d.name || at.lib)) d.name = at.name;
    d.cid = at.cid || (d.name ? slug(d.name) : '');
    if (d.cid) { // ข้อมูลที่เคยบันทึกไว้ (Par/HCP, ตำแหน่งหลุมที่ปักเอง) จากคลังสนามกลาง
      const [lib, lg] = await Promise.all([withTimeout(ST.get('courses/' + d.cid), 8000).catch(() => null), withTimeout(ST.get('coursegeo/' + d.cid), 8000).catch(() => null)]);
      d.lib = lib; if (!d.center && lib?.center) d.center = lib.center;
      if (lg?.holes) Object.entries(lg.holes).forEach(([h, x]) => { if (!d.holes[h] && x.green) d.holes[h] = x; });
      if (!d.features.length && lg?.features) d.features = lg.features;
      if (!d.outline && lg?.outline) d.outline = lg.outline;
    }
    w.remove(); return d;
  }
  catch (e) { w.remove(); info('ดาวน์โหลดไม่สำเร็จ', 'ต้องมีอินเทอร์เน็ต ลองใหม่อีกครั้ง<br><span class="muted">' + esc(e.message) + '</span>'); return null; }
}
// Par/HCP ของแต่ละหลุมจากข้อมูลที่ได้ (OpenStreetMap ก่อน แล้วคลังสนาม)
function parsOf(d) { const pars = {}, si = {}; for (let i = 0; i < 18; i++) { const h = hk(i), x = d.holes?.[h]; const p = x?.par || d.lib?.pars?.[h]; const s2 = x?.si || d.lib?.si?.[h]; if (p) pars[h] = +p; if (s2) si[h] = s2; } return { pars, si, n: Object.keys(pars).length }; }
function courseReport(d) {
  const nh = Object.values(d.holes).filter(h => h.green).length, nf = d.features.filter(f => !f.line && f.k !== 'course').length, P = parsOf(d);
  const tp = Object.values(P.pars).reduce((a, b) => a + b, 0);
  if (!nh && !nf && !P.n && !d.outline) return { ok: false, html: 'ไม่พบข้อมูลสนามนี้ใน OpenStreetMap<br>ตั้งค่าหลุมเองได้ที่แท็บ 🗺️ แผนที่ → ⚙️ → 🛠 ตั้งค่าหลุมเอง' };
  return { ok: true, nh, html: `${d.name ? '<b>' + esc(d.name) + '</b><br>' : ''}${P.n >= 18 ? `✅ Par ครบ 18 หลุม (Par ${tp})` : P.n ? `⚠️ Par ${P.n} หลุม` : '⚠️ ยังไม่มี Par (ตั้งได้ในแท็บก๊วน)'}<br>
    ${nh >= 18 ? '✅' : '⚠️'} ตำแหน่งหลุม <b>${nh}</b>/18 หลุม · รูปทรงกรีน/บังเกอร์/น้ำ <b>${nf}</b> ชิ้น` };
}
function geoFrom(d) { return { holes: d.holes, features: d.features, center: d.center, outline: d.outline || null }; }
// ดาวน์โหลดเข้าก๊วนปัจจุบัน + เก็บเป็นแผนที่สนามไว้ใช้รอบหน้า
async function downloadIntoGame(at) {
  const d = await fetchCourse(at); if (!d) return;
  const rep = courseReport(d); if (!rep.ok) { info('ไม่พบข้อมูลสนาม', rep.html); return; }
  saveGeo({ ...geoFrom(d), holes: { ...(geoCache?.holes || {}), ...d.holes }, features: d.features.length ? d.features : (geoCache?.features || []) });
  const P = parsOf(d); Object.entries(P.pars).forEach(([h, v]) => gw(`holes/${h}/par`, v)); Object.entries(P.si).forEach(([h, v]) => gw(`holes/${h}/si`, v));
  if (P.n) gw('meta/parSrc', 'course');
  if (d.cid) gw('meta/cid', d.cid);
  if (d.lib?.cr && !G.meta.cr) gw('meta/cr', d.lib.cr); if (d.lib?.slope && !G.meta.slope) gw('meta/slope', d.lib.slope);
  if (!G.meta.course && (d.name || at.name)) gw('meta/course', d.name || at.name);
  info('ดาวน์โหลดแผนที่แล้ว ✓', rep.html + (rep.nh < 18 ? '<button class="btn full" onclick="this.closest(\'.dlg\').remove();window.__wiz()">🛠 ตั้งค่าหลุมเลย</button>' : ''));
}
async function searchDownload() { const r = await courseSearchDialog(G?.meta?.course || ''); if (r) downloadIntoGame(r); }
function gpsAcc() {
  if (!gps) return '';
  const a = gps.acc, c = a <= 8 ? 'g-ok' : a <= 20 ? 'g-mid' : 'g-bad';
  return `<div class="gacc ${c}">📡 GPS ±${a} ม.${a > 100 ? ' · <b>เปิด "ตำแหน่งที่แม่นยำ" ให้เบราว์เซอร์</b> (ตั้งค่า › ความเป็นส่วนตัว › บริการหาตำแหน่ง)' : a > 20 ? ' · สัญญาณอ่อน ออกจากใต้ต้นไม้/หลังคา' : ''}</div>`;
}
function gpsLine() {
  const h = geoCache?.holes?.[hk(UI.cur)];
  if (!h?.green || !gps) return gpsAcc();
  const me = [gps.lat, gps.lng], d = K.dist(me, h.green), u = x => Math.round(PREF.unit === 'y' ? x * 1.09361 : x), un = PREF.unit === 'y' ? 'หลา' : 'ม.';
  if (d > 1500) return '';
  if (h.front && h.back) return `<div class="gpsrow"><div><b>${u(K.dist(me, h.front))}</b><small>หน้า</small></div><div><b class="c">${u(d)}</b><small>กลางกรีน (${un})</small></div><div><b>${u(K.dist(me, h.back))}</b><small>หลัง</small></div></div>${gpsAcc()}`;
  return `ถึงกลางกรีน <b style="font-size:24px;color:#1b5e20">${u(d)}</b> ${un}${gpsAcc()}`;
}

/* ---------- prefs / header ---------- */
function applyPrefs() { document.body.classList.toggle('sun', !!PREF.sun); const lb = document.getElementById('langbtn'); if (lb) lb.textContent = PREF.lang === 'en' ? 'EN' : 'ไทย'; keepAwake(); }
let wl = null;
// กันจอดับ: ปล่อยเองเมื่อไม่ได้แตะจอนาน (เช่น ใส่กระเป๋าเดินไปหลุมต่อไป) แตะจอเมื่อไหร่ก็กันจอดับต่อ
let lastTouch = Date.now();
const idleMs = () => PREF.eco ? 60000 : 180000;
async function releaseWake() { if (wl) { const w = wl; wl = null; try { await w.release(); } catch (e) {} } }
document.addEventListener('pointerdown', () => { lastTouch = Date.now(); if (!wl) keepAwake(); }, { capture: true, passive: true });
setInterval(() => { if (wl && Date.now() - lastTouch > idleMs()) releaseWake(); }, 15000);
async function keepAwake() {
  if (!PREF.wake || Date.now() - lastTouch > idleMs()) return releaseWake();
  if (wl || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } catch (e) {}
}

function hdr() {
  document.getElementById('dot').classList.toggle('on', online);
  document.querySelector('[data-act=sun]').classList.toggle('on', !!PREF.sun);
  document.querySelector('[data-act=wake]').classList.toggle('on', !!PREF.wake);
  const game = UI.view === 'game' && G;
  document.getElementById('title').textContent = game ? '⛳ ' + (G.meta.course || 'Golf Live') : '⛳ Golf Live';
  const np = Object.keys(OUT).length;
  document.getElementById('hinfo').innerHTML = game ? `${CODE}<br>${online ? (np ? `กำลังส่ง ${np}` : 'ออนไลน์') : `<b style="color:#ffab91">ออฟไลน์${np ? ' · รอส่ง ' + np : ''}</b>`}` : (MOCK ? 'โหมดทดสอบ' : '');
  const nav = document.getElementById('tabs'); nav.hidden = !game; document.body.classList.toggle('nonav', !game);
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
}

/* ---------- render ---------- */
function render() {
  hdr();
  if (replayObj) { replayObj.destroy(); replayObj = null; }
  if (UI.view !== 'game' || UI.tab !== 'map') { if (mapObj) { mapObj.destroy(); mapObj = null; } }
  const v = UI.view;
  if (v === 'loading') $app.innerHTML = '<div class="card center muted">กำลังโหลด...</div>';
  else if (v === 'nocfg') rNoCfg();
  else if (v === 'err') $app.innerHTML = `<div class="card"><h2>เชื่อมต่อไม่ได้</h2><p>${esc(UI.err)}</p><button class="btn full" onclick="location.reload()">ลองใหม่</button></div>`;
  else if (v === 'home') rHome();
  else if (v === 'create') rCreate();
  else if (v === 'notfound') $app.innerHTML = `<div class="card center"><h2>ไม่พบก๊วน ${esc(CODE)}</h2><p class="muted">รหัสอาจผิด หรือก๊วนถูกลบไปแล้ว</p><button class="btn full" data-act="home">กลับหน้าแรก</button></div>`;
  else if (v === 'join') rJoin();
  else if (v === 'nonet') $app.innerHTML = `<div class="card center"><h2>📶 ยังเชื่อมต่อไม่ได้</h2><p class="muted">เข้าก๊วนครั้งแรกต้องใช้อินเทอร์เน็ต หลังจากนั้นเปิดได้แม้สัญญาณหาย</p><button class="btn full" data-act="retry">ลองใหม่</button><button class="btn sec full" data-act="home">กลับหน้าแรก</button></div>`;
  else if (v === 'hist') rHist();
  else if (v === 'histrp') { const r = HIST.find(x => x.rid === UI.histRid);
    $app.innerHTML = r ? `<div class="card"><h2>🗺️ ${esc(r.course || 'รอบกอล์ฟ')}</h2><p class="muted" style="margin-top:-6px">${thDate(r.date)}</p><div id="replay" class="replay"></div></div><button class="btn sec full" data-act="hist">‹ กลับไปประวัติ</button>` : '';
    if (r) { UI.rp = { pid: 'p0', hole: 0 }; mountReplay(r.rp); } }
  else if (v === 'game' && G) {
    ({ hole: rHole, map: rMap, live: rLive, sum: rSum, gang: rGang })[UI.tab]();
    if (UI.tab === 'sum') mountReplay(gameReplayData());
    startGps(); if (UI.tab === 'live') mountLiveMap();
  }
}
function rNoCfg() {
  $app.innerHTML = `<div class="card"><h2>⚙️ ยังไม่ได้เชื่อมฐานข้อมูล</h2>
    <p>แอปออนไลน์ต้องใช้ Firebase (ฟรี) เป็นที่เก็บคะแนนกลาง เจ้าของแอปต้องใส่ค่าใน <code>config.js</code> ก่อน</p>
    <a class="btn full" href="?mock=1">ลองโหมดทดสอบ (ข้อมูลอยู่ในเครื่องนี้เท่านั้น)</a></div>`;
}
function rHome() {
  const mg = myGames();
  $app.innerHTML = `
  <div class="card hero center"><div class="logo">⛳</div><h2>Golf Live</h2><p>จดสกอร์ก๊วน · ดูกันสด · คิดเงินจบในแอปเดียว</p>
    <div class="feat"><span>📡 สกอร์สด</span><span>🗺️ แผนที่สนาม</span><span>🎲 เกมเงิน</span><span>🧠 วิเคราะห์ฟอร์ม</span></div>
    <button class="btn full big-btn" data-act="create">🏌️ สร้างก๊วนใหม่</button></div>
  <div class="card"><h2>🔑 เข้าร่วมก๊วน</h2>
    <button class="btn full big-btn" data-act="scanqr" style="margin:0 0 10px">📷 สแกน QR</button>
    <div style="display:flex;gap:8px"><input id="jcode" maxlength="6" placeholder="รหัสก๊วน" style="text-transform:uppercase;font-weight:700;letter-spacing:3px"><button class="btn" data-act="joincode" style="flex:none">เข้า</button></div></div>
  ${mg.length ? `<div class="card"><h2>🕘 ก๊วนล่าสุดของฉัน</h2>${mg.map(g => `<div class="trow"><span><b>${esc(g.name)}</b><br><span class="muted">${thDate(g.date)} · ${g.code}</span></span><span style="display:flex;gap:6px"><button class="btn sec" data-act="open" data-v="${g.code}">เปิด</button><button class="x" data-act="forget" data-v="${g.code}">🗑</button></span></div>`).join('')}
    <button class="btn red full" data-act="forgetall">ลบรายการทั้งหมด</button></div>` : ''}
  <button class="btn sec full" data-act="hist">📚 ประวัติ & Handicap Index</button>
  <a class="btn sec full" href="golf-live-tutorial.mp4" target="_blank">▶️ วิดีโอแนะนำการใช้งาน</a>
  <p class="muted center" style="margin-top:16px">เวอร์ชัน ${APPVER}${MOCK ? ' · โหมดทดสอบ' : ''}</p>`;
}
function rCreate() {
  const cs = Object.values(UI.courses || {});
  $app.innerHTML = `
  <div class="card"><h2>🏌️ สร้างก๊วนใหม่</h2>
    <label class="lb">สนาม</label><input id="c_course" list="clist" placeholder="ชื่อสนาม" value="${esc(UI.pendGeo?.name || '')}"><datalist id="clist">${cs.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
    <button class="btn sec full" data-act="csearch">🔎 ค้นหาสนาม & ดาวน์โหลดแผนที่</button>
    <div id="c_geo">${UI.pendGeo ? `<div class="note ok">🗺️ ${courseReport(UI.pendGeo.d).html}</div>` : ''}</div>
    <div class="grid2"><div><label class="lb">วันที่</label><input id="c_date" type="date" value="${today()}"></div></div>
    <label class="lb">Tee (สีแท่นที)</label><div id="c_tee">${teePick(UI.pendGeo ? '' : '', v => `data-tee="${v}"`)}</div>
    <label class="lb">จำนวนหลุม</label><div class="seg" id="c_holes"><button data-v="9">9 หลุม</button><button data-v="18" class="on">18 หลุม</button></div>
    <div class="grid2"><div><label class="lb">ชื่อของคุณ</label><input id="c_name" placeholder="ชื่อ"></div><div><label class="lb">แต้มต่อของคุณ</label><input id="c_hc" type="number" inputmode="numeric" placeholder="ไม่ต่อเว้นว่าง"></div></div>
    <label class="lb">คุณตีด้วยไหม</label><div class="seg" id="c_role"><button data-v="" class="on">⛳ ตีด้วย</button><button data-v="watch">👀 ไม่ได้ตี (จัดการ/ลุ้น)</button></div>
    <div id="c_lunchw" style="display:none"><label class="lb">ร่วมหารค่าข้าวด้วยไหม</label><div class="seg" id="c_lunch"><button data-v="1" class="on">🍛 ร่วม</button><button data-v="0">🙅 ไม่ร่วม</button></div></div>
    <label class="lb">PIN ก๊วน 4 หลัก</label><input id="c_pin" class="pin" type="tel" inputmode="numeric" maxlength="4" placeholder="••••"></div>
  <div class="card"><h2>💰 เกมเงิน</h2><p class="muted" style="margin:-8px 0 6px">เลือกได้หลายเกม · ปรับทีหลังได้ในแท็บก๊วน</p>
    <div class="trow"><span style="flex:1"><b>🎲 สุ่มซวย</b><br><span class="muted" style="font-size:12px">เกมเงินรายหลุม</span></span><button class="sw on" id="c_money" type="button"></button></div>
    <div id="c_moneyopts">
    
    <label class="lb">จำนวนคนซวยต่อหลุม</label><div class="grid2" id="c_cnt"></div>
    <label class="lb">💰 เงินต่อหลุม (บาท)</label><div class="grid3" id="c_amts"></div>
    <label class="lb">🔒 จ่ายสูงสุดต่อคน ทั้งรอบ (บาท)</label><input id="c_kcap" type="number" inputmode="numeric" placeholder="เว้นว่าง = ไม่จำกัด">
    <label class="lb">จัดอันดับด้วย</label><div class="seg" id="c_by"><button data-v="gross" class="on">Gross</button><button data-v="net">Net (หักแต้มต่อ)</button></div>
    <label class="lb">อันดับที่โดนมีคนเสมอกัน</label><div class="seg" id="c_tie"><button data-v="all" class="on">เสียทุกคน</button><button data-v="putt">ตัดด้วยพัตต์</button><button data-v="one">สุ่ม 1 คน</button></div></div>
    <div class="trow" style="margin-top:12px"><span style="flex:1"><b>🥇 Olympic</b><br><span class="muted" style="font-size:12px">1 พัตต์ได้แต้มตามความไกล · เบอร์ดี้คูณแต้ม</span></span><button class="sw" id="c_oly" type="button"></button></div>
    <div id="c_olyopts" style="display:none"><div class="grid2"><div><label class="lb">บาท / แต้ม</label><input id="c_orate" type="number" inputmode="numeric" value="10"></div><div><label class="lb">เบอร์ดี้ขึ้นไป คูณ</label><input id="c_omul" type="number" inputmode="numeric" value="2"></div></div>
      <label class="lb">🔒 จ่ายสูงสุดต่อคน (บาท)</label><input id="c_ocap" type="number" inputmode="numeric" placeholder="เว้นว่าง = ไม่จำกัด">
      <label class="lb">เงิน Olympic</label><div class="seg" id="c_oset">${SETTLE.map(([v, t], k) => `<button data-v="${v}" class="${k ? '' : 'on'}">${t}</button>`).join('')}</div></div>
    <div class="trow" style="margin-top:12px"><span style="flex:1"><b>🤝 Best one / Best two</b><br><span class="muted" style="font-size:12px">แบ่งทีม · นับชนะรายหลุม · จ่ายทีเดียวตอนจบ</span></span><button class="sw" id="c_best" type="button"></button></div>
    <div id="c_bestopts" style="display:none"><div class="grid2"><div><label class="lb">Best one (บาท/หลุม/คน)</label><input id="c_b1" type="number" inputmode="numeric" value="20"></div><div><label class="lb">Best two (บาท/หลุม/คน)</label><input id="c_b2" type="number" inputmode="numeric" value="20"></div></div>
      <label class="lb">นับสกอร์</label><div class="seg" id="c_bby"><button data-v="gross" class="on">Gross</button><button data-v="net">Net</button></div>
      <label class="lb">🔒 จ่ายสูงสุดต่อคน (บาท)</label><input id="c_bcap" type="number" inputmode="numeric" placeholder="เว้นว่าง = ไม่จำกัด">
      <label class="lb">เงิน Best</label><div class="seg" id="c_bset">${SETTLE.map(([v, t], k) => `<button data-v="${v}" class="${k ? '' : 'on'}">${t}</button>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">👥 แบ่งทีมได้ในแท็บก๊วน หลังเพื่อนเข้าก๊วนแล้ว</p></div>
    </div>
  <button class="btn full big-btn" data-act="docreate">✅ สร้างก๊วน</button>
  <button class="btn sec full" data-act="home">ยกเลิก</button>`;
  document.getElementById('c_tee').addEventListener('click', e => { const b = e.target.closest('[data-tee]'); if (!b) return; document.querySelectorAll('#c_tee [data-tee]').forEach(x => x.classList.toggle('on', x === b)); });
  document.getElementById('c_role').addEventListener('click', e => { const b = e.target.closest('button'); if (b) document.getElementById('c_lunchw').style.display = b.dataset.v === 'watch' ? '' : 'none'; });
  // จำนวนคนซวย: อันดับท้าย L + สุ่ม R · ช่องเงินเพิ่ม/ลดตาม (จำค่าที่พิมพ์ไว้)
  const CM = UI.cMoney = { L: 2, R: 1, last: [20, 20], rand: [10] };
  const keep = () => document.querySelectorAll('#c_amts input').forEach(x => { const k = +x.dataset.k; if (k < CM.L) CM.last[k] = +x.value || 0; else CM.rand[k - CM.L] = +x.value || 0; });
  const drawCnt = () => {
    document.getElementById('c_cnt').innerHTML = stepBox('อันดับท้ายเสียทุกหลุม', 'data-cm="L"', CM.L) + stepBox('🎲 สุ่มเพิ่ม (อันดับ)', 'data-cm="R"', CM.R);
    document.getElementById('c_amts').innerHTML = Array.from({ length: CM.L + CM.R }, (_, k) => { const v = k < CM.L ? CM.last[k] ?? CM.last[CM.last.length - 1] ?? 10 : CM.rand[k - CM.L] ?? CM.rand[CM.rand.length - 1] ?? 10;
      return `<div><label class="lb">${mlab(CM.L, CM.R, k)}</label><input data-k="${k}" type="number" inputmode="numeric" value="${v}"></div>`; }).join('') || '<p class="muted" style="grid-column:1/-1">ยังไม่ได้เลือกจำนวนคนซวย</p>';
  };
  drawCnt();
  document.getElementById('c_cnt').addEventListener('click', e => { const b = e.target.closest('[data-cm]'); if (!b) return; keep(); const k = b.dataset.cm;
    CM[k] = Math.max(0, Math.min(k === 'L' ? K.MAXP - 1 : 10, CM[k] + +b.dataset.d)); drawCnt(); });
  document.getElementById('c_money').onclick = e => { const on = e.currentTarget.classList.toggle('on'); document.getElementById('c_moneyopts').style.display = on ? '' : 'none';  };
  [['c_oly', 'c_olyopts'], ['c_best', 'c_bestopts']].forEach(([sw, box]) => { document.getElementById(sw).onclick = e => { const on = e.currentTarget.classList.toggle('on'); document.getElementById(box).style.display = on ? '' : 'none'; }; });
  $app.querySelectorAll('.seg').forEach(s => s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; s.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
}
// ช่องที่กรอกไม่ครบ: เลื่อนไปหา ขึ้นกรอบแดง และวางเคอร์เซอร์ให้พิมพ์ได้เลย
function badField(id, msg) {
  const el = document.getElementById(id); toast(msg); if (!el) return;
  el.classList.add('bad'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => el.focus(), 300);
  el.addEventListener('input', () => el.classList.remove('bad'), { once: true });
}
async function doCreate() {
  const v = id => document.getElementById(id).value.trim(), seg = id => document.querySelector(`#${id} .on`).dataset.v;
  const name = v('c_name'), pin = v('c_pin'), course = v('c_course');
  if (!name) return badField('c_name', 'ใส่ชื่อของคุณ');
  if (!/^\d{4}$/.test(pin)) return badField('c_pin', 'ตั้ง PIN ตัวเลข 4 หลัก');
  let code; for (let k = 0; k < 5; k++) { code = newCode(); if (!(await ST.get('games/' + code + '/meta'))) break; }
  const holes = +seg('c_holes'), cid = UI.pendGeo?.d?.cid || (course ? slug(course) : ''), lib = UI.pendGeo?.d?.lib || (cid ? UI.courses?.[cid] || UI.courses?.[slug(course)] : null);
  const meta = { code, course, cid, date: v('c_date') || today(), tee: document.querySelector('#c_tee .on')?.dataset.tee || lib?.tee || '', holes, cr: lib?.cr || '', slope: lib?.slope || '',
    pinHash: await sha(code + ':' + pin), amounts: [...document.querySelectorAll('#c_amts input')].map(x => +x.value || 0), nLast: UI.cMoney.L, nRand: UI.cMoney.R, moneyMode: UI.cMoney.L ? 'last2' : 'rand3', kinCap: +v('c_kcap') || 0, moneyBy: seg('c_by'), tieRule: seg('c_tie'), money: document.getElementById('c_money').classList.contains('on'),
    oly: { on: document.getElementById('c_oly').classList.contains('on'), rate: +v('c_orate') || 0, mul: +v('c_omul') || 2, settle: seg('c_oset'), cap: +v('c_ocap') || 0 },
    best: { on: document.getElementById('c_best').classList.contains('on'), one: +v('c_b1') || 0, two: +v('c_b2') || 0, by: seg('c_bby'), settle: seg('c_bset'), cap: +v('c_bcap') || 0, matches: [{ n: 1, a: [], b: [] }] }, host: UID, lunch: '', createdAt: Date.now(), penIn: true };
  const pid = 'p' + Date.now().toString(36); meta.hostPid = pid;
  const game = { meta, players: { [pid]: { name, hc: v('c_hc'), uid: UID, color: COLORS[0], joinedAt: Date.now(), host: true, ...(seg('c_role') === 'watch' ? { role: 'watch', lunch: seg('c_lunch') === '1', hc: '' } : {}) } }, holes: {} };
  const pg = UI.pendGeo?.d, P = pg ? parsOf(pg) : { pars: lib?.pars || {}, si: lib?.si || {}, n: Object.keys(lib?.pars || {}).length };
  for (let i = 0; i < 18; i++) game.holes[hk(i)] = { par: +P.pars[hk(i)] || 4, si: P.si[hk(i)] || '' };
  if (P.n) meta.parSrc = 'course';
  await ST.set('games/' + code, game);
  let cg = pg ? { ...geoFrom(pg), t: Date.now() } : null;
  if (!cg && cid) cg = await withTimeout(ST.get('coursegeo/' + cid), 8000).catch(() => null);
  if (cg) { jset(DEV, 'golf2_geo_' + code, cg); await ST.set('geos/' + code, cg); if (pg && cid) ST.set('coursegeo/' + cid, cg).catch(() => {}); }
  UI.pendGeo = null;
  setId(code, { pid }); jset(DEV, 'golf2_pin_' + code, pin); addMyGame({ code, name: course || 'รอบกอล์ฟ', date: meta.date }); if (seg('c_role') !== 'watch') setTimeout(askShots, 400);
  UI.tab = 'gang'; jset(DEV, 'golf2_tab', 'gang'); go(code);
}
function rJoin() {
  const m = UI.joinMeta;
  if (!UI.pinOk) {
    $app.innerHTML = `<div class="card center"><div style="font-size:44px">🔑</div><h2>เข้าร่วมก๊วน ${esc(CODE)}</h2>
      <p><b>${esc(m.course || 'รอบกอล์ฟ')}</b><br><span class="muted">${thDate(m.date)}${m.tee ? ' · Tee ' + esc(m.tee) : ''} · ${m.holes} หลุม</span></p>
      <label class="lb">PIN ก๊วน</label><input id="j_pin" class="pin" type="tel" inputmode="numeric" maxlength="4" placeholder="••••" autofocus>
      <button class="btn full big-btn" data-act="checkpin">ยืนยัน</button><button class="btn sec full" data-act="home">กลับหน้าแรก</button></div>`;
    return;
  }
  ST.get('games/' + CODE + '/players').then(ps => {
    const list = Object.entries(ps || {}).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.joinedAt - b.joinedAt), nP = list.filter(p => p.role !== 'watch').length;
    $app.innerHTML = `<div class="card"><h2>👋 คุณคือใคร?</h2>
      ${list.map(p => `<button class="btn sec full" data-act="claim" data-v="${p.id}" style="text-align:left">${p.role === 'watch' ? '👀 ' : '⛳ '}${esc(p.name)}${p.role === 'watch' ? ' <span class="muted">(ผู้ชม)</span>' : ''}${p.uid && p.uid !== UID ? ' <span class="muted">(ใช้อยู่ในเครื่องอื่น)</span>' : ''}</button>`).join('') || '<p class="muted">ยังไม่มีใครในก๊วน</p>'}
      </div>
      <div class="card"><h2>＋ เข้าก๊วนใหม่</h2><div class="grid2"><div><label class="lb">ชื่อ</label><input id="j_name" placeholder="ชื่อเล่น"></div><div><label class="lb">แต้มต่อ (ถ้าตี)</label><input id="j_hc" type="number" inputmode="numeric" placeholder="ไม่ต่อเว้นว่าง"></div></div>
        ${nP < K.MAXP ? '<button class="btn full big-btn" data-act="joinnew">⛳ ตีด้วย · จดสกอร์ตัวเอง</button>' : `<div class="note"><span>ผู้เล่นเต็ม</span> ${K.MAXP} <span>คนแล้ว</span></div>`}
        <button class="btn sec full big-btn" data-act="joinwatch">👀 ไม่ได้ตี · ดูและลุ้นอย่างเดียว</button>
        <p class="muted" style="font-size:12px;margin:6px 0 0">ผู้ชมเห็นคะแนนสดทุกแท็บ แต่ไม่ถูกนับอันดับและไม่โดนกินตัง</p></div>`;
  });
}
async function checkPin() {
  const pin = document.getElementById('j_pin').value.trim();
  if ((await sha(CODE + ':' + pin)) !== UI.joinMeta.pinHash) { toast('PIN ไม่ถูกต้อง'); return; }
  UI.pinOk = true; jset(DEV, 'golf2_pin_' + CODE, pin); render();
}
const askLunch = () => choose('ร่วมหารค่าข้าวด้วยไหม?', [['1', '🍛 ร่วมหารค่าข้าว'], ['0', '🙅 ไม่ร่วม · ดูอย่างเดียว']]);
async function claim(pid, isNew, watch, lunch = true) {
  if (isNew) {
    const name = document.getElementById('j_name').value.trim(); if (!name) return toast('ใส่ชื่อก่อน');
    const ps = await ST.get('games/' + CODE + '/players') || {};
    if (Object.values(ps).some(p => p.name.trim() === name)) return toast('ชื่อนี้มีแล้ว แตะที่ชื่อด้านบนแทน');
    pid = 'p' + Date.now().toString(36);
    const rec = { name, hc: watch ? '' : document.getElementById('j_hc').value.trim(), uid: UID, color: COLORS[Object.keys(ps).length % COLORS.length], joinedAt: Date.now() };
    if (watch) Object.assign(rec, { role: 'watch', lunch });
    await ST.set(`games/${CODE}/players/${pid}`, rec);
  } else {
    const p = await ST.get(`games/${CODE}/players/${pid}`);
    if (p.uid && p.uid !== UID && !(await ask(`"${p.name}" ใช้อยู่ในเครื่องอื่น ย้ายมาใช้เครื่องนี้แทน?`))) return;
    await ST.update(`games/${CODE}/players/${pid}`, { uid: UID });
    if (p.host) await ST.set(`games/${CODE}/meta/host`, UID).catch(() => {}); // คนสร้างก๊วนย้ายเครื่อง → สิทธิ์ตามมาด้วย
  }
  const w = watch || (!isNew && (await ST.get(`games/${CODE}/players/${pid}/role`)) === 'watch');
  UI.tab = w ? 'live' : 'hole'; setId(CODE, { pid }); jset(DEV, 'golf2_tab', UI.tab); route(); if (!w) askShots();
}

/* ---------- เกมเสริม: Olympic / Best one-two (แสดงผลรายหลุม) ---------- */
const PN = id => esc(G.players[id]?.name || '?');
function olyHoleNote(i) {
  const h = S.olyHole(G, i); if (!h.length) return '';
  return `<div class="note oly">🥇 <b>Olympic</b> ${h.map(x => `<span class="olyp">${PN(x.id)} <b>${x.pts}</b>${x.bird ? ' 🐦×' + S.olyCfg(G).mul : ''} <span class="muted">(${x.chip ? 'ชิพลง' : x.rank ? '<span>อันดับ</span> ' + x.rank : '?'})</span></span>`).join(' · ')}
    ${h.some(x => x.missing) ? '<br><span class="warn">⚠️ กดอันดับความไกลของคนที่ลง 1 พัตต์ให้ครบ</span>' : ''}</div>`;
}
const TEAM = { a: '🔵', b: '🔴' };
function bestHoleNote(i) {
  const ms = S.validMatches(G), c = S.bestCfg(G); if (!ms.length) return '';
  const r = ms.map((m, k) => { const parts = [['one', 1, 'Best one', c.one], ['two', 2, 'Best two', c.two]].filter(([, kk, , amt]) => amt > 0 && (kk === 1 || (m.a.length >= 2 && m.b.length >= 2))).map(([, kk, lab]) => {
      const h = S.bestHole(G, m, i, kk); return `${lab}: ${!h ? '<span class="muted">รอ</span>' : h.w === 't' ? 'เสมอ' : `${TEAM[h.w]} ชนะ`} ${h ? `<span class="muted">(${h.sa}–${h.sb})</span>` : ''}`; });
    return parts.length ? `${ms.length > 1 ? `<b>คู่ ${k + 1}</b> ` : ''}${parts.join(' · ')}` : ''; }).filter(Boolean);
  return r.length ? `<div class="note best">🤝 ${r.join('<br>')}</div>` : '';
}
/* ---------- game: hole (จดสกอร์ตัวเอง) ---------- */
const isHost = () => !!G.players?.[ME]?.host || G.meta.host === UID;
const amWatch = () => !!G && K.isWatcher(G, ME);
// คนที่กำลังจดให้: ผู้เล่นจดของตัวเอง · คนสร้างก๊วนเลือกจดแทนได้ · ผู้ชมไม่มี (ยกเว้นคนสร้างก๊วนที่เป็นผู้ชม)
function editPid() { const PL = K.players(G); if (UI.editPid && PL.some(q => q.id === UI.editPid)) return UI.editPid; return amWatch() ? (isHost() ? PL[0]?.id || null : null) : ME; }
function stepper(f, v) { return `<div class="step"><button data-act="dec" data-f="${f}">−</button><span>${v == null ? '–' : v}</span><button data-act="inc" data-f="${f}">＋</button></div>`; }
function rHole() {
  const i = UI.cur, N = K.nHoles(G), pid = editPid(), p = pid ? G.players[pid] : null, e = K.ent(G, pid, i) || {}, W = amWatch();
  const sc = K.score(G, pid, i), [lb, cl] = K.label(sc, K.par(G, i)), st = K.hStrokes(G, pid, i), pn = K.penOf(e), PL = K.players(G), OLY = S.olyCfg(G), BST = S.bestCfg(G);
  let chips = ''; for (let k = 0; k < N; k++) chips += `<button data-act="jump" data-v="${k}" class="${k === i ? 'cur' : K.holeDone(G, k) ? 'all done' : K.score(G, pid, k) != null ? 'done' : ''}">${k + 1}</button>`;
  const mo = K.holeMoney(G, i), ord = K.holeOrder(G, i), MON = K.moneyOn(G);
  const rows = PL.map(q => ({ q, s: K.score(G, q.id, i), m: K.metric(G, q.id, i) })).sort((a, b) => (a.m ?? 1e9) - (b.m ?? 1e9)).map(x => {
    const r = x.m == null ? '' : ord.filter(y => y.sc < x.m).length + 1, ph = G.pos?.[x.q.id]?.hole;
    return `<tr class="${x.q.id === ME ? 'me' : ''}"><td>${r}</td><td class="l">${esc(x.q.name)}</td><td>${x.s ?? `<span class="muted">${ph != null && ph !== i ? 'H' + (ph + 1) : 'รอ'}</span>`}</td>${K.hasHC(G) ? `<td>${K.net(G, x.q.id, i) ?? ''}</td>` : ''}${MON ? `<td class="pay">${mo.pay[x.q.id] ? mo.pay[x.q.id] + '฿' : ''}</td>` : ''}</tr>`;
  }).join('');
  $app.innerHTML = `
  <div class="card holecard"><div class="holebar"><button data-act="prev" ${i === 0 ? 'disabled' : ''}>◀</button>
    <div class="nm"><div class="muted">หลุมที่</div><b>${i + 1}</b> <span class="muted">/ ${N}</span><div class="parbig">Par ${K.par(G, i)}${G.holes?.[hk(i)]?.si ? ` <span class="muted">· HCP ${esc(G.holes[hk(i)].si)}</span>` : ''}</div></div>
    <button data-act="next" ${i >= N - 1 ? 'disabled' : ''}>▶</button></div><div class="chips">${chips}</div>

    <div class="center" id="gpsd" style="margin-top:8px">${gpsLine()}</div></div>
  ${isHost() && (PL.length > 1 || (W && PL.length)) ? `<div class="card" style="padding:8px 12px"><label class="lb" style="margin-top:0">จดให้ (เฉพาะคนสร้างก๊วน)</label><div class="chips" style="padding:0">${PL.map(q => `<button style="width:auto;padding:0 12px;border-radius:16px" class="${q.id === pid ? 'cur' : ''}" data-act="editfor" data-v="${q.id}">${esc(q.name)}</button>`).join('')}</div></div>` : ''}
  ${p && PREF.shots && pid === ME ? smCard(p, i, sc, e) : p ? `  <div class="pcard ${sc != null ? 'ok' : ''}"><div class="ptop"><span class="n">${esc(p.name)}${pid === ME ? '' : ' <span class="muted">(จดแทน)</span>'}${st ? ` <span class="muted">+${st} แต้ม</span>` : ''}</span>
      <span>${sc != null ? `<span class="badge ${cl}">${sc} · ${lb}</span>` : ''}${K.gir(G, pid, i) ? '<span class="badge b-gir">GIR</span>' : ''}</span></div>
    <div class="frow"><span class="t">ตีถึงออน${K.penIn(G) ? '<small>รวมลูกโทษแล้ว</small>' : ''}</span>${stepper('on', e.on)}</div>
    <div class="frow"><span class="t">พัตต์</span>${stepper('putt', e.putt)}</div>
    ${OLY.on && e.putt === 1 ? `<div class="frow"><span class="t">🥇 Olympic<small>ลูกไกลเป็นอันดับที่</small></span><div class="orank">${PL.map((_, k) => `<button class="${+e.or === k + 1 ? 'on' : ''}" data-act="orank" data-v="${k + 1}">${k + 1}</button>`).join('')}</div></div>` : OLY.on && e.putt === 0 ? '<div class="formula">🥇 ชิพลง = ไกลสุดในหลุมนี้ (Olympic)</div>' : ''}
    <div class="frow"><span class="t">Tee-off</span><div class="seg">
      <button class="l ${e.tee === 'l' ? 'on' : ''}" data-act="tee" data-v="l">⬅ ซ้าย</button><button class="${e.tee === 's' ? 'on' : ''}" data-act="tee" data-v="s">⬆ ตรง</button><button class="r ${e.tee === 'r' ? 'on' : ''}" data-act="tee" data-v="r">ขวา ➡</button></div></div>
    <div class="grid4 pen">${K.PEN.map(([k, ic, nm, pt]) => `<button class="${e[k] ? 'on' : ''} ${pt ? '' : 'sand'}" data-act="pen" data-v="${k}">${ic} ${nm}${e[k] ? `<b>×${e[k]}</b>` : ''}</button>`).join('')}</div>
    ${sc != null ? `<div class="formula">สกอร์ ${sc} = ออน ${e.on}${K.penIn(G) ? (pn ? ` <span>(รวมโทษ</span> ${pn})` : '') : ''} + พัตต์ ${e.putt}${!K.penIn(G) && pn ? ` + โทษ ${pn}` : ''}${st ? ` · Net ${sc - st}` : ''}</div>` : ''}</div>
  ${!PREF.shots ? '' : `<div class="card"><div class="ptop"><h2 style="margin:0">🏌️ ช็อตหลุมนี้</h2><span class="muted">${pid === ME ? '' : 'ของ ' + esc(p.name)}</span></div>
    ${shotList(pid, i)}
    <button class="btn full big-btn" data-act="shot">📍 ตีแล้ว · บันทึกช็อต</button>
    ${pid === ME && sc == null && shotCount(i) ? (() => { const c = shotCount(i); return `<button class="btn sec full" data-act="hend">⛳ จบหลุม · ยืนยันสกอร์ <span class="muted">(ออน ${c.on} · พัตต์ ${c.putt})</span></button>`; })() : ''}
    </div>`}` : W ? `<div class="card center"><div style="font-size:34px">👀</div><b>คุณเข้าก๊วนแบบผู้ชม</b><p class="muted" style="margin:4px 0 0">${PL.length ? 'ดูคะแนนสดได้ทุกแท็บ · ไม่ถูกนับอันดับและไม่โดนกินตัง' : 'ยังไม่มีผู้เล่น · เพิ่มชื่อเพื่อนได้ในแท็บก๊วน'}</p>
    <button class="chip-l ${G.players[ME].lunch !== false ? 'on' : ''}" style="margin-top:10px;padding:9px 14px;font-size:14px" data-act="lunchw" data-v="${ME}">${G.players[ME].lunch !== false ? '🍛 ร่วมหารค่าข้าว · แตะเพื่อยกเลิก' : '🙅 ไม่ร่วมค่าข้าว · แตะเพื่อร่วม'}</button></div>` : ''}
  <div class="card"><h2>👥 หลุมนี้ของก๊วน ${MON && K.hasHC(G) ? `<span class="muted">(เงินคิดด้วย ${G.meta.moneyBy === 'net' ? 'Net' : 'Gross'})</span>` : ''}</h2>
    <table><tr><th>#</th><th class="l">ผู้เล่น</th><th>Gross</th>${K.hasHC(G) ? '<th>Net</th>' : ''}${MON ? '<th>เสีย</th>' : ''}</tr>${rows}</table>
    ${!MON ? '' : mo.picks ? `<div class="note">${mo.hits.map(h => `${hitLabel(h, mo)} → <b>${h.who.map(id => esc(G.players[id]?.name)).join(', ')}</b> ${h.amount} <span>บาท</span>`).join('<br>')}</div>` : ''}
    ${OLY.on ? olyHoleNote(i) : ''}${BST.on ? bestHoleNote(i) : ''}</div>
  ${i < N - 1 ? `<button class="btn full big-btn" data-act="next">ไปหลุม ${i + 2} ▶</button>` : `<button class="btn full big-btn" data-act="tab" data-v="sum">ดูสรุปผล 🏁</button>`}`;
}
// โหมดบันทึกช็อต: ไม่มีปุ่มกรอกออน/พัตต์ ให้โฟกัสบันทึกช็อตอย่างเดียว → สรุป/แก้ตอนจบหลุม
// ถามครั้งแรกที่เครื่องนี้เข้าก๊วน: บันทึกช็อต หรือจดสกอร์เองอย่างเดียว (เปลี่ยนทีหลังได้ในแท็บก๊วน)
async function askShots() {
  if (PREF.shotsAsked || (MOCK && !Q.has('askshots'))) return;
  const v = await choose('ระหว่างเล่น จะจดแบบไหน?', [['1', '📍 บันทึกช็อต (ระยะ + ไม้) · ไม่มีนาฬิกากอล์ฟ ใช้มือถือกดทุกช็อตรวมพัตต์ แอปนับสกอร์ให้ + ดูแผนที่ย้อนหลังได้'], ['0', '✍️ จดแค่สกอร์ · มีนาฬิกากอล์ฟแล้ว หรืออยากจดง่ายสุด กรอกออน + พัตต์ทีละหลุม']]);
  if (!v) return; setPref('shots', v === '1'); setPref('shotsAsked', true); toast(v === '1' ? '📍 โหมดบันทึกช็อต · เปลี่ยนได้ในแท็บก๊วน' : '✍️ จดสกอร์เอง · เปลี่ยนได้ในแท็บก๊วน'); render();
}
function smCard(p, i, sc, e) {
  const [lb, cl] = K.label(sc, K.par(G, i)), pn = K.penOf(e);
  const c = shotCount(i);
  return `<div class="card"><div class="ptop"><h2 style="margin:0">🏌️ ช็อตหลุมนี้</h2><span class="muted">${c ? c.n + ' ช็อต' : ''}</span></div>
    ${shotList(ME, i)}
    <button class="btn full big-btn" data-act="shot">📍 ตีแล้ว · บันทึกช็อต</button>
    ${sc == null && c ? `<button class="btn sec full" data-act="hend">⛳ จบหลุม · ยืนยันสกอร์ <span class="muted">(ออน ${c.on} · พัตต์ ${c.putt})</span></button>` : ''}</div>
  <div class="pcard ${sc != null ? 'ok' : ''}"><div class="ptop"><span class="n">${esc(p.name)}</span><span>${sc != null ? `<span class="badge ${cl}">${sc} · ${lb}</span>` : ''}${K.gir(G, ME, i) ? '<span class="badge b-gir">GIR</span>' : ''}</span></div>
    ${sc != null ? `<div class="formula" style="text-align:left;font-size:14px">ออน ${e.on}${pn ? ` <span>(รวมโทษ</span> ${pn})` : ''} + พัตต์ ${e.putt}${e.tee ? ' · Tee ' + ({ l: '⬅', s: '⬆', r: '➡' })[e.tee] : ''}</div>
      <button class="btn sec full" data-act="hedit">✏️ แก้สกอร์หลุมนี้</button>`
      : '<p class="muted" style="margin:2px 0 0">📍 โหมดบันทึกช็อต: กดบันทึกทุกช็อตรวมพัตต์ · จบหลุมแล้วแอปสรุปสกอร์ให้ แก้ได้ตอนนั้น</p>'}</div>`;
}
function shotsOf(pid, i) { return Object.entries(G.shots?.[pid]?.[hk(i)] || {}).map(([k, v]) => ({ k, ...v })).sort((a, b) => a.t - b.t); }
function shotList(pid, i) {
  const s = shotsOf(pid, i), green = geoCache?.holes?.[hk(i)]?.green, u = PREF.unit === 'y' ? 1.09361 : 1, un = PREF.unit === 'y' ? 'หลา' : 'ม.';
  if (!s.length) return '';
  return `<div class="shots">${s.map((x, k) => { const nx = s[k + 1], d = nx && x.lat != null && nx.lat != null ? K.dist([x.lat, x.lng], [nx.lat, nx.lng]) : null;
    let left = !nx && green && x.lat != null ? K.dist([x.lat, x.lng], green) : null; if (left > 700) left = null;
    return `<span class="shot" data-act="delshot" data-v="${x.k}"><b>${k + 1}</b> ${esc(x.club)}${d ? ` · ${Math.round(d * u)}` : left ? ` · เหลือ ${Math.round(left * u)}` : ''}</span>`; }).join('<i>›</i>')}</div>
    `;
}
async function addShot(pid, i) {
  const club = await chooseClub(); if (!club) return;
  const t = Date.now(), s = { club, t };
  if (pid === ME) { const p = await preciseFix(); if (p) { s.lat = +p.lat.toFixed(6); s.lng = +p.lng.toFixed(6); s.acc = Math.round(p.acc); } }
  // ตีลูกแรกของหลุมใหม่ แต่หลุมก่อนยังไม่ได้ยืนยันสกอร์ → ถามหลุมก่อน
  const prevOpen = pid === ME && i > 0 && !shotsOf(ME, i).length && shotsOf(ME, i - 1).length && K.score(G, ME, i - 1) == null;
  gw(`shots/${pid}/${hk(i)}/s${t}`, s);
  sendLoc(true);
  toast(s.lat != null ? `บันทึก ${club} แล้ว ✓ · GPS ±${s.acc} ม.` : `บันทึก ${club} แล้ว (ไม่มีตำแหน่ง GPS)`);
  if (prevOpen) setTimeout(() => holeEndPrompt(i - 1), 600);
}
/* ---------- จบหลุมอัตโนมัติจากช็อตที่บันทึก ----------
 * คนที่บันทึกช็อต: นับ "ตีถึงออน" = ช็อตที่ไม่ใช่พัตเตอร์ (+ ลูกโทษถ้าแก๊งนับรวม) และ "พัตต์" = ช็อตพัตเตอร์
 * พอพัตต์เสร็จแล้วเดินออกจากกรีน (หรือตีช็อตแรกของหลุมถัดไป) เด้งให้ยืนยัน/แก้ ก่อนบันทึกสกอร์
 */
function shotCount(i) {
  const s = shotsOf(ME, i); if (!s.length) return null;
  return { on: s.filter(x => x.club !== 'Putter').length, putt: s.filter(x => x.club === 'Putter').length, n: s.length };
}
const nearG = {};
function checkLeftGreen() {
  if (!G || !ME || !PREF.shots || amWatch() || UI.view !== 'game' || !gps || gps.acc > 25 || document.querySelector('.dlg')) return;
  for (const i of [UI.cur, UI.cur - 1]) {
    if (i < 0 || K.score(G, ME, i) != null) continue;
    const green = geoCache?.holes?.[hk(i)]?.green, sc = shotCount(i); if (!green || !sc) continue;
    const d = K.dist([gps.lat, gps.lng], green), key = CODE + ':' + i;
    if (d < 25) nearG[key] = true;
    const asked = jget(DEV, 'golf2_endask', {});
    if (nearG[key] && d > 45 && !asked[key]) { asked[key] = 1; jset(DEV, 'golf2_endask', asked); holeEndPrompt(i); return; }
  }
}
function holeEndPrompt(i, edit) {
  if (!G || (!edit && K.score(G, ME, i) != null) || document.querySelector('.dlg.hend')) return;
  const sc = shotCount(i) || { on: Math.max(1, K.par(G, i) - 2), putt: 2, n: 0 }, PI = K.penIn(G), old = K.ent(G, ME, i) || {};
  const st = edit && old.on != null ? { on: old.on, putt: old.putt ?? 2, tee: old.tee || null, lost: old.lost || 0, water: old.water || 0, ob: old.ob || 0, bunker: old.bunker || 0, or: old.or || null }
    : { on: Math.max(1, sc.on), putt: sc.putt || 2, tee: old.tee || null, lost: 0, water: 0, ob: 0, bunker: 0, or: old.or || null };
  const OLY = S.olyCfg(G).on, NP = K.players(G).length;
  const noPutt = sc.n && !sc.putt;
  const d = dlg(''); d.classList.add('hend'); const box = d.querySelector('.dlgbox');
  const draw = () => {
    const pen = st.lost + st.water + st.ob, total = st.on + st.putt + (PI ? 0 : pen), [lb, cl] = K.label(total, K.par(G, i));
    box.innerHTML = `<p style="margin:0 0 4px"><b>⛳ จบหลุม ${i + 1}</b> <span class="muted">Par ${K.par(G, i)}</span></p>
      <p class="muted" style="margin:0 0 10px;font-size:13px">${edit ? 'แก้สกอร์หลุมนี้' : sc.n ? `นับจากช็อตที่บันทึก ${sc.n} ช็อต · แก้ได้ถ้าไม่ตรง` : 'ใส่สกอร์หลุมนี้'}</p>
      <div class="frow"><span class="t">ตีถึงออน${PI ? '<small>รวมลูกโทษแล้ว</small>' : ''}</span><div class="step"><button data-h="on-">−</button><span>${st.on}</span><button data-h="on+">＋</button></div></div>
      <div class="frow"><span class="t">พัตต์</span><div class="step"><button data-h="putt-">−</button><span>${st.putt}</span><button data-h="putt+">＋</button></div></div>
      ${OLY && st.putt === 1 ? `<div class="frow"><span class="t">🥇 Olympic<small>ลูกไกลเป็นอันดับที่</small></span><div class="orank">${[...Array(NP).keys()].map(k => `<button class="${st.or === k + 1 ? 'on' : ''}" data-h="or" data-v="${k + 1}">${k + 1}</button>`).join('')}</div></div>` : ''}
      ${noPutt && !edit ? '<div class="formula" style="text-align:left;color:#e65100">ไม่ได้บันทึกพัตต์ เลยตั้งไว้ 2 · ชิพลงให้กด − จนเหลือ 0</div>' : ''}
      <div class="grid4 pen" style="margin:8px 0">${K.PEN.map(([k, ic, nm]) => `<button class="${st[k] ? 'on' : ''} ${k === 'bunker' ? 'sand' : ''}" data-h="pen" data-v="${k}">${ic} ${nm}${st[k] ? `<b>×${st[k]}</b>` : ''}</button>`).join('')}</div>
      <div class="seg" style="margin:4px 0 10px">${[['l', '⬅ ซ้าย'], ['s', '⬆ ตรง'], ['r', 'ขวา ➡']].map(([v, t]) => `<button class="${v} ${st.tee === v ? 'on' : ''}" data-h="tee" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="hend-sc"><span class="badge ${cl}">${total} · ${lb}</span></div>
      <div class="grid2" style="margin-top:12px"><button class="btn sec" data-h="later">ยังไม่จบ</button><button class="btn" data-h="ok">✅ บันทึก</button></div>`;
  };
  draw();
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b) return; const h = b.dataset.h;
    if (h === 'on+') st.on = Math.min(20, st.on + 1); else if (h === 'on-') st.on = Math.max(1, st.on - 1);
    else if (h === 'putt+') st.putt = Math.min(9, st.putt + 1); else if (h === 'putt-') st.putt = Math.max(0, st.putt - 1);
    else if (h === 'tee') st.tee = st.tee === b.dataset.v ? null : b.dataset.v;
    else if (h === 'or') st.or = st.or === +b.dataset.v ? null : +b.dataset.v;
    else if (h === 'pen') { const k = b.dataset.v, was = st[k]; st[k] = (was + 1) % 4; if (PI && K.PEN.find(x => x[0] === k)?.[3]) st.on = Math.max(1, st.on + st[k] - was); }
    else if (h === 'later') { d.remove(); return; }
    else if (h === 'ok') { d.remove(); const ent = { ...old, ...st }; if (ent.putt !== 1 || !ent.or) delete ent.or; writeEntry(ME, i, ent); toast(`บันทึกหลุม ${i + 1} แล้ว ✓`); if (!edit && UI.cur === i && i < K.nHoles(G) - 1) { UI.cur = i + 1; sendHole(UI.cur); } refresh(); return; }
    draw();
  });
}
// ตำแหน่งตอนบันทึกช็อต: ขอค่าใหม่ล่าสุด (แม่นสุด) ภายใน ~4 วิ แล้วรวมกับค่าที่อ่านได้ก่อนหน้า
function preciseFix() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(gps);
    let done = false; const fin = () => { if (done) return; done = true; const L = fixes.filter(f => Date.now() - f.t < 8000); res(L.length ? fuse(L) : gps); };
    navigator.geolocation.getCurrentPosition(p => { onFix(p); if (p.coords.accuracy <= 10) fin(); else setTimeout(fin, 1500); }, fin, { enableHighAccuracy: true, maximumAge: 0, timeout: 4000 });
    setTimeout(fin, 4500);
  });
}
function writeEntry(pid, i, e) { e.t = Date.now(); gw(`scores/${pid}/${hk(i)}`, e); if (pid === ME) sendHole(i); }
function sendHole(i) { jset(DEV, 'golf2_cur_' + CODE, i); if (amWatch()) return; gw(`pos/${ME}`, { hole: i, t: Date.now() }); }

/* ---------- game: map ---------- */
function rMap() {
  if (mapObj) { mapObj.update(false); return; }
  $app.innerHTML = '<div id="mapwrap"></div>';
  mapObj = createMap(document.getElementById('mapwrap'), {
    G: () => G, code: CODE, me: ME, store: ST, hole: () => UI.cur, N: () => K.nHoles(G),
    setHole: i => { UI.cur = i; sendHole(i); mapObj.update(true); hdr(); },
    gps: () => gps, unit: () => PREF.unit, pref: (k, d) => PREF[k] ?? d, setPref,
    toast, ask, info, choose, chooseClub,
    saveShot: (i, s) => { gw(`shots/${ME}/${hk(i)}/s${s.t}`, s); sendLoc(true); },
    locs: () => LOCS,
    delShot: (i, k) => gw(`shots/${ME}/${hk(i)}/${k}`, null),
    shotsOn: () => PREF.shots && !amWatch(), geo: () => geoCache, saveGeo, searchDownload, downloadAt: at => downloadIntoGame(at),
    saveCourseGeo: g => { const cid = G.meta.cid || (G.meta.course ? slug(G.meta.course) : ''); if (!cid) return; if (!G.meta.cid) gw('meta/cid', cid); ST.set('coursegeo/' + cid, { ...g, t: Date.now() }).catch(() => {}); },
  });
}

/* ---------- game: live dashboard ---------- */
function board() {
  const byNet = UI.sortBy === 'net' && K.hasHC(G);
  return K.players(G).map(p => ({ p, s: K.stats(G, p.id), th: K.thru(G, p.id) }))
    .sort((a, b) => { const f = x => x.s.n ? (byNet ? x.s.net : x.s.gross) - x.s.par : 1e9; return f(a) - f(b) || b.th - a.th; });
}
function mountLiveMap() {
  const ph = document.getElementById('livemap'); if (!ph) return;
  if (!liveMap) {
    const el = document.createElement('div'); el.style.cssText = 'position:absolute;inset:0'; ph.appendChild(el);
    const m = L.map(el, { zoomControl: false, maxZoom: 20 }); m.attributionControl.setPrefix(false);
    const sat = satLayer({ maxZoom: 20, attribution: 'Imagery © Esri' }).addTo(m); m.setView([13.75, 100.5], 6);
    liveMap = { el, m, sat, geoL: L.layerGroup().addTo(m), ppl: L.layerGroup().addTo(m), fitted: false, touched: 0 };
    if (MOCK) window.__lm = liveMap;
    m.on('dragstart zoomstart', e => { if (!liveMap.auto) liveMap.touched = Date.now(); });
  } else ph.appendChild(liveMap.el);
  setTimeout(() => { if (liveMap) { liveMap.m.invalidateSize(); updateLiveMap(false); } }, 60); // ซูมให้เห็นทุกคนเฉพาะตอนเปิดแท็บ (fitted=false) · อัปเดตคะแนนไม่ไปยุ่งกับที่ซูมไว้
}
function updateLiveMap(refit) {
  if (!liveMap || !G || !document.body.contains(liveMap.el) || !liveMap.el.clientWidth) return;
  const now = Date.now(), pts = [];
  liveMap.geoL.clearLayers();
  { const c = geoCache?.center || Object.values(geoCache?.holes || {}).map(h => h.green).find(Boolean); if (c) liveMap.sat.tune(c[0], c[1]); }
  Object.entries(geoCache?.holes || {}).forEach(([h, x]) => { if (!x.green || +h.slice(1) >= K.nHoles(G)) return; pts.push(x.green);
    L.marker(x.green, { interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="mlbl w" style="transform:translate(-50%,-50%);display:inline-block">⛳${+h.slice(1) + 1}</span>` }) }).addTo(liveMap.geoL); });
  liveMap.ppl.clearLayers(); let n = 0;
  K.players(G).forEach(p => { const l = (p.id === ME && gps) ? { lat: gps.lat, lng: gps.lng, gt: now } : LOCS[p.id]; if (!l || l.lat == null || now - (l.gt || 0) > 6 * 3600e3) return; n++;
    const ll = [l.lat, l.lng]; pts.push(ll);
    L.marker(ll, { icon: personIcon(p.name, p.color, G.pos?.[p.id]?.hole, now - l.gt > 3 * 60e3), zIndexOffset: p.id === ME ? 1000 : 0 }).addTo(liveMap.ppl)
      .bindPopup(`<b>${esc(p.name)}</b><br>หลุม ${(G.pos?.[p.id]?.hole ?? 0) + 1} · ${ago(l.gt)}`); });
  const cnt = document.getElementById('livecnt'); if (cnt) cnt.textContent = n ? `เห็นตำแหน่ง ${n}/${K.players(G).length} คน` : 'ยังไม่มีใครเปิด GPS';
  // ถ้ามีคนเดินออกนอกจอ และไม่ได้เลื่อนแผนที่เองใน 30 วิ → ซูมให้เห็นทุกคน
  const out = pts.length && liveMap.fitted && Date.now() - liveMap.touched > 90000 && !pts.every(q => liveMap.m.getBounds().contains(q));
  if ((refit || !liveMap.fitted || out) && pts.length) { liveMap.auto = true; liveMap.m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 18, animate: false }); liveMap.auto = false; liveMap.fitted = true; }
}
// โพเดียม 3 อันดับแรก + เหรียญในตาราง
const MEDAL = ['🥇', '🥈', '🥉'];
const rk = k => k < 3 ? `<span class="medal">${MEDAL[k]}</span>` : k + 1;
function podium(L) {
  const P = L.filter(x => x.s.n).slice(0, 3); if (P.length < 2) return '';
  const net = UI.sortBy === 'net' && K.hasHC(G), v = x => K.fd((net ? x.s.net : x.s.gross) - x.s.par);
  const order = P.length === 3 ? [1, 0, 2] : [1, 0].filter(k => P[k]);
  return `<div class="podium">${order.map(k => { const x = P[k]; return `<div class="pd p${k + 1}"><div class="pm">${MEDAL[k]}</div><div class="pn">${esc(x.p.name)}</div><div class="pv">${v(x)}</div><div class="pb">${k + 1}</div></div>`; }).join('')}</div>`;
}
function rLive() {
  const MON = K.moneyOn(G), hc = K.hasHC(G), L = board(), N = K.nHoles(G), now = Date.now();
  const who = L.map(x => { const pos = G.pos?.[x.p.id], h = pos?.hole, fresh = pos && now - (pos.t || 0) < 10 * 60e3;
    return `<div class="wcard" style="--pc:${x.p.color || '#43a047'}"><div class="h">${h != null ? 'H' + (h + 1) : '–'}</div><div class="nm">${fresh ? '<span class="live"></span>' : ''}${esc(x.p.name)}</div><div class="muted">${x.th}/${N} หลุม</div></div>`; }).join('');
  let pot = 0; L.forEach(x => pot += x.s.money);
  const rows = L.map((x, k) => { const d = x.s.gross - x.s.par, dn = x.s.net - x.s.par, h = G.pos?.[x.p.id]?.hole;
    return `<tr class="${x.p.id === ME ? 'me' : ''}"><td>${x.s.n ? rk(k) : k + 1}</td><td class="l"><b>${esc(x.p.name)}</b></td><td><b class="${d < 0 ? 'sc-u' : 'sc-o'}">${x.s.n ? K.fd(d) : '-'}</b></td>${hc ? `<td class="${dn < 0 ? 'sc-u' : 'sc-o'}">${x.s.n ? K.fd(dn) : '-'}</td>` : ''}<td>${x.th === N ? 'F' : x.th}</td><td>${h != null ? 'H' + (h + 1) : '-'}</td><td>${x.s.n ? x.s.gross : '-'}</td>${MON ? `<td class="pay">${x.s.money || ''}</td>` : ''}</tr>`; }).join('');
  const feed = [];
  Object.entries(G.scores || {}).forEach(([pid, hs]) => Object.entries(hs || {}).forEach(([h, e]) => { const i = +h.slice(1), sc = K.score(G, pid, i); if (sc != null && e.t) feed.push({ t: e.t, pid, i, sc }); }));
  Object.entries(G.draws || {}).forEach(([h, d]) => feed.push({ t: d.t, draw: +h.slice(1) }));
  feed.sort((a, b) => b.t - a.t);
  const P = G.players || {};
  const feedH = feed.slice(0, 10).map(f => f.draw != null ? `<div>🎲 สุ่มเงินหลุม ${f.draw + 1}: อันดับ ${G.draws[hk(f.draw)].picks.join(', ')} <span class="muted">· ${ago(f.t)}</span></div>`
    : `<div><b>${esc(P[f.pid]?.name)}</b> หลุม ${f.i + 1}: <span class="badge ${K.label(f.sc, K.par(G, f.i))[1]}">${f.sc} · ${K.label(f.sc, K.par(G, f.i))[0]}</span> <span class="muted">· ${ago(f.t)}</span></div>`).join('');
  $app.innerHTML = `
  <div class="card"><h2><span class="live"></span>ใครอยู่หลุมไหน</h2><div class="who">${who}</div>${K.watchers(G).length ? `<div class="muted" style="font-size:13px;margin-top:6px">👀 <span>กำลังลุ้นอยู่</span> ${K.watchers(G).length} <span>คน</span>: ${K.watchers(G).map(w => esc(w.name)).join(', ')}</div>` : ''}</div>
  <div class="card livecard ${UI.liveFull ? 'full' : ''}" style="padding:0;overflow:hidden"><div class="lhead"><h2 style="margin:0">🗺️ ทุกคนอยู่ตรงไหน</h2><span style="display:flex;gap:6px"><button class="btn sec" style="padding:6px 10px;font-size:14px" data-act="fitlive">ดูทุกคน</button>${UI.liveFull ? '<button class="btn sec" style="padding:6px 12px;font-size:16px" data-act="lfull">✕</button>' : ''}</span></div>
    <div id="livemap"><div class="lzoom"><button data-act="lzoom" data-v="1" aria-label="zoom in">＋</button><button data-act="lzoom" data-v="-1" aria-label="zoom out">－</button><button data-act="lfull" aria-label="full screen">${UI.liveFull ? '🗗' : '⛶'}</button></div></div><p class="muted" id="livecnt" style="padding:6px 12px;margin:0"></p></div>
  <div class="card"><h2>🏆 Leaderboard สด</h2>
    ${podium(L)}
    ${hc ? `<div class="seg" style="margin-bottom:8px"><button data-act="sortBy" data-v="gross" class="${UI.sortBy !== 'net' ? 'on' : ''}">Gross</button><button data-act="sortBy" data-v="net" class="${UI.sortBy === 'net' ? 'on' : ''}">Net</button></div>` : ''}
    <div class="scroll"><table><tr><th>#</th><th class="l">ผู้เล่น</th><th>To Par</th>${hc ? '<th>Net</th>' : ''}<th>Thru</th><th>อยู่</th><th>สกอร์</th>${MON ? '<th>เสีย</th>' : ''}</tr>${rows}</table></div>
    </div>
  <div class="card"><h2>📰 ความเคลื่อนไหวล่าสุด</h2><div class="feed">${feedH || '<p class="muted">ยังไม่มีใครจดสกอร์</p>'}</div></div>
  <div class="card"><h2>📋 สกอร์การ์ดสด</h2><div class="scroll">${scorecard()}</div></div>`;
}
function scorecard() {
  const PL = K.players(G), N = K.nHoles(G), hc = K.hasHC(G), two = N == 18;
  let t = `<table class="sc"><tr><th>H</th><th>Par</th>${PL.map(p => `<th>${esc(p.name)}</th>`).join('')}${K.moneyOn(G) ? '<th>🎲</th>' : ''}</tr>`;
  const tot = (a, b, lab, useNet) => { let pr = 0; for (let i = a; i < b; i++) pr += K.par(G, i);
    return `<tr class="tot"><td><b>${lab}</b></td><td>${pr}</td>${PL.map(p => { let s = 0, c = 0; for (let i = a; i < b; i++) { const v = useNet ? K.net(G, p.id, i) : K.score(G, p.id, i); if (v != null) { s += v; c++; } } return `<td><b>${c ? s : '-'}</b></td>`; }).join('')}<td></td></tr>`; };
  for (let i = 0; i < N; i++) { const mo = K.holeMoney(G, i);
    t += `<tr><td><b>${i + 1}</b></td><td>${K.par(G, i)}</td>${PL.map(p => { const s = K.score(G, p.id, i);
      return `<td class="${s != null && s < K.par(G, i) ? 'sc-u' : ''}">${s ?? '-'}${K.gir(G, p.id, i) ? '<sup>●</sup>' : ''}${mo.pay[p.id] ? `<small>${mo.pay[p.id]}฿</small>` : ''}</td>`; }).join('')}${K.moneyOn(G) ? `<td class="muted">${mo.picks ? mo.picks.join(',') : ''}</td>` : ''}</tr>`;
    if (two && i === 8) t += tot(0, 9, 'OUT'); }
  if (two) t += tot(9, 18, 'IN'); t += tot(0, N, 'รวม'); if (hc) t += tot(0, N, 'Net', true);
  return t + '</table>';
}

/* ---------- game: summary ---------- */
function clubStats() {
  const m = {};
  Object.values(G.shots?.[ME] || {}).forEach(hs => {
    const s = Object.values(hs || {}).sort((a, b) => a.t - b.t);
    s.forEach((x, k) => { const nx = s[k + 1]; const r = (m[x.club] = m[x.club] || { all: 0, d: [] }); r.all++;
      if (!nx || clubCat(x.club) === 'Putter' || x.lat == null || nx.lat == null) return; const d = K.dist([x.lat, x.lng], [nx.lat, nx.lng]); if (d >= 3) r.d.push(d); });
  });
  return Object.entries(m).map(([c, r]) => ({ c, cat: clubCat(c), n: r.all, nd: r.d.length, avg: r.d.length ? r.d.reduce((x, y) => x + y, 0) / r.d.length : null, max: r.d.length ? Math.max(...r.d) : null }));
}
/* ---------- แผนที่การตีย้อนหลัง ---------- */
let replayObj = null;
function teeFor(x) { const t = x.tees; if (!t) return x.tee || null; const w = (G?.meta?.tee || '').toLowerCase(), al = { yellow: 'gold', gold: 'yellow' }, ks = Object.keys(t); const k = ks.find(q => q.toLowerCase() === w) || ks.find(q => q.toLowerCase() === al[w]) || (t.Blue ? 'Blue' : ks[0]); return t[k] || x.tee || null; }
function slimHoles(hs) { const o = {}; Object.entries(hs || {}).forEach(([h, x]) => { o[h] = { tee: teeFor(x), green: x.green || null, line: x.line || null }; }); return o; }
function gameReplayData() {
  const N = K.nHoles(G), pars = {}, scores = {}, si = {}, putts = {};
  for (let i = 0; i < N; i++) { pars[hk(i)] = K.par(G, i); if (K.si(G, i)) si[hk(i)] = K.si(G, i); }
  K.players(G).forEach(p => { scores[p.id] = {}; putts[p.id] = {}; for (let i = 0; i < N; i++) { const v = K.score(G, p.id, i); if (v != null) { scores[p.id][hk(i)] = v; putts[p.id][hk(i)] = K.ent(G, p.id, i).putt; } } });
  return { N, holes: slimHoles(geoCache?.holes), pars, si, putts, players: K.players(G).map(p => ({ id: p.id, name: p.name, color: p.color })), shots: G.shots || {}, scores, unit: PREF.unit, center: geoCache?.center || null };
}
function mountReplay(data) {
  const el = document.getElementById('replay'); if (!el) return;
  UI.rp = UI.rp || { pid: ME, hole: 0 };
  replayObj = createReplay(el, { ...data, unit: PREF.unit }, UI.rp);
}
/* ---------- วิเคราะห์ฟอร์มหลังจบรอบ ---------- */
const sg1 = v => (v > 0 ? '+' : '') + (Math.round(v * 10) / 10);
const lvlTxt = l => l <= 0 ? '0' : l >= 36 ? '36+' : String(l);
function pickPid(cands) { const ids = cands.map(x => x.p.id); return ids.includes(UI.anaP) ? UI.anaP : ids.includes(ME) ? ME : ids[0]; }
function whoChips(cands, pid) {
  return cands.length > 1 ? `<div class="chips" style="padding:0 0 8px">${cands.map(x => `<button style="width:auto;padding:0 12px;border-radius:16px" class="${x.p.id === pid ? 'cur' : ''}" data-act="anap" data-v="${x.p.id}">${esc(x.p.name)}</button>`).join('')}</div>` : '';
}
function coachCard(list) {
  const cands = list.filter(x => x.s.n >= 9); if (!cands.length) return '';
  const pid = pickPid(cands), c = A.coach(G, pid), b = c.b, tot = Math.abs(b.pen) + Math.abs(b.t2g) + Math.abs(b.putt) || 1;
  const seg = (v, cls, lab) => v > 0 ? `<span class="${cls}" style="flex:${Math.abs(v) / tot}"><b>${sg1(v)}</b><small>${lab}</small></span>` : '';
  const part = (lab, v) => `<div class="bkrow"><span>${lab}</span><b class="${v > 0 ? 'sc-o' : v < 0 ? 'sc-u' : ''}">${sg1(v)}</b></div>`;
  const fwAvg = b.fw.n ? b.fw.t2g / b.fw.n : null, missAvg = b.miss.n ? b.miss.t2g / b.miss.n : null;
  const rows = c.cats.map(x => `<tr><td class="l">${x.label}</td><td><b>${x.fmt(x.v)}</b></td><td><span class="lvl ${x === c.weak ? 'bad' : x === c.strong ? 'good' : ''}">${lvlTxt(x.lvl)}</span></td></tr>`).join('');
  const notes = [];
  if (c.strong) notes.push(`<div class="cn"><span>💪</span><div><span>จุดแข็ง</span>: <b>${c.strong.label}</b> <span class="muted">(</span><span class="muted">ระดับ HCP</span> <span class="muted">${lvlTxt(c.strong.lvl)})</span></div></div>`);
  if (c.weak) notes.push(`<div class="cn"><span>🎯</span><div><span>ควรฝึก</span>: <b>${c.weak.label}</b> <span class="muted">(</span><span class="muted">ระดับ HCP</span> <span class="muted">${lvlTxt(c.weak.lvl)})</span>${c.weak.gain >= 0.5 ? `<br><span>ถ้าทำได้เท่าระดับด้านอื่น จะลดได้ประมาณ</span> <b>${c.weak.gain.toFixed(1)}</b> <span>สโตรก/รอบ</span>` : ''}</div></div>`);
  if (fwAvg != null && missAvg != null && b.miss.n >= 2 && missAvg - fwAvg >= 0.3) notes.push(`<div class="cn"><span>🏌️</span><div><span>ทีช็อตไม่ลงแฟร์เวย์ เสียเพิ่มเฉลี่ย</span> <b>${(missAvg - fwAvg).toFixed(1)}</b> <span>สโตรก/หลุม</span></div></div>`);
  if (b.pen >= 2) notes.push(`<div class="cn"><span>🚫</span><div><span>ลูกโทษทำให้เสีย</span> <b>${b.pen}</b> <span>สโตรก · เล่นเซฟขึ้นในหลุมที่มีน้ำ/OB</span></div></div>`);
  return `<div class="card"><h2>🧠 วิเคราะห์ฟอร์ม</h2>${whoChips(cands, pid)}
    <div class="muted" style="font-size:12px">เสียสโตรกตรงไหน (เทียบ Par)</div>
    <div class="bkbar">${seg(b.pen, 'bp', 'ลูกโทษ')}${seg(b.t2g, 'bt', 'ก่อนถึงกรีน')}${seg(b.putt, 'bu', 'พัตต์')}</div>
    ${part('🚫 ลูกโทษ', b.pen)}${part('🏌️ ก่อนถึงกรีน (ทีช็อต + ลูกเข้ากรีน + ลูกสั้น)', b.t2g)}${part('⛳ พัตต์ (เทียบ 2 พัตต์/หลุม)', b.putt)}
    <div class="bkrow tot"><span>รวม</span><b>${sg1(b.over)}</b></div>
    ${notes.join('')}
    <table style="margin-top:8px"><tr><th class="l">ด้าน</th><th>รอบนี้</th><th>ระดับ HCP ≈</th></tr>${rows}</table>
    <p class="muted" style="font-size:11px;margin:6px 0 0">ระดับ HCP เทียบจากค่าเฉลี่ยโดยประมาณของนักกอล์ฟสมัครเล่น</p></div>`;
}
function raceCard() {
  const R = A.race(G).filter(r => r.last > 0), N = K.nHoles(G); if (!R.length || Math.max(...R.map(r => r.last)) < 3) return '';
  const vals = R.flatMap(r => r.pts.filter(v => v != null)), lo = Math.min(-2, ...vals), hi = Math.max(2, ...vals);
  const W = 340, H = 180, l = 30, r = 10, t = 10, bt = 22, x = i => l + i * (W - l - r) / N, y = v => t + (hi - v) * (H - t - bt) / (hi - lo);
  const grid = [lo, 0, hi].filter((v, k) => k === 1 || Math.abs(y(v) - y(0)) > 14).map(v => `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? '#90a4ae' : '#e0e6e0'}" stroke-dasharray="${v === 0 ? '' : '3 3'}"/><text x="${l - 4}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#667">${K.fd(v)}</text>`).join('');
  const hx = Array.from({ length: N }, (_, i) => (i + 1) % 3 === 0 || i === 0 ? `<text x="${x(i + 1)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#889">${i + 1}</text>` : '').join('');
  const lines = R.map(rr => { let d = '', pen = false; rr.pts.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
    const lv = rr.pts[rr.last]; return `<path d="${d}" fill="none" stroke="${rr.color || '#2e7d32'}" stroke-width="${rr.id === ME ? 3 : 2}" stroke-linejoin="round"/><circle cx="${x(rr.last)}" cy="${y(lv)}" r="3.5" fill="${rr.color || '#2e7d32'}"/>`; }).join('');
  const lg = R.map(rr => `<span class="lg"><i style="background:${rr.color || '#2e7d32'}"></i>${esc(rr.name)} ${K.fd(rr.pts[rr.last])}</span>`).join('');
  return `<div class="card"><h2>📈 สกอร์สะสมรายหลุม</h2><svg viewBox="0 0 ${W} ${H}" class="chart">${grid}${hx}${lines}</svg><div class="legend" style="margin:4px 0 0">${lg}</div></div>`;
}
function diffCard() {
  const D = A.holeDifficulty(G); if (D.length < 6) return '';
  const col = v => v >= 1 ? '#ef9a9a' : v >= .5 ? '#ffcdd2' : v <= -0.01 ? '#a5d6a7' : v <= .2 ? '#e8f5e9' : '#eceff1';
  const cells = D.map(h => `<div class="hd" style="background:${col(h.avg)}"><small>H${h.i + 1}</small><b>${K.fd(Math.round(h.avg * 10) / 10)}</b></div>`).join('');
  const srt = [...D].sort((a, b) => b.avg - a.avg), f = h => `H${h.i + 1} <span class="muted">(Par ${h.par}, ${K.fd(Math.round(h.avg * 10) / 10)})</span>`;
  return `<div class="card"><h2>🔥 หลุมยาก / ง่าย</h2><div class="muted" style="font-size:12px;margin-bottom:6px">ค่าเฉลี่ยทั้งก๊วน เทียบ Par</div><div class="hdgrid">${cells}</div>
    <div class="bkrow"><span>😰 ยากสุด</span><span>${srt.slice(0, 3).map(f).join(' · ')}</span></div><div class="bkrow"><span>😎 ง่ายสุด</span><span>${srt.slice(-3).reverse().map(f).join(' · ')}</span></div></div>`;
}
function shotCard(list) {
  const cands = list.filter(x => Object.keys(G.shots?.[x.p.id] || {}).length); if (!cands.length) return '';
  const pid = pickPid(cands), { drives, approach } = A.shotAnalysis(G, pid, geoCache?.holes);
  if (!drives.length && !approach.length) return '';
  const yd = PREF.unit === 'y', u = m => Math.round(yd ? m * 1.09361 : m), un = yd ? 'หลา' : 'ม.';
  let out = `<div class="card"><h2>🎯 ไดรฟ์ & ลูกเข้ากรีน (จาก GPS)</h2>${whoChips(cands, pid)}`;
  if (drives.length) {
    const ds = drives.map(d => d.d), avg = ds.reduce((a, b) => a + b, 0) / ds.length, wl = drives.filter(d => d.lat != null);
    const L = wl.filter(d => d.lat < -15).length, C = wl.filter(d => Math.abs(d.lat) <= 15).length, Rr = wl.filter(d => d.lat > 15).length;
    const k = yd ? 1.09361 : 1, step = 50 / k, minD = Math.max(0, Math.floor((Math.min(...ds) - 30) / step) * step), maxD = Math.max(minD + 3 * step, Math.max(...ds) + 15);
    const W = 300, H = 200, X = v => W / 2 + Math.max(-50, Math.min(50, v)) * (W / 2 - 10) / 50, Y = v => H - 14 - (v - minD) * (H - 24) / (maxD - minD);
    const rings = Array.from({ length: 12 }, (_, j) => minD + (j + 1) * step).filter(v => v < maxD).map(v => `<line x1="10" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e0e6e0" stroke-dasharray="3 3"/><text x="${W - 12}" y="${Y(v) - 3}" text-anchor="end" font-size="9" fill="#889">${u(v)}</text>`).join('');
    const dots = wl.map(d => `<circle cx="${X(d.lat)}" cy="${Y(d.d)}" r="5" fill="#1565c0" fill-opacity=".75" stroke="#fff" data-act="tip" data-v="H${d.i + 1} · ${d.club} · ${u(d.d)} ${un}"/>`).join('');
    out += `<svg viewBox="0 0 ${W} ${H}" class="chart"><rect x="${X(-15)}" y="6" width="${X(15) - X(-15)}" height="${H - 20}" fill="#c8e6c9" opacity=".6"/><line x1="${W / 2}" x2="${W / 2}" y1="6" y2="${H - 14}" stroke="#81c784"/>${rings}${dots}
      <text x="12" y="${H - 2}" font-size="10" fill="#667">⬅ ซ้าย</text><text x="${W - 12}" y="${H - 2}" font-size="10" fill="#667" text-anchor="end">ขวา ➡</text></svg>
      <div class="bkrow"><span>ไดรฟ์เฉลี่ย</span><b>${u(avg)} <span>${un}</span></b></div><div class="bkrow"><span>ไกลสุด</span><b>${u(Math.max(...ds))} <span>${un}</span></b></div>
      ${wl.length ? `<div class="bkrow"><span>ซ้าย / ตรง / ขวา</span><b>${L} / ${C} / ${Rr}</b></div>` : ''}`;
  }
  if (approach.length) {
    const B = yd ? [[0, 100], [100, 150], [150, 200], [200, 999]] : [[0, 90], [90, 140], [140, 180], [180, 999]];
    const rows = B.map(([a, b]) => { const xs = approach.filter(x => u(x.d) >= a && u(x.d) < b); return xs.length ? `<tr><td class="l">${b === 999 ? a + '+' : a + '–' + b} <span>${un}</span></td><td>${xs.length}</td><td><b>${K.pc(xs.filter(x => x.gir).length, xs.length)}</b></td></tr>` : ''; }).join('');
    out += `<table style="margin-top:8px"><tr><th class="l">ระยะเข้ากรีน</th><th>ครั้ง</th><th>GIR</th></tr>${rows}</table>`;
  }
  return out + '</div>';
}
function typesHistCard() {
  const by = {}; HIST.forEach(r => r.players.forEach(p => { if (!p.n || !Array.isArray(p.dist)) return; const o = (by[p.name] = by[p.name] || { r: 0, d: Array(8).fill(0), putts: 0, n: 0, rt: 0, tr: { lost: 0, water: 0, ob: 0, bunker: 0 } }); if (p.tr) { o.rt++; for (const k in o.tr) o.tr[k] += p.tr[k] || 0; }
    o.r++; o.putts += p.putts; o.n += p.n; const d = p.dist.length === 8 ? p.dist : [0, 0, ...p.dist]; d.forEach((c, k) => o.d[k] += c); }));
  const names = Object.keys(by).sort((a, b) => by[b].r - by[a].r); if (!names.length) return '';
  const name = names.includes(UI.typesP) ? UI.typesP : names[0], o = by[name];
  const chips = names.length > 1 ? `<div class="chips" style="padding:0 0 8px">${names.map(n => `<button style="width:auto;padding:0 12px;border-radius:16px" class="${n === name ? 'cur' : ''}" data-act="typesp" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
  const avg = c => (Math.round(c / o.r * 10) / 10).toString();
  return `<div class="card"><h2>📊 ประเภทสกอร์สะสม</h2>${chips}
    <table class="types"><tr><th class="l">${o.r} <span>รอบ</span></th><th>รวม</th><th>เฉลี่ย/รอบ</th></tr>
    <tr class="tot"><td class="l"><b>Putt Avg.</b></td><td colspan="2"><b>${K.av(o.putts, o.n, 2)}</b></td></tr>
    ${K.DIST.map((d, k) => `<tr><td class="l"><i class="dsw" style="background:${d[1]}"></i>${d[0]}</td><td><b>${o.d[k]}</b></td><td>${avg(o.d[k])}</td></tr>`).join('')}
    ${o.rt ? A.TROUBLE.map(([k, ic, nm]) => `<tr${k === 'lost' ? ' class="tot"' : ''}><td class="l">${ic} ${nm}</td><td><b>${o.tr[k]}</b></td><td>${(Math.round(o.tr[k] / o.rt * 10) / 10)}</td></tr>`).join('') : ''}</table></div>`;
}
function trendCard() {
  const cnt = {}; HIST.forEach(r => r.players.forEach(p => { if (p.n) cnt[p.name] = (cnt[p.name] || 0) + 1; }));
  const names = Object.keys(cnt).filter(n => cnt[n] >= 2).sort((a, b) => cnt[b] - cnt[a]); if (!names.length) return '';
  const name = names.includes(UI.trendP) ? UI.trendP : names[0], T = A.trend(HIST, name);
  const spark = (lab, key, fmt, lowerBetter, dfmt = fmt) => {
    const v = T.map(x => x[key]), lo = Math.min(...v), hi = Math.max(...v), rg = hi - lo || 1, W = 320, H = 64, X = i => 14 + i * (W - 28) / Math.max(1, v.length - 1), Y = q => 10 + (hi - q) * (H - 22) / rg;
    const d = v.map((q, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(q).toFixed(1)}`).join(''), ch = v[v.length - 1] - v[0], good = lowerBetter ? ch < 0 : ch > 0;
    return `<div class="bkrow"><span>${lab}</span><span><b>${fmt(v[v.length - 1])}</b> <span class="${Math.abs(ch) < 1e-9 ? 'muted' : good ? 'tg' : 'tb'}">${ch > 0 ? '▲' : ch < 0 ? '▼' : '='} ${dfmt(Math.abs(ch))}</span></span></div>
      <svg viewBox="0 0 ${W} ${H}" class="chart"><path d="${d}" fill="none" stroke="#2e7d32" stroke-width="2.5"/>${v.map((q, i) => `<circle cx="${X(i)}" cy="${Y(q)}" r="3.5" fill="#2e7d32" data-act="tip" data-v="${esc(T[i].course || '')} ${T[i].date} · ${fmt(q)}"/>`).join('')}</svg>`;
  };
  const chips = names.length > 1 ? `<div class="chips" style="padding:0 0 8px">${names.map(n => `<button style="width:auto;padding:0 12px;border-radius:16px" class="${n === name ? 'cur' : ''}" data-act="trendp" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
  return `<div class="card"><h2>📆 แนวโน้มหลายรอบ</h2>${chips}<div class="muted" style="font-size:12px">${T.length} <span>รอบ</span> · <span>เทียบรอบแรกกับรอบล่าสุด</span></div>
    ${spark('สกอร์เทียบ Par (ต่อ 18 หลุม)', 'toPar', v => K.fd(Math.round(v * 10) / 10), true, v => String(Math.round(v * 10) / 10))}${spark('พัตต์/หลุม', 'putts', v => v.toFixed(2), true)}${spark('GIR', 'gir', v => Math.round(v) + '%', false)}</div>`;
}
/* ---------- สรุปเกมเสริม + เงินสุทธิ ---------- */
const SETTLE = [['direct', '💸 จ่ายกันเอง'], ['pot', '💰 เข้ากองกลาง']];
const baht = v => { v = Math.round(v); return v > 0 ? `<b class="tg">+${v}</b>` : v < 0 ? `<b class="tb">${v}</b>` : '<span class="muted">0</span>'; };
function olyCard(T) {
  const O = T.oly; if (!O.cfg.on) return '';
  const rows = K.players(G).map(p => ({ p, pts: O.pts[p.id], n1: O.ones[p.id], b: O.birds[p.id], v: O.net[p.id] })).sort((a, b) => b.pts - a.pts)
    .map(x => `<tr><td class="l"><b>${esc(x.p.name)}</b></td><td>${x.n1 || '·'}</td><td>${x.b || '·'}</td><td><b>${x.pts}</b></td><td>${baht(x.v)}</td></tr>`).join('');
  return `<div class="card"><h2>🥇 Olympic</h2><p class="muted" style="margin:-4px 0 6px;font-size:12px">${O.cfg.rate} <span>บาท/แต้ม</span> · <span>เบอร์ดี้</span> ×${O.cfg.mul} · ${O.cfg.settle === 'pot' ? '💰 เข้ากองกลาง' : '💸 จ่ายกันเอง'}</p>
    ${O.missing ? '<div class="note"><span class="warn">⚠️ มีหลุมที่ยังไม่ได้กดอันดับความไกล แต้มของหลุมนั้นยังเป็นค่าประมาณ</span></div>' : ''}
    <div class="scroll"><table><tr><th class="l">ผู้เล่น</th><th>1 พัตต์</th><th>🐦</th><th>แต้ม</th><th>เงิน</th></tr>${rows}</table></div></div>`;
}
function bestCard(T) {
  const B = T.best; if (!B.cfg.on) return '';
  if (!B.matches.length) return '<div class="card"><h2>🤝 Best one / Best two</h2><p class="muted">ยังไม่ได้แบ่งทีม · ตั้งได้ในแท็บก๊วน</p></div>';
  const nmz = ids => ids.map(PN).join(', ');
  const blocks = B.matches.map((m, k) => {
    const line = (lab, r) => !r.on ? '' : `<div class="bkrow"><span><b>${lab}</b> <span class="muted">${r.a}–${r.b}${r.t ? ' · <span>เสมอ</span> ' + r.t : ''}</span></span><span>${!r.diff ? '<span class="muted">เสมอ</span>' : `${TEAM[r.diff > 0 ? 'a' : 'b']} <span>ชนะ</span> ${Math.abs(r.diff)} <span>หลุม</span> × ${r.amt}`}</span></div>`;
    return `<div class="match"><div><b>${B.matches.length > 1 ? `คู่ที่ ${k + 1}: ` : ''}</b>🔵 ${nmz(m.a)} <span class="muted">vs</span> 🔴 ${nmz(m.b)}</div>${line('Best one', m.one)}${line('Best two', m.two)}
      <div class="chips" style="padding:6px 0 0">${[...m.a, ...m.b].map(id => `<span class="pchip">${PN(id)} ${baht(m.net[id])}</span>`).join('')}</div></div>`;
  }).join('');
  return `<div class="card"><h2>🤝 Best one / Best two</h2><p class="muted" style="margin:-4px 0 6px;font-size:12px">${B.cfg.by === 'net' ? 'Net' : 'Gross'} · <span>บาท/หลุม/คน</span> · ${B.cfg.settle === 'pot' ? '💰 เข้ากองกลาง' : '💸 จ่ายกันเอง'}</p>${blocks}</div>`;
}
function netCard(T) {
  const MON = K.moneyOn(G), O = T.oly.cfg, B = T.best.cfg;
  if (!MON && !O.on && !B.on && !T.bill) return '';
  const eff = (v, c) => c.settle === 'pot' ? Math.min(0, v) : v;   // ผลต่อกระเป๋า: เข้ากองกลาง = เสียอย่างเดียว
  const fin = v => v > 0 ? `<b class="tb"><span>จ่าย</span> ${v}</b>` : v < 0 ? `<b class="tg"><span>รับ</span> ${-v}</b>` : '<span class="muted">0</span>';
  const rows = K.players(G).map(p => { const r = T.per[p.id];
    return `<tr><td class="l"><b>${esc(p.name)}</b></td>${MON ? `<td>${baht(-r.kin)}</td>` : ''}${O.on ? `<td>${baht(eff(r.oly, O))}</td>` : ''}${B.on ? `<td>${baht(eff(r.best, B))}</td>` : ''}${T.extra ? `<td>${baht(-r.lunch)}</td>` : ''}<td>${fin(r.total)}</td></tr>`; }).join('')
    + T.watchers.filter(w => T.extra).map(w => `<tr><td class="l"><b>${esc(w.name)}</b> <span class="muted">👀</span></td>${MON ? '<td>–</td>' : ''}${O.on ? '<td>–</td>' : ''}${B.on ? '<td>–</td>' : ''}<td>${baht(-w.lunch)}</td><td>${fin(w.total)}</td></tr>`).join('');
  return `<div class="card"><h2>💵 สรุปจ่ายสุทธิ</h2>
    <div class="big"><span>กองกลาง</span> ${T.pot} <span>บาท</span></div>
    ${T.bill ? `<div class="note">ค่ากับข้าว ${T.bill} บาท → ${T.extra ? `กองกลางไม่พอ หาร ${T.heads} คน เพิ่มคนละ <b>${T.extra} บาท</b>` : T.left ? `กองกลางเหลือ <b>${T.left} บาท</b>` : 'พอดี 👍'}</div>` : ''}
    <div class="scroll"><table><tr><th class="l">ชื่อ</th>${MON ? '<th>สุ่มซวย</th>' : ''}${O.on ? '<th>Olympic</th>' : ''}${B.on ? '<th>Best</th>' : ''}${T.extra ? '<th>ค่าข้าว</th>' : ''}<th>สุทธิ</th></tr>${rows}</table></div>
    ${capNotes(T)}
    <p class="muted" style="font-size:12px;margin:6px 0 0">+ ได้ · − เสีย · ทุกคนจ่าย/รับกับคนถือเงินกองกลาง (คนจ่ายค่าข้าว) ยอดเดียวจบ</p></div>`;
}
// เพดานเงิน: บอกว่าใครโดนเกินเพดาน และจ่ายจริงเท่าไหร่
function capNotes(T) {
  const out = [], kc = K.kinCap(G);
  if (K.moneyOn(G) && kc) { const over = K.players(G).filter(p => T.per[p.id].kinRaw > kc);
    out.push(`🎲 <span>สุ่มซวย</span> 🔒 <span>จ่ายสูงสุด</span> ${kc} <span>บาท/คน</span>${over.length ? ` · ${over.map(p => `${esc(p.name)} <span class="muted">(${T.per[p.id].kinRaw}→${kc})</span>`).join(', ')}` : ''}`); }
  [['🥇 Olympic', T.oly], ['🤝 Best', T.best]].forEach(([lab, X]) => { if (!X.cfg.on || !X.cfg.cap) return;
    out.push(`${lab} 🔒 <span>จ่ายสูงสุด</span> ${X.cfg.cap} <span>บาท/คน</span>${X.capped.length ? ` · ${X.capped.map(id => `${PN(id)} <span class="muted">(${Math.round(-X.raw[id])}→${X.cfg.cap})</span>`).join(', ')} · <span>คนที่ได้ ลดลงตามสัดส่วน</span>` : ''}`); });
  return out.length ? `<div class="note">${out.join('<br>')}</div>` : '';
}
// ตารางประเภทสกอร์: แถว = HIO … Worst, คอลัมน์ = ผู้เล่น (+ พัตต์เฉลี่ยต่อหลุม)
function typesTable(played) {
  if (!played.length) return '';
  const head = played.map(x => `<th>${esc(x.p.name)}</th>`).join('');
  const rows = K.DIST.map((d, k) => `<tr><td class="l"><i class="dsw" style="background:${d[1]}"></i>${d[0]}</td>${played.map(x => `<td>${x.m.dist[k] ? `<b>${x.m.dist[k]}</b>` : '<span class="muted">0</span>'}</td>`).join('')}</tr>`).join('');
  const putt = `<tr class="tot"><td class="l"><b>Putt Avg.</b></td>${played.map(x => `<td><b>${K.av(x.s.putts, x.s.n, 2)}</b></td>`).join('')}</tr>`;
  return `<div class="scroll" style="margin-top:10px"><table class="types"><tr><th class="l">Score Types</th>${head}</tr>${rows}${putt}</table></div>`;
}
// วิเคราะห์ลูกโทษ & บังเกอร์: เสียเพิ่มกี่สโตรก/ครั้ง, หลุมไหน, พลาดไปทางไหน, คำแนะนำ, หลุมอันตรายของก๊วน
function troubleCard(list) {
  const cands = list.filter(x => x.s.n); if (!cands.length) return '';
  const pid = pickPid(cands), o = A.trouble(G, pid), H = A.troubleHoles(G), sg = v => v == null ? '–' : (v > 0 ? '+' : '') + (Math.round(v * 10) / 10);
  const rows = A.TROUBLE.map(([k, ic, nm]) => { const T = o.t[k];
    return `<tr><td class="l">${ic} ${nm}</td><td><b>${T.cnt || '·'}</b></td><td style="white-space:normal">${T.holes.map(i => 'H' + (i + 1)).join(' ') || '<span class="muted">–</span>'}</td><td>${T.n ? `<b class="${T.cost > 0.05 ? 'tb' : 'tg'}">${sg(T.cost)}</b>` : '<span class="muted">–</span>'}</td></tr>`; }).join('');
  const tips = [], pen = o.pen, sideTxt = { l: 'ซ้าย', r: 'ขวา' }[o.side];
  if (!pen && !o.t.bunker.cnt) tips.push(['👏', 'ไม่มีลูกโทษและไม่ลงบังเกอร์เลย รอบนี้เล่นคุมได้ดีมาก']);
  if (pen) tips.push(['🚫', `ลูกโทษ ${pen} สโตรก${o.over > 0 ? ` = ${Math.round(pen / o.over * 100)}% ของสโตรกที่เกิน Par` : ''}`]);
  if (o.side) tips.push(['🧭', `ลูกโทษส่วนใหญ่มาจากทีช็อตออก${sideTxt} (${o.tee[o.side]}/${o.tee.n} ครั้ง) · ลองเล็งเผื่อ${o.side === 'r' ? 'ซ้าย' : 'ขวา'} หรือใช้ไม้สั้นลงจากทีหลุมแคบ`]);
  const worst = A.TROUBLE.slice(0, 3).map(([k, ic, nm]) => ({ k, ic, nm, T: o.t[k] })).filter(x => x.T.n && x.T.cost != null).sort((a, b) => b.T.cost * b.T.cnt - a.T.cost * a.T.cnt)[0];
  if (worst && worst.T.cost >= 1) tips.push([worst.ic, `${worst.nm} แพงสุด: เสียเพิ่มราว ${sg(worst.T.cost)} สโตรกต่อหลุมเทียบหลุมปกติ · หลุมที่มี${worst.k === 'water' ? 'น้ำ' : worst.k === 'ob' ? ' OB ' : 'ป่า'}เล่นเซฟไว้ก่อน`]);
  if (o.front + o.back >= 2 && (o.front === 0 || o.back === 0 || Math.max(o.front, o.back) >= 2 * Math.min(o.front, o.back))) tips.push(['⏱️', `ลูกโทษ${o.back > o.front ? 'หลัง 9 (' + o.back + ') มากกว่าหน้า 9 (' + o.front + ') · อาจเริ่มล้า ลองพักดื่มน้ำ/กินของว่าง' : 'หน้า 9 (' + o.front + ') มากกว่าหลัง 9 (' + o.back + ') · วอร์มให้พร้อมก่อนออกรอบ'}`]);
  if (o.t.bunker.n) tips.push(['🏖️', `ลงบังเกอร์ ${o.t.bunker.n} หลุม · เซฟพาร์ได้ ${o.t.bunker.save}/${o.t.bunker.n}${o.t.bunker.save / o.t.bunker.n < 0.3 ? ' · ซ้อมทรายเพิ่มจะคุ้ม' : ''}`]);
  const hot = H.filter(h => h.total >= 2).slice(0, 4).map(h => `<b>H${h.i + 1}</b> ${A.TROUBLE.filter(([k]) => h[k]).map(([k, ic]) => ic + '×' + h[k]).join(' ')}`);
  return `<div class="card"><h2>⚠️ วิเคราะห์ลูกโทษ & บังเกอร์</h2>${whoChips(cands, pid)}
    <div class="scroll"><table><tr><th class="l">ประเภท</th><th>ครั้ง</th><th>หลุม</th><th>เสียเพิ่ม<br>/หลุม</th></tr>${rows}</table></div>
    <p class="muted" style="font-size:11px;margin:4px 0 0">เสียเพิ่ม = สกอร์เฉลี่ยหลุมที่โดน เทียบหลุมที่ไม่มีลูกโทษ/บังเกอร์ (${sg(o.base)} เทียบ Par)</p>
    ${tips.map(([ic, t]) => `<div class="cn"><span>${ic}</span><div>${t}</div></div>`).join('')}
    ${hot.length ? `<div class="note" style="margin-top:8px">🔥 <b>หลุมอันตรายของก๊วน</b>: ${hot.join(' · ')}</div>` : ''}</div>`;
}
function rSum() {
  const hc = K.hasHC(G), list = board().map(x => ({ ...x, m: K.more(G, x.p.id) })), played = list.filter(x => x.s.n), N = K.nHoles(G), two = N == 18;
  let pot = 0; list.forEach(x => pot += x.s.money);
  const nm = x => `<td class="l"><b>${esc(x.p.name)}</b></td>`;
  const top = list.map((x, k) => { const s = x.s, d = s.gross - s.par, dn = s.net - s.par; return `<tr class="${x.p.id === ME ? 'me' : ''}"><td>${s.n ? rk(k) : k + 1}</td><td class="l"><b>${esc(x.p.name)}</b><br><span class="muted">${s.n}/${N}${+x.p.hc ? ' · ต่อ ' + esc(x.p.hc) : ''}</span></td>
    <td><b>${s.n ? s.gross : '-'}</b><br><span class="${d < 0 ? 'sc-u' : 'sc-o'}">${s.n ? K.fd(d) : ''}</span></td>${hc ? `<td><b>${s.n ? s.net : '-'}</b><br><span class="${dn < 0 ? 'sc-u' : 'sc-o'}">${s.n ? K.fd(dn) : ''}</span></td>` : ''}
    <td>${s.putts}<br><span class="muted">${s.n ? K.av(s.putts, s.n) + '/หลุม' : ''}</span></td><td>${s.g}/${s.n}<br><span class="muted">${K.pc(s.g, s.n)}</span></td><td class="hcp">${s.hcp ?? '-'}</td><td><b>${s.ch ?? '-'}</b></td></tr>`; }).join('');
  const aw = K.awards(G, list).map(a => `<div class="aw"><span class="ai">${a.icon}</span><div><div class="at">${a.title}</div><b>${a.names.map(esc).join(', ')}</b> <span class="muted">· ${a.v}</span></div></div>`).join('');
  const legend = K.DIST.map(d => `<span class="lg"><i style="background:${d[1]}"></i>${d[0]}</span>`).join('');
  const bars = played.map(x => `<div class="drow"><div class="dn">${esc(x.p.name)}</div><div class="dbar">${x.m.dist.map((c, k) => c ? `<span data-act="tip" data-v="${esc(x.p.name)} · ${K.DIST[k][0]}: ${c} หลุม" style="flex:${c};background:${K.DIST[k][1]};color:${K.DIST[k][2]}">${c / x.s.n >= .08 ? c : ''}</span>` : '').join('')}</div></div>`).join('');
  const ptCell = b => b[0] ? `${K.av(b[1], b[0])}<br><span class="muted">${K.fd((b[1] - b[2]) / b[0])}</span>` : '-';
  const halfCell = h => h[0] ? `${h[1]}<br><span class="muted">${K.fd(h[1] - h[2])}</span>` : '-';
  const hl = o => o ? `H${o.i + 1} <span class="muted">(${o.sc}, ${K.fd(o.d)})</span>` : '-';
  const parT = played.map(x => `<tr>${nm(x)}<td>${ptCell(x.m.pt[3])}</td><td>${ptCell(x.m.pt[4])}</td><td>${ptCell(x.m.pt[5])}</td>${two ? `<td>${halfCell(x.m.out)}</td><td>${halfCell(x.m.inn)}</td>` : ''}<td>${hl(x.m.best)}</td><td>${hl(x.m.worst)}</td></tr>`).join('');
  const shortT = played.map(x => { const s = x.s, m = x.m; return `<tr>${nm(x)}<td>${K.av(s.putts, s.n, 2)}</td><td>${K.av(m.gPutt, s.g, 2)}</td><td>${m.one}</td><td>${m.three}</td><td>${m.chip}</td><td>${K.pc(m.scrO, m.scrN)}</td><td>${K.pc(m.bbO, m.bbN)}</td></tr>`; }).join('');
  const penT = list.map(x => { const m = x.m; return `<tr>${nm(x)}<td>${m.lost || '·'}</td><td>${m.water || '·'}</td><td>${m.ob || '·'}</td><td class="pay">${m.pen ? '+' + m.pen : '·'}</td><td>${m.bunker || '·'}</td><td>${m.sandN ? K.pc(m.sandO, m.sandN) : '-'}</td></tr>`; }).join('');
  const teeT = list.map(x => { const s = x.s, f = x.m.fw, miss = f.n - f.hit; return `<tr>${nm(x)}<td>${s.l}</td><td><b>${s.st}</b></td><td>${s.r}</td><td>${K.pc(f.hit, f.n)}</td><td>${f.hit ? K.fd(f.hitD / f.hit) : '-'}</td><td>${miss ? K.fd(f.missD / miss) : '-'}</td></tr>`; }).join('');
  const T = S.settlement(G);
  const moneyT = list.map(x => `<tr>${nm(x)}<td>${x.m.hits}</td><td class="pay">${x.s.money} ฿</td></tr>`).join('');
  const cl = clubStats(), u = PREF.unit === 'y' ? 1.09361 : 1, un = PREF.unit === 'y' ? 'หลา' : 'ม.';
  cl.sort((a, b) => CLUB_ORDER.indexOf(a.c) - CLUB_ORDER.indexOf(b.c));
  $app.innerHTML = `
  <div class="card"><h2>🏁 สรุปผล · ${esc(G.meta.course || '')}</h2><p class="muted" style="margin-top:-6px">${thDate(G.meta.date)}${G.meta.tee ? ' · Tee ' + esc(G.meta.tee) : ''}</p>
    ${podium(list)}
    ${hc ? `<div class="seg" style="margin-bottom:8px"><button data-act="sortBy" data-v="gross" class="${UI.sortBy !== 'net' ? 'on' : ''}">เรียง Gross</button><button data-act="sortBy" data-v="net" class="${UI.sortBy === 'net' ? 'on' : ''}">เรียง Net</button></div>` : ''}
    <div class="scroll"><table><tr><th>#</th><th class="l">ผู้เล่น</th><th>Gross</th>${hc ? '<th>Net</th>' : ''}<th>พัตต์</th><th>GIR</th><th>HCP</th><th>Course<br>HCP</th></tr>${top}</table></div>
    </div>
  ${coachCard(list)}${raceCard()}
  ${aw ? `<div class="card"><h2>🏅 รางวัลประจำรอบ</h2>${aw}</div>` : ''}
  ${K.moneyOn(G) ? `<div class="card"><h2>🎲 สุ่มซวย</h2><div class="big"><span>เข้ากองกลาง</span> ${pot} <span>บาท</span></div>
    <div class="scroll"><table><tr><th class="l">ผู้เล่น</th><th>เสียเงิน<br>(หลุม)</th><th>เข้ากอง</th></tr>${moneyT}</table></div></div>` : ''}
  ${olyCard(T)}${bestCard(T)}${netCard(T)}
  ${bars ? `<div class="card"><h2>📈 การกระจายสกอร์</h2><div class="legend">${legend}</div>${bars}${typesTable(played)}</div>` : ''}
  ${parT ? `<div class="card"><h2>⛳ สกอร์เฉลี่ยตาม Par${two ? ' / หน้า-หลัง' : ''}</h2><div class="scroll"><table><tr><th class="l">ผู้เล่น</th><th>Par 3</th><th>Par 4</th><th>Par 5</th>${two ? '<th>OUT</th><th>IN</th>' : ''}<th>ดีสุด</th><th>แย่สุด</th></tr>${parT}</table></div></div>` : ''}
  ${shortT ? `<div class="card"><h2>🎯 พัตต์ & ลูกสั้น</h2><div class="scroll"><table><tr><th class="l">ผู้เล่น</th><th>พัตต์<br>/หลุม</th><th>พัตต์<br>/GIR</th><th>1 พัตต์</th><th>3 พัตต์+</th><th>ชิปลง</th><th>Scram-<br>bling</th><th>Bounce<br>back</th></tr>${shortT}</table></div></div>` : ''}
  <div class="card"><h2>🚫 ลูกโทษ & บังเกอร์</h2><div class="scroll"><table><tr><th class="l">ผู้เล่น</th><th>🌳</th><th>💧</th><th>🚫 OB</th><th>แต้มโทษ</th><th>🏖️</th><th>Sand save</th></tr>${penT}</table></div></div>
  ${troubleCard(list)}
  <div class="card"><h2>🏌️ Tee-off</h2><div class="scroll"><table><tr><th class="l">ผู้เล่น</th><th>⬅</th><th>⬆</th><th>➡</th><th>Fairway<br>Par 4-5</th><th>สกอร์เมื่อ<br>ตีตรง</th><th>เมื่อ<br>ไม่ตรง</th></tr>${teeT}</table></div></div>
  ${cl.length ? `<div class="card"><h2>🏌️‍♂️ ระยะไม้ของฉัน (จากช็อตที่บันทึก)</h2><table><tr><th class="l">ไม้</th><th>ใช้</th><th>เฉลี่ย (${un})</th><th>ไกลสุด</th></tr>${cl.map(c => `<tr><td class="l"><b>${c.c}</b>${c.cat !== c.c ? ` <span class="muted">${c.cat}</span>` : ''}</td><td>${c.n}</td><td><b>${c.avg != null ? Math.round(c.avg * u) : '-'}</b></td><td>${c.max != null ? Math.round(c.max * u) : '-'}</td></tr>`).join('')}</table></div>` : ''}
  ${shotCard(list)}${diffCard()}
  ${Object.keys(G.shots || {}).length ? '<div class="card"><h2>🗺️ แผนที่การตีย้อนหลัง</h2><div id="replay" class="replay"></div></div>' : ''}
  <div class="card"><h2>📋 สกอร์การ์ด</h2><div class="scroll">${scorecard()}</div></div>
  <div class="card"><h2>📤 แชร์ & บันทึก</h2>
    <button class="btn full" data-act="img">📷 ส่งรูปสกอร์การ์ด</button>
    <button class="btn full" data-act="copytxt">📋 คัดลอกสรุป (ส่ง LINE)</button>
    <button class="btn sec full" data-act="saveround">💾 ${HIST.some(r => r.rid === CODE) ? 'อัปเดตประวัติรอบนี้' : 'บันทึกรอบนี้ลงประวัติ (เครื่องนี้)'}</button>
    ${isHost() ? `<button class="btn sec full" data-act="savecourse">📍 บันทึกข้อมูลสนามไว้ใช้รอบหน้า</button>` : ''}</div>`;
}
function sumText() { return tr(sumTextTh()); }
function sumTextTh() {
  const L = board(), hc = K.hasHC(G); let pot = 0; L.forEach(x => pot += x.s.money);
  let t = `⛳ ${G.meta.course || 'รอบกอล์ฟ'} · ${thDate(G.meta.date)}\n`;
  L.forEach((x, k) => { const s = x.s; t += `${k + 1}. ${x.p.name}: ${s.gross} (${K.fd(s.gross - s.par)})${hc ? ` Net ${s.net}` : ''} | พัตต์ ${s.putts} | GIR ${s.g}/${s.n}${K.moneyOn(G) ? ` | เสีย ${s.money}฿` : ''}\n`; });
  const aw = K.awards(G, L.map(x => ({ ...x, m: K.more(G, x.p.id) }))); if (aw.length) { t += '\n🏅 รางวัล\n'; aw.forEach(a => t += `${a.icon} ${a.title}: ${a.names.join(', ')} (${a.v})\n`); }
  const T = S.settlement(G), nm = id => G.players[id]?.name || '?', sg = v => (v > 0 ? '+' : '') + Math.round(v);
  if (T.oly.cfg.on) { t += `\n🥇 Olympic (${T.oly.cfg.rate} บาท/แต้ม)\n`; K.players(G).sort((a, b) => T.oly.pts[b.id] - T.oly.pts[a.id]).forEach(p => t += `${p.name}: ${T.oly.pts[p.id]} แต้ม (${sg(T.oly.net[p.id])})\n`); }
  if (T.best.cfg.on) T.best.matches.forEach((m, k) => { t += `\n🤝 ${T.best.matches.length > 1 ? `คู่ ${k + 1}: ` : ''}🔵 ${m.a.map(nm).join(', ')} vs 🔴 ${m.b.map(nm).join(', ')}\n`;
    [['Best one', m.one], ['Best two', m.two]].forEach(([l, r]) => { if (r.on) t += `${l}: ${r.a}–${r.b}${r.t ? ` (เสมอ ${r.t})` : ''}\n`; }); });
  if (K.moneyOn(G) || T.oly.cfg.on || T.best.cfg.on) t += `\n💰 กองกลาง ${T.pot} บาท`;
  if (T.bill) t += `\n🍛 ค่ากับข้าว ${T.bill} บาท → ${T.extra ? `หาร ${T.heads} คน เพิ่มคนละ ${T.extra} บาท` : T.left ? `เหลือ ${T.left} บาท` : 'พอดี'}`;
  if (K.moneyOn(G) || T.oly.cfg.on || T.best.cfg.on || T.bill) {
    t += '\n\n💵 สรุปจ่ายสุทธิ\n';
    K.players(G).forEach(p => { const v = T.per[p.id].total; t += `${p.name}: ${v > 0 ? `จ่าย ${v}` : v < 0 ? `รับ ${-v}` : '0'}\n`; });
    T.watchers.filter(() => T.extra).forEach(w => t += `${w.name} (ไม่ได้ตี): จ่าย ${w.total}\n`);
  }
  return t.trimEnd();
}

/* ---------- game: gang (QR / ตั้งค่า / ผู้เล่น) ---------- */
function joinUrl() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('g', CODE); if (MOCK) u.searchParams.set('mock', '1'); return u.toString(); }
function qrSvg(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); }
/* ---------- โหลดภาพดาวเทียมของสนามเก็บไว้ในเครื่อง (ใช้ตอนเน็ตที่สนามไม่ดี) ---------- */
const lon2x = (lng, z) => Math.floor((lng + 180) / 360 * 2 ** z);
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
function courseTiles(geo, tpl = SAT) {
  const pts = [...(geo?.outline || []), ...Object.values(geo?.holes || {}).flatMap(h => [h.tee, h.green, h.front, h.back, ...Object.values(h.tees || {}), ...(h.line || [])])].filter(p => Array.isArray(p) && p.length === 2 && isFinite(p[0]));
  if (!pts.length) return [];
  const m = 0.0012, la = pts.map(p => p[0]), ln = pts.map(p => p[1]), S = Math.min(...la) - m, N = Math.max(...la) + m, W = Math.min(...ln) - m, E = Math.max(...ln) + m, out = [];
  for (let z = 15; z <= 19; z++) for (let x = lon2x(W, z); x <= lon2x(E, z); x++) for (let y = lat2y(N, z); y <= lat2y(S, z); y++) out.push(tpl.replace('{z}', z).replace('{y}', y).replace('{x}', x));
  return out;
}
const tileKey = () => { const c = geoCache?.center || Object.values(geoCache?.holes || {}).map(h => h.green).find(Boolean); return (G?.meta?.cid || CODE) + ':' + (c ? chosenSource(c[0], c[1]) : 'esri'); };
// โหลดสนามแล้ว → เก็บภาพแผนที่ไว้ในเครื่องให้เองเบื้องหลัง (ครั้งเดียวต่อสนาม/ชุดภาพ, ไม่ทำถ้าเปิดโหมดประหยัดเน็ต)
let autoT = null;
function autoTiles() {
  clearTimeout(autoT);
  autoT = setTimeout(() => {
    if (!G || !geoCache || !geoStat(geoCache).nh || !navigator.onLine || navigator.connection?.saveData || !('caches' in window)) return;
    if (jget(localStorage, 'golf2_tiles', {})[tileKey()]) return;
    cacheTiles(true).catch(() => { tileJob = null; });
  }, MOCK && !Q.has('autotiles') ? 864e5 : 4000);
}
// ความพร้อมของสนาม: Par/HCP, ตำแหน่งที/กรีน, ภาพแผนที่
function readiness() {
  const N = K.nHoles(G), hs = geoCache?.holes || {}, ks = [...Array(N).keys()].map(hk);
  const pars = G.meta.parSrc === 'course' || G.meta.parSrc === 'manual' ? N : 0, si = ks.filter(h => G.holes?.[h]?.si).length;
  const greens = ks.filter(h => hs[h]?.green).length, tees = ks.filter(h => hs[h] && (teeFor(hs[h]))).length;
  const c = geoCache?.center || Object.values(hs).map(h => h.green).find(Boolean), src = c ? areaSourcesSafe(c) : null;
  const tc = jget(localStorage, 'golf2_tiles', {})[tileKey()];
  const row = (ok, t, d) => `<div class="rdy ${ok === true ? 'y' : ok === 'w' ? 'w' : 'n'}"><span>${ok === true ? '✅' : ok === 'w' ? '⏳' : '⚠️'}</span><span><b>${t}</b>${d ? `<br><small>${d}</small>` : ''}</span></div>`;
  return `<div class="rdylist">${row(pars ? true : false, `Par ${pars ? 'ครบ' : 'ยังไม่ครบ'} · HCP ${si}/${N}`, pars ? '' : 'แก้ได้ในตาราง Par & HCP ด้านล่าง')}
    ${row(greens >= N ? true : false, `ตำแหน่งกรีน ${greens}/${N} หลุม`, greens >= N ? '' : 'ค้นหาสนามใหม่ หรือกด 🛠 ตั้งค่าหลุมเอง')}
    ${row(tees >= N ? true : false, `แท่นที${G.meta.tee ? ' ' + esc(G.meta.tee) : ''} ${tees}/${N} หลุม`, '')}
    ${row(src ? true : false, `ภาพดาวเทียม ${src ? src.list.length + ' ชุด' : '(กำลังหา)'}`, src ? 'กด 🛰️ ในแท็บแผนที่เพื่อสลับชุดภาพ' : '')}
    ${row(tc ? true : tileJob ? 'w' : false, tc ? 'ภาพแผนที่อยู่ในเครื่องแล้ว · ใช้ได้แม้ไม่มีเน็ต' : tileJob ? 'กำลังโหลดภาพแผนที่เก็บในเครื่อง' : 'ภาพแผนที่ยังไม่อยู่ในเครื่อง', tileJob ? `<span id="tileprog">${Math.round(tileJob.done / tileJob.total * 100)}%</span>` : '')}</div>`;
}
function areaSourcesSafe(c) { try { return JSON.parse(localStorage.getItem('golf2_srcs') || '{}')[c[0].toFixed(2) + ',' + c[1].toFixed(2)] || null; } catch (e) { return null; } }
let tileJob = null; // โหลดภาพเบื้องหลังอยู่ไหม {done, total}
async function cacheTiles(silent) {
  if (tileJob) return silent ? null : toast('กำลังโหลดภาพแผนที่อยู่ ' + Math.round(tileJob.done / tileJob.total * 100) + '%');
  const c0 = geoCache?.center || Object.values(geoCache?.holes || {}).map(h => h.green).find(Boolean);
  if (c0 && navigator.onLine) await findSources(c0[0], c0[1]).catch(() => null);
  const sid = c0 ? chosenSource(c0[0], c0[1]) : 'esri', nz = (c0 && (sourceNz(c0[0], c0[1], sid) || (navigator.onLine ? await nativeZoom(c0[0], c0[1]) : 19))) || 19;
  const urls = courseTiles(geoCache, srcTpl(sid)).filter(u => +u.split('/tile/')[1].split('/')[0] <= nz); if (!urls.length) return toast('ยังไม่มีแผนที่สนาม · ดาวน์โหลดสนามก่อน');
  if (!('caches' in window)) return toast('เครื่องนี้เก็บภาพแผนที่ไม่ได้');
  const c = await caches.open('golflive-tiles'), need = [];
  for (const u of urls) if (!(await c.match(u))) need.push(u);
  const mark = () => { const m = jget(localStorage, 'golf2_tiles', {}); m[tileKey()] = { n: urls.length, t: Date.now() }; jset(localStorage, 'golf2_tiles', m); };
  if (!need.length) { mark(); if (silent) return; render(); return toast('✅ ภาพแผนที่สนามนี้อยู่ในเครื่องครบแล้ว'); }
  if (!navigator.onLine) return silent ? null : toast('ต้องต่อเน็ตก่อน');
  if (!silent && !(await ask(`โหลดภาพดาวเทียมสนามนี้ ${need.length} ชิ้น (ประมาณ ${Math.max(1, Math.round(need.length * 0.025))} MB) เก็บไว้ในเครื่อง? แนะนำให้ต่อ Wi-Fi`))) return;
  let done = 0, fail = 0, stop = false; tileJob = { done: 0, total: need.length };
  const d = silent ? document.createElement('div') : dlg('<p><b>📥 กำลังโหลดภาพแผนที่</b></p><p id="tp" style="font-size:22px;font-weight:800">0%</p><button class="btn sec full" data-r>หยุด</button>', d => d.addEventListener('click', e => { if (e.target.closest('[data-r]')) stop = true; }));
  const q = [...need], work = async () => { while (q.length && !stop) { const u = q.shift();
    try { const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (r.ok) await c.put(u, r); else fail++; } catch (e) { fail++; }
    done++; tileJob.done = done; const pc = Math.round(done / need.length * 100) + '%', el = d.querySelector('#tp'); if (el) el.textContent = pc; const g = document.getElementById('tileprog'); if (g) g.textContent = pc; } };
  await Promise.all(Array.from({ length: silent ? 3 : 6 }, work));
  d.remove(); tileJob = null;
  if (!stop && fail < need.length * 0.05) { mark(); if (!silent) toast(`✅ เก็บภาพแผนที่ไว้ในเครื่องแล้ว (${urls.length} ชิ้น)`); }
  else if (!silent) toast(stop ? `หยุดแล้ว · เก็บไปแล้ว ${done - fail} ชิ้น` : `โหลดไม่ครบ ${fail} ชิ้น · ลองกดอีกครั้ง`);
  if (UI.view === 'game' && UI.tab === 'gang') refresh();
}
function sideCard(host, dis, inp) {
  const O = S.olyCfg(G), B = S.bestCfg(G), PL = K.players(G), n = PL.length, m = G.meta, am = K.amounts(G), MC = K.moneyCfg(G);
  const seg = (g, cur) => `<div class="seg">${SETTLE.map(([v, t]) => `<button ${dis} data-act="sgset" data-g="${g}" data-v="${v}" class="${cur === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const num = (attr, k, v, ph) => `<input ${dis} type="number" inputmode="numeric" data-${attr}="${k}" value="${v || ''}" placeholder="${ph}">`;
  const matches = B.matches.map((m, k) => `<div class="match"><div class="ptop"><b>คู่ที่ ${k + 1}</b>${host ? `<button class="x" data-act="bdel" data-m="${k}">✕</button>` : ''}</div>
      <div class="chips teams">${PL.map(p => { const t = m.a.includes(p.id) ? 'a' : m.b.includes(p.id) ? 'b' : ''; return `<button ${dis} class="tm ${t}" data-act="bteam" data-m="${k}" data-v="${p.id}">${t ? TEAM[t] + ' ' : ''}${esc(p.name)}</button>`; }).join('')}</div>
      <div class="muted" style="font-size:13px">🔵 ${m.a.map(PN).join(', ') || '–'} <span>vs</span> 🔴 ${m.b.map(PN).join(', ') || '–'}</div></div>`).join('');
  return `<div class="card"><h2>💰 เกมเงิน</h2>
    <div class="trow"><span style="flex:1"><b>🎲 สุ่มซวย</b><br><span class="muted" style="font-size:12px">${kinDesc(MC.L, MC.R, K.kinCap(G))}</span></span><button ${dis} class="sw ${K.moneyOn(G) ? 'on' : ''}" data-act="moneytoggle"></button></div>
    <div ${K.moneyOn(G) ? '' : 'hidden'}>
    <label class="lb">จำนวนคนซวยต่อหลุม</label><div class="grid2">${stepBox('อันดับท้ายเสียทุกหลุม', 'data-act="kincnt" data-k="nLast"', MC.L, dis)}${stepBox('🎲 สุ่มเพิ่ม (อันดับ)', 'data-act="kincnt" data-k="nRand"', MC.R, dis)}</div>
    ${MC.L + MC.R ? `<label class="lb">💰 เงินต่อหลุม (บาท)</label><div class="grid3">${am.slice(0, MC.L + MC.R).map((a, k) => `<div><label class="lb" style="margin-top:0">${mlab(MC.L, MC.R, k)}</label><input ${dis} type="number" inputmode="numeric" data-amt="${k}" value="${a}"></div>`).join('')}</div>` : ''}
    <label class="lb">🔒 จ่ายสูงสุดต่อคน ทั้งรอบ (บาท)</label>${num('kin', 'cap', K.kinCap(G), 'ไม่จำกัด')}
    <label class="lb">จัดอันดับเงินด้วย</label><div class="seg">${[['gross', 'Gross'], ['net', 'Net']].map(([v, t]) => `<button ${dis} data-act="setmeta" data-k="moneyBy" data-v="${v}" class="${(m.moneyBy || 'gross') === v ? 'on' : ''}">${t}</button>`).join('')}</div>
    <label class="lb">อันดับที่โดนมีคนเสมอกัน</label><div class="seg">${[['all', 'เสียทุกคน'], ['putt', 'ตัดด้วยพัตต์'], ['one', 'สุ่ม 1 คน']].map(([v, t]) => `<button ${dis} data-act="setmeta" data-k="tieRule" data-v="${v}" class="${(m.tieRule || 'all') === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="trow" style="margin-top:12px"><span style="flex:1"><b>🥇 Olympic</b><br><span class="muted" style="font-size:12px">1 พัตต์ได้แต้มตามความไกล · เบอร์ดี้คูณแต้ม</span></span><button ${dis} class="sw ${O.on ? 'on' : ''}" data-act="olyon"></button></div>
    ${O.on ? `<div class="grid2"><div><label class="lb">บาท / แต้ม</label>${num('oly', 'rate', O.rate, 'เช่น 10')}</div><div><label class="lb">เบอร์ดี้ขึ้นไป คูณ</label>${num('oly', 'mul', O.mul, '2')}</div></div>
      <label class="lb">🔒 จ่ายสูงสุดต่อคน (บาท)</label>${num('oly', 'cap', O.cap, 'ไม่จำกัด')}
      <label class="lb">เงิน Olympic</label>${seg('oly', O.settle)}
      <p class="muted" style="font-size:12px;margin:6px 0 0">${n} คน → ลูกไกลสุดได้ ${n} แต้ม … ใกล้สุดได้ 1 · ใครลง 1 พัตต์ ให้กดในหน้าจดสกอร์ว่าลูกไกลเป็นอันดับที่เท่าไหร่</p>` : ''}
    <div class="trow" style="margin-top:12px"><span style="flex:1"><b>🤝 Best one / Best two</b><br><span class="muted" style="font-size:12px">แบ่งทีม · นับชนะรายหลุม · จ่ายทีเดียวตอนจบ</span></span><button ${dis} class="sw ${B.on ? 'on' : ''}" data-act="beston"></button></div>
    ${B.on ? `<div class="grid2"><div><label class="lb">Best one (บาท/หลุม/คน)</label>${num('best', 'one', B.one, '0 = ไม่เล่น')}</div><div><label class="lb">Best two (บาท/หลุม/คน)</label>${num('best', 'two', B.two, '0 = ไม่เล่น')}</div></div>
      <label class="lb">นับสกอร์</label><div class="seg">${[['gross', 'Gross'], ['net', 'Net']].map(([v, t]) => `<button ${dis} data-act="sgby" data-v="${v}" class="${B.by === v ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="lb">🔒 จ่ายสูงสุดต่อคน (บาท)</label>${num('best', 'cap', B.cap, 'ไม่จำกัด')}
      <label class="lb">เงิน Best</label>${seg('best', B.settle)}
      <label class="lb">แบ่งทีม <span class="muted">(แตะชื่อ: 🔵 → 🔴 → ไม่อยู่ในคู่นี้)</span></label>${matches}
      ${host ? '<button class="btn sec full" data-act="badd">＋ เพิ่มคู่แข่ง</button>' : ''}` : ''}
    <div style="border-top:1px solid #e3e9e3;margin-top:14px;padding-top:4px">    <label class="lb">🍛 ค่ากับข้าว (บาท)</label>${inp('lunch', m.lunch, 'ใส่ยอดบิลตอนจบ', 'number', 'numeric')}</div></div>`;
}
const tgl = (ic, t, sub, act, on) => `<button class="tgl" data-act="${act}"><span class="ic">${ic}</span><span class="tx"><b>${t}</b><small>${sub}</small></span><span class="sw ${on ? 'on' : ''}"></span></button>`;
function rGang() {
  const host = isHost(), m = G.meta, PL = K.players(G), pin = jget(DEV, 'golf2_pin_' + CODE, null), am = K.amounts(G), dis = host ? '' : 'disabled';
  const inp = (k, v, ph, type = 'text', im = '') => `<input ${dis} type="${type}" ${im ? `inputmode="${im}"` : ''} data-meta="${k}" value="${esc(v)}" placeholder="${ph}">`;
  $app.innerHTML = `
  <div class="card center"><h2>📲 ชวนเพื่อนเข้าก๊วน</h2><div class="qr">${qrSvg(joinUrl())}</div>
    <div class="code">${CODE}</div>${pin ? `<p>PIN ก๊วน: <b style="font-size:22px;letter-spacing:4px">${esc(pin)}</b></p>` : ''}
    
    <button class="btn sec full" data-act="sharelink">🔗 แชร์ลิงก์เข้าก๊วน</button></div>
  <div class="card"><h2>👥 ผู้เล่น (${PL.length}/10)</h2>
    ${PL.map(p => `<div class="trow"><span class="av" style="background:${p.color || '#2e7d32'}">${esc(p.name.slice(0, 1))}</span><span style="flex:1"><b>${esc(p.name)}</b>${p.host ? ' 👑' : ''}${p.id === ME ? ' <span class="muted">(ฉัน)</span>' : ''}<br><span class="muted">${p.uid ? 'มีเครื่องจดแล้ว' : 'ยังไม่มีเครื่อง'}</span></span>
      <input ${host || p.id === ME ? '' : 'disabled'} type="number" inputmode="numeric" data-phc="${p.id}" value="${esc(p.hc)}" placeholder="แต้ม" style="width:64px;text-align:center">
      ${host || p.id === ME ? `<button class="x" title="เปลี่ยนเป็นผู้ชม" data-act="setrole" data-v="${p.id}" data-r="watch" style="background:#eef">👀</button>` : ''}
      ${host && p.id !== ME ? `<button class="x" data-act="kick" data-v="${p.id}">✕</button>` : ''}</div>`).join('')}
    ${host ? `<div style="display:flex;gap:8px;margin-top:8px"><input id="addname" placeholder="เพิ่มชื่อเพื่อนล่วงหน้า"><button class="btn" data-act="addp" style="flex:none">เพิ่ม</button></div>` : ''}</div>
  ${(() => { const WL = K.watchers(G); return WL.length ? `<div class="card"><h2>👀 ผู้ชม (${WL.length})</h2><p class="muted" style="margin:-4px 0 6px;font-size:12px">ไม่ได้ตี · ไม่นับอันดับ · ไม่โดนกินตัง · 🍛 = ร่วมหารค่าข้าว</p>
    ${WL.map(w => `<div class="trow"><span class="av" style="background:#90a4ae">👀</span><span style="flex:1"><b>${esc(w.name)}</b>${w.host ? ' 👑' : ''}${w.id === ME ? ' <span class="muted">(ฉัน)</span>' : ''}</span>
      <button ${host || w.id === ME ? '' : 'disabled'} class="chip-l ${w.lunch !== false ? 'on' : ''}" data-act="lunchw" data-v="${w.id}">🍛 ${w.lunch !== false ? 'ร่วม' : 'ไม่ร่วม'}</button>
      ${(host || w.id === ME) && K.players(G).length < K.MAXP ? `<button class="x" title="เปลี่ยนเป็นผู้เล่น" data-act="setrole" data-v="${w.id}" data-r="" style="background:#e8f5e9">⛳</button>` : ''}
      ${host && w.id !== ME ? `<button class="x" data-act="kick" data-v="${w.id}">✕</button>` : ''}</div>`).join('')}</div>` : ''; })()}
  <div class="card"><h2>🗺️ แผนที่สนาม</h2>
    ${geoStat(geoCache).nh ? readiness() : ''}
    <button class="btn full" data-act="gsearch">🔎 ค้นหาสนามจากชื่อ & ดาวน์โหลด</button>
    ${geoStat(geoCache).nh ? (() => { const tc = jget(localStorage, 'golf2_tiles', {})[tileKey()]; return `<button class="btn ${tc ? 'sec' : ''} full" data-act="tiles">${tc ? `✅ ภาพแผนที่อยู่ในเครื่องแล้ว · ${shortDate(new Date(tc.t).toISOString().slice(0, 10))} (แตะเพื่อเช็ก)` : '📥 โหลดภาพแผนที่เก็บไว้ในเครื่อง (ใช้ตอนเน็ตไม่ดี)'}</button>`; })() : ''}
    ${geoStat(geoCache).nh < K.nHoles(G) ? `<button class="btn sec full" data-act="gwiz">🛠 ตั้งค่าหลุมเอง (แตะแท่นที/กรีนบนภาพดาวเทียม)</button>` : ''}
    <div class="grid2"><button class="btn sec" data-act="ghere">📍 ใช้ตำแหน่งฉัน</button><button class="btn sec" data-act="tab" data-v="map">🗺️ เปิดแผนที่</button></div>
    </div>
  <div class="card"><h2>📋 Par & HCP ของสนาม</h2>
    <div class="partbl">${[...Array(K.nHoles(G)).keys()].map(i => `<div><b>${i + 1}</b><select ${dis} data-hpar="${i}">${[3, 4, 5, 6].map(v => `<option ${K.par(G, i) === v ? 'selected' : ''}>${v}</option>`).join('')}</select><input ${dis} type="number" inputmode="numeric" data-hsi="${i}" value="${esc(G.holes?.[hk(i)]?.si)}" placeholder="HCP"></div>`).join('')}</div>
    
    ${host ? '<button class="btn sec full" data-act="savecourse">💾 บันทึกเป็นข้อมูลสนาม (รอบหน้า/คนอื่นไม่ต้องตั้งอีก)</button>' : ''}</div>
  <div class="card"><h2>⚙️ ตั้งค่ารอบ</h2>
    <label class="lb">สนาม</label>${inp('course', m.course, 'ชื่อสนาม')}
    <div class="grid2"><div><label class="lb">วันที่</label>${inp('date', m.date, '', 'date')}</div></div>
    <label class="lb">Tee (สีแท่นที)</label>${teePick(m.tee, v => `${dis} data-act="setmeta" data-k="tee" data-v="${v}"`)}
    <div class="grid2"><div><label class="lb">Course Rating</label>${inp('cr', m.cr, 'เช่น 72.3', 'number', 'decimal')}</div><div><label class="lb">Slope</label>${inp('slope', m.slope, 'เช่น 128', 'number', 'numeric')}</div></div>
    <label class="lb">จำนวนหลุม</label><div class="seg">${[9, 18].map(v => `<button ${dis} data-act="setmeta" data-k="holes" data-v="${v}" class="${+m.holes === v ? 'on' : ''}">${v} หลุม</button>`).join('')}</div>
    </div>
  ${sideCard(host, dis, inp)}
  <div class="card"><h2>📱 ตั้งค่าเครื่องนี้</h2><p class="muted" style="margin:-8px 0 10px">ตั้งแยกแต่ละคน ไม่กระทบเครื่องอื่น</p>
    <div class="tglist">
      ${tgl('🏌️', 'บันทึกช็อต', 'เลือกไม้ + ตำแหน่งทุกช็อต · จบรอบดูแผนที่ย้อนหลังได้ว่าตีไปตรงไหน ระยะเท่าไหร่', 'shotspref', PREF.shots)}
      ${tgl('🌞', 'โหมดกลางแดด', 'ตัวใหญ่ สีเข้ม อ่านง่ายกลางแดด', 'sun', PREF.sun)}
      ${tgl('💡', 'กันจอดับ', 'จอไม่ดับระหว่างเล่น (ปล่อยเองเมื่อไม่แตะ 3 นาที)', 'wake', PREF.wake)}
      ${tgl('🔋', 'ประหยัดแบต', 'GPS ทุก 1 นาที · จอดับเร็วขึ้น', 'eco', PREF.eco)}
    </div>
    <label class="lb">หน่วยระยะ</label><div class="seg"><button data-act="unit" data-v="y" class="${PREF.unit === 'y' ? 'on' : ''}">หลา</button><button data-act="unit" data-v="m" class="${PREF.unit === 'm' ? 'on' : ''}">เมตร</button></div>
    <button class="btn sec full" data-act="home">🏠 กลับหน้าแรก</button>
    <button class="btn red full" data-act="leave">ออกจากก๊วนในเครื่องนี้</button>
    ${host ? '<button class="btn red full" data-act="delgang">🗑 ลบก๊วนนี้ทิ้ง (ข้อมูลทุกคน)</button>' : ''}</div>
  <p class="muted center">Golf Live ${APPVER}${MOCK ? ' · โหมดทดสอบ' : ''}</p>`;
}

/* ---------- history (เก็บในเครื่อง) ---------- */
function saveRound() {
  const r = { rid: CODE, date: G.meta.date, course: G.meta.course, tee: G.meta.tee, holes: K.nHoles(G), cr: G.meta.cr, slope: G.meta.slope, par: K.totalPar(G),
    players: K.players(G).map(p => { const s = K.stats(G, p.id); return { name: p.name.trim(), gross: s.gross, net: s.net, par: s.par, n: s.n, putts: s.putts, g: s.g, money: s.money, diff: s.n === K.nHoles(G) ? s.hcp : null, dist: K.more(G, p.id).dist, tr: (m => ({ lost: m.lost, water: m.water, ob: m.ob, bunker: m.bunker }))(K.more(G, p.id)) }; }) };
  const d = gameReplayData(), ix = {}; d.players.forEach((p, n) => { ix[p.id] = 'p' + n; });
  const rk = o => { const x = {}; Object.entries(o || {}).forEach(([k, v]) => { if (ix[k]) x[ix[k]] = v; }); return x; };
  r.rp = { N: d.N, holes: d.holes, pars: d.pars, si: d.si, putts: rk(d.putts), center: d.center, players: d.players.map(p => ({ id: ix[p.id], name: p.name, color: p.color })), shots: rk(d.shots), scores: rk(d.scores) };
  const k = HIST.findIndex(x => x.rid === r.rid); if (k >= 0) HIST[k] = r; else HIST.push(r);
  HIST.sort((a, b) => a.date < b.date ? -1 : 1); jset(localStorage, 'golf2_hist', HIST); toast('บันทึกลงประวัติแล้ว ✓'); render();
}
async function saveCourse() {
  const m = G.meta; if (!m.course) return toast('ใส่ชื่อสนามในแท็บก๊วนก่อน');
  const cid = m.cid || slug(m.course), pars = {}, sis = {};
  for (let i = 0; i < 18; i++) { pars[hk(i)] = K.par(G, i); sis[hk(i)] = G.holes?.[hk(i)]?.si || ''; }
  await ST.set('courses/' + cid, { name: m.course, holes: K.nHoles(G), tee: m.tee || '', cr: m.cr || '', slope: m.slope || '', pars, si: sis, t: Date.now() });
  const geo = await ST.get('geos/' + CODE); if (geo) await ST.set('coursegeo/' + cid, geo);
  if (m.cid !== cid) ST.update(`games/${CODE}/meta`, { cid });
  toast('บันทึกข้อมูลสนามแล้ว ✓ รอบหน้าเลือกสนามนี้ ข้อมูลจะมาเอง');
}
function rHist() {
  const m = {};
  HIST.forEach(r => r.players.forEach(p => { if (!p.n) return; (m[p.name] = m[p.name] || { name: p.name, rounds: 0, diffs: [] }); m[p.name].rounds++; if (p.diff != null) m[p.name].diffs.push(p.diff); }));
  const ph = Object.values(m).map(x => ({ ...x, hi: K.hIndex(x.diffs), avg: x.diffs.length ? Math.round(x.diffs.reduce((a, b) => a + b, 0) / x.diffs.length * 10) / 10 : null })).sort((a, b) => (a.hi ?? a.avg ?? 99) - (b.hi ?? b.avg ?? 99));
  $app.innerHTML = `
  ${trendCard()}${typesHistCard()}
  <div class="card"><h2>🏌️ Handicap Index</h2>${ph.length ? `<table><tr><th class="l">ผู้เล่น</th><th>รอบ</th><th>HI</th></tr>${ph.map(x => `<tr><td class="l"><b>${esc(x.name)}</b></td><td>${x.rounds}</td><td class="hcp">${x.hi ?? (x.avg != null ? '~' + x.avg : '-')}</td></tr>`).join('')}</table>
    ` : '<p class="muted">ยังไม่มีประวัติ จบรอบแล้วกด "บันทึกรอบนี้ลงประวัติ" ในหน้าสรุป</p>'}</div>
  ${[...HIST].reverse().map(r => `<div class="card"><div class="ptop"><span><b>${esc(r.course || 'รอบกอล์ฟ')}</b><br><span class="muted">${thDate(r.date)} · ${r.holes} หลุม · Par ${r.par}</span></span><span style="display:flex;gap:6px">${r.rp && Object.keys(r.rp.shots || {}).length ? `<button class="btn sec" data-act="histrp" data-v="${r.rid}">🗺️ ดูการตี</button>` : ''}<button class="x" data-act="delround" data-v="${r.rid}">🗑</button></span></div>
    <table><tr><th class="l">ผู้เล่น</th><th>Gross</th><th>Net</th><th>Diff</th><th>เสีย</th></tr>${r.players.filter(p => p.n).sort((a, b) => (a.gross - a.par) - (b.gross - b.par)).map(p => `<tr><td class="l">${esc(p.name)}</td><td><b>${p.gross}</b></td><td>${p.net}</td><td>${p.diff ?? '-'}</td><td class="pay">${p.money}฿</td></tr>`).join('')}</table></div>`).join('')}
  ${HIST.length ? '<button class="btn red full" data-act="clearhist">🗑 ลบประวัติทั้งหมด</button>' : ''}
  <button class="btn sec full" data-act="home">🏠 กลับหน้าแรก</button>`;
}

/* ---------- scorecard image ---------- */
async function scoreImage() {
  const ps = K.players(G), N = K.nHoles(G), hc = K.hasHC(G), W = 1080, M = 30, RH = 50, NW = 170, SW = 90;
  const blocks = N == 18 ? [[0, 9, 'OUT'], [9, 18, 'IN']] : [[0, N, 'รวม']];
  const H = 150 + blocks.length * ((ps.length + 2) * RH + 30) + (ps.length + 1) * RH + 90;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const F = (w, s) => `${w} ${s}px -apple-system,"Noto Sans Thai",Tahoma,sans-serif`;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#1b5e20'; x.fillRect(0, 0, W, 120);
  x.fillStyle = '#fff'; x.font = F('bold', 40); x.textBaseline = 'middle'; x.fillText('⛳ ' + (G.meta.course || 'สกอร์การ์ด'), M, 48);
  x.font = F('', 26); x.fillText(`${thDate(G.meta.date)} · ${N} หลุม · Par ${K.totalPar(G)}${G.meta.tee ? ' · Tee ' + G.meta.tee : ''}`, M, 92);
  let y = 150; x.textAlign = 'center';
  const cell = (t, cx, cy, o = {}) => { x.font = F(o.b ? 'bold' : '', o.s || 24); x.fillStyle = o.c || '#1c2b1c'; x.fillText(tr(t), cx, cy); };
  blocks.forEach(([a, b, lab]) => { const cw = (W - 2 * M - NW - SW) / (b - a);
    x.fillStyle = '#e8f1e8'; x.fillRect(M, y, W - 2 * M, RH * 2); cell('หลุม', M + NW / 2, y + RH / 2, { b: 1 }); cell('Par', M + NW / 2, y + RH * 1.5, { c: '#556' });
    let tp = 0; for (let i = a; i < b; i++) { const cx = M + NW + cw * (i - a + .5); cell(String(i + 1), cx, y + RH / 2, { b: 1 }); cell(String(K.par(G, i)), cx, y + RH * 1.5, { c: '#556' }); tp += K.par(G, i); }
    cell(lab, W - M - SW / 2, y + RH / 2, { b: 1 }); cell(String(tp), W - M - SW / 2, y + RH * 1.5, { c: '#556' }); y += RH * 2;
    ps.forEach((p, k) => { if (k % 2) { x.fillStyle = '#f7faf7'; x.fillRect(M, y, W - 2 * M, RH); }
      x.textAlign = 'left'; cell(p.name.slice(0, 9), M + 10, y + RH / 2, { b: 1 }); x.textAlign = 'center'; let t = 0, n = 0;
      for (let i = a; i < b; i++) { const sc = K.score(G, p.id, i), cx = M + NW + cw * (i - a + .5), cy = y + RH / 2; if (sc == null) { cell('-', cx, cy, { c: '#aaa' }); continue; }
        t += sc; n++; const d = sc - K.par(G, i);
        if (d < 0) { x.strokeStyle = '#c62828'; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, cy, 18, 0, 7); x.stroke(); if (d < -1) { x.beginPath(); x.arc(cx, cy, 23, 0, 7); x.stroke(); } }
        else if (d > 0) { x.strokeStyle = '#1565c0'; x.lineWidth = 2; x.strokeRect(cx - 17, cy - 17, 34, 34); if (d > 1) x.strokeRect(cx - 22, cy - 22, 44, 44); }
        cell(String(sc), cx, cy + 1, { b: 1, c: d < 0 ? '#c62828' : '#1c2b1c' }); }
      cell(n ? String(t) : '-', W - M - SW / 2, y + RH / 2, { b: 1 }); y += RH; });
    y += 30; });
  const MON = K.moneyOn(G), cols = ['ผู้เล่น', 'Gross', '+/-', ...(hc ? ['Net'] : []), 'พัตต์', 'GIR', ...(MON ? ['เสีย'] : [])], cw2 = (W - 2 * M - 200) / (cols.length - 1);
  x.fillStyle = '#e8f1e8'; x.fillRect(M, y, W - 2 * M, RH); cols.forEach((t, k) => { x.textAlign = k ? 'center' : 'left'; cell(t, k ? M + 200 + cw2 * (k - .5) : M + 10, y + RH / 2, { b: 1 }); }); y += RH;
  board().forEach(({ p, s }, k) => { if (k % 2) { x.fillStyle = '#f7faf7'; x.fillRect(M, y, W - 2 * M, RH); }
    const v = [p.name.slice(0, 12), String(s.gross), K.fd(s.gross - s.par), ...(hc ? [String(s.net)] : []), String(s.putts), s.g + '/' + s.n, ...(MON ? [s.money + '฿'] : [])];
    v.forEach((t, j) => { x.textAlign = j ? 'center' : 'left'; cell(t, j ? M + 200 + cw2 * (j - .5) : M + 10, y + RH / 2, { b: j < 2, c: MON && j === v.length - 1 ? '#c62828' : '#1c2b1c' }); }); y += RH; });
  x.textAlign = 'left'; cell('○ ต่ำกว่า Par   □ เกิน Par   · Golf Live', M, H - 40, { s: 20, c: '#889' });
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], `scorecard-${G.meta.date}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  dlg(`<p>กดค้างที่รูป → บันทึกรูปภาพ</p><img src="${c.toDataURL('image/png')}" style="width:100%;border-radius:8px"><button class="btn full" data-r>ปิด</button>`, d => d.addEventListener('click', e => { if (e.target.closest('[data-r]')) d.remove(); }));
}

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  if (e.target.closest('.dlg') || e.target.closest('#mapwrap')) return;
  const t = e.target.closest('[data-act],[data-tab]'); if (!t || t.disabled) return;
  setTimeout(keepAwake, 0);
  if (t.dataset.tab) { if (liveMap) liveMap.fitted = false; if (UI.liveFull) { UI.liveFull = false; document.body.classList.remove('noscroll'); } UI.tab = t.dataset.tab; jset(DEV, 'golf2_tab', UI.tab); render(); scrollTo(0, 0); if (PREF.eco && G) { stopGps(); startGps(); } return; }
  const a = t.dataset.act, v = t.dataset.v;
  const pid = G ? editPid() : ME, i = UI.cur;
  switch (a) {
    case 'sun': setPref('sun', !PREF.sun); applyPrefs(); toast(PREF.sun ? '🌞 โหมดกลางแดด: เปิด (ตัวใหญ่ สีชัด)' : 'โหมดกลางแดด: ปิด'); render(); return;
    case 'wake': setPref('wake', !PREF.wake); keepAwake(); toast(PREF.wake ? '💡 กันจอดับ: เปิด' : 'กันจอดับ: ปิด'); render(); return;
    case 'home': go(null); return;
    case 'retry': route(); return;
    case 'create': UI.view = 'create'; UI.pendGeo = null; render(); return;
    case 'docreate': t.disabled = true; try { await doCreate(); } catch (er) { toast('สร้างไม่สำเร็จ: ' + er.message); } finally { if (t.isConnected) t.disabled = false; } return;
    case 'scanqr': scanQR(); return;
    case 'lang': if ((PREF.lang || 'th') === v) return; setPref('lang', v); location.reload(); return;
    case 'langtoggle': setPref('lang', PREF.lang === 'en' ? 'th' : 'en'); location.reload(); return;
    case 'joincode': { const c = document.getElementById('jcode').value.trim().toUpperCase(); if (c.length === 6) go(c); else toast('รหัสก๊วนมี 6 ตัว'); return; }
    case 'open': go(v); return;
    case 'hist': UI.view = 'hist'; render(); return;
    case 'histrp': UI.histRid = v; UI.view = 'histrp'; render(); scrollTo(0, 0); return;
    case 'forget': { const pend = Object.keys(jget(DEV, 'golf2_outbox_' + v, {})).length;
      if (!(await ask(pend ? `ก๊วน ${v} ยังมีข้อมูลรอส่ง ${pend} รายการ ลบออกจากเครื่องนี้เลยไหม?` : `ลบก๊วน ${v} ออกจากรายการ?`))) return;
      forgetGame(v); render(); return; }
    case 'forgetall': if (!(await ask('ลบรายการก๊วนทั้งหมดในเครื่องนี้?'))) return; myGames().forEach(g => forgetGame(g.code)); render(); return;
    case 'clearhist': if (!(await ask('ลบประวัติทั้งหมด? (Handicap Index จะเริ่มนับใหม่)'))) return; HIST = []; jset(localStorage, 'golf2_hist', HIST); render(); return;
    case 'delgang': { if (!(await ask('ลบก๊วนนี้ทิ้ง? คะแนน แผนที่ และข้อมูลของทุกคนในก๊วนจะหายถาวร'))) return;
      const c = CODE; await Promise.all([ST.set('games/' + c, null), ST.set('geos/' + c, null), ST.set(`locs/${c}/${ME}`, null)]).catch(() => {});
      forgetGame(c); toast('ลบก๊วนแล้ว'); go(null); return; }
    case 'delround': if (await ask('ลบรอบนี้ออกจากประวัติ?')) { HIST = HIST.filter(r => r.rid !== v); jset(localStorage, 'golf2_hist', HIST); render(); } return;
    case 'checkpin': checkPin(); return;
    case 'claim': claim(v, false); return;
    case 'joinnew': claim(null, true); return;
    case 'tiles': cacheTiles(); return;
    case 'hend': holeEndPrompt(i); return;
    case 'hedit': holeEndPrompt(i, true); return;
    case 'orank': { if (!pid) return; const cur = +K.ent(G, pid, i)?.or; gw(`scores/${pid}/${hk(i)}/or`, cur === +v ? null : +v); return; }
    case 'lzoom': if (liveMap) { liveMap.touched = Date.now(); liveMap.m.setZoom(liveMap.m.getZoom() + +v); } return;
    case 'lfull': UI.liveFull = !UI.liveFull; document.body.classList.toggle('noscroll', UI.liveFull); render(); if (UI.liveFull) scrollTo(0, 0); return;
    case 'olyon': { const o = { ...(G.meta.oly || {}) }; o.on = !o.on; if (o.on && !o.rate) o.rate = 10; if (o.on && !o.mul) o.mul = 2; gw('meta/oly', o); render(); return; }
    case 'beston': { const b = { ...(G.meta.best || {}) }; b.on = !b.on; if (b.on && b.one == null) { b.one = 20; b.two = 20; } if (b.on && !S.bestCfg(G).matches.length) b.matches = [{ n: Date.now(), a: [], b: [] }]; gw('meta/best', b); render(); return; }
    case 'sgset': { const g = t.dataset.g, o = { ...(G.meta[g] || {}) }; o.settle = v; gw(`meta/${g}`, o); render(); return; }
    case 'sgby': { const b = { ...(G.meta.best || {}) }; b.by = v; gw('meta/best', b); render(); return; }
    case 'badd': { const b = { ...(G.meta.best || {}) }, ms = S.bestCfg(G).matches.map(m => ({ n: Date.now(), ...m })); ms.push({ n: Date.now(), a: [], b: [] }); b.matches = ms; gw('meta/best', b); render(); return; }
    case 'bdel': { if (!(await ask(`ลบคู่ที่ ${+t.dataset.m + 1}?`))) return; const b = { ...(G.meta.best || {}) }, ms = S.bestCfg(G).matches.map(m => ({ n: Date.now(), ...m })); ms.splice(+t.dataset.m, 1); b.matches = ms; gw('meta/best', b); render(); return; }
    case 'bteam': { const b = { ...(G.meta.best || {}) }, ms = S.bestCfg(G).matches.map(m => ({ n: Date.now(), ...m })), m = ms[+t.dataset.m]; if (!m) return;
      const cur = m.a.includes(v) ? 'a' : m.b.includes(v) ? 'b' : '', nx = cur === '' ? 'a' : cur === 'a' ? 'b' : '';
      m.a = m.a.filter(x => x !== v); m.b = m.b.filter(x => x !== v); if (nx) m[nx].push(v); b.matches = ms; gw('meta/best', b); render(); return; }
    case 'joinwatch': { if (!document.getElementById('j_name').value.trim()) return toast('ใส่ชื่อก่อน'); const l = await askLunch(); if (l) claim(null, true, true, l === '1'); return; }
    case 'setrole': { const w = t.dataset.r === 'watch', q = G.players[v]; if (!q) return;
      if (w && Object.keys(G.scores?.[v] || {}).length && !(await ask(`เปลี่ยน "${q.name}" เป็นผู้ชม? (สกอร์ที่จดไว้จะไม่ถูกนับ)`))) return;
      let l = null; if (w) { l = await askLunch(); if (!l) return; }
      gw(`players/${v}/role`, w ? 'watch' : null); if (w) gw(`players/${v}/lunch`, l === '1');
      if (v === ME) { UI.editPid = w ? null : ME; } toast(w ? `👀 ${q.name} เป็นผู้ชมแล้ว` : `⛳ ${q.name} เป็นผู้เล่นแล้ว`); render(); return; }
    case 'lunchw': { const q = G.players[v]; if (!q) return; gw(`players/${v}/lunch`, q.lunch === false); toast(q.lunch === false ? `🍛 ${q.name} ร่วมหารค่าข้าว` : `🙅 ${q.name} ไม่ร่วมค่าข้าว`); render(); return; }
    case 'prev': if (i > 0) { UI.cur--; sendHole(UI.cur); } render(); scrollTo(0, 0); return;
    case 'next': if (i < K.nHoles(G) - 1) { UI.cur++; sendHole(UI.cur); } render(); scrollTo(0, 0); return;
    case 'jump': UI.cur = +v; sendHole(UI.cur); render(); return;
    case 'tab': UI.tab = v; jset(DEV, 'golf2_tab', v); render(); scrollTo(0, 0); return;
    case 'editfor': UI.editPid = v; render(); return;
    case 'par': gw(`holes/${hk(i)}/par`, +v); return;
    case 'inc': case 'dec': { const e0 = { on: null, putt: null, tee: null, lost: 0, water: 0, ob: 0, bunker: 0, ...(K.ent(G, pid, i) || {}) }, f = t.dataset.f;
      if (e0[f] == null) e0[f] = f === 'on' ? Math.max(1, K.par(G, i) - 2) : 2;
      else if (a === 'inc') e0[f] = Math.min(20, e0[f] + 1);
      else { const min = f === 'on' ? 1 : 0; e0[f] = e0[f] <= min ? null : e0[f] - 1; }
      writeEntry(pid, i, e0); return; }
    case 'tee': { const e0 = { on: null, putt: null, lost: 0, water: 0, ob: 0, bunker: 0, ...(K.ent(G, pid, i) || {}) }; e0.tee = e0.tee === v ? null : v; writeEntry(pid, i, e0); return; }
    case 'pen': { const e0 = { on: null, putt: null, tee: null, lost: 0, water: 0, ob: 0, bunker: 0, ...(K.ent(G, pid, i) || {}) }, was = e0[v] || 0; e0[v] = (was + 1) % 4;
      // แบบนาฬิกา: ลูกโทษที่เสียสโตรก (ไม่ใช่บังเกอร์) บวก/ลบในช่อง "ตีถึงออน" ให้เอง
      if (K.penIn(G) && K.PEN.find(x => x[0] === v)?.[3]) { const d = e0[v] - was; e0.on = Math.max(1, (e0.on ?? Math.max(1, K.par(G, i) - 2)) + d); }
      writeEntry(pid, i, e0); return; }
    case 'sortBy': UI.sortBy = v; render(); return;
    case 'anap': UI.anaP = v; render(); return;
    case 'trendp': UI.trendP = v; render(); return;
    case 'typesp': UI.typesP = v; render(); return;
    case 'gsearch': searchDownload(); return;
    case 'gwiz': window.__wiz(); return;
    case 'ghere': if (!gps) { toast('ยังไม่ได้ตำแหน่ง GPS · อนุญาตตำแหน่งให้ Safari/Chrome แล้วลองใหม่'); startGps(); return; } downloadIntoGame({ lat: gps.lat, lng: gps.lng, radius: 2000 }); return;
    case 'csearch': { const q = document.getElementById('c_course').value.trim(); const r = await courseSearchDialog(q); if (!r) return;
      const d = await fetchCourse(r); if (!d) return; const rep = courseReport(d);
      if (!rep.ok) { info('ไม่พบข้อมูลสนาม', rep.html); return; }
      UI.pendGeo = { d, name: r.name }; const inp = document.getElementById('c_course'); inp.value = r.name;
      document.getElementById('c_geo').innerHTML = `<div class="note ok">🗺️ ${rep.html}</div>`; return; }
    case 'shot': addShot(pid, i); return;
    case 'delshot': { const sh = shotsOf(pid, i).find(x => x.k === v); if (sh && await ask(`ลบช็อต ${sh.club}?`)) gw(`shots/${pid}/${hk(i)}/${v}`, null); return; }
    case 'fitlive': updateLiveMap(true); return;
    case 'tip': toast(v); return;
    case 'sharelink': { const url = joinUrl(); if (navigator.share) { try { await navigator.share({ text: `เข้าก๊วนกอล์ฟ ${G.meta.course || ''} (รหัส ${CODE})`, url }); return; } catch (er) { if (er?.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว'); } catch (er) { info('ลิงก์เข้าก๊วน', esc(url)); } return; }
    case 'addp': { const n = document.getElementById('addname').value.trim(); if (!n) return; if (K.players(G).length >= K.MAXP) return toast(`ครบ ${K.MAXP} คนแล้ว`);
      if (K.players(G).some(p => p.name.trim() === n)) return toast('ชื่อซ้ำ');
      gw(`players/p${Date.now().toString(36)}`, { name: n, hc: '', uid: '', color: COLORS[K.players(G).length % COLORS.length], joinedAt: Date.now() }); return; }
    case 'kick': { const p = G.players[v]; if (await ask(`เอา "${p.name}" ออกจากก๊วน? (คะแนนของคนนี้จะหายด้วย)`)) ['players/', 'scores/', 'pos/', 'shots/'].forEach(k => gw(k + v, null)); return; }
    case 'moneytoggle': { const on = !K.moneyOn(G); if (!on && !(await ask('ปิดสุ่มซวย? (ไม่สุ่มเงินหลุมต่อไป ยอดที่คิดไปแล้วจะไม่แสดง)'))) return; gw('meta/money', on); toast(on ? '🎲 เปิดสุ่มซวยแล้ว' : 'ปิดสุ่มซวยแล้ว'); render(); return; }
    case 'setmeta': gw(`meta/${t.dataset.k}`, t.dataset.k === 'holes' ? +v : v); return;
    case 'kincnt': { const C = K.moneyCfg(G), am = K.amounts(G), k = t.dataset.k, L0 = C.L;
      const nv = Math.max(0, Math.min(k === 'nLast' ? K.MAXP - 1 : 10, (k === 'nLast' ? C.L : C.R) + +t.dataset.d)); if (nv === (k === 'nLast' ? C.L : C.R)) return;
      const L = k === 'nLast' ? nv : C.L, R = k === 'nRand' ? nv : C.R, last = am.slice(0, L0), rand = am.slice(L0);
      const fill = (a, n, d) => Array.from({ length: n }, (_, j) => a[j] ?? a[a.length - 1] ?? d);
      gw('meta/nLast', L); gw('meta/nRand', R); gw('meta/moneyMode', L ? 'last2' : 'rand3'); gw('meta/amounts', [...fill(last, L, 20), ...fill(rand, R, 10)]);
      toast('ใช้กับหลุมที่ยังไม่ได้สุ่ม · หลุมที่จ่ายไปแล้วไม่เปลี่ยน'); return; }
    case 'unit': setPref('unit', v); render(); return;
    case 'eco': setPref('eco', !PREF.eco); toast(PREF.eco ? '🔋 ประหยัดแบต: เปิด (GPS ทุก 1 นาที · จอดับเองถ้าไม่แตะ 1 นาที)' : 'ประหยัดแบต: ปิด'); if (G) { stopGps(); startGps(); } keepAwake(); render(); return;
    case 'shotspref': setPref('shotsAsked', true); setPref('shots', !PREF.shots); toast(PREF.shots ? '📍 เปิดบันทึกช็อต' : 'ปิดบันทึกช็อตแล้ว'); render(); return;
    case 'leave': if (Object.keys(OUT).length && !(await ask(`ยังมีข้อมูลรอส่ง ${Object.keys(OUT).length} รายการ (รอเน็ต) ถ้าออกตอนนี้จะหาย ออกเลยไหม?`))) return;
      if (await ask('ออกจากก๊วนในเครื่องนี้? (คะแนนที่ส่งแล้วยังอยู่ เข้าใหม่ได้ด้วย PIN)')) { DEV.removeItem(okey()); DEV.removeItem(ckey()); setId(CODE, null); go(null); } return;
    case 'img': scoreImage(); return;
    case 'copytxt': { const s = sumText(); try { await navigator.clipboard.writeText(s); toast('คัดลอกแล้ว ✓'); } catch (er) { info('สรุป', `<textarea style="height:200px">${esc(s)}</textarea>`); } return; }
    case 'saveround': saveRound(); return;
    case 'savecourse': saveCourse(); return;
  }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.meta) gw(`meta/${d.meta}`, t.value.trim());
  if (d.pd) { const v = Math.round(+t.value); gw(`scores/${d.pd}/${hk(UI.cur)}/pd`, v > 0 ? v : null); }
  if (d.oly) { const o = { ...(G.meta.oly || {}) }; o[d.oly] = +t.value || 0; gw('meta/oly', o); }
  if (d.best) { const b = { ...(G.meta.best || {}) }; b[d.best] = +t.value || 0; gw('meta/best', b); }
  if (d.amt) { const am = K.amounts(G); am[+d.amt] = +t.value || 0; gw('meta/amounts', am); }
  if (d.kin) gw('meta/kinCap', Math.max(0, +t.value || 0));
  if (d.phc) gw(`players/${d.phc}/hc`, t.value.trim());
  if (d.hset) gw(`holes/${hk(UI.cur)}/${d.hset}`, t.value.trim());
  if (d.hpar) { gw(`holes/${hk(+d.hpar)}/par`, +t.value); gw('meta/parSrc', 'manual'); }
  if (d.hsi) gw(`holes/${hk(+d.hsi)}/si`, t.value.trim());
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'j_pin') checkPin(); if (e.key === 'Enter' && e.target.id === 'jcode') document.querySelector('[data-act=joincode]')?.click(); });
// iPhone: บังคับ focus ช่องกรอกตอนยกนิ้ว
document.addEventListener('touchend', e => { const el = e.target.closest?.('input:not([type=file]):not([disabled]),textarea'); if (el && document.activeElement !== el) el.focus(); }, { passive: true });

setInterval(() => { if (UI.view === 'game' && UI.tab === 'live' && !document.querySelector('.dlg')) render(); }, 30000); // อัปเดตเวลา "x นาทีที่แล้ว"

// อัปเดตแอปอัตโนมัติ: มีเวอร์ชันใหม่ → โหลดใหม่ให้เอง (ข้อมูลทั้งหมดเก็บไว้แล้ว ไม่หาย)
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && (!MOCK || Q.has('sw'))) {
  const had = !!navigator.serviceWorker.controller; let reloading = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || reloading) return;
    const busy = document.querySelector('.dlg') || (document.activeElement && document.activeElement.matches('input,textarea'));
    if (busy) { toast('มีเวอร์ชันใหม่ · ปิดแล้วเปิดแอปใหม่เพื่ออัปเดต'); return; }
    reloading = true; location.reload();
  });
}
boot().catch(e => { $app.innerHTML = `<div class="card">เกิดข้อผิดพลาด: ${esc(e.message)}</div>`; });
