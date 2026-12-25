// MomoTalk: Archiver (gm) พิมพ์แทนนักเรียนคนไหนก็ได้ ผู้เล่นตอบจากเครื่องของตัวเอง
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { rand } = Rooms;
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="M15 4l-8 8 8 8"/>'), send: svg('<path d="M12 20V5M5 11l7-7 7 7"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), pen: svg('<path d="M4 20l1-5L16 4l4 4L9 19z"/>'),
  pic: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-4 3 2 4-5 5 6"/>'),
  people: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="5"/><path d="M3 22c0-6 4-8 9-8s9 2 9 8z"/></svg>', chat: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4h18v13h-9l-4 4v-4H3z"/></svg>',
  gear: svg('<circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19"/>'),
  peach: '<svg class="peach" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2c4 2.5 8 5.5 8 10a6 6 0 01-5 6c2 .3 4 1 5 2.5H4c1-1.5 3-2.2 5-2.5a6 6 0 01-5-6c0-4.5 4-7.5 8-10z"/></svg>',
};
const SCHOOLS = { abydos: 'Abydos', gehenna: 'Gehenna', millennium: 'Millennium', trinity: 'Trinity', hyakkiyako: 'Hyakkiyako', shanhaijing: 'Shanhaijing', redwinter: 'Red Winter', valkyrie: 'Valkyrie', schale: 'Schale' };
const LS = Rooms;
const clock = t => t ? new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
const day = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

let B, me = null;                       // me = { room, pid, key }
let D = {};                             // ข้อมูลของห้องที่เปิดอยู่
let ui = { tab: 'chats', cid: '', pick: '', limit: 60 };
let offs = [], chatOffs = [], as = '';
const gm = () => me?.pid === 'gm';
const list = o => Object.entries(o || {});
const byName = ([, a], [, b]) => a.n.localeCompare(b.n, 'th');

// ---------- หน้าต่างย่อย ----------
function dialog(title, body, mount) {
  const d = $('#dlg');
  d.innerHTML = `<div class="dh"><h2 id="dlgT">${esc(title)}</h2><button type="button" data-x aria-label="ปิด">×</button></div><div class="db">${body}</div>`;
  if (!d.open) d.showModal();
  mount?.(d);
}
const closeDlg = () => $('#dlg').close();
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg' || e.target.closest('[data-x]')) closeDlg(); });
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3200); }
const attempt = async (p, msg = 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง') => { try { await p; return true; } catch (e) { console.warn(e); toast(msg); return false; } };

// ---------- รูป ----------
function pickFile() { return new Promise(ok => { const f = $('#file'); f.value = ''; f.onchange = () => ok(f.files[0] || null); f.click(); }); }
async function toImg(src) { const i = new Image(); const url = src instanceof Blob ? URL.createObjectURL(src) : src; i.src = url; try { await i.decode(); } finally { if (src instanceof Blob) setTimeout(() => URL.revokeObjectURL(url), 1000); } return i; }
function shrink(img, max, limit) {
  let q = 0.82, m = max, out;
  do {
    const k = Math.min(1, m / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    out = c.toDataURL('image/jpeg', q); q -= 0.08; m *= 0.85;
  } while (out.length > limit && q > 0.3);
  return out;
}
// ครอปรูปโปรไฟล์: ลากเลื่อน สองนิ้วซูม แล้วตัดเป็นสี่เหลี่ยม 192px
function cropper(box, img, onDraw) {
  const c = box, x = c.getContext('2d'), W = c.width, min = W / Math.min(img.naturalWidth, img.naturalHeight);
  let z = min, px = (W - img.naturalWidth * z) / 2, py = Math.min(0, (W - img.naturalHeight * z) * 0.15);
  const draw = () => { const w = img.naturalWidth * z, h = img.naturalHeight * z; px = Math.min(0, Math.max(W - w, px)); py = Math.min(0, Math.max(W - h, py)); x.fillStyle = '#fff'; x.fillRect(0, 0, W, W); x.drawImage(img, px, py, w, h); onDraw?.(z / min); };
  const zoom = (n, mx = W / 2, my = W / 2) => { n = Math.max(min, Math.min(min * 6, n)); px = mx - (mx - px) * n / z; py = my - (my - py) * n / z; z = n; draw(); };
  const P = new Map(); let l;
  const look = () => { const r = c.getBoundingClientRect(), k = W / r.width, a = [...P.values()].map(p => [(p[0] - r.left) * k, (p[1] - r.top) * k]); return a.length > 1 ? [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2, Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1])] : a.length ? [...a[0], 0] : null; };
  c.onpointerdown = e => { try { c.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, [e.clientX, e.clientY]); l = look(); };
  c.onpointermove = e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); const n = look(); px += n[0] - l[0]; py += n[1] - l[1]; if (n[2] && l[2]) zoom(z * n[2] / l[2], n[0], n[1]); else draw(); l = n; };
  c.onpointerup = c.onpointercancel = e => { P.delete(e.pointerId); l = look(); };
  draw();
  return { zoom: k => zoom(min * k), out: () => { const o = document.createElement('canvas'); o.width = o.height = 192; o.getContext('2d').drawImage(c, 0, 0, 192, 192); return o.toDataURL('image/jpeg', 0.82); } };
}

