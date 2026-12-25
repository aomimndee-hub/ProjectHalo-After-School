// Campaign: ผู้เล่นนำตัวละครเข้า ส่วน Archiver เปิดดูและแก้ตัวละครนั้นได้ ทั้งสองฝั่งเห็นค่าเดียวกัน
// ตัวละครถูกซิงก์ทีละช่อง สองคนแก้คนละช่องพร้อมกันได้โดยไม่ทับกัน
const Camp = (() => {
  const NEST = ['weapon', 'vehicle', 'free', 'power', 'power2', 'play', 'subj', 'pSpec', 'originSpec', 'freeSpec', 'sp', 'spSubj', 'train', 'marks'];
  const LOCAL = new Set(['v', 'id', 'camp', 'contacts', 'teamLog']);      // แชตส่วนตัวในเครื่องไม่ส่งขึ้นไป
  const NAMES = { portrait: 'รูปตัวละคร', name: 'ชื่อ', credit: 'Credit', inv: 'กระเป๋า', commendEarned: 'Commendation', commends: 'การเติบโต', techs: 'Technique', cls: 'Class', sub: 'Subclass', weapon: 'อาวุธ', sidearm: 'อาวุธรอง', armor: 'เกราะ', utils: 'Utility', vehicle: 'พาหนะ', free: 'พาหนะ', power: 'พลัง', power2: 'พลัง', subj: 'Subject', sp: 'Skill', spSubj: 'Skill', spSpecs: 'Specialization', notes: 'บันทึก', edges: 'Edge', ex: 'EX', train: 'Training', 'play:halo': 'Halo', 'play:mom': 'Momentum', 'play:cond': 'Condition', 'play:wound': 'Wound' };
  const safe = k => k.replace(/[.$#[\]/~]/g, c => '~' + c.charCodeAt(0).toString(16));
  const unsafe = k => k.replace(/~(..)/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  function hash(s) { if (s == null) return ''; let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function flat(c) {
    const o = {};
    for (const k in c) if (!LOCAL.has(k) && c[k] !== undefined) {
      if (NEST.includes(k) && c[k]) for (const j in c[k]) { if (c[k][j] !== undefined) o[k + ':' + safe(j)] = JSON.stringify(c[k][j]); } else o[k] = JSON.stringify(c[k]);
    }
    return o;
  }
  function put(c, key, v) {
    const i = key.indexOf(':'), k = i < 0 ? key : key.slice(0, i); if (LOCAL.has(k) || !(k in blank())) return;
    let x; try { x = v == null ? undefined : JSON.parse(v); } catch { return; }
    if (i < 0) c[k] = x === undefined ? blank()[k] : x;
    else { const j = unsafe(key.slice(i + 1)); if (j === '__proto__' || !NEST.includes(k)) return; if (x === undefined) delete c[k][j]; else c[k][j] = x; }
  }

  let B, D = {}, offs = [], cur = null, state = 'idle', err = '';
  const ready = new Map(), chans = new Map(), api = { guest: null };
  const demo = () => !window.MOMO_CONFIG;
  const rooms = () => demo() ? [{ ...Rooms.DEMO, pid: Rooms.get('phalo.demo.pid', 'gm'), key: 'demo' }] : Rooms.list();
  const roomOf = id => rooms().find(r => r.room === id);
  const gm = () => cur?.pid === 'gm';
  function toast(t) { let e = $('#ctoast'); if (!e) { e = document.createElement('p'); e.id = 'ctoast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { e.hidden = true; }, 4200); }
  const attempt = async (p, msg) => { try { await p; return true; } catch (e) { console.warn(e); toast(msg); return false; } };
  async function connect() { B = await Rooms.connect(); if (demo()) await seedDemo(); return B; }
  // เบราว์เซอร์หนึ่งยืนยันตัวกับแต่ละ campaign ครั้งเดียวต่อการเปิดหน้า
  function identify(r) { const k = r.room + r.pid; if (!ready.has(k)) ready.set(k, connect().then(() => Rooms.identify(B, r)).catch(e => { ready.delete(k); throw e; })); return ready.get(k); }

  // ---------- วาดใหม่โดยไม่แย่งช่องที่กำลังพิมพ์ ----------
  let waiting = false;
  function refresh() {
    const a = document.activeElement;
    if (a && a.closest('main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { if (!waiting) { waiting = true; a.addEventListener('blur', () => { waiting = false; setTimeout(refresh); }, { once: true }); } renderTop(); return; }
    render();
  }

  // ---------- ซิงก์ตัวละครหนึ่งตัว ----------
  function summary(c) {
    const k = calc(c), p = c.play, max = +k.haloMax || 0;
    return { n: (c.name || 'ยังไม่มีชื่อ').slice(0, 80), cls: [c.cls, c.sub].filter(Boolean).join(' · ').slice(0, 80), sch: k.school?.id || k.aff?.id || (c.affil === 'schale' ? 'schale' : ''), l: k.adult ? 'Body' : 'Halo', hp: p.halo == null ? max : Math.min(+p.halo || 0, max), max, mom: +p.mom || 0, cr: +c.credit || 0, w: +p.wound || 0, cond: String(p.cond || '').slice(0, 200) };
  }
  async function thumb(c) {
    if (!c.portrait) return '';
    const i = new Image(); i.src = c.portrait; await i.decode();
    const W = 160, cv = document.createElement('canvas'); cv.width = cv.height = W;
    const s = W / Math.min(i.naturalWidth, i.naturalHeight), w = i.naturalWidth * s, h = i.naturalHeight * s, z = +c.pz || 1, ox = W * c.px / 100, oy = W * c.py / 100, x = cv.getContext('2d');
    x.fillStyle = '#dcebf5'; x.fillRect(0, 0, W, W); x.translate(ox, oy); x.scale(z, z); x.translate(-ox, -oy); x.drawImage(i, (W - w) * c.px / 100, (W - h) * c.py / 100, w, h);
    return cv.toDataURL('image/jpeg', 0.8);
  }
  const bkey = ch => 'phalo.sync.' + ch.id;
  function openChan(r, c, guest) {
    const id = c.id, key = id + (guest ? ':g' : ''), old = chans.get(key); if (old) { if (old.c === c) return old; closeChan(old); }
    const ch = { r, c, id, key, guest, live: false, base: guest ? {} : Rooms.get('phalo.sync.' + id, {}), off() {} };
    chans.set(key, ch);
    ch.off = B.on(`chars/${r.room}/${id}`, v => incoming(ch, v), 0, () => lost(ch));
    return ch;
  }
  function closeChan(ch) { ch.off(); chans.delete(ch.key); }
  function incoming(ch, v) {
    if (chans.get(ch.key) !== ch) return;
    if (!v?.f) return gone(ch);
    const { c, base } = ch, mine = flat(c), hit = [], fresh = !ch.live;
    for (const k of new Set([...Object.keys(v.f), ...Object.keys(mine), ...Object.keys(base)])) {
      const r = hash(v.f[k]), l = hash(mine[k]), b = base[k] || '';
      if (r === l) { base[k] = r; continue; }
      // ฝั่งนี้ไม่ได้แก้ รับค่าใหม่ ถ้าแก้ทั้งคู่ ตอนเพิ่งเปิดหน้าให้ค่าบน campaign ชนะ
      if (r !== b && (l === b || fresh)) { put(c, k, v.f[k]); base[k] = r; hit.push(k); }
    }
    ch.live = true;
    if (!ch.guest) Rooms.set(bkey(ch), base);
    if (fresh && ch.guest) { fix(c); ch.opened?.(); }
    if (hit.length && !fresh || hit.length && !ch.guest) {
      if (!ch.guest) save();
      if (v.m && v.m.by !== ch.r.pid && !(ch.guest && fresh)) { const n = [...new Set(hit.map(k => NAMES[k] || NAMES[k.split(':')[0]]).filter(Boolean))].slice(0, 3); toast(`${ch.guest ? 'ผู้เล่น' : 'Archiver'} ปรับ ${c.name || 'ตัวละคร'}${n.length ? ': ' + n.join(', ') : ''}`); }
      if (c === S) refresh(); else if (ui.view === 'camp') refresh(); else renderTop();
    }
    push(ch);
  }
  function push(ch) {
    if (!ch.live) return;
    const mine = flat(ch.c), o = {}, p = `chars/${ch.r.room}/${ch.id}/`; let n = 0;
    for (const k of new Set([...Object.keys(mine), ...Object.keys(ch.base)])) { const h = hash(mine[k]); if (h === (ch.base[k] || '')) continue; o[p + 'f/' + k] = mine[k] ?? null; if (h) ch.base[k] = h; else delete ch.base[k]; n++; if (/^(portrait|px|py|pz)$/.test(k)) ch.pic = true; }
    if (!n) return;
    o[p + 'm'] = { by: ch.r.pid, t: TS };
    for (const [k, v] of Object.entries({ ...summary(ch.c), t: TS })) o[`roster/${ch.r.room}/${ch.id}/${k}`] = v;
    if (!ch.guest) Rooms.set(bkey(ch), ch.base);
    B.update(o).catch(e => { console.warn(e); toast('ส่งการแก้ไขขึ้น campaign ไม่สำเร็จ'); });
    if (ch.pic) { ch.pic = false; sendThumb(ch.r, ch.c); }
  }
  const sendThumb = (r, c) => thumb(c).then(img => B.update({ [`roster/${r.room}/${c.id}/img`]: img })).catch(e => console.warn('thumb', e));
  function gone(ch) {
    closeChan(ch);
    if (ch.guest) { if (api.guest === ch.c) { const here = S === ch.c; api.guest = null; if (here) { S = store.chars[store.cur]; ui.view = 'camp'; render(); } toast('ตัวละครนี้ออกจาก campaign แล้ว'); } return; }
    if (ch.c.camp !== ch.r.room) return;
    ch.c.camp = ''; try { localStorage.removeItem(bkey(ch)); } catch {}
    save(); toast(`${ch.c.name || 'ตัวละคร'} ออกจาก campaign แล้ว ตัวละครยังอยู่ในเครื่องนี้`); refresh();
  }
  // อ่านไม่ได้อาจเป็นเพราะถูกนำออก หรือแค่ต่อไม่ติด ต้องแยกให้ออกก่อนปลดตัวละคร
  async function lost(ch) {
    let a; try { a = await B.get('rooms/' + ch.r.room) && await B.get(`own/${ch.r.room}/${ch.id}`); } catch { closeChan(ch); return; }
    if (!a) gone(ch); else closeChan(ch);
  }
  async function attach(c) { const r = roomOf(c.camp); if (!r) return; try { await identify(r); if (c.camp === r.room && store.chars[c.id] === c) openChan(r, c); } catch (e) { console.warn(e); } }

  // ---------- เข้าและออก campaign ----------
  async function bring(c, r = cur) {
    if (c.camp && c.camp !== r.room) { toast('ตัวละครนี้อยู่ใน campaign อื่น ทำสำเนาก่อนแล้วนำสำเนาเข้า'); return false; }
    const f = flat(c), base = {}; for (const k in f) base[k] = hash(f[k]);
    const pid = demo() && r.pid === 'gm' ? 'gm' : r.pid;
    const ok = await attempt((async () => {
      if (!await B.get(`own/${r.room}/${c.id}`)) await B.update({ [`own/${r.room}/${c.id}`]: pid });
      const o = { [`chars/${r.room}/${c.id}`]: { f, m: { by: pid, t: TS } } }; for (const [k, v] of Object.entries({ ...summary(c), t: TS })) o[`roster/${r.room}/${c.id}/${k}`] = v;
      await B.update(o);
    })(), 'นำตัวละครเข้า campaign ไม่สำเร็จ');
    if (!ok) return false;
    c.camp = r.room; Rooms.set('phalo.sync.' + c.id, base); openChan(r, c); save(); if (c.portrait) sendThumb(r, c);
    return true;
  }
  const remove = (room, id) => B.update({ [`chars/${room}/${id}`]: null, [`roster/${room}/${id}`]: null, [`own/${room}/${id}`]: null });
  async function openGuest(id) {
    const mine = store.chars[id];
    if (mine?.camp === cur.room) { store.cur = id; S = mine; ui.view = 'sheet'; save(); render(); scrollTo({ top: 0 }); return; }
    if (api.guest) back(false);
    const c = blank(); c.id = id; c.camp = cur.room; api.guest = c;
    const ch = openChan(cur, c, true);
    ch.opened = () => { S = c; ui.mt = ''; ui.phone = false; ui.view = 'sheet'; render(); scrollTo({ top: 0 }); };
  }
  function back(show = true) {
    const g = api.guest; if (g) { const ch = chans.get(g.id + ':g'); if (ch) { push(ch); closeChan(ch); } api.guest = null; if (S === g) S = store.chars[store.cur]; }
    if (show) { ui.phone = false; ui.view = 'camp'; render(); scrollTo({ top: 0 }); }
  }
  async function enter(r) {
    offs.forEach(f => f()); offs = []; cur = r; state = 'load'; D = { room: null, roster: {}, players: {}, own: {} };
    Rooms.set('phalo.camp.cur', r.room); Rooms.set('momotalk.last', { room: r.room, pid: r.pid }); refresh();
    try { await identify(r); } catch (e) { console.warn(e); if (cur === r) { state = 'fail'; err = 'เปิด campaign นี้ไม่ได้ ตรวจอินเทอร์เน็ต หรือ campaign อาจถูกลบไปแล้ว'; refresh(); } return; }
    if (cur !== r) return; state = 'on';
    for (const k of ['rooms', 'roster', 'players', 'own']) offs.push(B.on(`${k}/${r.room}`, v => { if (k === 'rooms') { D.room = v; if (!v) { state = 'fail'; err = 'Campaign นี้ถูกลบแล้ว'; } } else D[k] = v || {}; if (ui.view === 'camp') refresh(); }, 0, () => {}));
    if (r.pid !== 'gm') offs.push(B.presence(`players/${r.room}/${r.pid}/on`));
    refresh();
  }
  function leave() { offs.forEach(f => f()); offs = []; cur = null; state = 'idle'; Rooms.set('phalo.camp.cur', null); render(); }

  // ---------- หน้า Campaign ----------
  const F = n => (+n || 0).toLocaleString();
  const opts = list => list.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'ตัวละครไม่มีชื่อ')}${c.cls ? ' · ' + esc(c.cls) : ''}</option>`).join('');
  const freeChars = () => store.order.map(i => store.chars[i]).filter(c => !c.camp && (c.name || c.cls));
  function view() {
    if (!cur) {
      const l = rooms();
      return `<div class="pane camp"><h2>Campaign</h2>${l.length ? `<div class="clist">${l.map((r, i) => `<button type="button" data-cp="enter" data-i="${i}"><b>${esc(r.n)}</b><span>${r.pid === 'gm' ? 'Archiver' : 'ผู้เล่น'}</span></button>`).join('')}</div>` : ''}
        ${demo() ? '' : `<div class="cols"><form class="card cform" data-cf="join"><div class="band">เข้า campaign ของเพื่อน</div><label class="fld"><span>ลิงก์หรือรหัสที่ Archiver ส่งให้</span><input name="code" required autocomplete="off"></label><button class="btn pri">เข้าร่วม</button></form>
        <form class="card cform" data-cf="new"><div class="band">เป็น Archiver</div><label class="fld"><span>ชื่อ campaign</span><input name="n" maxlength="60" required autocomplete="off"></label><button class="btn pri">สร้าง campaign</button></form></div>`}</div>`;
    }
    const demobar = demo() ? `<div class="demobar"><span>ตัวอย่าง ข้อมูลอยู่ในเบราว์เซอร์นี้ เพื่อนยังไม่เห็น</span><span class="seg">${[['gm', 'Archiver'], [Rooms.DEMO_PLAYER, 'ผู้เล่น']].map(([p, t]) => `<button type="button" data-cp="as" data-pid="${p}" aria-pressed="${cur.pid === p}">${t}</button>`).join('')}</span></div>` : '';
    const top = `${demobar}<div class="chead"><div><h2>${esc(D.room?.n || cur.n)}</h2><p>${gm() ? 'คุณเป็น Archiver เปิดและแก้ตัวละครได้ทุกตัว' : 'คุณเป็นผู้เล่น'}</p></div><div class="cbtns"><button type="button" class="btn" data-cp="momo">MomoTalk</button><button type="button" class="btn" data-cp="invite">คัดลอกลิงก์ชวน</button>${demo() ? '' : '<button type="button" class="btn" data-cp="more">ตั้งค่า</button>'}</div></div>`;
    if (state === 'fail') return `<div class="pane camp">${top}<p class="note">${esc(err)}</p><div><button type="button" class="btn" data-cp="leave">กลับไปรายการ campaign</button></div></div>`;
    if (state === 'load') return `<div class="pane camp">${top}<p class="note">กำลังเปิด</p></div>`;
    const mine = id => D.own[id] === cur.pid, rows = Object.entries(D.roster).filter(([id, x]) => x.n && D.own[id]).sort((a, b) => mine(b[0]) - mine(a[0]) || a[1].n.localeCompare(b[1].n, 'th'));
    const cards = rows.map(([id, x]) => {
      const can = gm() || mine(id), pl = D.own[id] === 'gm' ? 'Archiver' : D.players[D.own[id]]?.n || '', pct = x.max ? Math.max(0, Math.min(100, x.hp / x.max * 100)) : 0;
      return `<article class="cchar"><div class="cpic">${x.img ? `<img src="${esc(x.img)}" alt="">` : x.l === 'Body' ? person : silhouette}${/^[a-z]+$/.test(x.sch || '') ? `<img class="cem" src="assets/${esc(x.sch)}.png" alt="">` : ''}</div>
        <div class="cinf"><h3>${esc(x.n)}</h3><p>${esc(x.cls || 'ยังไม่เลือก Class')}${pl && pl !== x.n ? `<br>${esc(pl)}${D.players[D.own[id]]?.on ? '<i class="con" title="ออนไลน์"></i>' : ''}` : ''}</p>
        <div class="chp${pct <= 30 ? ' low' : ''}"><span>${esc(x.l)}</span><b>${F(x.hp)}<small>/${F(x.max)}</small></b><div class="hpr">${gm() ? `<button type="button" data-cp="hp" data-id="${esc(id)}" data-n="-1" aria-label="ลด ${esc(x.l)} ของ ${esc(x.n)}">−</button>` : ''}<i style="--p:${pct}%"></i>${gm() ? `<button type="button" data-cp="hp" data-id="${esc(id)}" data-n="1" aria-label="เพิ่ม ${esc(x.l)} ของ ${esc(x.n)}">+</button>` : ''}</div></div>
        <p class="cst"><span>Momentum ${+x.mom || 0}/5</span>${can ? `<span>Credit ${F(x.cr)}</span>` : ''}${x.cond ? `<span class="ccond">${esc(x.cond)}</span>` : ''}</p>
        ${can ? `<div class="cact"><button type="button" class="btn sm pri" data-cp="open" data-id="${esc(id)}">${gm() && !mine(id) ? 'เปิดและแก้ไข' : 'เปิด Record'}</button><button type="button" class="btn sm" data-cp="out" data-id="${esc(id)}">นำออก</button></div>` : ''}</div></article>`;
    }).join('');
    const free = freeChars();
    const add = free.length ? `<form class="cadd" data-cf="bring"><label class="fld"><span>${gm() ? 'เพิ่มตัวละครของ Archiver' : 'นำตัวละครของคุณเข้า campaign'}</span><select name="id">${opts(free)}</select></label><button class="btn pri">นำเข้า campaign</button></form>` : `<p class="note">ตัวละครในเครื่องนี้อยู่ใน campaign ครบแล้ว หรือยังไม่ได้ตั้งชื่อ สร้างเพิ่มได้จากปุ่มตัวละครใหม่ด้านบน</p>`;
    return `<div class="pane camp">${top}<div class="cgrid">${cards || `<p class="note">ยังไม่มีตัวละครใน campaign นี้${gm() ? ' ส่งลิงก์ชวนให้ผู้เล่นได้เลย' : ''}</p>`}</div>${add}</div>`;
  }

  function joinDialog(q, info) {
    const free = freeChars();
    openModal(`เข้าร่วม ${info.n}`, `<form id="cjoin" class="cform">${free.length ? `<label class="fld"><span>ตัวละครที่จะนำเข้า</span><select name="id">${opts(free)}<option value="">ยังไม่นำเข้าตอนนี้</option></select></label>` : ''}<label class="fld"><span>ชื่อของคุณใน campaign และแชต</span><input name="n" maxlength="40" required value="${esc(free[0]?.name || '')}"></label><p class="note">Archiver ดูและแก้ตัวละครที่นำเข้าได้ทุกช่อง ผู้เล่นคนอื่นเห็นแค่ชื่อ รูป Class Halo Momentum และ Condition</p><button class="btn pri">เข้าร่วม</button></form>`, box => {
      const f = box.querySelector('form'); if (f.id && f.elements.id) f.elements.id.onchange = () => { const c = store.chars[f.elements.id.value]; if (c) f.elements.n.value = c.name.slice(0, 40); };
      f.onsubmit = async e => {
        e.preventDefault(); const n = f.elements.n.value.trim(); if (!n) return; const b = f.querySelector('button'); b.disabled = true;
        const c = store.chars[f.elements.id?.value]; let r;
        const k = c && summary(c); const img = c ? await thumb(c).catch(() => '') : '';
        if (!await attempt((async () => { r = await Rooms.join(B, q.room, info.n, { n, st: (c?.momotalk || '').slice(0, 80), sch: k?.sch || '', img }); })(), 'เข้าร่วมไม่สำเร็จ ลองใหม่อีกครั้ง')) { b.disabled = false; return; }
        if (c) await bring(c, r); closeModal(); enter(r);
      };
    });
  }
  async function follow(v) {
    const q = Rooms.parse(v); if (!q) return toast('ลิงก์หรือรหัสไม่ถูกต้อง');
    ui.view = 'camp'; render();
    let info; try { await connect(); info = await B.get('rooms/' + q.room); } catch (e) { console.warn(e); return toast('เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง'); }
    if (!info) return toast('ไม่พบ campaign นี้');
    if (q.key) { const r = { room: q.room, pid: q.pid, key: q.key, n: info.n }; if (!await attempt(Rooms.identify(B, r), 'ลิงก์ส่วนตัวนี้ใช้ไม่ได้')) return; Rooms.remember(r); await pull(r); return enter(r); }
    const old = roomOf(q.room); if (old) return enter(old);
    joinDialog(q, info);
  }
  // เปิดจากลิงก์ส่วนตัวบนเครื่องใหม่: ดึงตัวละครของตัวเองกลับมา
  async function pull(r) {
    const own = await B.get('own/' + r.room).catch(() => null) || {};
    for (const [id, p] of Object.entries(own)) if (p === r.pid && !store.chars[id]) { const v = await B.get(`chars/${r.room}/${id}`).catch(() => null); if (!v?.f) continue; const c = blank(); c.id = id; c.camp = r.room; for (const k in v.f) put(c, k, v.f[k]); fix(c); store.chars[id] = c; store.order.push(id); const b = {}; for (const k in v.f) b[k] = hash(v.f[k]); Rooms.set('phalo.sync.' + id, b); openChan(r, c); }
    save();
  }
  async function copy(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch { openModal('คัดลอกลิงก์นี้', `<textarea class="code" readonly>${esc(t)}</textarea>`, b => b.querySelector('textarea').select()); } }
  const base = () => location.href.split('#')[0];
  function momo() {
    if (!demo()) { location.href = 'momotalk/index.html'; return; }
    openModal('MomoTalk', '<iframe class="momoframe" src="momotalk/index.html" title="MomoTalk"></iframe>', () => { $('.mbox').classList.add('wide'); onClose = () => $('.mbox').classList.remove('wide'); });
  }
  function out(id) {
    const x = D.roster[id] || {}, room = cur.room;
    openModal(`นำ ${x.n || 'ตัวละคร'} ออกจาก campaign`, `<p>Archiver จะเปิดดูตัวละครนี้ไม่ได้อีก ตัวละครยังอยู่ในเครื่องของเจ้าของ</p><button type="button" class="btn danger" id="cOut">นำออก</button>`, () => { $('#cOut').onclick = async () => { if (await attempt(remove(room, id), 'นำออกไม่สำเร็จ')) closeModal(); }; });
  }
  function more() {
    openModal(D.room?.n || cur.n, `<div class="cform"><button type="button" class="btn" id="cMy">คัดลอกลิงก์ส่วนตัวของคุณ</button><p class="note">ใช้เปิด campaign นี้เป็นตัวคุณบนเครื่องอื่น อย่าส่งให้ใคร ${gm() ? 'คนที่ได้ไปจะเป็น Archiver แทนคุณได้' : 'คนที่ได้ไปจะแก้ตัวละครของคุณได้'}</p><button type="button" class="btn" id="cLv">ไปรายการ campaign</button>${gm() ? '<button type="button" class="btn danger" id="cDel">ลบ campaign นี้</button>' : ''}</div>`, () => {
      const r = cur; $('#cMy').onclick = () => copy(`${base()}#r=${r.room}&k=${r.pid}.${r.key}`, 'คัดลอกลิงก์ส่วนตัวแล้ว'); $('#cLv').onclick = () => { closeModal(); leave(); };
      if (gm()) $('#cDel').onclick = () => openModal('ลบ campaign นี้หรือไม่', '<p>แชตและตัวละครที่ซิงก์ไว้ทั้งหมดจะหายถาวรสำหรับทุกคน ตัวละครในเครื่องของผู้เล่นยังอยู่</p><button type="button" class="btn danger" id="cDD">ลบถาวร</button>', () => { $('#cDD').onclick = async () => { if (await attempt(Rooms.wipe(B, r.room), 'ลบไม่สำเร็จ')) { Rooms.forget(r.room); closeModal(); leave(); } }; });
    });
  }
  async function hp(id, n) {
    const x = D.roster[id], ch = chans.get(id) || chans.get(id + ':g'); if (!x) return; const v = Math.max(0, Math.min(x.max, x.hp + n)); if (v === x.hp) return;
    if (ch?.live) { ch.c.play.halo = v; if (!v && !ch.c.play.wound) ch.c.play.wound = 1; push(ch); save(); return; }
    const p = `chars/${cur.room}/${id}/`, q = `roster/${cur.room}/${id}/`, o = { [p + 'f/play:halo']: JSON.stringify(v), [p + 'm']: { by: cur.pid, t: TS }, [q + 'hp']: v };
    if (!v && !x.w) { o[p + 'f/play:wound'] = '1'; o[q + 'w'] = 1; }
    attempt(B.update(o), 'แก้ค่าไม่สำเร็จ');
  }
  async function seedDemo() {
    await Rooms.seed(B); const r = Rooms.DEMO.room, id = 'crichterdemo'; if (Rooms.get('phalo.demo.seeded', 0) || await B.get(`own/${r}/${id}`)) return;
    const c = fix({ ...blank(), ...JSON.parse(JSON.stringify(SAMPLE_RICHTER)), id }), pid = Rooms.DEMO_PLAYER;
    await B.update({ [`own/${r}/${id}`]: pid, [`chars/${r}/${id}`]: { f: flat(c), m: { by: pid, t: Date.now() } }, [`roster/${r}/${id}`]: { ...summary(c), t: Date.now() } }); Rooms.set('phalo.demo.seeded', 1);
  }

  document.addEventListener('submit', async e => {
    const k = e.target.dataset?.cf; if (!k) return; e.preventDefault(); const f = e.target.elements;
    document.activeElement?.blur();
    if (k === 'join') follow(f.code.value.trim());
    if (k === 'bring') { if (await bring(store.chars[f.id.value])) toast('นำตัวละครเข้า campaign แล้ว'); render(); }
    if (k === 'new') { const n = f.n.value.trim(); if (!n) return; e.submitter.disabled = true; let r; if (await attempt((async () => { await connect(); r = await Rooms.create(B, n); })(), 'สร้างไม่สำเร็จ ตรวจ Rules และการเปิด Anonymous ใน Firebase')) enter(r); else render(); }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cp]'); if (!b) return; const d = b.dataset;
    ({ enter: () => enter(rooms()[+d.i]), leave, momo, more, back: () => back(), out: () => out(d.id), open: () => openGuest(d.id), hp: () => hp(d.id, +d.n),
      as: () => { back(false); Rooms.set('phalo.demo.pid', d.pid); for (const ch of chans.values()) ch.r = { ...ch.r, pid: d.pid }; enter(rooms()[0]); },
      invite: () => demo() ? toast('ลิงก์ชวนใช้ได้หลังตั้งค่า Firebase บนเว็บจริง') : copy(`${base()}#r=${cur.room}`, 'คัดลอกลิงก์ชวนแล้ว') })[d.cp]?.();
  });
  addEventListener('hashchange', () => { if (!demo() && location.hash.includes('r=')) boot(); });

  function boot() {
    const h = location.hash;
    for (const c of Object.values(store.chars)) if (c.camp) attach(c);
    if (!demo() && h.includes('r=')) { history.replaceState(null, '', location.pathname + location.search); follow(h); }
    else if (ui.view === 'camp') show();
  }
  function show() { if (cur) return; const r = roomOf(Rooms.get('phalo.camp.cur', '')) || (rooms().length === 1 ? rooms()[0] : null); if (r) enter(r); }
  return Object.assign(api, {
    boot, view, show, momo, copy,
    push() { for (const ch of [...chans.values()]) push(ch); },
    drop(c) { if (!c.camp || !B) return; const ch = chans.get(c.id), r = roomOf(c.camp); if (ch) closeChan(ch); try { localStorage.removeItem('phalo.sync.' + c.id); } catch {} if (r) attempt(remove(r.room, c.id), 'นำตัวละครออกจาก campaign ไม่สำเร็จ'); },
    bar() { if (S !== api.guest) return ''; const p = D.players?.[D.own?.[S.id]]; return `<button type="button" class="btn sm" data-cp="back">กลับหน้า Campaign</button><span>คุณกำลังแก้ <b>${esc(S.name || 'ตัวละคร')}</b>${p && p.n !== S.name ? ` ของ ${esc(p.n)}` : ''} ผู้เล่นเห็นการแก้ไขทันที</span>`; },
  });
})();