// ---------- แบบฟอร์มโปรไฟล์ ใช้ทั้งนักเรียนและผู้เล่น ----------
const mySheets = () => Object.values(LS.get('phalo.characters.v1', {})?.chars || {}).filter(c => c.name);
function profileForm(title, v, save, extra = '') {
  const sheets = mySheets(); let img = v.img || '', crop = null;
  dialog(title, `<form class="pf">
    ${sheets.length ? `<label>ดึงจาก Character Sheet ในเครื่องนี้<select name="sheet"><option value="">ไม่ใช้</option>${sheets.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    <div class="pfimg"><canvas width="288" height="288" hidden aria-label="ลากเพื่อจัดรูป"></canvas><span class="av big">${avatar({ ...v, n: v.n || '?' })}</span><input type="range" min="1" max="6" step="0.02" value="1" aria-label="ซูม" hidden><button type="button" class="b" data-pic>${v.img ? 'เปลี่ยนรูป' : 'ใส่รูปโปรไฟล์'}</button></div>
    <label>ชื่อ<input name="n" maxlength="40" required value="${esc(v.n)}"></label>
    <label>ข้อความสถานะ<input name="st" maxlength="80" value="${esc(v.st)}"></label>
    <label>โรงเรียน<select name="sch"><option value="">ไม่มี</option>${list(SCHOOLS).map(([k, n]) => `<option value="${k}"${k === v.sch ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <button class="b pri">บันทึก</button>${extra}</form>`, d => {
    const f = d.querySelector('form'), cv = d.querySelector('canvas'), zr = d.querySelector('[type=range]');
    const use = async src => { try { const i = await toImg(src); cv.hidden = zr.hidden = false; d.querySelector('.av.big').hidden = true; crop = cropper(cv, i, k => { zr.value = k; }); } catch { toast('อ่านรูปนี้ไม่ได้'); } };
    d.querySelector('[data-pic]').onclick = async () => { const x = await pickFile(); if (x) use(x); };
    zr.oninput = () => crop?.zoom(+zr.value);
    if (f.sheet) f.sheet.onchange = () => { const c = sheets[f.sheet.value]; if (!c) return; f.n.value = c.name.slice(0, 40); f.st.value = (c.momotalk || '').slice(0, 80); const s = c.school || c.affil; f.sch.value = SCHOOLS[s] ? s : ''; if (c.portrait) use(c.portrait); };
    f.onsubmit = async e => { e.preventDefault(); const n = f.n.value.trim(); if (!n) return; if (crop) img = crop.out(); const o = { n, st: f.st.value.trim(), sch: f.sch.value, img }; if (await save(o) !== false) closeDlg(); };
  });
}
const avatar = p => p?.img ? `<img src="${esc(p.img)}" alt="">` : esc([...(p?.n || '?')][0]);
const av = (p, mini) => `<i class="av">${avatar(p)}</i>${mini ? `<i class="av mini">${avatar(mini)}</i>` : ''}`;

// ---------- เข้า  ----------
const saved = Rooms.list, remember = Rooms.remember;
const linkOf = (room, k = '') => `${location.href.split('#')[0]}#r=${room}${k ? '&k=' + k : ''}`;

function home(note = '') {
  stop(); me = null;
  $('#app').className = 'home';
  $('#app').innerHTML = `<div class="card0"><h1>${I.peach}MomoTalk</h1>${note ? `<p class="warn">${esc(note)}</p>` : ''}
    ${saved().length ? `<h2>Campaign ของคุณ</h2><div class="rooms">${saved().map((r, i) => `<button type="button" data-open="${i}"><b>${esc(r.n || r.room)}</b><small>${r.pid === 'gm' ? 'Archiver' : 'ผู้เล่น'}</small></button>`).join('')}</div>` : ''}
    <h2>เข้า campaign ของเพื่อน</h2><form id="joinF" class="row"><input name="code" placeholder="วางลิงก์หรือรหัส" aria-label="ลิงก์หรือรหัส campaign" required><button class="b">เข้า</button></form>
    <h2>เป็น Archiver</h2><form id="newF" class="row"><input name="n" maxlength="60" placeholder="ชื่อ campaign" aria-label="ชื่อ campaign" required><button class="b pri">สร้าง</button></form>
    <p class="fine"><a href="../">กลับไป Character Sheet</a></p></div>`;
  $('#joinF').onsubmit = e => { e.preventDefault(); const v = e.target.code.value.trim(); follow(v.includes('#') ? v.split('#')[1] : 'r=' + v); };
  $('#newF').onsubmit = async e => {
    e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return;
    e.submitter.disabled = true;
    let r; if (await attempt((async () => { r = await Rooms.create(B, n); })(), 'สร้างไม่สำเร็จ ตรวจ Rules และการเปิด Anonymous ใน Firebase')) { enter(r); ui.tab = 'students'; draw(); } else e.submitter.disabled = false;
  };
}
async function follow(hash) {
  const q = Rooms.parse(hash); if (!q) return home('รหัสไม่ถูกต้อง'); const { room } = q;
  let info; try { info = await B.get('rooms/' + room); } catch { return home('เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง'); }
  if (!info) return home('ไม่พบ campaign นี้ อาจถูกลบไปแล้ว');
  history.replaceState(null, '', location.pathname + location.search);
  if (q.key) {
    const r = { room, pid: q.pid, key: q.key, n: info.n };
    try { await Rooms.identify(B, r); } catch { return home('ลิงก์ส่วนตัวนี้ใช้ไม่ได้'); }
    remember(r); return enter(r);
  }
  const old = saved().find(r => r.room === room);
  if (old) return reopen(old);
  if (!$('.card0')) home();
  profileForm(`เข้า  ${info.n}`, {}, async p => {
    let r; const ok = await attempt((async () => { r = await Rooms.join(B, room, info.n, p); })(), 'เข้า campaign ไม่สำเร็จ');
    if (ok) enter(r); return ok;
  });
}
// เปิดห้องเดิมต้องยืนยันตัวใหม่ เพราะเบราว์เซอร์นี้อาจเคยเป็นคนอื่นใน campaignเดียวกัน
async function reopen(r) { try { await Rooms.identify(B, r); enter(r); } catch { home('เปิด campaign นี้ไม่ได้ อาจถูกลบไปแล้ว'); } }

function stop() { offs.forEach(f => f()); chatOffs.forEach(f => f()); offs = []; chatOffs = []; }
function enter(r) {
  stop(); me = r; LS.set('momotalk.last', { room: r.room, pid: r.pid }); D = { room: {}, students: {}, players: {}, inbox: {}, groups: {}, msgs: {}, read: {}, typing: {} };
  ui = { tab: 'chats', cid: '', pick: '', limit: 60 };
  $('#app').className = 'momo';
  $('#app').innerHTML = `<header class="mh">${I.peach}<b>MomoTalk</b><span id="rn"></span><em id="net" hidden>กำลังเชื่อมต่อ</em></header><nav class="side"></nav><section class="lst"></section><section class="pane"></section>`;
  const on = (p, k, f) => offs.push(B.on(`${p}/${r.room}${f || ''}`, v => { D[k] = v || {}; if (k === 'inbox') inbox(); if (k === 'room' && !v) return home('Campaign นี้ถูกลบแล้ว'); draw(); }));
  on('rooms', 'room'); on('students', 'students'); on('players', 'players'); on('inbox', 'inbox', '/' + r.pid);
  offs.push(B.online(v => { const n = $('#net'); if (n) n.hidden = v; }));
  if (!gm()) offs.push(B.presence(`players/${r.room}/${r.pid}/on`));
  draw();
}

// กลุ่มอ่านได้ทีละกลุ่ม จึงฟังตามรายการใน inbox
const gOn = new Map();
function inbox() {
  for (const cid of Object.keys(D.inbox)) if (cid[0] === 'g' && !gOn.has(me.room + cid)) {
    const k = me.room + cid; const off = B.on(`groups/${me.room}/${cid}`, v => { if (v) D.groups[cid] = v; else delete D.groups[cid]; draw(); }, 0, () => {});
    gOn.set(k, off); offs.push(() => { off(); gOn.delete(k); });
  }
  let n = 0; for (const [cid, x] of list(D.inbox)) {
    if (cid === ui.cid && document.visibilityState === 'visible') continue;
    n += +x.n || 0;
    if (x.n && x.by !== me.pid && D.told && D.told[cid] !== x.t) alertNew(cid, x);
    (D.next ??= {})[cid] = x.t;
  }
  D.told = { ...D.next }; document.title = (n ? `(${n}) ` : '') + 'MomoTalk · PROJECT HALO';
}

// ---------- แจ้งเตือน ----------
let ac;
function beep() { if (!LS.get('momotalk.sound', true)) return; try { ac ??= new AudioContext(); [880, 1320].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09; o.frequency.value = f; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.2); }); } catch {} }
async function alertNew(cid, x) {
  beep();
  if (document.visibilityState === 'visible' || !('Notification' in window) || Notification.permission !== 'granted') return;
  const o = { body: x.last, icon: 'icon-192.png', tag: cid }, t = chatOf(cid).title;
  try { const s = await navigator.serviceWorker?.getRegistration(); if (s) s.showNotification(t, o); else new Notification(t, o); } catch {}
}

// ---------- แชตหนึ่งห้อง ----------
function chatOf(cid) {
  if (cid[0] === 'g') { const g = D.groups[cid] || {}; return { group: g, title: g.n || 'กลุ่ม', sub: [...Object.keys(g.students || {}).map(s => D.students[s]?.n), ...Object.keys(g.members || {}).map(p => D.players[p]?.n)].filter(Boolean).join(', '), face: { n: g.n || 'กลุ่ม' }, studs: Object.keys(g.students || {}), pals: Object.keys(g.members || {}) }; }
  const [sid, pid] = cid.split('_'), s = D.students[sid] || { n: 'นักเรียนที่ถูกลบ' }, p = D.players[pid] || { n: 'ผู้เล่น' };
  return gm() ? { title: p.n, sub: `คุณกำลังเป็น ${s.n}`, face: s, mini: p, studs: [sid], pals: [pid], on: p.on } : { title: s.n, sub: s.st, face: s, sch: s.sch, studs: [sid], pals: [pid] };
}
const who = id => id === 'gm' ? { n: 'Archiver' } : D.students[id] || D.players[id] || { n: 'ไม่ทราบชื่อ' };

function draw() {
  if (!me || !$('.side')) return;
  $('#rn').textContent = D.room.n || '';
  const un = list(D.inbox).reduce((a, [c, x]) => a + (c === ui.cid ? 0 : +x.n || 0), 0);
  const tabs = gm() ? [['chats', 'แชต', I.chat], ['students', 'นักเรียน', I.people], ['set', 'ตั้งค่า', I.gear]] : [['chats', 'แชต', I.chat], ['students', 'รายชื่อ', I.people], ['set', 'ตั้งค่า', I.gear]];
  $('.side').innerHTML = tabs.map(([k, l, i]) => `<button type="button" data-tab="${k}" aria-pressed="${ui.tab === k}">${i}<span>${l}</span>${k === 'chats' && un ? `<b class="n">${un}</b>` : ''}</button>`).join('');
  const L = $('.lst'), y = L.scrollTop; L.innerHTML = { chats: chatsTab, students: studentsTab, set: setTab }[ui.tab](); L.scrollTop = y;
  $('#app').classList.toggle('open', !!ui.cid);
  drawHead(); drawLog();
}
function chatRow(cid, x = {}) {
  const c = chatOf(cid);
  const pre = x.by === me.pid ? 'คุณ: ' : '';
  return `<button type="button" class="mrow${cid === ui.cid ? ' cur' : ''}" data-chat="${cid}"><span class="avs">${av(c.face, c.mini)}</span><span class="tx"><b>${esc(c.title)}${gm() && c.mini ? `<em>กับ ${esc(c.face.n)}</em>` : ''}</b><small>${esc(x.last ? pre + x.last : c.sub || '')}</small></span><span class="rt"><time>${clock(x.t)}</time>${x.n && cid !== ui.cid ? `<b class="n">${x.n}</b>` : ''}</span></button>`;
}
function chatsTab() {
  const rows = list(D.inbox).filter(([, x]) => x.t).sort((a, b) => b[1].t - a[1].t);
  return (gm() ? `<button type="button" class="add" data-act="group">${I.plus}สร้างกลุ่ม</button>` : '') + (rows.map(([c, x]) => chatRow(c, x)).join('') || `<p class="none">${gm() ? 'ยังไม่มีแชต เปิดหน้านักเรียน เลือกคนที่จะเป็น แล้วเลือกผู้เล่นที่จะคุยด้วย' : 'ยังไม่มีแชต เลือกนักเรียนจากหน้ารายชื่อเพื่อเริ่มคุย'}</p>`);
}
function studentsTab() {
  const st = list(D.students).sort(byName);
  if (gm() && ui.pick && D.students[ui.pick]) {
    const s = D.students[ui.pick], ps = list(D.players).sort(byName);
    return `<div class="pickh"><button type="button" data-pick="" aria-label="กลับ">${I.back}</button><span class="avs">${av(s)}</span><span class="tx"><b>${esc(s.n)}</b><small>คุยกับใครในฐานะ ${esc(s.n)}</small></span><button type="button" class="b" data-edit="${ui.pick}">แก้ไข</button></div>
      ${ps.map(([p, v]) => `<button type="button" class="mrow" data-chat="${ui.pick}_${p}"><span class="avs">${av(v)}</span><span class="tx"><b>${esc(v.n)}</b><small>${esc(v.st || '')}</small></span>${v.on ? '<i class="on" title="ออนไลน์"></i>' : ''}</button>`).join('') || `<p class="none">ยังไม่มีผู้เล่นใน campaign ส่งลิงก์ชวนให้เพื่อนก่อน</p><button type="button" class="add" data-act="invite">คัดลอกลิงก์ชวนเพื่อน</button>`}`;
  }
  return (gm() ? `<button type="button" class="add" data-act="student">${I.plus}เพิ่มนักเรียน</button>` : '') + (st.map(([k, s]) => `<button type="button" class="mrow" ${gm() ? `data-pick="${k}"` : `data-chat="${k}_${me.pid}"`}><span class="avs">${av(s)}</span><span class="tx"><b>${esc(s.n)}</b><small>${esc(s.st || '')}</small></span>${SCHOOLS[s.sch] ? `<img class="sch" src="../assets/${s.sch}.png" alt="${SCHOOLS[s.sch]}">` : ''}</button>`).join('') || `<p class="none">${gm() ? 'เพิ่มนักเรียนที่คุณจะเล่นเป็น เช่น NPC ในแคมเปญ' : 'ยังไม่มีนักเรียนใน campaign นี้'}</p>`);
}
function setTab() {
  const p = D.players[me.pid], perm = 'Notification' in window ? Notification.permission : 'none';
  return `<div class="set"><h3>${esc(D.room.n || '')}</h3>
    ${B.demo ? '' : '<a class="b" href="../index.html">ไป Character Sheet และหน้า Campaign</a>'}
    <button type="button" class="b pri" data-act="invite">คัดลอกลิงก์ชวนเพื่อน</button><p>ใครมีลิงก์นี้เข้า เป็นผู้เล่นได้ รหัส <code>${me.room}</code></p>
    ${gm() ? '' : `<button type="button" class="b" data-act="me">แก้โปรไฟล์ ${esc(p?.n || '')}</button>`}
    <button type="button" class="b" data-act="mylink">คัดลอกลิงก์ส่วนตัวของคุณ</button><p>ใช้เปิด campaign นี้เป็นตัวคุณบนเครื่องอื่น อย่าส่งให้ใคร ${gm() ? 'คนที่ได้ไปจะคุมนักเรียนทั้งหมดได้' : 'คนที่ได้ไปจะเป็นคุณในแชต'}</p>
    <button type="button" class="b" data-act="sound">เสียงแจ้งเตือน: ${LS.get('momotalk.sound', true) ? 'เปิด' : 'ปิด'}</button>
    ${B.demo || perm === 'none' ? '' : `<button type="button" class="b" data-act="notify"${perm === 'default' ? '' : ' disabled'}>${perm === 'granted' ? 'แจ้งเตือนเปิดอยู่' : perm === 'denied' ? 'เบราว์เซอร์ปิดแจ้งเตือนไว้' : 'เปิดแจ้งเตือนบนเครื่องนี้'}</button><p>เตือนได้ตอนหน้านี้ยังเปิดค้างอยู่เบื้องหลัง</p>`}
    ${gm() ? `<h3>ผู้เล่น ${list(D.players).length} คน</h3>${list(D.players).sort(byName).map(([, v]) => `<p class="pl"><i class="${v.on ? 'on' : 'off'}"></i>${esc(v.n)}</p>`).join('')}` : ''}
    <button type="button" class="b" data-act="leave">ไปหน้าเลือก campaign</button>${gm() ? '<button type="button" class="b red" data-act="wipe">ลบ campaign นี้</button>' : ''}</div>`;
}

function openChat(cid) {
  chatOffs.forEach(f => f()); chatOffs = []; ui.cid = cid; ui.limit = 60; D.msgs = {}; D.read = {}; D.typing = {}; D.ready = false;
  if (!cid) { $('.pane').innerHTML = ''; return draw(); }
  as = gm() ? chatOf(cid).studs[0] || 'gm' : me.pid;
  $('.pane').innerHTML = `<div class="ch"></div><div class="log" tabindex="0" aria-label="ข้อความ"></div><div class="typ" aria-live="polite"></div><form class="cmp"><div class="asrow"></div><button type="button" class="ib" data-act="photo" aria-label="ส่งรูป">${I.pic}</button><textarea rows="1" maxlength="1000" aria-label="ข้อความ" placeholder="พิมพ์ข้อความ"></textarea><button class="ib go" aria-label="ส่ง">${I.send}</button></form>`;
  const ta = $('.cmp textarea');
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(130, ta.scrollHeight) + 'px'; typing(); };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('.cmp').requestSubmit(); } };
  $('.cmp').onsubmit = e => { e.preventDefault(); const x = ta.value.trim(); if (!x) return; ta.value = ''; ta.style.height = ''; send({ x }).then(ok => { if (!ok && !ta.value) ta.value = x; }); };
  listen(); draw(); if (matchMedia('(pointer:fine)').matches) ta.focus();
}
let msgOff;
function listen() {
  const cid = ui.cid, base = `${me.room}/${cid}`;
  msgOff = B.on('messages/' + base, v => { D.msgs = v || {}; D.ready = true; drawLog(true); seen(); }, ui.limit, () => toast('เปิดแชตนี้ไม่ได้'));
  chatOffs.push(() => msgOff(), B.on('read/' + base, v => { D.read = v || {}; drawLog(); }), B.on('typing/' + base, v => { D.typing = v || {}; drawTyping(); }));
}
function seen() {
  if (!ui.cid || !D.ready || document.visibilityState !== 'visible') return;
  const box = D.inbox[ui.cid], last = Object.values(D.msgs).pop();
  if (last && last.by !== me.pid && (D.read[me.pid] || 0) < last.t) B.update({ [`read/${me.room}/${ui.cid}/${me.pid}`]: last.t }).catch(() => {});
  if (box?.n) B.update({ [`inbox/${me.room}/${me.pid}/${ui.cid}/n`]: 0 }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (me) { seen(); inbox(); } });

async function send(body) {
  const cid = ui.cid, c = chatOf(cid), o = {}, r = me.room, last = (cid[0] === 'g' && as !== me.pid ? who(as).n + ': ' : '') + (body.x || 'ส่งรูป');
  o[`messages/${r}/${cid}/${B.id()}`] = { ...body, by: me.pid, as, t: TS };
  for (const p of new Set(['gm', ...c.pals])) { const k = `inbox/${r}/${p}/${cid}/`; o[k + 'last'] = last.slice(0, 120); o[k + 't'] = TS; o[k + 'by'] = me.pid; if (p !== me.pid) o[k + 'n'] = PLUS1; }
  o[`typing/${r}/${cid}/${me.pid}`] = null; typedAt = 0;
  return attempt(B.update(o));
}
let typedAt = 0, typT;
function typing() { if (Date.now() - typedAt < 2500) return; typedAt = Date.now(); B.update({ [`typing/${me.room}/${ui.cid}/${me.pid}`]: { as, t: TS } }).catch(() => {}); }
const typSeen = {};
function drawTyping() {
  const e = $('.typ'); if (!e) return; clearTimeout(typT);
  const now = Date.now(), n = list(D.typing).filter(([p, v]) => { if (p === me.pid) return false; const k = ui.cid + p; if (typSeen[k]?.t !== v.t) typSeen[k] = { t: v.t, at: now }; return now - typSeen[k].at < 5000; }).map(([, v]) => who(v.as).n);
  e.textContent = n.length ? `${n.join(', ')} กำลังพิมพ์...` : ''; if (n.length) typT = setTimeout(drawTyping, 1500);
}
function drawHead() {
  const h = $('.ch'); if (!h || !ui.cid) return; const c = chatOf(ui.cid);
  h.innerHTML = `<button type="button" class="bk" data-chat="" aria-label="กลับ">${I.back}</button><span class="avs">${av(c.face, c.mini)}</span><span class="tx"><b>${esc(c.title)}${c.on ? '<i class="on" title="ออนไลน์"></i>' : ''}</b><small>${esc(c.sub || '')}</small></span>${gm() && c.group ? '<button type="button" class="b" data-act="group-edit">แก้กลุ่ม</button>' : ''}`;
  const a = $('.asrow'); if (gm()) { const ids = c.group ? [...c.studs, 'gm'] : c.studs; if (!ids.includes(as)) as = ids[0]; a.innerHTML = `<span>พูดเป็น</span>${ids.map(s => `<button type="button" data-as="${s}" aria-pressed="${s === as}">${av(who(s))}${esc(who(s).n)}</button>`).join('')}`; } else a.innerHTML = '';
}
function drawLog(fresh) {
  const L = $('.log'); if (!L || !ui.cid) return;
  const near = L.scrollHeight - L.scrollTop - L.clientHeight < 90, h0 = L.scrollHeight, c = chatOf(ui.cid), ms = list(D.msgs);
  let d = '', prev = null;
  const reads = t => c.group ? Object.entries(D.read).filter(([p, v]) => p !== me.pid && v >= t).length : (D.read[gm() ? c.pals[0] : 'gm'] || 0) >= t ? 1 : 0;
  L.innerHTML = (ms.length >= ui.limit ? '<button type="button" class="older" data-act="older">ดูข้อความเก่ากว่านี้</button>' : '') + ms.map(([id, m]) => {
    const mine = m.by === me.pid, p = who(m.as), dd = day(m.t), head = dd !== d ? `<p class="day">${dd}</p>` : ''; const same = !head && prev && prev.as === m.as && prev.by === m.by && m.t - prev.t < 3e5; d = dd; prev = m;
    const bub = `<button type="button" class="bub${m.img ? ' im' : ''}" data-msg="${id}">${m.img ? `<img src="${esc(m.img)}" alt="รูปที่ส่ง">` : esc(m.x)}</button>`, r = mine ? reads(m.t) : 0;
    return head + (mine ? `<div class="msg me${same ? ' same' : ''}">${gm() && c.group && !same ? `<small>${esc(p.n)}</small>` : ''}<div><time>${r ? `อ่านแล้ว${c.group ? ' ' + r : ''}<br>` : ''}${clock(m.t)}</time>${bub}</div></div>` : `<div class="msg${same ? ' same' : ''}">${same ? '<i></i>' : `<i class="av">${avatar(p)}</i>`}<div>${same ? '' : `<small>${esc(p.n)}</small>`}<div>${bub}<time>${clock(m.t)}</time></div></div></div>`);
  }).join('') + (D.ready && !ms.length ? '<p class="none">ยังไม่มีข้อความ ทักก่อนได้เลย</p>' : '');
  if (D.keep) { L.scrollTop = L.scrollHeight - h0; if (fresh) D.keep = false; } else if (near || (fresh && !D.shown) || prev?.by === me.pid && fresh) L.scrollTop = L.scrollHeight;
  if (fresh) D.shown = true;
}

// ---------- กลุ่ม ----------
function groupForm(cid) {
  const g = D.groups[cid] || { n: '', members: {}, students: {} };
  const ck = (o, name, on) => list(o).sort(byName).map(([k, v]) => `<label class="ck"><input type="checkbox" name="${name}" value="${k}"${on?.[k] ? ' checked' : ''}><i class="av">${avatar(v)}</i>${esc(v.n)}</label>`).join('') || '<p class="fine">ยังไม่มี</p>';
  dialog(cid ? 'แก้กลุ่ม' : 'สร้างกลุ่ม', `<form class="pf"><label>ชื่อกลุ่ม<input name="n" maxlength="40" required value="${esc(g.n)}"></label><h3>นักเรียนที่คุณเล่น</h3>${ck(D.students, 's', g.students)}<h3>ผู้เล่น</h3>${ck(D.players, 'p', g.members)}<button class="b pri">บันทึก</button></form>`, d => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target), s = f.getAll('s'), p = f.getAll('p'); if (!s.length || !p.length) return toast('เลือกนักเรียนและผู้เล่นอย่างน้อยฝั่งละหนึ่งคน');
      const id = cid || 'g' + rand(10), on = a => Object.fromEntries(a.map(k => [k, true])), n = f.get('n').trim(), r = me.room;
      if (!await attempt(B.update({ [`groups/${r}/${id}`]: { n, members: on(p), students: on(s) } }), 'บันทึกกลุ่มไม่สำเร็จ')) return;
      const o = {}; for (const x of ['gm', ...p]) if (x === 'gm' ? !cid : !g.members[x]) Object.assign(o, { [`inbox/${r}/${x}/${id}`]: { last: 'เข้ากลุ่มแล้ว', t: TS, by: 'gm', n: x === 'gm' ? 0 : 1 } });
      for (const x of Object.keys(g.members)) if (!p.includes(x)) o[`inbox/${r}/${x}/${id}`] = null;
      if (Object.keys(o).length) await attempt(B.update(o)); D.groups[id] = { n, members: on(p), students: on(s) }; closeDlg(); openChat(id);
    };
  });
}
async function copy(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch { dialog('คัดลอกลิงก์นี้', `<textarea readonly class="code">${esc(t)}</textarea>`, d => d.querySelector('textarea').select()); } }

// ---------- ปุ่มทั้งหมด ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.open !== undefined) return reopen(saved()[+d.open]);
  if (d.tab) { ui.tab = d.tab; ui.pick = ''; return draw(); }
  if (d.pick !== undefined) { ui.pick = d.pick; return draw(); }
  if (d.chat !== undefined) return D.shown = false, openChat(d.chat);
  if (d.as) { as = d.as; drawHead(); return $('.cmp textarea').focus(); }
  if (d.edit) { const s = D.students[d.edit]; profileForm('แก้นักเรียน', s, v => attempt(B.update({ [`students/${me.room}/${d.edit}`]: v }), 'บันทึกไม่สำเร็จ'), '<button type="button" class="b red" id="delS">ลบนักเรียนคนนี้</button>'); $('#delS').onclick = () => dialog(`ลบ ${s.n} หรือไม่`, '<p>แชตเก่ายังอยู่ แต่ชื่อและรูปจะหายไป</p><button type="button" class="b red" id="yes">ลบ</button>', () => { $('#yes').onclick = async () => { if (await attempt(B.update({ [`students/${me.room}/${d.edit}`]: null }))) { ui.pick = ''; closeDlg(); draw(); } }; }); return; }
  if (d.msg) {
    const m = D.msgs[d.msg]; if (!m) return; const can = m.by === me.pid || gm();
    if (!m.img && !can) return;
    return dialog(m.img ? 'รูป' : 'ข้อความ', `${m.img ? `<img class="full" src="${esc(m.img)}" alt="">` : `<p class="pre">${esc(m.x)}</p>`}${can ? '<button type="button" class="b red" id="yes">ลบข้อความนี้</button>' : ''}`, () => { if (can) $('#yes').onclick = async () => { if (await attempt(B.update({ [`messages/${me.room}/${ui.cid}/${d.msg}`]: null }), 'ลบไม่สำเร็จ')) closeDlg(); }; });
  }
  switch (d.act) {
    case 'student': profileForm('เพิ่มนักเรียน', {}, v => attempt(B.update({ [`students/${me.room}/s${rand(10)}`]: v }), 'บันทึกไม่สำเร็จ')); break;
    case 'me': profileForm('โปรไฟล์ของคุณ', D.players[me.pid] || {}, v => attempt(B.update({ [`players/${me.room}/${me.pid}`]: { ...v, on: true } }), 'บันทึกไม่สำเร็จ')); break;
    case 'group': groupForm(''); break;
    case 'group-edit': groupForm(ui.cid); break;
    case 'invite': copy(linkOf(me.room), 'คัดลอกลิงก์ชวนแล้ว'); break;
    case 'mylink': copy(linkOf(me.room, `${me.pid}.${me.key}`), 'คัดลอกลิงก์ส่วนตัวแล้ว'); break;
    case 'sound': LS.set('momotalk.sound', !LS.get('momotalk.sound', true)); beep(); draw(); break;
    case 'notify': try { await navigator.serviceWorker?.register('sw.js'); await Notification.requestPermission(); } catch {} draw(); break;
    case 'leave': LS.set('momotalk.last', null); home(); break;
    case 'older': ui.limit += 60; D.keep = true; msgOff(); msgOff = B.on(`messages/${me.room}/${ui.cid}`, v => { D.msgs = v || {}; drawLog(true); seen(); }, ui.limit); break;
    case 'photo': { const f = await pickFile(); if (!f) break; try { await send({ img: shrink(await toImg(f), 1000, 280000) }); } catch { toast('อ่านรูปนี้ไม่ได้'); } break; }
    case 'wipe': dialog('ลบ campaign นี้หรือไม่', '<p>นักเรียน ผู้เล่น ข้อความ และตัวละครที่ซิงก์ไว้ทั้งหมดใน campaign จะถูกลบถาวรสำหรับทุกคน</p><button type="button" class="b red" id="yes">ลบถาวร</button>', () => { $('#yes').onclick = async () => {
      const r = me; if (await attempt(Rooms.wipe(B, r.room), 'ลบไม่สำเร็จ')) { Rooms.forget(r.room); closeDlg(); home('ลบ campaign แล้ว'); }
    }; }); break;
    case 'demo': { const r = { ...DEMO, pid: d.pid, key: 'demo' }; LS.set('phalo.demo.pid', d.pid); const cid = ui.cid; enter(r); if (cid) openChat(cid); demoBar(); break; }
  }
});

// ---------- โหมดตัวอย่าง ----------
const { DEMO } = Rooms;
function demoBar() {
  const e = $('#demo'); e.hidden = false;
  e.innerHTML = `<span>โหมดตัวอย่าง ข้อความอยู่ในเครื่องนี้</span>${[['gm', 'Archiver'], ['pdemoplayer1', 'ผู้เล่น']].map(([p, l]) => `<button type="button" data-act="demo" data-pid="${p}" aria-pressed="${me?.pid === p}">${l}</button>`).join('')}`;
}
async function startDemo() {
  await Rooms.seed(B);
  enter({ ...DEMO, pid: LS.get('phalo.demo.pid', 'gm'), key: 'demo' }); demoBar();
}
(async () => {
  $('#app').innerHTML = '<p class="none">กำลังเชื่อมต่อ</p>';
  if (!window.MOMO_CONFIG) { B = await Rooms.connect(); return startDemo(); }
  try { B = await Rooms.connect(); } catch (e) { console.warn(e); $('#app').innerHTML = `<p class="none">เชื่อมต่อ Firebase ไม่ได้ (${esc(e.code || e.message)}) ตรวจค่าใน config.js และการเปิด Anonymous</p>`; return; }
  if (location.hash.includes('r=')) return follow(location.hash.slice(1));
  const last = LS.get('momotalk.last', null), r = last && saved().find(x => x.room === last.room && x.pid === last.pid);
  r ? reopen(r) : home();
})();
addEventListener('hashchange', () => { if (B && !B.demo && location.hash.includes('r=')) follow(location.hash.slice(1)); });
