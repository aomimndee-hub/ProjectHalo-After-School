// ===================== helpers =====================
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
const sum = a => a.reduce((x, y) => x + y, 0);
const rnd = n => 1 + Math.floor(Math.random() * n);
const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ALL_SKILLS = SUBJECTS.flatMap(s => s.skills);
const subjOf = sk => SUBJECTS.find(s => s.skills.includes(sk))?.id;
const STORE_KEY = 'phalo.characters.v1';

const blank = () => ({
  v: 1, id: uid(), name: '', year: 1, club: '', concept: '', teamRole: '', after: '', want: '', fear: '',
  haloLook: '', momotalk: '', relation: '', notes: '', portrait: '', px: 50, py: 25, pz: 1, capSchool: '', capMe: '', capTag: '', camp: '', contacts: [], teamLog: [],
  origin: 'student', kind: 'beast', species: '', bg: '', affil: '', edges: [], originSpec: { skill: '', name: '' }, freeSpec: { skill: '', name: '' },
  school: '', subj: { civics: 1, drill: 1, physical: 1, sciences: 1, technical: 1 },
  sp: {}, spSubj: {}, spSpecs: [], pSpec: { skill: '', name: '' },
  cls: '', sub: '', techs: [], ex: '',
  weapon: { type: '', name: '', att: [], mods: [], el1: 'Mystic', el2: 'Pierce', quirks: [], quirkNote: '', choose: 'Parry', img: '', ix: 50, iy: 50, iz: 1 },
  sidearm: 'ไม่มี', armor: 'Uniform', utils: [], vehicle: { trade: false, type: '', name: '', mods: [] }, free: { type: '', name: '', mods: [] },
  power: { name: '', what: '', source: '', cost: '', subject: 'sciences', minor: '', major: '', grand: '' },
  power2: { name: '', what: '', subject: 'sciences' },
  commendEarned: 0, commends: [], credit: 0, ledger: [], inv: [], exTh: EX_THRESHOLD, train: {}, marks: {},
  play: { halo: null, mom: 0, wound: 0, cond: '', used: {}, vdur: null },
});

// ===================== storage =====================
let store = { chars: {}, order: [], cur: null };
let ui = { view: 'sheet', tab: 'info', step: 'concept', app: 'home', phone: false, mt: '', mtab: 'people', mas: false };
let S;
let saveTimer;
const canLS = (() => { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; } catch { return false; } })();

function fix(c) { // fill fields missing in older saves
  const b = blank();
  for (const k in b) if (c[k] === undefined) c[k] = b[k];
  for (const k of ['weapon', 'vehicle', 'free', 'power', 'play', 'subj', 'pSpec', 'originSpec', 'freeSpec']) for (const j in b[k]) if (c[k][j] === undefined) c[k][j] = b[k][j];
  return c;
}
function loadStore(data) {
  if (data?.store) { store = data.store; ui = Object.assign(ui, data.ui || {}); }
  else if (canLS) { try { const raw = localStorage.getItem(STORE_KEY); if (raw) store = JSON.parse(raw); } catch {} }
  for (const id in store.chars) fix(store.chars[id]);
  store.order = store.order.filter(id => store.chars[id]);
  if (!store.order.length) { const c = blank(); store.chars[c.id] = c; store.order.push(c.id); store.cur = c.id; ui.view = 'build'; }
  if (!store.chars[store.cur]) store.cur = store.order[0];
  S = store.chars[store.cur];
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    Camp.push();
    const el = $('#saved');
    if (!canLS) { el.textContent = 'เบราว์เซอร์นี้เก็บข้อมูลไม่ได้ ส่งออกไฟล์ไว้'; return; }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
      el.textContent = 'บันทึกแล้ว ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    } catch { el.textContent = 'พื้นที่เต็ม ลองใช้รูปเล็กลง หรือส่งออกไฟล์'; }
  }, 350);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ store, ui }));
function changed(full = true) { save(); if (full) render(); else renderTop(); }

// ===================== rules engine =====================
const ctTier = v => v >= 90 ? 3 : v >= 70 ? 2 : v >= 50 ? 1 : 0;
function subjCost(newVal) { return newVal <= 10 ? 1 : newVal <= 15 ? 2 : newVal <= 20 ? 3 : 5; }

function calc(s) {
  const c = {};
  c.adult = s.origin === 'citizen' || s.origin === 'outsider';
  c.robot = s.origin === 'citizen' && s.kind === 'robot';
  c.beast = s.origin === 'citizen' && s.kind === 'beast';
  c.hp = c.adult ? 'Body' : 'Halo';
  c.wounds = c.adult ? BODY_WOUNDS : WOUNDS;
  c.wAt = c.adult ? 1 : 2; // ขั้นที่เริ่มโดนโทษ −10% / −2
  c.hurt = (+s.play.wound || 0) >= c.wAt;
  c.school = c.adult ? null : SCHOOLS.find(x => x.id === s.school);
  c.bg = c.adult ? BACKGROUNDS.find(x => x.id === s.bg && (!x.only || x.only === s.origin)) : null;
  c.aff = c.adult ? SCHOOLS.find(x => x.id === s.affil) : null;
  c.kit = c.adult ? [c.bg?.item && [c.bg.item, 'Background'], c.aff ? [c.aff.item, c.aff.short] : s.affil === 'schale' && c.bg?.id !== 'schale' ? ['Schale ID Card', 'Schale'] : null].filter(Boolean) : c.school ? [[c.school.item, 'โรงเรียน']] : [];
  c.cb = CLASS_BASE[s.cls];
  c.cd = CLASSES.find(x => x.name === s.cls);
  c.sub = c.cd?.subs.find(x => x.name === s.sub);
  const cm = s.commends || [];
  const of = k => cm.filter(x => x.k === k);

  // commendation cost
  const run = { ...s.subj };
  for (const id in run) run[id] += s.spSubj[id] || 0;
  c.spent = 0;
  for (const x of cm) {
    let cost = 1;
    if (x.k === 'adv' || x.k === 'exover') cost = 2;
    else if (x.k === 'power2') cost = 3;
    else if (x.k === 'edge') cost = 2;
    else if (x.k === 'common') cost = +x.level || 1;
    else if (x.k === 'other') cost = +x.cost || 0;
    else if (x.k === 'subject') { run[x.subj] = (run[x.subj] || 1) + 1; cost = subjCost(run[x.subj]); }
    x._cost = cost; c.spent += cost;
  }
  c.subj = run;
  c.subjUsed = sum(Object.values(s.subj)) - 5;

  // skill points
  c.sp = {};
  for (const sb of SUBJECTS) {
    const pool = s.subj[sb.id] * 10;
    const specs = s.spSpecs.filter(x => subjOf(x.skill) === sb.id).length;
    let inc = 0; for (let i = 1; i <= (s.spSubj[sb.id] || 0); i++) inc += (s.subj[sb.id] + i) * 5;
    const used = sum(sb.skills.map(k => s.sp[k] || 0)) + specs * 10 + inc;
    c.sp[sb.id] = { pool, used, left: pool - used };
  }
  // skills
  c.sk = {};
  const plus10 = {}; for (const x of of('skill')) plus10[x.skill] = (plus10[x.skill] || 0) + 10;
  for (const k of ALL_SKILLS) {
    const base = s.subj[subjOf(k)] * 5;
    const bonus = ((c.school || c.bg)?.bonus.find(b => b[0] === k)?.[1] || 0) + (c.beast && k === 'Recon' ? 10 : 0);
    const create = base + (s.sp[k] || 0) + bonus;
    const later = (plus10[k] || 0) + (+s.train[k] || 0);
    c.sk[k] = { base, bonus, sp: s.sp[k] || 0, create, over: create > 80, later, v: later ? Math.min(90, create + later) : create };
  }
  // specialties
  c.specs = [];
  if (c.school) c.specs.push({ skill: c.school.spec[0], name: c.school.spec[1], src: 'โรงเรียน' });
  if (c.bg) c.specs.push({ skill: c.bg.spec[0], name: c.bg.spec[1], src: 'Background' });
  if (c.aff && s.origin === 'citizen') c.specs.push({ skill: c.aff.spec[0], name: c.aff.spec[1], src: 'สังกัด' });
  if ((c.beast || s.origin === 'outsider') && s.originSpec.skill && s.originSpec.name) c.specs.push({ ...s.originSpec, src: c.beast ? 'Keen Senses' : "Adult's Perspective" });
  if (c.adult && s.affil === 'none' && s.freeSpec.skill && s.freeSpec.name) c.specs.push({ ...s.freeSpec, src: 'ไม่สังกัด' });
  if (s.pSpec.skill && s.pSpec.name) c.specs.push({ ...s.pSpec, src: 'ส่วนตัว' });
  for (const x of s.spSpecs) if (x.skill) c.specs.push({ ...x, src: 'Skill Points' });
  for (const x of of('spec')) if (x.skill) c.specs.push({ skill: x.skill, name: x.name || '', src: 'Commendation' });
  c.specOf = k => c.specs.filter(x => x.skill === k);

  c.ctR = ctTier(c.sk.Marksmanship.v);
  c.ctM = ctTier(c.sk['Self-Defense'].v);

  // halo
  c.armor = ARMORS.find(a => a.n === s.armor) || ARMORS[0];
  c.side = SIDEARMS.find(a => a.n === s.sidearm) || SIDEARMS[0];
  const endB = Math.floor(c.sk.Endurance.v / 10);
  c.hard = of('hard').length;
  if (c.adult) {
    c.hardEff = Math.min(c.hard * BODY.hard, BODY.hardMax);
    c.haloCore = BODY.base + endB * BODY.perTen + (c.robot ? BODY.robot : 0) + c.hardEff;
  } else if (c.cb) {
    const raw = c.cb.halo + endB;
    c.hardEff = Math.min(c.hard * 5, Math.max(0, c.cb.maxHalo - raw));
    c.haloCore = raw + c.hardEff;
  } else { c.hardEff = 0; c.haloCore = endB; }
  c.endB = endB;
  c.haloMax = c.haloCore + c.armor.halo;
  c.ap = c.armor.ap + (c.side.ap || 0);
  if (s.sub === 'Juggernaut' && s.armor === 'Heavy Armor') c.ap += 1;
  c.dr = c.side.dr || 0;

  c.edgeMax = 1 + (c.bg?.id === 'nameless' ? 1 : 0) + of('edge').length;
  c.wallet = c.adult && s.edges.includes('Wallet');
  c.income = c.bg ? c.bg.income * (c.wallet ? 2 : 1) : 0;
  c.start = c.adult ? (c.bg ? c.bg.start : 0) : STUDENT_START;

  // EX & techniques
  c.exOn = c.spent >= (+s.exTh || EX_THRESHOLD);
  c.exOver = of('exover').length > 0;
  c.techMax = 2 + of('tech').length;
  c.adv = new Set(of('adv').map(x => x.name));
  c.common = of('common');

  // elements
  const wEl = of('element').filter(x => x.target !== 'armor').map(x => x.el);
  const aEl = of('element').filter(x => x.target === 'armor').map(x => x.el);
  c.armorEl = aEl[aEl.length - 1] || 'Normal';

  c.w = wcalc(s, c);
  c.wEls = [];
  if (c.w?.hasSpec) c.wEls.push(s.weapon.el1);
  if (c.w?.hasFeed) c.wEls.push(s.weapon.el2);
  for (const e of wEl) if (!c.wEls.includes(e)) c.wEls.push(e);
  if (!c.wEls.length) c.wEls.push('Normal');
  c.gpTotal = (c.w?.gp || 0) + of('gp').length * 2;

  // utility & vehicles
  c.utilSlots = (c.cb?.util || 2) - (s.vehicle.trade ? 1 : 0);
  c.vehs = [];
  if (s.sub === 'Tactician') c.vehs.push({ ...s.free, free: true });
  if (s.sub === 'Engineer') c.vehs.push({ ...s.free, type: 'Unit (หุ่นยนต์คู่หู)', free: true });
  if (s.vehicle.trade) c.vehs.push({ ...s.vehicle });
  c.vmodAllowed = of('vmod').length + (s.sub === 'Tactician' && VEHICLES.find(v => v.n === s.free.type)?.size === 'Medium' ? 1 : 0);
  c.vmodUsed = sum(c.vehs.map(v => (v.mods || []).length));

  c.canPower = Math.max(c.sk.Supernal.v, c.sk.Lore.v) > 60;
  c.canPower2 = Math.max(c.sk.Supernal.v, c.sk.Lore.v) >= 80;
  c.power2 = of('power2').length > 0;
  return c;
}

function wcalc(s, c) {
  const w = WEAPONS.find(x => x.id === s.weapon.type);
  if (!w) return null;
  let traits = [...w.traits];
  if (w.choose) traits.push(w.choose.includes(s.weapon.choose) ? s.weapon.choose : w.choose[0]);
  const atts = s.weapon.att.map(n => ATTACHMENTS.find(a => a.n === n)).filter(a => a && a.w.includes(w.id));
  const mods = s.weapon.mods.map(n => MODS.find(m => m.n === n)).filter(Boolean);
  let atk = 0, dmg = 0, range = w.range, ammo = 0, crit = 20, repo = 0, barrel = 0;
  const cond = [];
  for (const x of [...atts, ...mods]) {
    const f = x.fx; if (!f) continue;
    atk += f.atk || 0; dmg += f.dmg || 0; ammo += f.ammo || 0; repo += f.repo || 0;
    if (f.range) { if (x.n === 'Modified Barrel') barrel = 1; else range += f.range; }
    if (f.cond) cond.push(f.cond + ' (' + x.n + ')');
    if (f.add && !traits.includes(f.add)) traits.push(f.add);
    if (f.remove) traits = traits.filter(t => t !== f.remove);
    if (f.swap) traits = traits.map(t => t === f.swap[0] ? f.swap[1] : t);
    if (f.crit) crit = Math.min(crit, f.crit);
  }
  range += barrel;
  traits = traits.map(t => t.startsWith('Ammo') ? `Ammo (${+t.match(/\d+/)[0] + ammo})` : t);
  if (traits.includes('Precise')) atk += 2;
  if (traits.includes('One-Hand') && s.sidearm === 'ไม่มี') cond.push('+2 ถ้ามืออีกข้างว่าง (One-Hand)');
  if (traits.includes('Spread')) cond.push('+2 ที่ Range 0 (Spread)');
  const melee = !!w.melee;
  const ct = melee ? c.ctM : c.ctR;
  const m = w.dmg.match(/^(\d+d\d+)([+-]\d+)?$/);
  const flat = (m[2] ? +m[2] : 0) + dmg;
  const gpUsed = sum(mods.map(x => x.gp));
  return {
    w, traits, atts, mods, ct, atk: ct + atk, cond, dice: m[1], flat, dmgStr: m[1] + (flat ? sign(flat).replace('−', '-') : ''),
    range, crit, melee, repo, gp: w.gp, gpUsed,
    hasSpec: mods.some(x => x.n === 'Specialized Ammunition'), hasFeed: mods.some(x => x.n === 'Feed Switch'),
    thrown: melee ? (mods.some(x => x.n === 'Balanced') ? `${m[1]}${flat ? sign(flat).replace('−', '-') : ''} (Balanced), ระยะตามขนาด` : w.thrown) : '',
  };
}
function modAllowed(mod, w) {
  if (!w) return false;
  const tr = w.traits.join(' ');
  return mod.w.includes(w.id) || (mod.w.includes('burst') && /Burst|Auto/.test(tr)) || (mod.w.includes('ammo') && /Ammo/.test(tr));
}

// ===================== icons =====================
const hex = (fill, glyph) => `<svg class="hex" viewBox="0 0 60 60" aria-hidden="true"><polygon points="30,3 54,16.5 54,43.5 30,57 6,43.5 6,16.5" fill="${fill}" stroke="#fff" stroke-width="3"/><polygon points="30,9 49,19.5 49,40.5 30,51 11,40.5 11,19.5" fill="none" stroke="#ffffff66" stroke-width="1.5"/>${GLYPH[glyph]}</svg>`;
const GLYPH = {
  ex: '<path d="M30 15l4.2 9.6 10.4.9-7.9 6.9 2.4 10.2L30 37.2l-9.1 5.4 2.4-10.2-7.9-6.9 10.4-.9z" fill="#fff"/>',
  cls: '<path d="M30 16l12 5v8c0 8-5.5 13-12 15-6.5-2-12-7-12-15v-8z" fill="#fff"/>',
  sub: '<path d="M30 15l13 15-13 15-13-15z" fill="#fff"/><path d="M30 22l6 8-6 8-6-8z" fill="#00000033"/>',
  veh: '<circle cx="30" cy="30" r="11" fill="none" stroke="#fff" stroke-width="4"/><circle cx="30" cy="30" r="3.5" fill="#fff"/><path d="M30 19v7M30 34v7M19 30h7M34 30h7" stroke="#fff" stroke-width="3"/>',
  lock: '<rect x="20" y="28" width="20" height="15" rx="2" fill="#fff"/><path d="M24 28v-5a6 6 0 0112 0v5" fill="none" stroke="#fff" stroke-width="3.5"/>',
};
const silhouette = '<svg viewBox="0 0 200 260" aria-hidden="true"><ellipse cx="100" cy="34" rx="46" ry="12" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="100" cy="82" r="38" fill="currentColor"/><path d="M30 260c0-70 30-110 70-110s70 40 70 110z" fill="currentColor"/></svg>';

// รูปที่จัดด้วยนิ้ว: x,y คือจุดยึดเป็นเปอร์เซ็นต์ z คืออัตราซูม ใช้สูตรเดียวกันทุกกรอบ
const FRAME = {
  me: { get: () => [S.portrait, S.px, S.py, S.pz], set: (x, y, z) => { S.px = x; S.py = y; S.pz = z; }, src: v => { S.portrait = v; }, def: [50, 25, 1], cls: 'portrait', box: '.art, .p-me .shot', ratio: 0.8, title: 'จัดรูปตัวละคร', max: 1000 },
  gun: { get: () => [S.weapon.img, S.weapon.ix, S.weapon.iy, S.weapon.iz], set: (x, y, z) => { S.weapon.ix = x; S.weapon.iy = y; S.weapon.iz = z; }, src: v => { S.weapon.img = v; }, def: [50, 50, 1], cls: 'gunpic', box: '.gunbox', ratio: 2.6, title: 'จัดรูปอาวุธ', max: 800 },
};
FRAME.face = { get: () => { const x = contact(ui.mt); return [x.img, x.x, x.y, x.z]; }, set: (x, y, z) => { Object.assign(contact(ui.mt), { x, y, z }); }, src: v => { contact(ui.mt).img = v; }, def: [50, 20, 1], cls: 'facepic', box: '.none', ratio: 1, title: 'จัดรูปโปรไฟล์', max: 320 };
const imgStyle = (x, y, z) => `object-position:${+x}% ${+y}%;transform-origin:${+x}% ${+y}%;transform:scale(${+z || 1})`;
const charImg = () => `<img class="portrait" src="${esc(S.portrait)}" alt="ภาพตัวละคร ${esc(S.name)}" style="${imgStyle(S.px, S.py, S.pz)}">`;
const weaponImg = () => `<span class="gunbox"><img class="gunpic" src="${esc(S.weapon.img)}" alt="ภาพอาวุธ ${esc(S.weapon.name)}" style="${imgStyle(S.weapon.ix, S.weapon.iy, S.weapon.iz)}"></span>`;

// ===================== modal =====================
function openModal(title, html, onMount) {
  $('#mtitle').textContent = title;
  $('#mbody').innerHTML = html;
  $('#modal').hidden = false;
  onMount?.($('#mbody'));
  $('#modal .x').focus();
}
let onClose = null;
function closeModal() { $('#modal').hidden = true; const f = onClose; onClose = null; f?.(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#modal').hidden) closeModal(); else if (ui.phone) { ui.phone = false; render(); }
});
addEventListener('click', e => { if (e.target.classList.contains('phonewrap')) { ui.phone = false; render(); } });

// ===================== top bar =====================
function renderTop() {
  $('#pick').innerHTML = store.order.map(id => {
    const c = store.chars[id];
    return `<option value="${esc(id)}"${id === store.cur && S !== Camp.guest ? ' selected' : ''}>${esc(c.name || 'ตัวละครไม่มีชื่อ')}${c.cls ? ' · ' + esc(c.cls) : ''}</option>`;
  }).join('');
  if (S === Camp.guest) $('#pick').insertAdjacentHTML('afterbegin', `<option value="" selected>${esc(S.name || 'ตัวละครของผู้เล่น')} (campaign)</option>`);
  const gb = Camp.bar(); $('#gbar').hidden = !gb; $('#gbar').innerHTML = gb;
  for (const b of document.querySelectorAll('.mode button')) b.setAttribute('aria-selected', b.dataset.view === ui.view);
  $('#sheet').hidden = ui.view !== 'sheet';
  $('#build').hidden = ui.view !== 'build';
  $('#camp').hidden = ui.view !== 'camp';
}
function render() {
  const old = $('.appb'), keep = old && { app: old.dataset.appName, y: old.scrollTop };
  renderTop();
  if (ui.view === 'camp') { $('#camp').innerHTML = Camp.view(); $('#sheet').innerHTML = ''; } else if (ui.view === 'sheet') renderSheet(); else renderBuild();
  const now = $('.appb');
  if (keep && now?.dataset.appName === keep.app) now.scrollTop = keep.y;
  if ($('#ckind') && !$('#cextra').innerHTML) $('#cextra').innerHTML = commendExtra($('#ckind').value);
  document.body.classList.toggle('phone-on', !!$('.phonewrap'));
}

// ===================== SHEET =====================
function renderSheet() {
  const c = calc(S);
  document.body.classList.toggle('adult', c.adult);
  if (c.adult) return renderDesk(c);
  const p = S.play;
  const hmax = c.haloMax;
  const hcur = p.halo == null ? hmax : Math.min(p.halo, hmax);
  const pct = hmax ? Math.max(0, hcur / hmax * 100) : 0;
  const wound = +p.wound || 0;
  const wpen = wound >= 2;
  const w = c.w;
  if (!['info', 'skills', 'grow'].includes(ui.tab)) ui.tab = 'info';
  const left = (+S.commendEarned || 0) - c.spent;
  const face = k => { const v = c.sk[k].v; return v >= 80 ? 'laugh' : v >= 60 ? 'smile' : v >= 40 ? 'meh' : 'sad'; };
  const mood = (k, icon) => `<button type="button" class="mood" data-roll="${k}" title="${k} ${c.sk[k].v}% แตะเพื่อทอย" aria-label="ทอย ${k} ${c.sk[k].v}%"><i>${icon}</i><img src="assets/ui/${face(k)}.png" alt=""><small>${c.sk[k].v}</small></button>`;
  const el = (list, cols) => `<b style="background:${cols[list[0]] || '#8a96a3'}">${esc(list.join('/'))}</b>`;
  const many = store.order.length > 1;
  const scene = `<div class="scene" aria-hidden="true">${c.school ? `<img src="assets/photo/k-${esc(c.school.id)}.jpg" alt="">` : ''}</div>`;
  const head = `<div class="ghead">
    <button type="button" class="gback" data-view="build" aria-label="แก้ไขตัวละคร" title="แก้ไขตัวละคร"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M27 16H7M15 7l-9 9 9 9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <h2>Student</h2><button type="button" class="ghelp" data-act="stats" aria-label="อธิบายค่าต่าง ๆ">?</button>
    <div class="gres">
      <span class="res1" title="Momentum"><img src="assets/ui/bolt.png" alt="Momentum"><b>${p.mom}/5</b><button type="button" data-momd="1" aria-label="เพิ่ม Momentum">+</button></span>
      <span class="res1" title="Credit"><img src="assets/ui/card.png" alt="Credit"><b>${fmt(S.credit)}</b><button type="button" data-app="bank" aria-label="เปิดแอปธนาคาร">+</button></span>
      <span class="res1" title="Commendation คงเหลือ"><img src="assets/ui/gem.png" alt="Commendation"><b>${left}</b><button type="button" data-tab="grow" aria-label="เปิดหน้า Level Up">+</button></span>
    </div>
    <button type="button" class="gic" data-app="home" aria-label="เปิดโทรศัพท์" title="โทรศัพท์">${PHONE_ICON}</button>
  </div>`;
  const stage = `<div class="stage">
    ${S.portrait ? `<div class="art">${charImg()}</div>` : `<button type="button" class="noart" data-act="portrait">${silhouette}<span>แตะเพื่อใส่รูปตัวละคร</span></button>`}
    ${many ? '<button type="button" class="garr l" data-nav="-1" aria-label="ตัวละครก่อนหน้า"><svg viewBox="0 0 24 40"><path d="M19 5L6 20l13 15"/></svg></button>' : ''}
    <div class="plate">
      <button type="button" class="pin" data-cap="capTag" title="แตะเพื่อแก้ข้อความ">${c.school ? `<img src="assets/${esc(c.school.id)}.png" alt="">` : ''}<span>${esc(S.capTag || c.school?.name || 'ยังไม่เลือกโรงเรียน')}</span>${ICO.pen}</button>
      <div class="nm">
        <div class="row1"><span class="heart" title="ชั้นปี ${+S.year}"><img src="assets/ui/heart.png" alt=""><b>${+S.year || 1}</b></span><h1>${esc(S.name || 'ตัวละครไม่มีชื่อ')}</h1>
          <span class="stars" aria-hidden="true">${'<img src="assets/ui/star.png" alt="">'.repeat(Math.max(1, Math.min(3, +S.year || 1)))}</span>${S.cls ? `<span class="cls">${esc(S.cls.toUpperCase())}</span>` : ''}</div>
        <div class="lvrow"><span title="Commendation ที่ใช้ไป">Lv.${c.spent}</span><div class="bar${pct <= 30 ? ' low' : ''}"><i style="width:${pct}%"></i><span>Halo ${hcur}/${hmax}</span></div></div>
      </div>
      <div class="tags">
        <div class="tg1"><span class="role"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 1v7M12 16v7M1 12h7M16 12h7"/></svg>${esc(S.sub || 'ยังไม่มี Subclass')}</span><span class="pos">${w ? (w.melee && !w.range ? 'MELEE' : 'RANGE ' + w.range) : 'RANGE —'}</span></div>
        <div class="tg2"><span title="Attack Type"><i>${ICO.sword}</i>${el(c.wEls, ELEMENTS)}</span><span title="Defense Type"><i>${ICO.shield}</i>${el([c.armorEl], DEF_ELEMENTS)}</span></div>
        <div class="tg3">${mood('Marksmanship', ICO.aim)}${mood('Self-Defense', ICO.fist)}${mood('Driving', ICO.wheel)}</div>
      </div>
    </div>
    <div class="gbtns">
      <button type="button" data-app="home" aria-label="โทรศัพท์" title="โทรศัพท์">${PHONE_ICON}</button>
      <button type="button" data-act="profile" aria-label="Student Profile" title="โปรไฟล์">${ICO.note}</button>
      <button type="button" data-act="portrait" aria-label="ใส่หรือจัดรูปตัวละคร" title="รูปตัวละคร">${ICO.pic}</button>
    </div>
  </div>`;

  let panel = '';
  if (ui.tab === 'info') {
    const stat = (l, v, s = '') => `<div><dt>${l}</dt><dd>${v}${s ? `<small>${s}</small>` : ''}</dd></div>`;
    const sk = (key, label, icon, name, lock) => `<button type="button" class="sk${lock ? ' lock' : ''}${key === 'ex' ? ' ex' : ''}" data-show="${key}"><span><small>${label}</small>${hex(lock ? '#4a4d52' : '#1f6c98', lock ? 'lock' : icon)}<em>${name}</em></span></button>`;
    const slot = (attr, icon, label, name) => name ? `<button type="button" class="slot" ${attr}><span><img src="assets/ui/${icon}.png" alt=""><small>${label}</small><em>${esc(name)}</em></span></button>` : `<button type="button" class="slot empty" ${attr}><span><b>EMPTY</b><small>${label}</small></span></button>`;
    const utils = S.utils.filter(Boolean);
    const veh = c.vehs[0];
    panel = `
    <section class="gc">
      <div class="gband"><b>Stats</b><button type="button" data-act="stats"><span>${ICO.mag}Details</span></button></div>
      <div class="srow"><dl class="gstat">${stat('Max Halo', hmax)}${stat('ATK', w ? sign(w.atk - (wpen ? 2 : 0)) : '—', wpen ? 'Wounded −2' : '')}${stat('DMG', w ? esc(w.dmgStr) : '—')}${stat('RANGE', w ? w.range : '—', w ? w.range * 30 + ' ft' : '')}${stat('DR โล่', c.dr)}${stat('Armor Pen.', c.ap ? sign(c.ap) : 0)}</dl>
        <button type="button" class="gt teal${c.canPower ? '' : ' lock'}" data-act="power"><span>Supernal<br>Power</span></button></div>
    </section>
    <section class="gc">
      <div class="skills">${sk('ex', 'EX Skill', 'ex', c.exOn ? esc(S.ex || 'เลือก EX') : `Lv.${c.spent}/${+S.exTh || EX_THRESHOLD}`, !c.exOn)}${sk('cls', 'Class Passive', 'cls', esc(c.cd?.passive?.name || '—'))}${sk('subp', 'Sub Passive', 'sub', esc(c.sub?.passive.name || '—'))}${sk('vt', 'Vehicle Talent', 'veh', esc(c.sub?.vt.name || '—'))}
        <button type="button" class="gt blue${left > 0 ? ' dot' : ''}" data-tab="grow"><span>Level <br>Up</span></button></div>
      <div class="techs">${S.techs.map(t => `<button type="button" class="chip${c.adv.has(t) ? ' adv' : ''}" data-tech="${esc(t)}">${esc(t)}${c.adv.has(t) ? ' <em>ขั้นสูง</em>' : ''}</button>`).join('')}${c.common.map(x => `<button type="button" class="chip" data-common="${esc(x.name)}">${esc(x.label || x.name)} <em>Lv.${+x.level || 1}</em></button>`).join('')}${!S.techs.length ? '<button type="button" class="chip" data-go="sub">เลือก Technique</button>' : ''}</div>
    </section>
    <section class="gc weap">
      <span class="wtype">${esc(w ? w.w.id : '—')}</span>
      <button type="button" class="wbig${w ? '' : ' lock'}" data-act="attack"><span>${gunArt(w)}<b>${esc(w ? (S.weapon.name || w.w.name) : 'แตะเพื่อเลือกอาวุธ')}</b>${w ? '<i>ทอยโจมตี</i>' : ''}</span></button>
      ${w ? `<button type="button" class="wpic" data-act="gunpic" aria-label="ใส่หรือจัดรูปอาวุธ" title="รูปอาวุธ">${ICO.pic}</button>` : ''}
      <button type="button" class="gt grey" data-go="weapon"><span>Weapon<br>Growth</span></button>
    </section>
    <section class="gc slots">${slot('data-show="armor"', 'shield', `Halo ${sign(c.armor.halo)}`, S.armor)}${slot('data-show="util"', 'bag', utils.length > 1 ? `Utility ×${utils.length}` : 'Utility', utils.join(', '))}${slot('data-show="util"', 'box', 'ของโรงเรียน', c.school?.item)}${slot('data-show="veh"', 'tank', c.vehs.length > 1 ? `ยานพาหนะ ×${c.vehs.length}` : 'ยานพาหนะ', veh ? (veh.name || veh.type || 'ยังไม่เลือก') : '')}
      <button type="button" class="gt grey wide1" data-go="gear"><span>Equipment</span></button></section>
    <section class="gc battle">
      <div class="gband"><b>Battle</b><button type="button" data-app="momo"><span>${PHONE_ICON}MomoTalk</span></button></div>
      <div class="hrow"><span class="hnum">Halo <b>${hcur}</b>/${hmax}</span><span class="hpctl"><button type="button" class="mini" data-hp="-5" aria-label="ลด Halo 5">−5</button><button type="button" class="mini" data-hp="-1" aria-label="ลด Halo 1">−</button><button type="button" class="mini" data-hp="1" aria-label="เพิ่ม Halo 1">+</button><button type="button" class="mini" data-act="hpset" aria-label="ตั้งค่า Halo">✎</button></span></div>
      <div class="wounds">${WOUNDS.map((x, i) => `<button type="button" class="wd${i && i <= wound ? ' on' : ''}${i === wound ? ' cur' : ''}" data-wound="${i}" title="${esc(x.e)}">${esc(x.n)}</button>`).join('')}</div>
      <p class="note">${esc(WOUNDS[wound].e)}</p>
      <label class="fld"><span>Conditions และบันทึกระหว่างรบ</span><input id="pCond" value="${esc(p.cond)}" placeholder="เช่น Suppression, Jammed"></label>
      <div class="navrow"><button type="button" class="btn sm" data-act="breather">Breather ฟื้น 1d6</button><button type="button" class="btn sm" data-act="rest">พักเต็ม (เริ่มใหม่)</button><button type="button" class="btn sm" data-act="mact">Momentum Actions</button></div>
    </section>`;
  } else panel = ui.tab === 'skills' ? skillsView(c) : growthView(c);

  const dot = { info: false, skills: Object.values(S.marks).some(Boolean), grow: left > 0 };
  $('#sheet').innerHTML = `<div class="stu">${scene}${head}<div class="gmain">${stage}<div class="side t-${ui.tab}">
    <div class="stabs" role="tablist">${[['info', 'Basic Info'], ['skills', 'Skills'], ['grow', 'Level Up']].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${ui.tab === k}"${dot[k] ? ' class="dot"' : ''}>${l}</button>`).join('')}</div>
    <div class="gpanel">${panel}</div></div></div>
    ${many ? '<button type="button" class="garr r" data-nav="1" aria-label="ตัวละครถัดไป"><svg viewBox="0 0 24 40"><path d="M5 5l13 15L5 35"/></svg></button>' : ''}</div>
    ${ui.phone ? `<div class="phonewrap">${phoneView(c)}<button type="button" class="pclose" data-act="phoneoff">ปิดโทรศัพท์</button></div>` : ''}`;
}
function statsModal() {
  const c = calc(S), w = c.w;
  const r = (l, v, t) => `<tr><td><b>${l}</b></td><td class="n">${v}</td><td class="note">${t}</td></tr>`;
  openModal('Stats', `<table>${r('Max Halo', c.haloMax, 'ความทนทานรวมเกราะ')}${r('ATK', w ? sign(w.atk) : '—', 'บวกกับ d20 ตอนโจมตี')}${r('DMG', w ? esc(w.dmgStr) : '—', S.cls === 'Enforcer' ? 'Scratch ได้ +2' : 'ดาเมจต่อหนึ่ง Hit')}${r('RANGE', w ? w.range : '—', w ? `${w.range * 30} ft` : '')}${r('DR โล่', c.dr, 'หักจากดาเมจที่ได้รับ')}${r('Armor Pen.', c.ap ? sign(c.ap) : 0, 'ลด DR ของเป้าหมาย')}${r('Guard', 0, 'Fumble เมื่อทอยได้ 1')}${r('Combat Training', sign(c.ctR), `ยิง ${sign(c.ctR)} ประชิด ${sign(c.ctM)}`)}${r('Momentum', `${S.play.mom}/5`, 'ใช้กับ Momentum Actions')}${r('Commendation', (+S.commendEarned || 0) - c.spent, `ใช้ไปแล้ว ${c.spent} (นับเป็น Lv.)`)}</table>${w?.cond.length ? `<p class="note">โบนัสมีเงื่อนไข: ${esc(w.cond.join(' · '))}</p>` : ''}<p class="note">หน้ายิ้มใต้ชื่อคือ Marksmanship, Self-Defense และ Driving แตะเพื่อทอยได้</p>`);
}
function powerModal() {
  const c = calc(S);
  openModal('Supernal Power', c.canPower ? powerView(S.power, c) + (c.power2 ? powerView(S.power2, c) : '') + '<button type="button" class="btn" data-go="final">แก้ไขพลัง</button>' : '<p>ยังล็อกอยู่ ต้องมี Supernal หรือ Lore เกิน 60% ก่อนจึงเสนอพลังได้</p>');
}

// ===================== PHONE =====================
const ico = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO = {
  pen: ico('<path d="M4 20l1-5L16 4l4 4L9 19z"/>'),
  sword: ico('<path d="M20 4l-1 5-9 9-4-4 9-9zM4 14l6 6M7 17l-4 4"/>'), shield: ico('<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>'),
  aim: ico('<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>'), fist: ico('<path d="M5 11V8a2 2 0 014 0V6a2 2 0 014 0v1a2 2 0 014 0v2a2 2 0 013 2v3c0 4-3 7-7 7s-8-3-8-7zM9 8v4M13 7v5M17 9v3"/>'),
  wheel: ico('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 10.5l6 .8M20.5 10.5l-6 .8M12 14.5V21"/>'), mag: ico('<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>'),
  note: ico('<path d="M5 5h14v16H5zM8 2v5M12 2v5M16 2v5M8 11h8M8 14.5h8M8 18h5"/>'), pic: ico('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-4 3 2 4-5 5 6"/>'), move: ico('<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>'),
};
const PHONE_ICON = ico('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10.5 18.5h3"/>');
const CARD_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-10 24 24)"><rect x="4" y="11" width="40" height="27" rx="4" fill="#ffd23f" stroke="#a86f00" stroke-width="2"/><path d="M5 17h38v6H5z" fill="#b8860b"/><rect x="9" y="28" width="9" height="6" rx="1.5" fill="#fff3bd"/><path d="M29 31h10" stroke="#a86f00" stroke-width="2.5"/></g></svg>';
const APPS = { momo: 'MomoTalk', status: 'สถานะ', skills: 'Skills', bag: 'กระเป๋า', grow: 'การเติบโต', bank: 'ธนาคาร', shop: 'ร้านค้า', train: 'Training', moves: 'ท่าและพลัง', profile: 'โปรไฟล์', notes: 'โน้ต', edit: 'แก้ตัวละคร' };
const DOCK = ['momo', 'skills', 'bag', 'grow'];
const clock = () => new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

function phoneView(c) {
  const app = APPS[ui.app] ? ui.app : 'home';
  const bar = `<div class="sb"><span>${clock()}</span><span class="spk"></span><span class="bat"></span></div>`;
  const hb = '<button type="button" class="hbar" data-app="home" aria-label="กลับหน้าโฮม"><i></i></button>';
  if (app === 'home') return `<section class="phone" aria-label="โทรศัพท์"><div class="scr hs">${bar}${phoneHome(c)}</div></section>`;
  const body = { momo: momoApp, status: statusApp, skills: skillsView, bag: invCard, grow: commendCards, bank: bankCard, shop: shopCard, train: trainCard, moves: movesApp, profile: profileApp, notes: notesApp }[app](c);
  return `<section class="phone up" aria-label="โทรศัพท์: ${APPS[app]}"><div class="scr a-${app}">${bar}
    ${app === 'momo' ? body : `<header><button type="button" class="pback" data-app="home" aria-label="กลับหน้าโฮม">${ico('<path d="M15 4l-8 8 8 8"/>')}</button><b>${APPS[app]}</b>${app === 'shop' ? `<span class="hcr">${fmt(S.credit)} Credit</span>` : ''}</header>
    <div class="appb" data-app-name="${app}">${body}</div>`}${hb}</div></section>`;
}
function phoneHome(c) {
  const p = S.play, cur = p.halo == null ? c.haloMax : Math.min(p.halo, c.haloMax);
  const left = (+S.commendEarned || 0) - c.spent;
  const badge = { grow: left > 0 ? left : 0, train: Object.values(S.marks).filter(Boolean).length, bank: c.start && !S.ledger.some(x => x.id === 'start') ? 1 : 0 };
  const icon = k => `<button type="button" class="app" ${k === 'edit' ? 'data-view="build"' : `data-app="${k}"`}><i>${k === 'bank' ? CARD_ICON : `<img src="assets/ui/${k === 'status' ? 'bolt' : k}.png" alt="">`}${badge[k] ? `<b class="bdgn">${badge[k]}</b>` : ''}</i><span>${APPS[k]}</span></button>`;
  const wall = c.school?.id || c.aff?.id;
  return `<div class="home">${wall ? `<img class="wall" src="assets/photo/k-${wall}.jpg" alt="">` : ''}
    <div class="clock"><b>${clock()}</b><span>${new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
    <button type="button" class="widget" data-app="status"><span><small>${c.adult ? 'Body' : 'Halo'}</small><b>${cur}/${c.haloMax}</b></span><span><small>Momentum</small><b>${p.mom}/5</b></span><span><small>Credit</small><b>${fmt(S.credit)}</b></span></button>
    <div class="apps">${Object.keys(APPS).filter(k => !DOCK.includes(k)).map(icon).join('')}</div><div class="dock">${DOCK.map(icon).join('')}</div></div>`;
}
// MomoTalk เป็นสมุดแชตในเครื่องนี้ ผู้เล่นพิมพ์แทนทั้งสองฝั่ง ไม่ได้ส่งข้อความออกไปไหน
const PEACH = '<svg class="peach" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2c4 2.5 8 5.5 8 10a6 6 0 01-5 6c2 .3 4 1 5 2.5H4c1-1.5 3-2.2 5-2.5a6 6 0 01-5-6c0-4.5 4-7.5 8-10z"/></svg>';
const contact = id => S.contacts.find(x => x.id === id);
const teamOf = c => { const id = c.school?.id || c.aff?.id; return { id: 'team', n: 'กลุ่มทีม', st: 'แชตรวมของทีม', sch: id || (S.affil === 'schale' ? 'schale' : ''), msgs: S.teamLog, team: true }; };
const face = x => x.team ? `<i class="av tm">${x.sch ? `<img src="assets/${x.sch}.png" alt="">` : 'ทีม'}</i>` : `<i class="av">${x.img ? `<img class="facepic" src="${esc(x.img)}" alt="" style="${imgStyle(x.x, x.y, x.z)}">` : esc([...(x.n || '?')][0])}</i>`;
function momoApp(c) {
  const all = [teamOf(c), ...S.contacts], who = all.find(x => x.id === ui.mt);
  const head = `<header class="mh"><button type="button" class="pback" ${who ? 'data-mt=""' : 'data-app="home"'} aria-label="${who ? 'กลับรายชื่อ' : 'กลับหน้าโฮม'}">${ico('<path d="M15 4l-8 8 8 8"/>')}</button>${PEACH}<b>MomoTalk</b></header>`;
  if (who) return head + momoChat(c, who);
  const chats = ui.mtab === 'chats', last = x => x.msgs[x.msgs.length - 1];
  const list = chats ? all.filter(x => x.msgs.length).sort((a, b) => (last(b).t || 0) - (last(a).t || 0)) : all;
  const tab = (k, l, svg) => `<button type="button" data-mtab="${k}" aria-pressed="${ui.mtab === k}" aria-label="${l}" title="${l}">${svg}</button>`;
  return `${head}<div class="mbox2"><nav class="mside">${tab('people', 'รายชื่อ', '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="5"/><path d="M3 22c0-6 4-8 9-8s9 2 9 8z"/></svg>')}${tab('chats', 'แชต', '<svg viewBox="0 0 24 24"><path d="M3 4h18v13h-9l-4 4v-4H3z"/></svg>')}</nav>
    <div class="appb mlist" data-app-name="momo-${ui.mtab}"><button type="button" class="madd live" data-cp="momo">แชตสดกับเพื่อนใน campaign</button>${chats ? '' : `<button type="button" class="madd" data-act="cnew">${ico('<path d="M12 5v14M5 12h14"/>')}เพิ่มรายชื่อ</button>`}
      ${list.map(x => `<button type="button" class="mrow" data-mt="${esc(x.id)}">${face(x)}<span><b>${esc(x.n)}</b><small>${esc(chats ? last(x).x : x.st || '')}</small></span>${x.sch ? `<img class="msch" src="assets/${esc(x.sch)}.png" alt="">` : ''}</button>`).join('') || '<p class="note mnone">ยังไม่มีแชต เลือกคนจากรายชื่อเพื่อเริ่มคุย</p>'}</div></div>`;
}
function momoChat(c, who) {
  const at = t => t ? new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
  const them = (html, t, name = who.n) => `<div class="msg">${face(who)}<div><small>${esc(name)} <time>${at(t)}</time></small>${html}</div></div>`;
  const log = who.msgs.map((m, i) => m.me ? `<div class="msg me"><time>${at(m.t)}</time><button type="button" class="bub" data-mdel="${i}" title="แตะเพื่อลบ">${esc(m.x)}</button></div>` : them(`<button type="button" class="bub" data-mdel="${i}" title="แตะเพื่อลบ">${esc(m.x)}</button>`, m.t)).join('');
  return `<div class="mwho"><span><b>${esc(who.n)}</b><small>${esc(who.st || '')}</small></span>${who.team ? '' : `<button type="button" data-act="cedit" aria-label="แก้รายชื่อนี้">${ICO.pen}แก้ไข</button>`}</div>
    <div class="appb chat" data-app-name="chat-${esc(who.id)}">${log || '<p class="note mnone">ยังไม่มีข้อความ</p>'}</div>
    <form class="type" id="mform"><button type="button" class="mas" data-act="mas" aria-pressed="${ui.mas}" title="สลับว่าใครเป็นคนพูด">${ui.mas ? esc(who.n) : 'ฉัน'}</button><input id="mtext" maxlength="600" autocomplete="off" aria-label="ข้อความ" placeholder="${ui.mas ? 'พิมพ์แทน ' + esc(who.n) : 'พิมพ์ข้อความ'}"><button class="msend" aria-label="ส่ง">${ico('<path d="M12 20V5M5 11l7-7 7 7"/>')}</button></form>`;
}
// Momentum, Halo, Condition และปุ่มฟื้นตัว อยู่ในแอปนี้ที่เดียว MomoTalk มีแต่แชต
function statusApp(c) {
  const p = S.play, max = c.haloMax, cur = p.halo == null ? max : Math.min(p.halo, max), l = c.adult ? 'Body' : 'Halo';
  const step = (n, t) => `<button type="button" data-hp="${n}" aria-label="${n < 0 ? 'ลด' : 'เพิ่ม'} ${l} ${Math.abs(n)}">${t}</button>`;
  return `<section class="stc"><h3>${l}<b>${cur}<small>/${max}</small></b></h3><div class="stbar"><i style="width:${max ? cur / max * 100 : 0}%"></i></div><div class="stbtn">${step(-5, '−5')}${step(-1, '−1')}${step(1, '+1')}${step(5, '+5')}</div></section>
    <section class="stc"><h3>Momentum<b>${p.mom}<small>/5</small></b></h3><div class="pips">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="pip${p.mom >= i ? ' on' : ''}" data-mom="${i}" aria-label="Momentum ${i}"></button>`).join('')}</div><button type="button" class="stact" data-act="mact">Momentum Actions</button></section>
    <section class="stc"><h3><label for="stCond">Condition</label></h3><input id="stCond" value="${esc(p.cond)}" placeholder="เช่น Suppression, Jammed"></section>
    <section class="stc"><h3>ฟื้นตัว</h3>${c.adult ? `<button type="button" class="stact" data-act="firstaid">${c.robot ? 'ใช้ Duct Tape 1d6' : 'ใช้ First Aid Kit 1d6+2'}</button>` : '<button type="button" class="stact" data-act="breather">Breather ฟื้น 1d6</button>'}<button type="button" class="stact" data-act="rest">พักเต็ม ${l} เต็ม</button></section>`;
}
function contactModal(x) {
  const isNew = !x; x = x || { id: uid(), n: '', st: '', sch: '', img: '', x: 50, y: 20, z: 1, msgs: [] };
  openModal(isNew ? 'เพิ่มรายชื่อ' : 'แก้รายชื่อ', `<label class="fld"><span>ชื่อ</span><input id="cnN" maxlength="40" value="${esc(x.n)}" placeholder="เช่น เพื่อนในทีม หรือ NPC"></label>
    <label class="fld"><span>ข้อความสถานะ</span><input id="cnS" maxlength="80" value="${esc(x.st)}"></label>
    <label class="fld"><span>โรงเรียน</span><select id="cnC"><option value="">ไม่มี</option>${SCHOOLS.map(k => `<option value="${k.id}"${k.id === x.sch ? ' selected' : ''}>${esc(k.name)}</option>`).join('')}<option value="schale"${x.sch === 'schale' ? ' selected' : ''}>Schale</option></select></label>
    <div class="navrow" style="border:0;padding:0"><span><button type="button" class="btn sm" id="cnP">${x.img ? 'จัดหรือเปลี่ยนรูป' : 'ใส่รูปโปรไฟล์'}</button>${isNew ? '' : ' <button type="button" class="btn sm danger" id="cnD">ลบรายชื่อ</button>'}</span><button type="button" class="btn pri sm" id="cnOk">บันทึก</button></div>`, () => {
    const keep = () => { x.n = $('#cnN').value.trim() || 'ไม่มีชื่อ'; x.st = $('#cnS').value.trim(); x.sch = $('#cnC').value; if (isNew && !contact(x.id)) S.contacts.push(x); ui.mt = x.id; };
    $('#cnOk').onclick = () => { keep(); closeModal(); changed(); };
    $('#cnP').onclick = () => { keep(); changed(); FRAME.face.get()[0] ? frameModal('face') : pickImage('face'); };
    if (!isNew) $('#cnD').onclick = () => openModal('ลบรายชื่อนี้หรือไม่', `<p>${esc(x.n)} และข้อความ ${x.msgs.length} ข้อความจะถูกลบ</p><button type="button" class="btn danger" id="cnDD">ลบ</button>`, () => { $('#cnDD').onclick = () => { S.contacts = S.contacts.filter(y => y !== x); ui.mt = ''; closeModal(); changed(); }; });
    if (isNew) setTimeout(() => $('#cnN').focus());
  });
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'mform') return;
  e.preventDefault();
  const x = $('#mtext').value.trim(); if (!x) return;
  (ui.mt === 'team' ? S.teamLog : contact(ui.mt).msgs).push({ me: !ui.mas, x, t: Date.now() });
  changed(); chatEnd(); $('#mtext').focus({ preventScroll: true });
});
const chatEnd = () => { const b = $('.appb.chat'); if (b) b.scrollTop = b.scrollHeight; };
function movesApp(c) {
  const r = (attr, l, n) => `<button type="button" class="mv" ${attr}><small>${l}</small><b>${esc(n)}</b></button>`;
  return `<div class="mvs">${r('data-show="ex"', 'EX Skill', c.exOn ? S.ex || 'เลือก EX' : `ล็อก ${c.spent}/${+S.exTh || EX_THRESHOLD}`)}${r('data-show="cls"', 'Class Passive', c.cd?.passive?.name || '—')}${r('data-show="subp"', 'Subclass Passive', c.sub?.passive.name || '—')}${r('data-show="vt"', 'Vehicle Talent', c.sub?.vt.name || '—')}${S.techs.map(t => r(`data-tech="${esc(t)}"`, 'Technique' + (c.adv.has(t) ? ' ขั้นสูง' : ''), t)).join('')}${c.common.map(x => r(`data-common="${esc(x.name)}"`, `Common Lv.${+x.level || 1}`, x.label || x.name)).join('')}${S.edges.map(n => r('data-go="edge"', 'Adult Edge', n)).join('')}${r('data-act="power"', 'Supernal Power', c.canPower ? S.power.name || 'ยังไม่ตั้งชื่อ' : 'ล็อก')}</div>`;
}
const notesApp = () => `<div class="pad">${area('notes', 'บันทึกของตัวละคร', S.notes, 'เบาะแส ชื่อคน นัดหมาย')}</div>`;
const profileApp = c => `<div class="pad prof">${profileHTML(c)}</div>`;

function skillsView(c) {
  return `<p class="note" style="margin:0">แตะชื่อ Skill เพื่อทอย d100 แตะชื่อ Subject เพื่อทอย Subject Test ช่องติ๊กคือเครื่องหมาย Training (ล้มเหลวในฉากสำคัญ)${c.hurt ? ` · ตอนนี้ ${c.wounds[c.wAt].n}: ทุก Test −10%` : ''}</p>
    <div class="subjgrid">${SUBJECTS.map(sb => `<div class="card subj">
      <h3><button type="button" class="linkbtn" style="color:inherit;text-decoration:none;padding:0;font:inherit;min-height:36px" data-subj="${sb.id}">${sb.name}</button><b>${c.subj[sb.id]}</b></h3>
      ${sb.skills.map(k => { const sp = c.specOf(k); return `<div class="skr"><input type="checkbox" data-mark="${k}" aria-label="Training ${k}"${S.marks[k] ? ' checked' : ''}>
        <button type="button" class="roll" data-roll="${k}">${k}${sp.length ? `<span class="sp">[${esc(sp.map(x => x.name).join('] ['))}]</span>` : ''}</button><span class="v">${c.sk[k].v}%</span></div>`; }).join('')}
    </div>`).join('')}</div>
    ${c.canPower ? `<div class="card"><div class="band">Supernal Power</div>${powerView(S.power, c)}${c.power2 ? powerView(S.power2, c) : ''}</div>` : ''}`;
}
function powerView(pw, c) {
  if (!pw.name && !pw.what) return '<p class="note">มีสิทธิ์เสนอพลัง (Supernal หรือ Lore เกิน 60%) กรอกได้ในขั้นที่ 12</p>';
  const sv = c.subj[pw.subject] || 1;
  return `<p><b>${esc(pw.name || 'พลังไม่มีชื่อ')}</b> ${esc(pw.what)}</p>
  ${pw.cost ? `<p class="note">ราคา: ${esc(pw.cost)}</p>` : ''}
  <div class="pbox">${[['Minor', 6, pw.minor], ['Major', 4, pw.major], ['Grand', 2, pw.grand]].map(([n, m, t]) => `<div class="card"><b>${n} ${sv * m}%</b><p class="note">${esc(t || '')}</p></div>`).join('')}</div>`;
}

function commendCards(c) {
  const left = (+S.commendEarned || 0) - c.spent;
  const kinds = COMMEND_KINDS.map(k => c.adult && k.k === 'hard' ? { ...k, n: 'Body Hardening (+3)' } : k).concat(c.adult ? [{ k: 'edge', n: 'Adult Edge ใหม่', cost: 2 }] : []).map(k => `<option value="${k.k}">${esc(k.n)}${typeof k.cost === 'number' ? ' (' + k.cost + ')' : ''}</option>`).join('');
  return `<div class="card"><div class="band">Commendation</div>
    <div class="sumbox">
      <div><small>ได้รับทั้งหมด</small><span class="stepper"><button type="button" data-ce="-1" aria-label="ลด">−</button><output>${+S.commendEarned || 0}</output><button type="button" data-ce="1" aria-label="เพิ่ม">+</button></span></div>
      <div><small>ใช้ไป (Lv.)</small><b>${c.spent}</b></div>
      <div><small>คงเหลือ</small><b style="color:${left < 0 ? 'var(--red)' : 'inherit'}">${left}</b></div>
      <div><small>EX ปลดล็อกที่ <span class="prop" title="${esc(PROPOSALS[0][1])}">ข้อเสนอ</span></small><span class="stepper"><button type="button" data-exth="-1" aria-label="ลด">−</button><output>${+S.exTh || EX_THRESHOLD}</output><button type="button" data-exth="1" aria-label="เพิ่ม">+</button></span></div>
    </div>
    ${left < 0 ? '<p class="warn">ใช้ Commendation เกินที่ได้รับ</p>' : ''}
  </div>
  <div class="card"><div class="band">ซื้อการพัฒนา</div>
    <div class="addrow">
      <label class="fld"><span>ซื้ออะไร</span><select id="ckind">${kinds}</select></label>
      <div id="cextra" class="addrow" style="flex:2 1 260px"></div>
      <button type="button" class="btn pri" data-act="cadd">ซื้อ</button>
    </div>
    <div class="log" style="margin-top:10px">${S.commends.map((x, i) => `<div class="it"><span>${esc(commendLabel(x))}</span><b>${x._cost}</b><button type="button" class="mini" data-cdel="${i}" aria-label="ลบรายการ">×</button></div>`).join('') || '<p class="note">ยังไม่มีรายการ</p>'}</div>
  </div>`;
}
function trainCard(c) {
  return `<div class="card"><div class="band">Training และ Exam</div>
    <p class="note" style="margin:0 0 6px">ใส่แต้มที่ได้จาก Training (+1 หรือ +1d6) และ Exam ระบบรวมเข้ากับ Skill และคุมเพดาน 90%</p>
    <div class="subjgrid">${ALL_SKILLS.filter(k => S.marks[k] || +S.train[k]).concat(ALL_SKILLS.filter(k => !(S.marks[k] || +S.train[k]))).slice(0, 20).map(k => `<label class="skr" style="grid-template-columns:minmax(0,1fr) 84px"><span>${k}${S.marks[k] ? ' ●' : ''} <span class="note">${c.sk[k].v}%</span></span><input type="number" min="0" max="90" inputmode="numeric" data-train="${k}" value="${+S.train[k] || 0}" style="width:84px;min-height:40px;border:1px solid var(--line);border-radius:6px;padding:4px 8px"></label>`).join('')}</div>
    <div class="navrow" style="border:0"><button type="button" class="btn sm" data-act="clearmarks">ล้างเครื่องหมาย Training ทั้งหมด</button></div>
  </div>`;
}
const growthView = c => commendCards(c) + trainCard(c);
const fmt = n => (+n || 0).toLocaleString();
function bankCard(c) {
  const bal = +S.credit || 0;
  return `<div class="card"><div class="band">Credit</div>
    <div class="credit"><svg viewBox="0 0 24 16" aria-hidden="true"><rect x="1" y="1" width="22" height="14" rx="2" fill="#ffd23f" stroke="#b8860b"/><rect x="1" y="4" width="22" height="3" fill="#b8860b"/></svg><b>${fmt(bal)}</b><span>Credit</span></div>
    <p class="note" style="margin:0 0 8px">ค่าใกล้เคียงเงินเยน (กาแฟกระป๋อง 150, ราเม็ง 900, งานพิเศษปกติได้ 10,000–30,000)</p>
    <div class="navrow" style="border:0;padding:0 0 10px;justify-content:flex-start">${c.start && !S.ledger.some(x => x.id === 'start') ? `<button type="button" class="btn sm" data-act="startcr">รับเงินเริ่มต้น ${fmt(c.start)}</button>` : ''}${c.income ? `<button type="button" class="btn sm" data-act="income">รับรายได้ Episode ${fmt(c.income)}</button>` : ''}</div>
    <div class="addrow">
      <label class="fld" style="flex:0 1 150px"><span>จำนวน</span><input id="crAmt" type="number" min="0" step="100" inputmode="numeric" placeholder="0"></label>
      <label class="fld"><span>รายการ</span><input id="crNote" placeholder="เช่น ค่าจ้างงานพิเศษ, ค่าพาร์เฟ่ต์"></label>
      <button type="button" class="btn pri" data-cr="1">รับเงิน</button><button type="button" class="btn" data-cr="-1">จ่ายเงิน</button>
    </div>
    ${S.ledger.length ? `<details class="log" style="margin-top:10px"${S.ledger.length < 6 ? ' open' : ''}><summary>ประวัติเงิน (${S.ledger.length} รายการ)</summary>${S.ledger.slice().reverse().slice(0, 40).map(x => `<div class="it"><span>${esc(x.note || (x.amt > 0 ? 'รับเงิน' : 'จ่ายเงิน'))}<br><span class="note">${esc(x.when || '')}</span></span><b style="color:${x.amt < 0 ? 'var(--red)' : 'var(--ok)'}">${x.amt > 0 ? '+' : '−'}${fmt(Math.abs(x.amt))}</b><button type="button" class="mini" data-lundo="${esc(x.id)}" aria-label="ยกเลิกรายการนี้" title="ยกเลิกรายการนี้ (คืนยอดเงิน)">×</button></div>`).join('')}</details>` : ''}
  </div>`;
}
function invCard() {
  const inv = S.inv || [];
  return `<div class="card"><div class="band">กระเป๋า</div>
    <p class="note" style="margin:0 0 8px">ของที่พกหรือเก็บไว้นอกช่อง Utility ของสำรองใช้เติมช่อง Utility ได้ระหว่าง Episode ช่อง Utility ที่เลือกไว้ไม่ต้องใส่ซ้ำที่นี่</p>
    <div class="log">${inv.map((x, i) => `<div class="it inv"><span class="stepper"><button type="button" data-iq="${i}" data-d="-1" aria-label="ลดจำนวน">−</button><output>${+x.q || 0}</output><button type="button" data-iq="${i}" data-d="1" aria-label="เพิ่มจำนวน">+</button></span>
      <span><input class="iname" data-inv="${i}" data-k="n" id="inv_n${i}" value="${esc(x.n)}" aria-label="ชื่อของ"><input class="inote" data-inv="${i}" data-k="note" id="inv_t${i}" value="${esc(x.note || '')}" placeholder="หมายเหตุ" aria-label="หมายเหตุ"></span>
      <button type="button" class="mini" data-idel="${i}" aria-label="ทิ้ง">×</button></div>`).join('') || '<p class="note">กระเป๋าว่าง</p>'}</div>
    <div class="addrow" style="margin-top:10px">
      <label class="fld"><span>ของใหม่</span><input id="invN" placeholder="เช่น กุญแจห้องชมรม, แผนที่เขต"></label>
      <label class="fld" style="flex:0 1 90px"><span>จำนวน</span><input id="invQ" type="number" min="1" value="1" inputmode="numeric"></label>
      <button type="button" class="btn" data-act="invadd">ใส่กระเป๋า</button>
    </div>
  </div>`;
}
function shopCard() {
  const bal = +S.credit || 0;
  return `<div class="card"><div class="band">ร้านค้า</div>
    <p class="note" style="margin:0 0 8px">ราคาตามบทที่ 7 เป็นแนวทาง Archiver ปรับตามเขตได้ ร้านใน Shanhaijing ต่อได้เสมอ กดซื้อแล้วหัก Credit และใส่กระเป๋าให้</p>
    <div class="log shop">${shopList().map(([n, e, pr], i) => `<div class="it"><span><b>${esc(n)}</b><br><span class="note">${esc(e)}</span></span><b>${fmt(pr)}</b><button type="button" class="btn sm" data-buy="${i}"${bal < pr ? ' disabled title="Credit ไม่พอ"' : ''}>ซื้อ</button></div>`).join('')}</div>
    <div class="addrow" style="margin-top:10px">
      <label class="fld"><span>ซื้อของอื่น</span><input id="buyN" placeholder="เช่น กระสุนไรเฟิลหนึ่งกล่อง"></label>
      <label class="fld" style="flex:0 1 130px"><span>ราคา</span><input id="buyP" type="number" min="0" step="100" inputmode="numeric"></label>
      <button type="button" class="btn" data-act="buyother">ซื้อ</button>
    </div>
  </div>`;
}
const shopList = () => UTILITIES.concat(S.origin === 'citizen' && S.kind === 'robot' ? SHOP_EXTRA : []);
function addInv(n, q = 1) {
  const x = S.inv.find(i => i.n === n);
  if (x) x.q = (+x.q || 0) + q; else S.inv.push({ n, q, note: '' });
}
function money(amt, note) {
  S.credit = (+S.credit || 0) + amt;
  S.ledger.push({ id: uid(), amt, note, when: new Date().toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) });
}
function commendLabel(x) {
  switch (x.k) {
    case 'skill': return `${x.skill} +10%`;
    case 'spec': return `Specialty ${x.skill} [${x.name || ''}]`;
    case 'subject': return `${SUBJECTS.find(s => s.id === x.subj)?.name} +1`;
    case 'tech': return 'Subclass Technique ใหม่' + (x.name ? ': ' + x.name : '');
    case 'adv': return `${x.name} ขั้นสูง`;
    case 'common': return `${x.label ? x.label + ' — ' : ''}${x.name} ระดับ ${x.level}`;
    case 'gp': return 'Gear Points +2';
    case 'element': return `ธาตุ${x.target === 'armor' ? 'เกราะ' : 'อาวุธ'}: ${x.el}`;
    case 'hard': return S.origin === 'student' ? 'Halo Hardening +5' : 'Body Hardening +3';
    case 'edge': return 'Adult Edge: ' + x.name;
    case 'vmod': return 'Vehicle Mod';
    case 'power2': return 'Supernal Power ที่สอง';
    case 'exover': return 'EX แบบเสริมพลัง';
    default: return x.note || 'อื่น ๆ';
  }
}
function commendExtra(kind) {
  const c = calc(S);
  const skillSel = `<label class="fld"><span>Skill</span><select id="cx1">${ALL_SKILLS.map(k => `<option>${k}</option>`).join('')}</select></label>`;
  switch (kind) {
    case 'skill': return skillSel;
    case 'spec': return skillSel + '<label class="fld"><span>ชื่อ Specialty</span><input id="cx2" placeholder="เช่น Hacking"></label>';
    case 'subject': return `<label class="fld"><span>Subject</span><select id="cx1">${SUBJECTS.map(s => `<option value="${s.id}">${s.name} (ตอนนี้ ${c.subj[s.id]})</option>`).join('')}</select></label>`;
    case 'tech': return `<label class="fld"><span>Technique (เลือกทีหลังก็ได้)</span><select id="cx1"><option value="">—</option>${(c.sub?.techs || []).filter(t => !S.techs.includes(t.name)).map(t => `<option>${esc(t.name)}</option>`).join('')}</select></label>`;
    case 'adv': return `<label class="fld"><span>Technique</span><select id="cx1">${S.techs.filter(t => !c.adv.has(t)).map(t => `<option>${esc(t)}</option>`).join('')}</select></label>`;
    case 'common': return `<label class="fld"><span>Common Technique</span><select id="cx1">${COMMON.filter(t => !c.cb || t.cls === 'ทุก Class' || t.cls.includes(c.cb.abbr)).map(t => `<option>${esc(t.name)}</option>`).join('')}</select></label>
      <label class="fld" style="flex:0 0 90px"><span>ระดับ</span><select id="cx2"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
      <label class="fld"><span>ชื่อเรียกของคุณ</span><input id="cx3" placeholder="เช่น ทักทายสองที"></label>`;
    case 'element': return `<label class="fld"><span>ใส่กับ</span><select id="cx1"><option value="weapon">อาวุธ</option><option value="armor">เกราะ</option></select></label>
      <label class="fld"><span>ธาตุ</span><select id="cx2"><option>Mystic</option><option>Pierce</option><option>Blast</option><option>Aura</option><option>Reactive</option><option>Plated</option></select></label>`;
    case 'edge': return `<label class="fld"><span>Adult Edge</span><select id="cx1">${ADULT_EDGES.filter(x => !S.edges.includes(x.n) && (!x.only || x.only === S.origin)).map(x => `<option>${esc(x.n)}</option>`).join('')}</select></label>`;
    case 'other': return '<label class="fld"><span>รายละเอียด</span><input id="cx1"></label><label class="fld" style="flex:0 0 90px"><span>ราคา</span><input id="cx2" type="number" min="0" value="1"></label>';
    default: return '<p class="note" style="margin:0 0 10px">ไม่ต้องเลือกเพิ่ม</p>';
  }
}

// ===================== DESK (Record ของตัวละครไร้ Halo) =====================
const originLabel = c => S.origin === 'outsider' ? 'Outsider (มนุษย์)' : `ชาว Kivotos · ${c.robot ? 'หุ่นยนต์' : 'คนสัตว์'}${S.species ? ' (' + S.species + ')' : ''}`;
const person = '<svg class="who" viewBox="0 0 200 220" aria-hidden="true"><path d="M20 224c0-58 30-88 58-94l22 20 22-20c28 6 58 36 58 94z" fill="#33415a"/><path d="M78 130l22 20 22-20 6 10-16 26-12-12-12 12-16-26z" fill="#eef4fa"/><path d="M96 154h8l6 40-10 14-10-14z" fill="#1aa7dc"/><path d="M86 104h28v28l-14 16-14-16z" fill="#b9c6d6"/><path d="M62 62c0-30 16-46 38-46s38 16 38 46c0 28-16 54-38 54S62 90 62 62z" fill="#cdd8e4"/><path d="M58 70C50 30 74 6 104 8c30 0 46 26 38 62-4-14-8-24-16-30-14 8-38 8-50 2-8 6-14 14-18 28z" fill="#5d6d86"/></svg>';
const GUN_ART = {
  pistol: '<path d="M18 26h158l6 6v22H122l-6 8h-8l-4 0-10 46H54l12-52H26l-8-8z"/><path d="M18 40h164M126 26v14M134 26v14M142 26v14M150 26v14M158 26v14M28 26l4-6h8l3 6M160 26l3-5h7l2 5"/><path d="M106 62c2 16-4 22-16 22M98 62l-4 14M66 60l30 2M62 74l26 4M59 86l26 4M56 98l26 4"/><rect x="58" y="29" width="42" height="9" rx="2"/><circle cx="76" cy="50" r="2.5"/><circle cx="114" cy="50" r="2.5"/>',
  long: '<path d="M8 52l52-8v10l24-2V38h96v-4h74v5h52v7h-52v6h-74v8h-30l4 40-20 3-7-43h-18l-9 32H82l8-34-30 2-46 18-6-4z"/><path d="M84 52h96M180 40h74M190 34v18M200 34v18M210 34v18M220 34v18M230 34v18M240 34v18M306 36v13M296 39v7M130 63c1 10-3 14-10 14M20 56l34-6M20 64l34-8"/><path d="M104 38v-7h50v7M96 14h66l8 5v8l-8 4H96l-10-4v-8zM118 14v-5h14v5M100 31v-3M150 31v-3"/><rect x="112" y="42" width="34" height="7" rx="1"/><path d="M139 74l18-2M141 84l18-2M143 94l18-2M88 74l14 3M85 84l14 3"/><path d="M262 46v16h6V46"/>',
  tube: '<path d="M10 40h212l24-14v60l-24-14H10zM40 40v32M60 40v32M150 40v32M222 40v32M90 72l-4 34h16l8-34M150 72l-3 26h13l6-26M112 72c0 12 6 14 20 14l6-14M100 40v-8h28v8M104 32V16h20v16M246 34l26 10h30l12 12-12 12h-30l-26 10"/><path d="M272 44v24M10 46l-6-4v28l6-4M70 50h70M70 62h70"/>',
  blade: '<path d="M8 52h70v12H8zM78 40h9v36h-9zM87 48h190l34 10-34 10H87z"/><path d="M96 58h180M16 52l6 12M28 52l6 12M40 52l6 12M52 52l6 12M64 52l6 12M4 54v8"/>',
};
const gunArt = w => { if (w && S.weapon.img) return weaponImg(); const k = !w ? 'pistol' : w.w.melee ? 'blade' : w.w.id === 'HG' ? 'pistol' : /GL|RL|FT/.test(w.w.id) ? 'tube' : 'long'; return `<svg class="gun" viewBox="0 0 ${k === 'pistol' ? 200 : 320} 116" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${GUN_ART[k]}</svg>`; };
const PEN = '<svg class="pen" viewBox="0 0 34 380" aria-hidden="true"><defs><linearGradient id="pg" x1="0" x2="1"><stop offset="0" stop-color="#8fa3ba"/><stop offset=".3" stop-color="#f4f9ff"/><stop offset=".62" stop-color="#b9c9da"/><stop offset="1" stop-color="#6d8098"/></linearGradient></defs><path d="M17 4l5 30-2 14h-6l-2-14z" fill="#c9d2dc" stroke="#6c7a8c"/><path d="M17 6v24" stroke="#4a5668"/><path d="M10 48h14l4 74H6z" fill="url(#pg)"/><rect x="5" y="122" width="24" height="10" fill="#4b5a70"/><rect x="4" y="132" width="26" height="230" rx="3" fill="url(#pg)"/><path d="M22 190h7v120l-4 6-3-6z" fill="#dbe6f1" stroke="#7f91a6"/><rect x="6" y="362" width="22" height="13" rx="4" fill="#55647a"/></svg>';
const FILLER = 'There are so many things I want to say, but there is only one page left. The delivery arrives on Monday. If nobody signs for it, the parts go back to the warehouse, and so do I. I still have the receipts. I hate counting them, but someone has to do it when the students are asleep. ';
const polaroid = (cls, inner, cap, attr = '') => `<figure class="pola ${cls}" ${attr}><div class="shot">${inner}</div><figcaption>${cap}</figcaption></figure>`;

const deskTabs = () => '<div class="ftabs"><span>แฟ้มประวัติ</span></div>';
const deskProps = `<div class="props" aria-hidden="true"><p class="news n1">${FILLER.repeat(14)}</p><p class="news n2">${FILLER.repeat(12)}</p><p class="news n3">${FILLER.repeat(14)}</p><p class="news n4">${FILLER.repeat(10)}</p><i class="blank b1"></i><i class="blank b2"></i><i class="blank b3"></i>
  <svg class="glasses" viewBox="0 0 300 130"><g fill="#ffffff55" stroke="#3d4657" stroke-width="9"><rect x="14" y="30" width="112" height="80" rx="30"/><rect x="166" y="30" width="112" height="80" rx="30"/></g><path d="M126 58c12-14 28-14 40 0M14 52L2 8M278 52l18-44" fill="none" stroke="#3d4657" stroke-width="9" stroke-linecap="round"/><path d="M40 92l40-50M192 92l40-50" stroke="#fff" stroke-width="7" opacity=".7"/></svg></div>`;

function renderDesk(c) {
  $('#sheet').innerHTML = `<div class="desk messy">${deskProps}${deskInfo(c)}<div class="glow" aria-hidden="true"></div></div><button type="button" class="fab" data-act="tophone">${PHONE_ICON}โทรศัพท์</button>`;
}

function deskInfo(c) {
  const p = S.play, w = c.w, hmax = c.haloMax;
  const hcur = p.halo == null ? hmax : Math.min(p.halo, hmax);
  const wound = Math.min(+p.wound || 0, BODY_WOUNDS.length - 1);
  const wpen = c.hurt ? 2 : 0;
  const face = S.portrait ? charImg() : person;
  const campus = c.aff ? `<img class="bgp" src="assets/photo/k-${c.aff.id}.jpg" alt="">` : '';
  const emblem = c.aff ? `assets/${c.aff.id}.png` : S.affil === 'schale' ? 'assets/schale.png' : '';
  const place = c.aff?.short || (S.affil === 'schale' ? 'Schale' : S.affil === 'none' ? 'ไม่สังกัด' : 'ยังไม่เลือกสังกัด');
  const edges = S.edges.map(n => ADULT_EDGES.find(x => x.n === n)).filter(Boolean);
  const row = (l, v, go, cls = '') => `<button type="button" class="line ${cls}" data-go="${go}"><small>${l}</small><span>${esc(v)}</span></button>`;
  const cell = (l, v, s = '') => `<div><small>${l}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
  const free = [['Rear Line', REAR_LINE], S.origin === 'outsider' ? ["Adult's Perspective", PERSPECTIVE] : (k => [k.trait, k.e])(KINDS.find(k => k.id === S.kind))];
  const veh = c.vehs[0];

  const form = `<div class="folder">${deskTabs()}<article class="sheetp form">
    <header><div class="ttl"><small>PERSONNEL FILE</small><button type="button" class="who-name" data-act="profile" title="เปิดโปรไฟล์">${esc(S.name || 'ยังไม่มีชื่อ')}</button></div>
      <button type="button" class="idphoto" data-act="portrait" title="เปลี่ยนรูป">${face}</button></header>
    <div class="lines">${row('ORIGIN', originLabel(c), 'concept')}${row('อาชีพ', c.bg?.n || 'ยังไม่เลือก', 'bg')}${row('ที่ทำงาน', S.club || '—', 'bg')}${row('สังกัด', place, 'affil')}${row('CLASS', [S.cls, S.sub].filter(Boolean).join(' / ') || 'ยังไม่เลือก', 'class', 'full')}</div>
    <section class="box body"><h3>Body Durability</h3><div class="bnum"><b>${hcur}</b><span>/ ${hmax}</span></div>
      <span class="hpctl"><button type="button" data-hp="-5" aria-label="ลด Body 5">−5</button><button type="button" data-hp="-1" aria-label="ลด Body 1">−1</button><button type="button" data-hp="1" aria-label="เพิ่ม Body 1">+1</button><button type="button" data-act="hpset" aria-label="ตั้งค่า Body">แก้</button></span>
      <div class="ticks" aria-hidden="true">${Array.from({ length: hmax }, (_, i) => `<i${i < hcur ? ' class="on"' : ''}></i>`).join('')}</div></section>
    <section class="box"><h3>Body Wounds</h3><div class="wchk">${BODY_WOUNDS.map((x, i) => `<button type="button" data-wound="${i}" class="${i && i <= wound ? 'on' : ''}" aria-pressed="${i === wound}" title="${esc(x.e)}"><i></i>${esc(x.n)}</button>`).join('')}</div><p class="hand small${wound ? ' red' : ''}">${esc(BODY_WOUNDS[wound].e)}</p></section>
    <section class="box nums">${cell('ATK', w ? sign(w.atk - wpen) : '—', wpen ? 'Hurt −2' : 'd20')}${cell('DMG', w ? esc(w.dmgStr) : '—')}${cell('RANGE', w ? w.range : '—', w ? w.range * 30 + ' ft' : '')}${cell('DR โล่', c.dr)}${cell('ARMOR PEN.', c.ap || 0)}${cell('COMBAT TR.', sign(c.ctR), 'ประชิด ' + sign(c.ctM))}</section>
    <button type="button" class="box weapon" data-act="attack"><span class="wt"><small>อาวุธประจำตัว · ${esc(w ? w.w.name : 'ยังไม่เลือก')}</small><b class="hand">${esc(S.weapon.name || (w ? w.w.name : 'แตะเพื่อเลือกอาวุธ'))}</b><em>${w ? esc(w.traits.join(', ')) : ''}</em></span>${gunArt(w)}${w ? '<span class="rollme">ทอยโจมตี</span>' : ''}</button>
    ${w ? `<button type="button" class="wpic" data-act="gunpic">${ICO.pic}${S.weapon.img ? 'จัดรูปอาวุธ' : 'ใส่รูปอาวุธ'}</button>` : ''}
  </article></div>`;

  const idcard = `<button type="button" class="idcard" data-go="affil"><span class="off">OFFICIAL</span>${emblem ? `<img src="${emblem}" alt="">` : '<i class="noemb"></i>'}<span class="idt"><b>${esc(place)}</b><small>${S.affil && S.affil !== 'none' ? 'Local Ties: Social และ Speech +10%' : 'ไม่มีหน้าที่ต่อใคร'}</small></span></button>`;

  const phone = phoneView(c);

  const sticky = `<section class="sticky">${edges.length ? edges.map(x => `<button type="button" data-go="edge"><b>${esc(x.n)}!!</b><span>${esc(x.e)}</span></button>`).join('') : '<button type="button" data-go="edge"><b>Adult Edge?</b><span>แตะเพื่อเลือก</span></button>'}</section>`;
  const cap = (k, d) => `<button type="button" class="capb" data-cap="${k}" title="แตะเพื่อแก้ข้อความ">${esc(S[k] || d)}${ICO.pen}</button>`;
  const photos = `<div class="photos">
    ${c.aff ? polaroid('p-school', `<img src="assets/photo/s-${c.aff.id}.jpg" alt="นักเรียน ${esc(c.aff.short)}">`, cap('capSchool', `เด็ก ๆ ที่ ${c.aff.short}`)) : polaroid('p-school', emblem ? `<img class="emb" src="${emblem}" alt="">` : '<i class="sky"></i>', cap('capSchool', place))}
    ${sticky}
    <figure class="pola p-me"><div class="shot">${S.portrait ? '' : campus}${face}</div><figcaption>${cap('capMe', S.name || 'ยังไม่มีชื่อ')}</figcaption>${S.portrait ? '<button type="button" class="edit" data-act="frame">จัดรูป</button>' : '<button type="button" class="edit" data-act="portrait">ใส่รูปตัวละคร</button>'}</figure>
  </div>`;

  const skills = `<article class="typed"><h3>บันทึกความสามารถ <small>แตะชื่อเพื่อทอย</small></h3><div class="tcols">${SUBJECTS.map(sb => `<section><button type="button" class="sj" data-subj="${sb.id}"><span>${sb.name}</span><b>${c.subj[sb.id]}</b></button>${sb.skills.map(k => { const sp = c.specOf(k); return `<button type="button" class="sr1${c.sk[k].v >= 60 ? ' hi' : ''}" data-roll="${k}"><span>${k}${sp.length ? `<em>${esc(sp.map(x => x.name).join(', '))}</em>` : ''}</span><b>${c.sk[k].v}%</b></button>`; }).join('')}</section>`).join('')}</div></article>`;

  const memo = `<article class="memo"><h3>สิ่งที่ทำได้</h3>
    <div class="mlist">${free.map(([n, e]) => `<p><b>${esc(n)}</b> ${esc(e)}</p>`).join('')}</div>
    <div class="mbtns"><button type="button" data-show="ex"><small>EX Skill</small>${c.exOn ? esc(S.ex || 'เลือก EX') : `ล็อก ${c.spent}/${+S.exTh || EX_THRESHOLD}`}</button><button type="button" data-show="cls"><small>Class Passive</small>${esc(c.cd?.passive.name || '—')}</button><button type="button" data-show="subp"><small>Subclass Passive</small>${esc(c.sub?.passive.name || '—')}</button><button type="button" data-show="vt"><small>Vehicle Talent</small>${esc(c.sub?.vt.name || '—')}</button>
      ${S.techs.map(t => `<button type="button" data-tech="${esc(t)}"><small>Technique${c.adv.has(t) ? ' ขั้นสูง' : ''}</small>${esc(t)}</button>`).join('')}${c.common.map(x => `<button type="button" data-common="${esc(x.name)}"><small>Common Lv.${+x.level || 1}</small>${esc(x.label || x.name)}</button>`).join('')}</div></article>`;
  const util = [...S.utils.filter(Boolean), ...c.kit.map(x => x[0])];
  const slip = `<article class="slip"><h3>ใบเบิกของ</h3>
    <button type="button" data-show="armor"><span>${esc(S.armor)}</span><b>Body ${sign(c.armor.halo)}</b></button>
    ${util.map(n => `<button type="button" data-show="util"><span>${esc(n)}</span><b>1</b></button>`).join('')}
    <button type="button" data-show="veh"><span>${esc(veh ? (veh.name || veh.type || 'ยานพาหนะ') : 'ยานพาหนะ')}</span><b>${veh ? c.vehs.length : 'ไม่มี'}</b></button>
    <button type="button" class="more" data-go="gear">แก้รายการ</button></article>`;

  return `<div class="top3"><div class="c1">${form}<div class="cardpen">${idcard}${PEN}</div></div><div class="c2">${photos}${slip}</div><div class="c3">${phone}${memo}</div></div><div class="low">${skills}</div>`;
}

// ===================== BUILDER =====================
const STEPS = [
  ['concept', '1', 'แนวคิดตัวละคร'], ['school', '2', 'โรงเรียน'], ['subjects', '3', 'Subjects'], ['skills', '4–6', 'Skills'],
  ['spec', '7', 'Specialty'], ['class', '8', 'Class'], ['sub', '9', 'Subclass & Techniques'], ['weapon', '10', 'อาวุธประจำตัว'],
  ['gear', '11', 'เกราะ ของใช้ ยานพาหนะ'], ['final', '12', 'สรุปและพลัง'],
];
const ADULT_STEPS = [
  ['concept', '1–2', 'แนวคิดและ Origin'], ['bg', '3', 'Background'], ['affil', '4', 'สังกัด'], ['subjects', '5', 'Subjects'], ['skills', '6–8', 'Skills'],
  ['spec', '9', 'Specialty'], ['class', '10', 'Class'], ['sub', '11', 'Subclass & Techniques'], ['edge', '12', 'Adult Edge'], ['weapon', '13', 'อาวุธประจำตัว'],
  ['gear', '13', 'เกราะ ของใช้ ยานพาหนะ'], ['final', '14', 'สรุปและเงิน'],
];
const stepsOf = c => c.adult ? ADULT_STEPS : STEPS;
function stepStatus(id, c) {
  switch (id) {
    case 'concept': return S.name ? 'done' : '';
    case 'bg': return c.bg ? 'done' : '';
    case 'affil': return S.affil ? 'done' : '';
    case 'edge': return S.edges.length > c.edgeMax ? 'bad' : S.edges.length === c.edgeMax ? 'done' : '';
    case 'school': return S.school ? 'done' : '';
    case 'subjects': return c.subjUsed === 25 ? 'done' : c.subjUsed > 25 ? 'bad' : '';
    case 'skills': { const anyOver = SUBJECTS.some(s => c.sp[s.id].left < 0) || ALL_SKILLS.some(k => c.sk[k].over); if (anyOver) return 'bad'; return SUBJECTS.every(s => c.sp[s.id].left === 0) ? 'done' : ''; }
    case 'spec': return S.pSpec.skill && S.pSpec.name ? 'done' : '';
    case 'class': return S.cls ? 'done' : '';
    case 'sub': return S.sub && S.techs.length === c.techMax ? 'done' : S.techs.length > c.techMax ? 'bad' : '';
    case 'weapon': return !c.w ? '' : (c.w.gpUsed > c.gpTotal || c.w.atts.length > c.w.w.slots || (c.cb && !c.cb.weapons.includes(c.w.w.id) && !c.w.melee)) ? 'bad' : 'done';
    case 'gear': return S.utils.filter(Boolean).length > c.utilSlots ? 'bad' : S.utils.filter(Boolean).length === c.utilSlots ? 'done' : '';
    case 'final': return S.momotalk && (c.adult || S.haloLook) ? 'done' : '';
  }
  return '';
}
function renderBuild() {
  const c = calc(S);
  document.body.classList.toggle('adult', c.adult);
  const steps = stepsOf(c);
  let i = steps.findIndex(s => s[0] === ui.step);
  if (i < 0) { i = 0; ui.step = 'concept'; }
  const nav = steps.map(([id, n, l]) => `<button type="button" data-step="${id}" class="${stepStatus(id, c)}"${id === ui.step ? ' aria-current="true"' : ''}><span class="n">${n}</span><span class="lbl">${l}</span></button>`).join('');
  const prev = steps[i - 1], next = steps[i + 1];
  const pane = STEP_VIEW[ui.step](c).replace(/ขั้นที่ [\d–]+:?/, `ขั้นที่ ${steps[i][1]}:`);
  $('#build').innerHTML = `<div class="build"><nav class="steps" aria-label="ขั้นตอนสร้างตัวละคร">${nav}</nav>
    <div class="pane">${pane}
    <div class="navrow">${prev ? `<button type="button" class="btn" data-step="${prev[0]}">← ${prev[2]}</button>` : '<span></span>'}
    ${next ? `<button type="button" class="btn pri" data-step="${next[0]}">${next[2]} →</button>` : '<button type="button" class="btn pri" data-view="sheet">ดู Record →</button>'}</div></div></div>`;
}
const fld = (id, label, val, extra = '') => `<label class="fld"><span>${label}</span><input data-f="${id}" id="f_${id}" value="${esc(val)}" ${extra}></label>`;
const area = (id, label, val, ph = '') => `<label class="fld"><span>${label}</span><textarea data-f="${id}" id="f_${id}" placeholder="${esc(ph)}">${esc(val)}</textarea></label>`;
const stepper = (key, val, label) => `<span class="stepper"><button type="button" data-inc="${key}" data-d="-1" aria-label="ลด ${label}">−</button><output>${val}</output><button type="button" data-inc="${key}" data-d="1" aria-label="เพิ่ม ${label}">+</button></span>`;

const studentConcept = () => `<p class="lead">ก่อนแตะตัวเลข ลองตอบสั้น ๆ ว่าเธอเป็นใคร ไม่ต้องครบตั้งแต่ต้น ตัวละครหลายตัวเริ่มจากภาพเดียว</p>
    <div class="cols">${fld('name', 'ชื่อนักเรียน', S.name, 'placeholder="เช่น อามาเนะ คาโฮะ"')}
      <label class="fld"><span>ชั้นปี</span><select data-f="year" id="f_year">${[1, 2, 3].map(y => `<option value="${y}"${+S.year === y ? ' selected' : ''}>ปี ${y}</option>`).join('')}</select></label>
      ${fld('club', 'ชมรม หรือหน่วยงานที่สังกัด', S.club)}</div>
    <div class="cols">${area('concept', 'เธอเป็นคนแบบไหน (ประโยคเดียว)', S.concept, 'เด็กเนิร์ดที่สร้างโดรนเก่งกว่าคุยกับคน')}
      ${area('teamRole', 'ในทีมเธอทำหน้าที่อะไร', S.teamRole, 'บุกหน้า ยิงจากหลัง ดูแลเพื่อน หรือรับกระสุนแทน')}
      ${area('after', 'หลังเลิกเรียนเธอไปไหน', S.after)}
      ${area('want', 'เธออยากได้อะไร', S.want)}${area('fear', 'เธอกลัวอะไร', S.fear)}</div>`;
const adultConcept = c => `<p class="lead">ผู้ใหญ่ใน Kivotos มีงาน มีลูกค้า และมีเหตุผลที่มาอยู่กับนักเรียนกลุ่มนี้ <button type="button" class="linkbtn" data-act="richter">เปิดตัวอย่าง Richter</button></p>
    <div class="cols">${fld('name', 'ชื่อ', S.name, 'placeholder="เช่น Richter"')}${S.origin === 'citizen' ? fld('species', S.kind === 'robot' ? 'รุ่นหรือรูปร่าง' : 'สายพันธุ์', S.species, `placeholder="${S.kind === 'robot' ? 'เช่น หุ่นยนต์ออฟฟิศรุ่นเก่า' : 'เช่น หมาชิบะ'}"`) : ''}</div>
    <div class="cols">${area('concept', 'เป็นคนแบบไหน (ประโยคเดียว)', S.concept, 'เจ้าของบริษัทที่ไม่เคยยอมขาดทุน')}${area('relation', 'ทำไมนักเรียนกลุ่มนี้ถึงยอมให้มาด้วย', S.relation, 'คุณจ่ายเงิน คุณซ่อมรถ หรือคุณแค่ไม่ยอมกลับบ้าน')}
      ${area('teamRole', 'หน้าที่ในทีม', S.teamRole)}${area('want', 'อยากได้อะไร', S.want)}${area('fear', 'กลัวอะไร', S.fear)}</div>`;
const specPick = (key, label, ph) => `<div class="card"><div class="band">${label}</div><div class="cols"><label class="fld"><span>Skill</span><select data-f="${key}.skill" id="f_${key}_skill"><option value="">—</option>${ALL_SKILLS.map(k => `<option${S[key].skill === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>${fld(key + '.name', 'ชื่อ Specialty', S[key].name, `placeholder="${ph}"`)}</div></div>`;

const STEP_VIEW = {
  bg: c => `<h2>ขั้นที่ 3: Background</h2>
    <p class="lead">อาชีพหรือชีวิตก่อนเริ่มเรื่อง ใช้แทนโรงเรียน ให้โบนัส Skill, Specialty, ของติดตัว เงินเริ่มต้น และรายได้ต่อ Episode</p>
    <div class="pick">${BACKGROUNDS.filter(b => !b.only || b.only === S.origin).map(b => `<button type="button" class="opt" data-bg="${b.id}" aria-pressed="${S.bg === b.id}"><h3>${esc(b.n)}</h3>
      <p>${b.bonus.map(x => `${x[0]} +${x[1]}%`).join(', ')}</p><p>Specialty: ${esc(b.spec[0])} [${esc(b.spec[1])}]<br>ของติดตัว: ${esc(b.item || 'ไม่มี')}<br>เริ่ม ${fmt(b.start)} · รายได้ ${fmt(b.income)} Credit</p><p>${esc(b.e)}</p></button>`).join('')}</div>
    <div class="cols">${fld('club', 'ชื่อธุรกิจ ที่ทำงาน หรือตำแหน่ง', S.club, 'placeholder="เช่น บริษัทอะไหล่เครื่องจักร"')}</div>`,

  affil: c => `<h2>ขั้นที่ 4: สังกัด</h2>
    <p class="lead">ออฟฟิศ บ้าน หรือร้านของคุณอยู่ในเขตไหน สังกัดให้ Local Ties: +10% กับ Social และ Speech เมื่อติดต่อคนของที่นั่น และของติดตัวหนึ่งชิ้น${S.origin === 'citizen' ? ' ชาว Kivotos ได้ School Specialty ด้วย' : ''}</p>
    <div class="pick">${SCHOOLS.map(s => `<button type="button" class="opt" data-affil="${s.id}" aria-pressed="${S.affil === s.id}"><h3><img src="assets/${s.id}.png" alt="">${esc(s.short)}</h3><p>ของติดตัว: ${esc(s.item)}${S.origin === 'citizen' ? `<br>Specialty: ${esc(s.spec[0])} [${esc(s.spec[1])}]` : ''}</p></button>`).join('')}
      <button type="button" class="opt" data-affil="schale" aria-pressed="${S.affil === 'schale'}"><h3><img src="assets/schale.png" alt="">Schale</h3><p>Local Ties กับ Schale และสภานักเรียนกลาง<br>ของติดตัว: Schale ID Card</p></button>
      <button type="button" class="opt" data-affil="none" aria-pressed="${S.affil === 'none'}"><h3>ไม่สังกัด</h3><p>ไม่มีใครมาสั่งงาน และไม่มีใครมาช่วย ได้ Specialty ส่วนตัวเพิ่มหนึ่งรายการ</p></button></div>`,

  edge: c => `<h2>ขั้นที่ 12: Adult Edge</h2>
    <p class="lead">สิ่งที่ผู้ใหญ่ทำได้แต่นักเรียนทำไม่ได้ ซื้อเพิ่มภายหลังด้วย 2 Commendation</p>
    <span class="counter ${S.edges.length > c.edgeMax ? 'over' : S.edges.length === c.edgeMax ? 'zero' : ''}">เลือกแล้ว ${S.edges.length} / ${c.edgeMax}</span>
    <div class="pick">${ADULT_EDGES.filter(x => !x.only || x.only === S.origin).map(x => `<button type="button" class="opt" data-edge="${esc(x.n)}" aria-pressed="${S.edges.includes(x.n)}"><h3>${esc(x.n)}</h3><p>${esc(x.e)}</p></button>`).join('')}</div>
    <div class="card"><div class="band">ได้ฟรี</div><p><b>Rear Line</b> ${esc(REAR_LINE)}</p>${S.origin === 'outsider' ? `<p><b>Adult's Perspective</b> ${esc(PERSPECTIVE)}</p>` : `<p><b>${KINDS.find(k => k.id === S.kind).trait}</b> ${esc(KINDS.find(k => k.id === S.kind).e)}</p>`}</div>`,

  concept: c => `<h2>ขั้นที่ 1: แนวคิดตัวละคร</h2>
    <div class="pick">${ORIGINS.map(o => `<button type="button" class="opt" data-origin="${o.id}" aria-pressed="${S.origin === o.id}"><h3>${esc(o.n)}</h3><p>${esc(o.e)}</p></button>`).join('')}</div>
    ${S.origin === 'citizen' ? `<div class="pick">${KINDS.map(k => `<button type="button" class="opt" data-kind="${k.id}" aria-pressed="${S.kind === k.id}"><h3>${esc(k.n)}</h3><p><b>${esc(k.trait)}</b> ${esc(k.e)}</p></button>`).join('')}</div>` : ''}
    ${c.adult ? adultConcept(c) : studentConcept()}
    <div class="card"><div class="band">รูปตัวละคร</div>
      <p class="note" style="margin:0 0 8px">รูปแนวตั้งดูดีที่สุด ระบบย่อรูปให้อัตโนมัติก่อนเก็บ</p>
      <div class="navrow" style="border:0;padding:0"><button type="button" class="btn pri" data-act="portrait">${S.portrait ? 'จัดหรือเปลี่ยนรูป' : 'อัปโหลดรูป'}</button>${S.portrait ? '<button type="button" class="btn" data-act="frame">จัดตำแหน่งรูป</button><button type="button" class="btn" data-act="noportrait">เอารูปออก</button>' : ''}</div></div>`,

  school: c => `<h2>ขั้นที่ 2: เลือกโรงเรียน</h2>
    <p class="lead">โรงเรียนให้โบนัส Skill สี่รายการ (+15, +15, +10, +10) School Specialty หนึ่งรายการ และ Utility Item ติดตัวหนึ่งชิ้น ระบบบวกโบนัสให้เองในขั้น Skills</p>
    <div class="pick">${SCHOOLS.map(s => `<button type="button" class="opt" data-school="${s.id}" aria-pressed="${S.school === s.id}">
      <h3><img src="assets/${s.id}.png" alt="">${esc(s.short)}</h3>
      <p>${s.bonus.map(b => `${b[0]} +${b[1]}%`).join(', ')}</p>
      <p>Specialty: ${esc(s.spec[0])} [${esc(s.spec[1])}]<br>ของติดตัว: ${esc(s.item)}</p></button>`).join('')}</div>`,

  subjects: c => {
    const left = 25 - c.subjUsed;
    return `<h2>ขั้นที่ 3: Subjects</h2>
    <p class="lead">ทุก Subject เริ่มที่ 1 กระจาย 25 แต้ม สูงสุด 10 ต่อ Subject ค่า 7–8 คือเก่งชัดเจน 4–5 คือพอใช้ 1–2 คือแทบไม่รู้เรื่อง</p>
    <span class="counter ${left < 0 ? 'over' : left === 0 ? 'zero' : ''}">แต้มคงเหลือ ${left} / 25</span>
    <table><thead><tr><th>Subject</th><th>หมายถึง</th><th>ค่า</th><th>Base Skill</th><th>Skill Points</th></tr></thead><tbody>
    ${SUBJECTS.map(s => `<tr><td><b>${s.name}</b></td><td>${s.th}</td><td>${stepper('subj.' + s.id, S.subj[s.id], s.name)}</td><td class="n">${S.subj[s.id] * 5}%</td><td class="n">${S.subj[s.id] * 10}</td></tr>`).join('')}
    </tbody></table>
    <p class="note">ถ้าลดค่า Subject ภายหลัง Skill Points ที่ลงไว้อาจเกิน ตรวจในขั้น Skills อีกครั้ง</p>`;
  },

  skills: c => `<h2>ขั้นที่ 4–6: Base Skill, Skill Points และโบนัส${c.adult ? ' Background' : 'โรงเรียน'}</h2>
    <p class="lead">Base Skill = Subject × 5 Skill Points ของแต่ละหมวดใช้ได้เฉพาะในหมวดนั้น ตอนสร้างตัวละคร Skill สูงสุด 80% หลังรวมโบนัส แต้มที่ไม่ได้ใช้จะหายไป</p>
    ${c.adult && !c.bg ? '<p class="warn">ยังไม่ได้เลือก Background โบนัสจึงยังไม่ถูกบวก</p>' : ''}${!c.adult && !S.school ? '<p class="warn">ยังไม่ได้เลือกโรงเรียน โบนัสโรงเรียนจึงยังไม่ถูกบวก</p>' : ''}
    ${SUBJECTS.map(s => { const sp = c.sp[s.id]; const inc = S.spSubj[s.id] || 0; return `<div class="card">
      <div class="subjhead"><h3>${s.name} <span class="note">Subject ${S.subj[s.id]}</span></h3><span class="counter ${sp.left < 0 ? 'over' : sp.left === 0 ? 'zero' : ''}">เหลือ ${sp.left} / ${sp.pool}</span></div>
      <table class="stack"><thead><tr><th>Skill</th><th>Base</th><th>Skill Points</th><th>${c.adult ? 'โบนัส' : 'โรงเรียน'}</th><th>รวม</th></tr></thead><tbody>
      ${s.skills.map(k => { const x = c.sk[k]; return `<tr><td><b>${k}</b><br><span class="note">${esc(SKILL_INFO[k])}</span></td><td class="n">${x.base}%</td>
        <td><span class="stepper"><button type="button" data-inc="sp.${k}" data-d="-5" aria-label="ลด ${k} 5">−5</button><button type="button" data-inc="sp.${k}" data-d="-1" aria-label="ลด ${k}">−</button><output>${x.sp}</output><button type="button" data-inc="sp.${k}" data-d="1" aria-label="เพิ่ม ${k}">+</button><button type="button" data-inc="sp.${k}" data-d="5" aria-label="เพิ่ม ${k} 5">+5</button></span></td>
        <td class="n">${x.bonus ? '+' + x.bonus : ''}</td><td class="n${x.over ? ' cap' : ''}">${x.create}%${x.over ? ' เกิน 80' : ''}</td></tr>`; }).join('')}
      </tbody></table>
      <p class="note" style="margin:6px 0 0">ซื้อ Subject +1 ด้วยแต้มหมวดนี้ (ราคา = ค่าใหม่ × 5, ไม่เพิ่ม Base Skill ย้อนหลัง): ${stepper('spSubj.' + s.id, inc, 'Subject ' + s.name)} ${inc ? `ค่าจริง ${S.subj[s.id] + inc}` : ''}</p>
      <p class="note" style="margin:4px 0 0">Specialty ที่ซื้อด้วยแต้มหมวดนี้ (10 แต้ม): ${S.spSpecs.filter(x => subjOf(x.skill) === s.id).map(x => esc(`${x.skill} [${x.name}]`)).join(', ') || 'ไม่มี'} <button type="button" class="linkbtn" data-step="spec">จัดการ Specialty</button></p>
    </div>`; }).join('')}`,

  spec: c => `<h2>ขั้นที่ 7: Specialty</h2>
    <p class="lead">Specialty ทำให้กลับหลักลูกเต๋า d100 ได้เมื่อ Test เกี่ยวข้อง ยิ่งตั้งชื่อชัดยิ่งรู้ง่ายว่าใช้ได้เมื่อไร</p>
    ${c.adult ? `<div class="card"><div class="band">ได้อัตโนมัติ</div>${c.specs.filter(x => x.src === 'Background' || x.src === 'สังกัด').map(x => `<p>${esc(x.skill)} [${esc(x.name)}] <span class="note">${esc(x.src)}</span></p>`).join('') || '<p>เลือก Background ก่อน</p>'}</div>${c.robot ? '' : specPick('originSpec', c.beast ? 'Keen Senses: Specialty ตามสายพันธุ์' : "Adult's Perspective: Specialty เพิ่ม", c.beast ? 'เช่น จมูกหมา' : 'เช่น Negotiation')}${S.affil === 'none' ? specPick('freeSpec', 'ไม่สังกัด: Specialty เพิ่ม', 'เช่น คนเร่ร่อน') : ''}` : `<div class="card"><div class="band">School Specialty (ได้อัตโนมัติ)</div><p>${c.school ? esc(`${c.school.spec[0]} [${c.school.spec[1]}]`) : 'เลือกโรงเรียนก่อน'}</p></div>`}
    <div class="card"><div class="band">Personal Specialty (ฟรีหนึ่งรายการ)</div>
      <div class="cols"><label class="fld"><span>Skill</span><select data-f="pSpec.skill" id="f_pspec_skill"><option value="">—</option>${ALL_SKILLS.map(k => `<option${S.pSpec.skill === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      ${fld('pSpec.name', 'ชื่อ Specialty', S.pSpec.name, 'placeholder="เช่น Drones"')}</div></div>
    <div class="card"><div class="band">ซื้อเพิ่มด้วย Skill Points (10 แต้มจากหมวดของ Skill นั้น)</div>
      <div class="log">${S.spSpecs.map((x, i) => `<div class="it"><label class="fld" style="flex:1"><span>Skill</span><select data-spspec="${i}" data-k="skill" id="sps_s${i}">${ALL_SKILLS.map(k => `<option${x.skill === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
        <label class="fld" style="flex:1"><span>ชื่อ</span><input data-spspec="${i}" data-k="name" id="sps_n${i}" value="${esc(x.name)}"></label><button type="button" class="mini" data-spdel="${i}" aria-label="ลบ">×</button></div>`).join('')}</div>
      <button type="button" class="btn sm" data-act="spadd" style="margin-top:8px">+ เพิ่ม Specialty</button></div>
    <details class="card"><summary>ตัวอย่าง Specialty</summary><p class="note">Agility: Parkour, Speed · Athletics: Strength, Swimming · Computers: Hacking, Security · Driving: Motorcycle, Tank, Drone · Marksmanship: Pistol, Rifle, Trick Shots · Mechanics: Firearms, Vehicles, Drones · Medical: First Aid, Surgery · Recon: Urban, Desert · Speech: Diplomacy, Intimidation, Lies · Streetwise: Gangs, Black Market · Supernal: Halo Studies, Artifacts · Survival: Stealth, Tracking · Tactics: Urban, Ambush</p></details>`,

  class: c => `<h2>ขั้นที่ 8: Class</h2>
    <p class="lead">Class คือบทบาทใน Strike Team ให้ ${c.adult ? '' : 'Halo พื้นฐาน, '}Class Passive, อาวุธที่ถนัด, เกราะ และสิทธิ์ยานพาหนะ</p>
    <div class="pick">${CLASSES.map(k => { const b = CLASS_BASE[k.name]; return `<button type="button" class="opt" data-cls="${k.name}" aria-pressed="${S.cls === k.name}">
      <h3><span class="tag" style="background:${b.color}">${b.abbr}</span>${k.name}</h3>
      <p>${c.adult ? '' : `<b>Halo ${b.halo}</b> · `}${esc(b.role)}</p>
      <p>อาวุธ: ${b.weapons.join(', ')} + ประชิด<br>เกราะ: ${b.armor.join(', ')}<br>ยานพาหนะ: ${b.veh.join(', ')} · Utility ${b.util} ช่อง</p>
      <p><b>${esc(k.passive.name)}</b> ${esc(k.passive.text)}</p></button>`; }).join('')}</div>`,

  sub: c => {
    if (!c.cd) return '<h2>ขั้นที่ 9: Subclass และ Techniques</h2><p class="warn">เลือก Class ก่อน</p>';
    const sb = c.sub;
    return `<h2>ขั้นที่ 9: Subclass และ Techniques</h2>
    <p class="lead">เลือก Subclass หนึ่งสาย ได้ Passive และ Vehicle Talent ทันที แล้วเลือก Technique สองรายการ (ซื้อเพิ่มด้วย Commendation) EX ปลดล็อกเมื่อใช้ Commendation ครบ ${+S.exTh || EX_THRESHOLD} แต้ม <span class="prop" title="${esc(PROPOSALS[0][1])}">ข้อเสนอ</span></p>
    <div class="pick">${c.cd.subs.map(s => `<button type="button" class="opt" data-sub="${esc(s.name)}" aria-pressed="${S.sub === s.name}"><h3>${esc(s.name)}</h3><p>${esc(s.role)}</p><p>อาวุธที่เหมาะ: ${esc(s.weapons)}</p></button>`).join('')}</div>
    ${sb ? `<div class="card"><div class="band">Passive: ${esc(sb.passive.name)}</div><p>${md(sb.passive.text)}</p></div>
    <div class="subjhead"><h3>Techniques</h3><span class="counter ${S.techs.length > c.techMax ? 'over' : S.techs.length === c.techMax ? 'zero' : ''}">เลือกแล้ว ${S.techs.length} / ${c.techMax}</span></div>
    <div class="tlist">${sb.techs.map(t => techCard(t, S.techs.includes(t.name), c.adv.has(t.name))).join('')}</div>
    <div class="subjhead"><h3>EX Techniques</h3><span class="note">${c.exOn ? 'ปลดล็อกแล้ว เลือกหนึ่งรายการ' : `ยังล็อก (ใช้ Commendation ${c.spent}/${+S.exTh || EX_THRESHOLD})`}</span></div>
    <div class="tlist">${sb.ex.map(e => `<div class="tech" aria-pressed="${S.ex === e.name}"><header><h4>${esc(e.name)}</h4><span class="cost">${esc(e.cost)}</span>
      <label><input type="radio" name="ex" data-ex="${esc(e.name)}"${S.ex === e.name ? ' checked' : ''}${c.exOn ? '' : ' disabled'}> เลือก</label></header><p>${md(e.text)}</p>
      ${e.over ? `<p class="adv"><b>${esc(e.over.name)}</b> (${esc(e.over.cost)}) ${md(e.over.text)}</p>` : ''}</div>`).join('')}</div>
    <div class="card"><div class="band">Vehicle Talent: ${esc(sb.vt.name)}</div><p><b>เดินเท้า:</b> ${md(sb.vt.foot)}</p><p><b>${esc(sb.vt.vlabel || 'บนยานพาหนะ')}:</b> ${md(sb.vt.veh)}</p></div>` : ''}`;
  },

  weapon: c => {
    const allowed = c.cb ? c.cb.weapons.concat(MELEE) : WEAPONS.map(w => w.id);
    const w = c.w;
    const atts = w ? ATTACHMENTS.filter(a => a.w.includes(w.w.id)) : [];
    const mods = w ? MODS.filter(m => modAllowed(m, w.w)) : [];
    return `<h2>ขั้นที่ 10: อาวุธประจำตัว</h2>
    <p class="lead">อาวุธเป็นตัวแทนของเจ้าของ ตั้งชื่อให้มันด้วย ชนิดอาวุธกำหนดดาเมจ ระยะ Trait ช่อง Attachment และ Gear Points (GP) สำหรับ Signature Mods <span class="prop" title="${esc(PROPOSALS[2][1])}">ข้อเสนอ N-05</span></p>
    <div class="cols">${fld('weapon.name', 'ชื่ออาวุธ', S.weapon.name, 'placeholder="เช่น บิทเรท"')}<div class="fld"><span>รูปอาวุธ</span><button type="button" class="btn" data-act="gunpic">${S.weapon.img ? 'จัดหรือเปลี่ยนรูป' : 'นำเข้ารูปอาวุธ'}</button></div></div>
    <div class="pick">${WEAPONS.map(x => { const ok = allowed.includes(x.id); return `<button type="button" class="opt${ok ? '' : ' dis'}" data-wpn="${x.id}" aria-pressed="${S.weapon.type === x.id}"${ok ? '' : ' title="Class นี้ไม่ถนัดอาวุธชนิดนี้"'}>
      <h3><span class="tag" style="background:var(--navy)">${x.melee ? '⚔' : x.id}</span>${esc(x.name)}</h3>
      <p><b>${x.dmg}</b> · Range ${x.range}${x.range ? ` (${x.range * 30} ft)` : ''}</p><p>${esc(x.traits.concat(x.choose ? [x.choose.join(' หรือ ')] : []).join(', ') || '—')}</p><p>ช่อง ${x.slots} · GP ${x.gp}${x.ex ? '<br>' + esc(x.ex) : ''}</p></button>`; }).join('')}</div>
    ${w ? `${w.w.choose ? `<div class="card"><div class="band">เลือก Trait ของอาวุธประชิดกลาง</div><div class="navrow" style="border:0;padding:0">${w.w.choose.map(t => `<button type="button" class="btn${(S.weapon.choose || 'Parry') === t ? ' pri' : ''}" data-choose="${t}">${t}</button>`).join('')}</div></div>` : ''}
    ${w.w.slots ? `<div class="subjhead"><h3>Attachments</h3><span class="counter ${w.atts.length > w.w.slots ? 'over' : w.atts.length === w.w.slots ? 'zero' : ''}">${w.atts.length} / ${w.w.slots} ช่อง</span></div>
    <div class="checks">${atts.map(a => `<label class="ck"><input type="checkbox" data-att="${esc(a.n)}"${S.weapon.att.includes(a.n) ? ' checked' : ''}><span><b>${esc(a.n)}</b><small>${esc(a.e)}</small></span></label>`).join('')}</div>` : '<p class="note">อาวุธนี้ไม่มีช่อง Attachment</p>'}
    <div class="subjhead"><h3>Signature Mods</h3><span class="counter ${w.gpUsed > c.gpTotal ? 'over' : w.gpUsed === c.gpTotal ? 'zero' : ''}">GP ${w.gpUsed} / ${c.gpTotal}</span></div>
    <div class="checks">${mods.map(m => { const need = m.req && !S.weapon.mods.includes(m.req); return `<label class="ck${need ? ' dis' : ''}"><input type="checkbox" data-mod="${esc(m.n)}"${S.weapon.mods.includes(m.n) ? ' checked' : ''}${need ? ' disabled' : ''}><span><b>${esc(m.n)} · ${m.gp} GP</b><small>${esc(m.e)}</small></span></label>`; }).join('')}</div>
    ${w.hasSpec ? `<div class="cols"><label class="fld"><span>ธาตุจาก Specialized Ammunition</span><select data-f="weapon.el1" id="f_el1">${['Mystic', 'Pierce', 'Blast'].map(e => `<option${S.weapon.el1 === e ? ' selected' : ''}>${e}</option>`).join('')}</select></label>
      ${w.hasFeed ? `<label class="fld"><span>ธาตุที่สอง (Feed Switch)</span><select data-f="weapon.el2" id="f_el2">${['Mystic', 'Pierce', 'Blast'].map(e => `<option${S.weapon.el2 === e ? ' selected' : ''}>${e}</option>`).join('')}</select></label>` : ''}</div>` : ''}
    <div class="subjhead"><h3>Quirks</h3><span class="note">ไม่มีผลทางตัวเลข เลือกอย่างน้อยหนึ่งอย่าง</span></div>
    <div class="checks">${QUIRKS.map(([n, e]) => `<label class="ck"><input type="checkbox" data-quirk="${esc(n)}"${S.weapon.quirks.includes(n) ? ' checked' : ''}><span><b>${esc(n)}</b><small>${esc(e)}</small></span></label>`).join('')}</div>
    ${fld('weapon.quirkNote', 'Quirk ที่คิดเอง หรือรายละเอียดหน้าตาอาวุธ', S.weapon.quirkNote)}
    ${w.traits.includes('One-Hand') ? `<div class="card"><div class="band">Sidearm หรือโล่ (อาวุธหลักเป็น One-Hand)</div><div class="checks">${SIDEARMS.map(x => `<label class="ck"><input type="radio" name="side" data-side="${esc(x.n)}"${S.sidearm === x.n ? ' checked' : ''}><span><b>${esc(x.n)}</b><small>${esc(x.e)}</small></span></label>`).join('')}</div></div>` : ''}
    ${weaponSummary(w, c)}` : ''}`;
  },

  gear: c => {
    const armorOk = a => !c.cb || c.cb.armor.includes(a.n) || a.special || (c.bg?.id === 'merc' && a.n === 'Light Armor');
    const free = S.utils.filter(Boolean).length;
    const vsizes = c.cb ? c.cb.veh.slice() : ['Light'];
    if (S.sub === 'Juggernaut') vsizes.push('Power');
    const vopts = VEHICLES.filter(v => vsizes.includes(v.size));
    const utilRows = Array.from({ length: Math.max(c.utilSlots, 0) }, (_, i) => `<label class="fld"><span>ช่องที่ ${i + 1}</span><select data-util="${i}" id="util${i}"><option value="">—</option>${UTILITIES.map(u => `<option${S.utils[i] === u[0] ? ' selected' : ''}>${u[0]}</option>`).join('')}</select></label>`).join('');
    return `<h2>ขั้นที่ 11: เกราะ, Utility Items และยานพาหนะ</h2>
    <p class="lead">เกราะเพิ่ม ${c.hp} แต่มี Armor Penalty (ใช้กับ Reposition และการโจมตีแบบ Reaction) Utility Item ใช้ได้ครั้งละหนึ่งต่อการรบ และเติมคืนเมื่อจบการรบ</p>
    <div class="pick">${ARMORS.map(a => `<button type="button" class="opt${armorOk(a) ? '' : ' dis'}" data-armor="${esc(a.n)}" aria-pressed="${S.armor === a.n}"><h3>${esc(a.n)}</h3><p><b>${c.hp} ${a.halo >= 0 ? '+' : ''}${a.halo}</b> · Armor Penalty ${a.ap}</p><p>${esc(a.e)}</p></button>`).join('')}</div>
    <div class="subjhead"><h3>Utility Items</h3><span class="counter ${free > c.utilSlots ? 'over' : free === c.utilSlots ? 'zero' : ''}">${free} / ${c.utilSlots} ช่อง</span></div>
    <p class="note" style="margin:0">ของติดตัว (ไม่กินช่อง): <b>${esc(c.kit.map(x => x[0]).join(', ') || '—')}</b>${S.vehicle.trade ? ' · แลกไปหนึ่งช่องเป็นยานพาหนะ' : ''}</p>
    <div class="cols">${utilRows}</div>
    <details class="card"><summary>ผลของ Utility Items และราคา</summary><table><tbody>${UTILITIES.map(u => `<tr><td><b>${u[0]}</b></td><td>${esc(u[1])}</td><td class="n">${u[2].toLocaleString()}</td></tr>`).join('')}</tbody></table><p class="note">ราคาเป็น Credit</p></details>
    ${S.sub === 'Tactician' ? `<div class="card"><div class="band">Mighty Chariot: ยานพาหนะฟรี</div><p class="note" style="margin:0">Heavy ฟรี หรือ Medium ฟรีพร้อม Vehicle Mod หนึ่งชิ้น</p>
      <div class="cols"><label class="fld"><span>ยานพาหนะ</span><select data-f="free.type" id="f_free_type"><option value="">—</option>${VEHICLES.filter(v => v.size === 'Heavy' || v.size === 'Medium').map(v => `<option${S.free.type === v.n ? ' selected' : ''}>${esc(v.n)}</option>`).join('')}</select></label>${fld('free.name', 'ชื่อยานพาหนะ', S.free.name, 'placeholder="เช่น Toramaru"')}</div>${vmodBox('free', c)}</div>` : ''}
    ${S.sub === 'Engineer' ? `<div class="card"><div class="band">Workshop: Unit หุ่นยนต์คู่หู (ฟรี)</div>${fld('free.name', 'ชื่อ Unit และรูปร่าง', S.free.name, 'placeholder="เช่น ปอมปอม (หุ่นทรงกลม)"')}${vehStat(VEHICLES.find(v => v.size === 'Unit'))}${vmodBox('free', c, 2)}</div>` : ''}
    <div class="card"><div class="band">แลก Utility หนึ่งช่องเป็นยานพาหนะ</div>
      <label class="ck"><input type="checkbox" data-act="vtrade"${S.vehicle.trade ? ' checked' : ''}><span><b>แลกช่อง</b><small>Class นี้แลกได้ขนาด: ${vsizes.join(', ')}</small></span></label>
      ${S.vehicle.trade ? `<div class="cols"><label class="fld"><span>ยานพาหนะ</span><select data-f="vehicle.type" id="f_veh_type"><option value="">—</option>${vopts.map(v => `<option${S.vehicle.type === v.n ? ' selected' : ''}>${esc(v.n)}</option>`).join('')}</select></label>${fld('vehicle.name', 'ชื่อยานพาหนะ', S.vehicle.name)}</div>
      ${vehStat(VEHICLES.find(v => v.n === S.vehicle.type))}${vmodBox('vehicle', c)}` : ''}</div>
    <p class="note">Vehicle Mod ได้จาก Commendation (หนึ่ง Mod ต่อหนึ่งแต้ม สูงสุดสามชิ้นต่อคัน) ตอนนี้ติดตั้งได้ ${c.vmodAllowed} ชิ้น ใช้ไป ${c.vmodUsed}</p>`;
  },

  final: c => `<h2>ขั้นที่ 12: ค่าการรบและรายละเอียดสุดท้าย</h2>
    ${weaponSummary(c.w, c)}
    <div class="sumbox">
      ${c.adult ? `<div><small>Body Durability</small><b>${c.haloMax}</b><small>15 + ${c.endB * 2} Endurance${c.robot ? ' + 5 Chassis' : ''}${c.hardEff ? ' + ' + c.hardEff + ' Hardening' : ''} ${sign(c.armor.halo)} เกราะ</small></div><div><small>รายได้ต่อ Episode</small><b>${fmt(c.income)}</b><small>เริ่มต้น ${fmt(c.start)} Credit (รับในแท็บกระเป๋า)</small></div>` : `<div><small>Halo Durability</small><b>${c.haloMax}</b><small>${c.cb ? `${c.cb.halo} Class + ${c.endB} Endurance${c.hardEff ? ' + ' + c.hardEff + ' Hardening' : ''} + ${c.armor.halo} เกราะ` : 'เลือก Class ก่อน'} <span class="prop" title="${esc(PROPOSALS[1][1])}">N-04</span></small></div>`}
      <div><small>Combat Training ยิง</small><b>${sign(c.ctR)}</b><small>Marksmanship ${c.sk.Marksmanship.v}%</small></div>
      <div><small>Combat Training ประชิด</small><b>${sign(c.ctM)}</b><small>Self-Defense ${c.sk['Self-Defense'].v}%</small></div>
      <div><small>Armor Penalty</small><b>${c.ap || 0}</b></div>
    </div>
    <div class="cols">${c.adult ? '' : fld('haloLook', 'รูปลักษณ์ของ Halo (สี รูปร่าง สิ่งที่ไม่เหมือนใคร)', S.haloLook)}${fld('momotalk', 'ข้อความแนะนำตัวใน MomoTalk', S.momotalk)}${fld('relation', 'ความสัมพันธ์กับตัวละครของผู้เล่นอื่น', S.relation)}</div>
    ${area('notes', 'บันทึกอื่น ๆ', S.notes)}
    <div class="card"><div class="band">Supernal Power (ไม่บังคับ)</div>
    ${c.canPower ? `<p class="note" style="margin:0 0 8px">Supernal หรือ Lore เกิน 60% เสนอพลังได้หนึ่งอย่าง Archiver เป็นคนอนุมัติ ค่า Manifest = Subject × 6 / 4 / 2</p>
      <div class="cols">${fld('power.name', 'ชื่อพลัง', S.power.name)}${fld('power.what', 'พลังนี้ทำอะไร (ประโยคเดียว)', S.power.what)}${fld('power.source', 'มันมาจากไหน', S.power.source)}${fld('power.cost', 'ราคาหรือผลข้างเคียงทุกครั้งที่ใช้', S.power.cost)}
      <label class="fld"><span>Subject ที่ใช้ Manifest</span><select data-f="power.subject" id="f_pw_subj">${SUBJECTS.map(s => `<option value="${s.id}"${S.power.subject === s.id ? ' selected' : ''}>${s.name} (${c.subj[s.id]})</option>`).join('')}</select></label></div>
      <div class="cols">${area('power.minor', `Minor (${c.subj[S.power.subject] * 6}%)`, S.power.minor, 'ผลเล็ก ใช้กับตัวเองหรือเป้าหมายใกล้ตัว')}${area('power.major', `Major (${c.subj[S.power.subject] * 4}%)`, S.power.major, 'ผลชัดเจน ใช้กับคนอื่นหรือพื้นที่เล็ก')}${area('power.grand', `Grand (${c.subj[S.power.subject] * 2}%)`, S.power.grand, 'ผลใหญ่ เปลี่ยนฉาก')}</div>
      ${c.power2 ? `<div class="cols">${fld('power2.name', 'ชื่อพลังที่สอง', S.power2.name)}${fld('power2.what', 'พลังที่สองทำอะไร', S.power2.what)}</div>` : ''}`
      : `<p class="note" style="margin:0">ต้องมี Supernal หรือ Lore เกิน 60% (ตอนนี้ Supernal ${c.sk.Supernal.v}%, Lore ${c.sk.Lore.v}%)</p>`}</div>
    ${checklist(c)}`,
};

function techCard(t, on, adv) {
  return `<div class="tech" aria-pressed="${on}"><header><h4>${esc(t.name)}</h4><span class="cost">(${esc(t.cost)})</span>${t.tags.map(g => `<span class="tg">${esc(g)}</span>`).join('')}
    <label><input type="checkbox" data-techpick="${esc(t.name)}"${on ? ' checked' : ''}> เลือก</label></header>
    <p>${md(t.text)}</p><p class="adv"><b>ขั้นสูง${adv ? ' (ปลดล็อกแล้ว)' : ''}:</b> ${md(t.adv)}</p></div>`;
}
function vehStat(v) {
  if (!v) return '';
  return `<table><tbody><tr><th>Durability</th><th>DR</th><th>Move</th><th>ที่นั่ง</th><th>Cover ผู้โดยสาร</th><th>Ram</th></tr>
  <tr><td class="n">${v.dur}</td><td class="n">${v.dr}</td><td>${esc(v.move)}</td><td>${esc(v.seats)}</td><td>${esc(v.cover)}</td><td>${esc(v.ram)}</td></tr></tbody></table>
  ${v.gun ? `<p class="note">อาวุธติดตั้ง: ${esc(v.gun)}</p>` : ''}${v.note ? `<p class="note">${esc(v.note)}</p>` : ''}`;
}
function vmodBox(key, c, max = 3) {
  const v = S[key];
  return `<details class="card"><summary>Vehicle Mods (${v.mods.length}/${max})</summary><div class="checks">${VMODS.map(([n, e]) => `<label class="ck"><input type="checkbox" data-vmod="${key}" value="${esc(n)}"${v.mods.includes(n) ? ' checked' : ''}><span><b>${esc(n)}</b><small>${esc(e)}</small></span></label>`).join('')}</div>
  ${c.vmodUsed > c.vmodAllowed ? '<p class="warn">ติด Mod เกินจำนวนที่ซื้อด้วย Commendation</p>' : ''}</details>`;
}
function weaponSummary(w, c) {
  if (!w) return '<p class="warn">ยังไม่ได้เลือกอาวุธ</p>';
  return `<div class="card"><div class="band">${esc(S.weapon.name || w.w.name)} · ${esc(w.w.name)}</div>
    <div class="sumbox"><div><small>Attack</small><b>d20 ${sign(w.atk)}</b><small>Combat Training ${sign(w.ct)}${w.atk - w.ct ? ', อื่น ๆ ' + sign(w.atk - w.ct) : ''}</small></div>
    <div><small>ดาเมจ</small><b>${esc(w.dmgStr)}</b><small>คูณจำนวน Hit</small></div>
    <div><small>Range</small><b>${w.range}</b><small>${w.range * 30} ft</small></div>
    <div><small>ธาตุ</small><b>${esc(c.wEls.join(' / '))}</b></div></div>
    <p class="note">Traits: ${esc(w.traits.join(', ') || '—')}${w.crit < 20 ? ` · Critical ${w.crit}–20` : ''}${w.thrown ? ` · ขว้าง: ${esc(w.thrown)}` : ''}${w.cond.length ? ' · มีเงื่อนไข: ' + esc(w.cond.join(', ')) : ''}</p></div>`;
}
function checklist(c) {
  const items = stepsOf(c).map(([id, n, l]) => [n, l, stepStatus(id, c)]);
  return `<div class="card"><div class="band">ตรวจความครบ</div>${items.map(([n, l, st]) => `<p>${st === 'done' ? '✓' : st === 'bad' ? '⚠' : '○'} ขั้น ${n} ${l}${st === 'bad' ? ' <span class="note">(มีค่าเกินกติกา)</span>' : ''}</p>`).join('')}</div>`;
}

// ===================== dice =====================
// โบนัสมีเงื่อนไขของตัวละครไร้ Halo ให้ติ๊กตอนทอย
function condList(k, c) {
  if (!c.adult) return '';
  const l = [];
  if (k === 'Driving') l.push([10, 'ใบขับขี่: รถยนต์และรถบรรทุก']);
  if (S.affil && S.affil !== 'none' && (k === 'Social' || k === 'Speech')) l.push([10, `Local Ties: คุยกับคนของ ${c.aff?.short || 'Schale'}`]);
  if (c.bg?.id === 'schale' && k === 'Social') l.push([10, 'Schale ID Card: อ้างชื่อ Schale']);
  if (S.edges.includes("Outsider's Eye") && S.origin === 'outsider' && (k === 'Recon' || k === 'Lore')) l.push([20, "Outsider's Eye: สิ่งผิดปกติของโลก"]);
  return l.map(([v, t]) => `<label class="ck"><input type="checkbox" data-cond="${v}"><span><b>+${v}%</b><small>${esc(t)}</small></span></label>`).join('');
}
const condBonus = box => sum([...box.querySelectorAll('[data-cond]:checked')].map(x => +x.dataset.cond));
function rollD100Modal(k) {
  const c = calc(S);
  const val = c.sk[k].v;
  const sp = c.specOf(k);
  openModal(`${k} ${val}%`, `<p class="note">${esc(SKILL_INFO[k])}${sp.length ? ` · Specialty: ${esc(sp.map(x => x.name).join(', '))} (กลับหลักได้)` : ''}</p>
   <div class="dice">${[['Simple', 20], ['Easy', 10], ['Average', 0], ['Hard', -10], ['Painful', -20]].map(([n, m]) => `<button type="button" class="btn sm${m === 0 ? ' pri' : ''}" data-diff="${m}">${n} ${m ? sign(m) + '%' : ''}</button>`).join('')}</div>
   <label class="fld"><span>ตัวปรับอื่น (%)</span><input id="rmod" type="number" value="0" inputmode="numeric"></label>
   ${condList(k, c)}
   <div id="rout"></div>`, box => {
    let diff = 0;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-diff]'); if (!b) return;
      diff = +b.dataset.diff;
      box.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('pri', x === b));
      const target = Math.max(1, val + diff + (+$('#rmod').value || 0) - (c.hurt ? 10 : 0) + condBonus(box));
      const r = rnd(100);
      const flip = r < 100 && sp.length ? (r % 10) * 10 + Math.floor(r / 10) : null;
      const best = flip != null && flip !== 0 && flip < r ? flip : r;
      const ok = best <= target && r !== 100;
      const dbl = r < 100 && r % 11 === 0;
      const tag = r === 100 ? 'Fumble' : dbl ? (ok ? 'Critical Success' : 'Fumble') : ok ? 'สำเร็จ' : 'ล้มเหลว';
      $('#rout').innerHTML = `<div class="res ${ok ? 'ok' : 'bad'}">${String(r).padStart(2, '0')}${flip != null && best === flip ? ` → ${String(flip).padStart(2, '0')}` : ''}<small>${tag} · เป้า ${target}%${c.hurt ? ` (${c.wounds[c.wAt].n} −10%)` : ''}</small></div>`;
    });
  });
}
function rollSubjectModal(id) {
  const c = calc(S); const sb = SUBJECTS.find(s => s.id === id); const v = c.subj[id];
  openModal(`Subject Test: ${sb.name} ${v}`, `<p class="note">ค่าเป้าหมาย = Subject × ตัวคูณ ไม่รับโบนัสเป็นเปอร์เซ็นต์</p>
   <div class="dice">${[['Simple', 8], ['Easy', 6], ['Average', 5], ['Hard', 4], ['Painful', 2]].map(([n, m]) => `<button type="button" class="btn sm" data-mul="${m}">${n} ×${m} = ${v * m}%</button>`).join('')}</div><div id="rout"></div>`, box => {
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-mul]'); if (!b) return;
      const t = v * +b.dataset.mul, r = rnd(100), ok = r <= t && r !== 100, dbl = r < 100 && r % 11 === 0;
      $('#rout').innerHTML = `<div class="res ${ok ? 'ok' : 'bad'}">${String(r).padStart(2, '0')}<small>${r === 100 ? 'Fumble' : dbl ? (ok ? 'Critical Success' : 'Fumble') : ok ? 'สำเร็จ' : 'ล้มเหลว'} · เป้า ${t}%</small></div>`;
    });
  });
}
function attackModal() {
  const c = calc(S); const w = c.w; if (!w) { ui.view = 'build'; ui.step = 'weapon'; render(); return; }
  const wpen = c.hurt ? -2 : 0;
  openModal(`${S.weapon.name || w.w.name}`, `
   <p><b>${esc(w.w.name)}</b> · ${esc(w.dmgStr)} · Range ${w.range} · ${esc(w.traits.join(', '))}</p>
   ${w.traits.map(t => TRAITS[t.replace(/ \(\d+\)/, '')] ? `<p class="note"><b>${esc(t)}</b>: ${esc(TRAITS[t.replace(/ \(\d+\)/, '')])}</p>` : '').join('')}
   ${w.atts.length ? `<p class="note">Attachments: ${esc(w.atts.map(a => a.n).join(', '))}</p>` : ''}${w.mods.length ? `<p class="note">Signature Mods: ${esc(w.mods.map(a => a.n).join(', '))}</p>` : ''}
   ${S.weapon.quirks.length || S.weapon.quirkNote ? `<p class="note">Quirk: ${esc(S.weapon.quirks.concat(S.weapon.quirkNote ? [S.weapon.quirkNote] : []).join(', '))}</p>` : ''}
   <div class="cols">
    <label class="fld"><span>Position เทียบเป้า</span><select id="aPos"><option value="4">สูงกว่าสองขั้น +4</option><option value="2">สูงกว่าหนึ่งขั้น +2</option><option value="0" selected>เท่ากัน 0</option><option value="-2">ต่ำกว่าหนึ่งขั้น −2</option><option value="-4">ต่ำกว่าสองขั้น −4</option></select></label>
    <label class="fld"><span>Guard ของเป้า</span><input id="aGuard" type="number" value="0" inputmode="numeric"></label>
    <label class="fld"><span>ตัวปรับอื่น (Aim, Technique)</span><input id="aMod" type="number" value="0" inputmode="numeric"></label>
    <label class="fld"><span>Fumble Range ของเป้า (1–3)</span><input id="aFum" type="number" value="1" min="1" max="3" inputmode="numeric"></label>
   </div>
   <p class="note">โบนัสถาวร ${sign(w.atk)}${wpen ? ` และ ${c.wounds[c.wAt].n} −2` : ''}${w.cond.length ? ' · ยังไม่รวม: ' + esc(w.cond.join(', ')) : ''}</p>
   <button type="button" class="btn pri" id="aRoll">ทอยโจมตี d20</button><div id="rout"></div>`, box => {
    box.querySelector('#aRoll').addEventListener('click', () => {
      const d = rnd(20), tot = d + w.atk + wpen + (+$('#aPos').value) + (+$('#aMod').value || 0) - (+$('#aGuard').value || 0);
      const fum = d <= (+$('#aFum').value || 1);
      let res, hits;
      if (fum) { res = 'Fumble พลาด และอีกฝ่ายได้ Punish'; hits = 0; }
      else if (d >= w.crit || tot >= 25) { res = 'Critical! Three Hits + ผลพิเศษ + Momentum +1'; hits = 3; }
      else if (tot <= 1) { res = 'Miss'; hits = 0; }
      else if (tot <= 5) { res = 'Scratch (ครึ่งดาเมจ)'; hits = 0.5; }
      else if (tot <= 11) { res = 'Hit'; hits = 1; }
      else if (tot <= 16) { res = 'Two Hits'; hits = 2; }
      else { res = 'Three Hits'; hits = 3; }
      let dmgTxt = '';
      if (hits) {
        const [n, f] = w.dice.split('d').map(Number); let roll = 0; for (let i = 0; i < n; i++) roll += rnd(f);
        const one = roll + w.flat;
        let total = hits === 0.5 ? Math.floor(one / 2) + (S.cls === 'Enforcer' ? 2 : 0) : one * hits;
        dmgTxt = `<small>ดาเมจ ${roll}${w.flat ? sign(w.flat) : ''} = ${one}${hits === 0.5 ? ' ÷ 2' + (S.cls === 'Enforcer' ? ' + 2 Killionaire' : '') : ' × ' + hits} → <b>${total}</b> ก่อนหัก DR</small>`;
      }
      $('#rout').innerHTML = `<div class="res ${hits ? 'ok' : 'bad'}">d20 ${d} → ${tot}<small>${res}</small>${dmgTxt}</div>`;
    });
  });
}

// ===================== portrait =====================
let picking = 'me';
function pickImage(kind) { picking = kind; $('#filePortrait').click(); }
$('#filePortrait').addEventListener('change', async e => {
  const f = e.target.files[0], F = FRAME[picking], kind = picking; e.target.value = '';
  if (!f) return;
  try {
    const url = URL.createObjectURL(f);
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const sc = Math.min(1, F.max / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    const px = /jpe?g/.test(f.type) ? [] : cx.getImageData(0, 0, cv.width, cv.height).data; // รูปพื้นหลังโปร่งใสต้องคงความโปร่งใสไว้
    let clear = false; for (let i = 3; i < px.length; i += 164) if (px[i] < 250) { clear = true; break; }
    F.src(clear ? cv.toDataURL('image/webp', 0.86) : cv.toDataURL('image/jpeg', 0.84));
    F.set(...F.def);
    onClose = null; changed(); frameModal(kind);
  } catch { openModal('อ่านรูปไม่ได้', '<p>ลองใช้ไฟล์ JPG, PNG หรือ WebP</p>'); }
});
function frameModal(kind) {
  const F = FRAME[kind]; let [src, x, y, z] = F.get(); z = +z || 1; x = +x; y = +y;
  if (!src) return pickImage(kind);
  const shown = [...document.querySelectorAll(F.box)].map(b => [b.clientWidth, b.clientHeight]).find(([w, h]) => w && h);
  const ratio = shown ? shown[0] / shown[1] : F.ratio;
  openModal(F.title, `<p class="note">ลากเพื่อเลื่อน ใช้สองนิ้วเพื่อซูม แตะสองครั้งเพื่อซูมเร็ว</p>
    <div class="crop ${F.cls}-crop" tabindex="0" role="application" aria-label="พื้นที่จัดรูป ใช้ปุ่มลูกศรเลื่อน เครื่องหมายบวกลบซูม" style="aspect-ratio:${ratio.toFixed(3)};width:min(100%,calc(52vh * ${ratio.toFixed(3)}))"><img class="${F.cls}" src="${esc(src)}" alt="" draggable="false"><i></i></div>
    <div class="zoomrow"><button type="button" class="btn sm" data-z="-1" aria-label="ซูมออก">−</button><input type="range" id="fz" min="-100" max="180" step="1" aria-label="ซูม"><button type="button" class="btn sm" data-z="1" aria-label="ซูมเข้า">+</button><output id="fzo"></output></div>
    <div class="navrow" style="border:0;padding:0"><span><button type="button" class="btn sm" data-fr="new">เปลี่ยนรูป</button> <button type="button" class="btn sm" data-fr="reset">รีเซ็ต</button> <button type="button" class="btn sm danger" data-fr="del">ลบรูป</button></span><button type="button" class="btn pri sm" data-close>เสร็จ</button></div>`, box => {
    const el = box.querySelector('.crop'), im = el.querySelector('img'), fit = kind === 'gun' ? Math.min : Math.max;
    const lim = v => Math.max(0, Math.min(100, v)), zl = v => Math.max(0.37, Math.min(6, v));
    const base = () => { const w = el.clientWidth, h = el.clientHeight, k = fit(w / (im.naturalWidth || 1), h / (im.naturalHeight || 1)); return { w, h, iw: im.naturalWidth * k, ih: im.naturalHeight * k }; };
    const draw = () => { im.style.cssText = imgStyle(x, y, z); $('#fz').value = Math.log(z) * 100; $('#fzo').textContent = Math.round(z * 100) + '%'; F.set(+x.toFixed(2), +y.toFixed(2), +z.toFixed(3)); };
    // ขอบซ้ายของรูป = p × (กรอบ − ซูม × รูป) จึงคิดย้อนกลับเป็น p ได้
    const place = (left, top) => { const b = base(), ox = b.w - z * b.iw, oy = b.h - z * b.ih; if (Math.abs(ox) > 1) x = lim(left / ox * 100); if (Math.abs(oy) > 1) y = lim(top / oy * 100); };
    const edge = () => { const b = base(); return [x / 100 * (b.w - z * b.iw), y / 100 * (b.h - z * b.ih)]; };
    const pan = (dx, dy) => { const [l, t] = edge(); place(l + dx, t + dy); };
    const zoom = (nz, mx, my) => { const [l, t] = edge(), k = (nz = zl(nz)) / z; z = nz; place(mx - (mx - l) * k, my - (my - t) * k); };
    const mid = () => [el.clientWidth / 2, el.clientHeight / 2];
    const pts = new Map(); let last = null, tap = 0, moved = 0;
    const look = () => { const r = el.getBoundingClientRect(), a = [...pts.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2 - r.left, y: (a[0].y + a[1].y) / 2 - r.top, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) } : a.length ? { x: a[0].x - r.left, y: a[0].y - r.top, d: 0 } : null; };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.focus({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = look(); if (pts.size === 1) moved = 0; else moved = 99; });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const n = look(); moved += Math.abs(n.x - last.x) + Math.abs(n.y - last.y);
      pan(n.x - last.x, n.y - last.y);
      if (n.d && last.d) zoom(z * n.d / last.d, n.x, n.y);
      last = n; draw();
    });
    const up = e => { if (!pts.delete(e.pointerId)) return; if (e.type === 'pointerup' && !pts.size && moved < 8) { if (e.timeStamp - tap < 320) { zoom(z > 1.6 ? 1 : z * 2, last.x, last.y); draw(); tap = 0; } else tap = e.timeStamp; } last = look(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(z * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); draw(); }, { passive: false });
    el.addEventListener('keydown', e => { const k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (k) pan(...k); else if (e.key === '+' || e.key === '=') zoom(z * 1.1, ...mid()); else if (e.key === '-') zoom(z / 1.1, ...mid()); else return; e.preventDefault(); draw(); });
    $('#fz').addEventListener('input', e => { zoom(Math.exp(e.target.value / 100), ...mid()); draw(); });
    box.firstElementChild.parentElement.onclick = e => {
      const b = e.target.closest('[data-z],[data-fr]'); if (!b) return;
      if (b.dataset.z) { zoom(z * (b.dataset.z > 0 ? 1.2 : 1 / 1.2), ...mid()); draw(); }
      if (b.dataset.fr === 'new') pickImage(kind);
      if (b.dataset.fr === 'reset') { [x, y, z] = F.def; draw(); }
      if (b.dataset.fr === 'del') { F.src(''); F.set(...F.def); closeModal(); }
    };
    im.complete ? draw() : im.addEventListener('load', draw);
  });
  onClose = () => { $('#mbody').onclick = null; changed(); };
}
const CAPS = { capSchool: ['ข้อความใต้รูปโรงเรียน', c => c.aff ? `เด็ก ๆ ที่ ${c.aff.short}` : ''], capMe: ['ข้อความใต้รูปตัวละคร', () => S.name], capTag: ['ข้อความเหนือชื่อ', c => c.school?.name || ''] };
function capModal(k) {
  const [t, d] = CAPS[k], c = calc(S);
  openModal(t, `<label class="fld"><span>เว้นว่างไว้เพื่อใช้ข้อความเดิม</span><input id="capIn" maxlength="60" value="${esc(S[k])}" placeholder="${esc(d(c))}"></label><button type="button" class="btn pri" data-close>เสร็จ</button>`, () => {
    const i = $('#capIn'); i.addEventListener('input', () => { S[k] = i.value.trim(); save(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') closeModal(); }); setTimeout(() => i.focus());
  });
  onClose = () => changed();
}
function profileHTML(c) {
  const row = (l, v) => v ? `<p><b>${l}</b><br>${esc(v)}</p>` : '';
  if (c.adult) return `${row('ชื่อ', S.name)}${row('Origin', originLabel(c))}${row('Background', [c.bg?.n, S.club].filter(Boolean).join(' · '))}${row('เป็นคนแบบไหน', S.concept)}${row('ทำไมมากับนักเรียนกลุ่มนี้', S.relation)}${row('หน้าที่ในทีม', S.teamRole)}${row('อยากได้', S.want)}${row('กลัว', S.fear)}${row('MomoTalk', S.momotalk)}${row('บันทึก', S.notes)}<button type="button" class="btn" data-go="concept">แก้ไขโปรไฟล์</button>`;
  return `${row('ชื่อ', S.name)}${row('โรงเรียน / ชั้นปี / ชมรม', [c.school?.name, 'ปี ' + S.year, S.club].filter(Boolean).join(' · '))}
   ${row('เธอเป็นคนแบบไหน', S.concept)}${row('หน้าที่ในทีม', S.teamRole)}${row('หลังเลิกเรียน', S.after)}${row('อยากได้', S.want)}${row('กลัว', S.fear)}
   ${row('Halo', S.haloLook)}${row('MomoTalk', S.momotalk)}${row('ความสัมพันธ์', S.relation)}${row('บันทึก', S.notes)}
   <button type="button" class="btn" data-go="concept" data-close>แก้ไขโปรไฟล์</button>`;
}
const profileModal = () => openModal(S.origin === 'student' ? 'Student Profile' : 'Profile', profileHTML(calc(S)));

// ===================== import / export =====================
async function exportJSON() {
  const data = JSON.stringify(S, null, 1);
  const name = (S.name || 'student').replace(/[\\/:*?"<>|\s]+/g, '_') + '.halo.json';
  try {
    const dl = await window.claude?.use?.('downloads');
    if (dl) { await dl.save({ filename: name, data }); return; }
  } catch {}
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch { copyModal(); }
}
function copyModal() {
  openModal('ข้อมูลตัวละคร', `<p class="note">คัดลอกข้อความนี้เก็บไว้ แล้ววางกลับด้วยเมนู "วางข้อมูลที่คัดลอกไว้"</p><textarea class="code" id="cpy" readonly></textarea><button type="button" class="btn pri" id="cpyb">คัดลอก</button>`, () => {
    $('#cpy').value = JSON.stringify(S);
    $('#cpyb').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#cpy').value); $('#cpyb').textContent = 'คัดลอกแล้ว'; } catch { $('#cpy').select(); } });
  });
}
function addSample() {
  const c = fix({ ...blank(), ...JSON.parse(JSON.stringify(SAMPLE_RICHTER)) });
  store.chars[c.id] = c; store.order.push(c.id); store.cur = c.id; S = c; ui.view = 'sheet'; ui.tab = 'info'; closeModal(); changed(); scrollTo({ top: 0 });
}
function importData(txt) {
  try {
    const d = JSON.parse(txt);
    const list = Array.isArray(d) ? d : d.chars ? Object.values(d.chars) : [d];
    let last;
    for (const x of list) { if (!x || typeof x !== 'object' || !x.subj) continue; const c = fix(x); c.id = uid(); c.camp = ''; store.chars[c.id] = c; store.order.push(c.id); last = c.id; }
    if (!last) throw 0;
    store.cur = last; S = store.chars[last]; ui.view = 'sheet'; closeModal(); changed();
  } catch { openModal('นำเข้าไม่ได้', '<p>ไฟล์นี้ไม่ใช่ข้อมูลตัวละครของเว็บนี้</p>'); }
}
$('#fileImport').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) importData(await f.text()); });

// ===================== events =====================
function setPath(path, val) { const ks = path.split('.'); let o = S; while (ks.length > 1) o = o[ks.shift()]; o[ks[0]] = val; }
function getPath(path) { return path.split('.').reduce((o, k) => o?.[k], S); }

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f !== undefined && t.tagName !== 'SELECT') { setPath(t.dataset.f, t.value); changed(false); }
  else if (t.id === 'pCond' || t.id === 'stCond') { S.play.cond = t.value; save(); }
  else if (t.dataset.inv !== undefined) { S.inv[+t.dataset.inv][t.dataset.k] = t.value; save(); }
  else if (t.dataset.spspec !== undefined && t.tagName === 'INPUT') { S.spSpecs[+t.dataset.spspec][t.dataset.k] = t.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.closest('#modal')) return;
  if (d.f !== undefined && t.tagName === 'SELECT') {
    setPath(d.f, d.f === 'year' ? +t.value : t.value);
    if (d.f === 'free.type') S.free.mods = [];
    changed();
  } else if (d.f !== undefined) save();
  else if (d.spspec !== undefined) { S.spSpecs[+d.spspec][d.k] = t.value; if (t.tagName === 'SELECT') changed(); else save(); }
  else if (d.techpick) { S.techs = t.checked ? [...new Set([...S.techs, d.techpick])] : S.techs.filter(x => x !== d.techpick); changed(); }
  else if (d.ex) { S.ex = d.ex; changed(); }
  else if (d.att) { S.weapon.att = t.checked ? [...S.weapon.att, d.att] : S.weapon.att.filter(x => x !== d.att); changed(); }
  else if (d.mod) { S.weapon.mods = t.checked ? [...S.weapon.mods, d.mod] : S.weapon.mods.filter(x => x !== d.mod && !(d.mod === 'Specialized Ammunition' && x === 'Feed Switch')); changed(); }
  else if (d.quirk) { S.weapon.quirks = t.checked ? [...S.weapon.quirks, d.quirk] : S.weapon.quirks.filter(x => x !== d.quirk); changed(); }
  else if (d.side) { S.sidearm = d.side; changed(); }
  else if (d.util !== undefined) { S.utils[+d.util] = t.value; changed(); }
  else if (d.vmod) { const v = S[d.vmod]; v.mods = t.checked ? [...v.mods, t.value] : v.mods.filter(x => x !== t.value); changed(); }
  else if (d.act === 'vtrade') { S.vehicle.trade = t.checked; if (t.checked) S.utils = S.utils.slice(0, calc(S).utilSlots); changed(); }
  else if (d.mark) { S.marks[d.mark] = t.checked; save(); }
  else if (d.train) { S.train[d.train] = Math.max(0, +t.value || 0); save(); }
  else if (t.id === 'ckind') $('#cextra').innerHTML = commendExtra(t.value);
});

document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-mom]'); if (!b) return;
  const d = b.dataset;
  if (d.view) { ui.phone = false; ui.view = d.view; closeModal(); render(); scrollTo({ top: 0 }); return; }
  if (d.go) { ui.phone = false; ui.view = 'build'; ui.step = d.go; closeModal(); render(); scrollTo({ top: 0 }); return; }
  if (d.step) { ui.step = d.step; render(); document.querySelector('.pane')?.scrollIntoView({ block: 'start' }); return; }
  if (d.tab) { ui.tab = d.tab; render(); return; }
  if (d.mt !== undefined) { ui.mt = d.mt; ui.mas = false; render(); if (contact(d.mt)) chatEnd(); return; }
  if (d.mtab) { ui.mtab = d.mtab; render(); return; }
  if (d.mdel !== undefined) {
    const log = ui.mt === 'team' ? S.teamLog : contact(ui.mt).msgs, m = log[+d.mdel];
    openModal('ลบข้อความนี้หรือไม่', `<p>${esc(m.x)}</p><button type="button" class="btn danger" id="mdx">ลบ</button>`, () => { $('#mdx').onclick = () => { log.splice(log.indexOf(m), 1); closeModal(); changed(); }; });
    return;
  }
  if (d.app) {
    if (d.app === 'momo') ui.mt = '';
    ui.app = d.app;
    if (S.origin === 'student') { ui.phone = true; ui.tab = 'info'; }
    render();
    $('.phone .scr')?.classList.add('open');
    $('.phone .pback, .phone .app')?.focus({ preventScroll: true });
    if (d.app !== 'home' && S.origin !== 'student') $('.phone')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  if (d.cap) { capModal(d.cap); return; }
  if (d.nav) { ui.mt = ''; const o = store.order; store.cur = o[(o.indexOf(store.cur) + +d.nav + o.length) % o.length]; S = store.chars[store.cur]; changed(); return; }
  if (d.momd) { S.play.mom = Math.min(5, (+S.play.mom || 0) + 1); changed(); return; }
  if (d.origin) { if (S.origin !== d.origin) { S.origin = d.origin; S.play.wound = 0; S.play.halo = null; S.edges = S.edges.filter(n => { const x = ADULT_EDGES.find(y => y.n === n); return x && (!x.only || x.only === S.origin); }); } changed(); return; }
  if (d.kind) { S.kind = d.kind; S.play.halo = null; changed(); return; }
  if (d.bg) { S.bg = d.bg; changed(); return; }
  if (d.affil) { S.affil = d.affil; changed(); return; }
  if (d.edge) { S.edges = S.edges.includes(d.edge) ? S.edges.filter(x => x !== d.edge) : [...S.edges, d.edge]; changed(); return; }
  if (d.school) { S.school = d.school; changed(); return; }
  if (d.cls) { if (S.cls !== d.cls) { S.cls = d.cls; S.sub = ''; S.techs = []; S.ex = ''; } changed(); return; }
  if (d.sub) { if (S.sub !== d.sub) { S.sub = d.sub; S.techs = []; S.ex = ''; S.free = { type: '', name: '', mods: [] }; } changed(); return; }
  if (d.wpn) { if (S.weapon.type !== d.wpn) { S.weapon.type = d.wpn; S.weapon.att = []; S.weapon.mods = []; S.sidearm = 'ไม่มี'; } changed(); return; }
  if (d.choose) { S.weapon.choose = d.choose; changed(); return; }
  if (d.armor) { S.armor = d.armor; changed(); return; }
  if (d.inc) {
    const [grp, key] = d.inc.split('.'), dv = +d.d;
    if (grp === 'subj') S.subj[key] = Math.max(1, Math.min(10, S.subj[key] + dv));
    if (grp === 'sp') S.sp[key] = Math.max(0, (S.sp[key] || 0) + dv);
    if (grp === 'spSubj') S.spSubj[key] = Math.max(0, (S.spSubj[key] || 0) + dv);
    changed(); return;
  }
  if (d.mom) { const n = +d.mom; S.play.mom = S.play.mom === n ? n - 1 : n; changed(); return; }
  if (d.wound !== undefined) { S.play.wound = +d.wound; changed(); return; }
  if (d.hp) { const c = calc(S); const cur = S.play.halo == null ? c.haloMax : S.play.halo; S.play.halo = Math.max(0, Math.min(c.haloMax, cur + +d.hp)); if (S.play.halo === 0 && !S.play.wound) S.play.wound = 1; changed(); return; }
  if (d.cr) {
    const a = Math.abs(Math.round(+$('#crAmt').value || 0)); if (!a) { $('#crAmt').focus(); return; }
    money(a * +d.cr, $('#crNote').value.trim()); changed(); return;
  }
  if (d.lundo) { const i = S.ledger.findIndex(x => x.id === d.lundo); if (i > -1) { S.credit -= S.ledger[i].amt; S.ledger.splice(i, 1); } changed(); return; }
  if (d.buy !== undefined) { const [n, , pr] = shopList()[+d.buy]; if ((+S.credit || 0) < pr) return; money(-pr, 'ซื้อ ' + n); addInv(n); changed(); return; }
  if (d.iq !== undefined) { const x = S.inv[+d.iq]; x.q = Math.max(0, (+x.q || 0) + +d.d); changed(); return; }
  if (d.idel !== undefined) { S.inv.splice(+d.idel, 1); changed(); return; }
  if (d.ce) { S.commendEarned = Math.max(0, (+S.commendEarned || 0) + +d.ce); changed(); return; }
  if (d.exth) { S.exTh = Math.max(1, (+S.exTh || EX_THRESHOLD) + +d.exth); changed(); return; }
  if (d.cdel !== undefined) { const [gone] = S.commends.splice(+d.cdel, 1); if (gone?.k === 'edge') S.edges = S.edges.filter(n => n !== gone.name); changed(); $('#cextra').innerHTML = commendExtra($('#ckind').value); return; }
  if (d.spdel !== undefined) { S.spSpecs.splice(+d.spdel, 1); changed(); return; }
  if (d.roll) { rollD100Modal(d.roll); return; }
  if (d.subj) { rollSubjectModal(d.subj); return; }
  if (d.tech || d.common) {
    if (d.common) { const t = COMMON.find(x => x.name === d.common); openModal(t.name, `<table><tbody>${t.lv.map((l, i) => `<tr><td>ระดับ ${i + 1}</td><td>${esc(l)}</td></tr>`).join('')}</tbody></table><p class="note">Class: ${esc(t.cls)} · ราคา 1 Momentum</p>`); return; }
    const t = calc(S).sub?.techs.find(x => x.name === d.tech); if (t) openModal(t.name, techCard(t, true, calc(S).adv.has(t.name)).replace(/<label>.*?<\/label>/, '')); return;
  }
  if (d.show) { showInfo(d.show); return; }
  switch (d.act) {
    case 'portrait': S.portrait ? frameModal('me') : pickImage('me'); break;
    case 'gunpic': S.weapon.img ? frameModal('gun') : pickImage('gun'); break;
    case 'stats': statsModal(); break;
    case 'cnew': contactModal(); break;
    case 'cedit': contactModal(contact(ui.mt)); break;
    case 'mas': { ui.mas = !ui.mas; const v = $('#mtext').value; render(); $('#mtext').value = v; break; }
    case 'power': powerModal(); break;
    case 'phoneoff': ui.phone = false; render(); break;
    case 'tophone': $('.phone').scrollIntoView({ block: 'center', behavior: 'smooth' }); break;
    case 'noportrait': S.portrait = ''; changed(); break;
    case 'frame': frameModal('me'); break;
    case 'profile': profileModal(); break;
    case 'attack': attackModal(); break;
    case 'spadd': S.spSpecs.push({ skill: ALL_SKILLS[0], name: '' }); changed(); break;
    case 'breather': { const c = calc(S); const r = rnd(6); const cur = S.play.halo == null ? c.haloMax : S.play.halo; S.play.halo = Math.min(c.haloMax, cur + r); changed(); openModal('Breather', `<div class="res ok">+${r}<small>Halo ${S.play.halo} / ${c.haloMax}</small></div>`); break; }
    case 'rest': S.play = { ...S.play, halo: null, mom: 0, cond: '' }; changed(); break;
    case 'hpset': { const c = calc(S); openModal('ตั้งค่า ' + c.hp, `<label class="fld"><span>${c.hp} ปัจจุบัน (สูงสุด ${c.haloMax})</span><input id="hpv" type="number" min="0" max="${c.haloMax}" value="${S.play.halo ?? c.haloMax}" inputmode="numeric"></label><button type="button" class="btn pri" id="hpok">ตกลง</button>`, () => $('#hpok').addEventListener('click', () => { S.play.halo = Math.max(0, Math.min(c.haloMax, +$('#hpv').value || 0)); closeModal(); changed(); })); break; }
    case 'mact': openModal('Momentum Actions', `<p class="note">ใช้ได้หนึ่งครั้งต่อเทิร์น ไม่นับเป็น Action · Momentum สูงสุด 5 ต่อคน</p><table><tbody>${MOMENTUM_ACTIONS.map(m => `<tr><td><b>${m[0]}</b></td><td class="n">${m[1]}</td><td>${m[2]}</td></tr>`).join('')}</tbody></table>`); break;
    case 'cadd': {
      const k = $('#ckind').value; const v1 = $('#cx1')?.value, v2 = $('#cx2')?.value, v3 = $('#cx3')?.value;
      const x = { k };
      if (k === 'skill') x.skill = v1;
      if (k === 'spec') { x.skill = v1; x.name = v2 || ''; }
      if (k === 'subject') x.subj = v1;
      if (k === 'tech') { x.name = v1 || ''; if (v1 && !S.techs.includes(v1)) S.techs.push(v1); }
      if (k === 'adv') { if (!v1) return; x.name = v1; }
      if (k === 'edge') { if (!v1) return; x.name = v1; S.edges.push(v1); }
      if (k === 'common') { x.name = v1; x.level = +v2 || 1; x.label = v3 || ''; }
      if (k === 'element') { x.target = v1; x.el = v2; }
      if (k === 'other') { x.note = v1 || ''; x.cost = +v2 || 0; }
      S.commends.push(x); changed(); $('#ckind').value = k; $('#cextra').innerHTML = commendExtra(k); break;
    }
    case 'invadd': { const n = $('#invN').value.trim(); if (!n) { $('#invN').focus(); return; } addInv(n, Math.max(1, +$('#invQ').value || 1)); changed(); break; }
    case 'buyother': { const n = $('#buyN').value.trim(), pr = Math.max(0, Math.round(+$('#buyP').value || 0)); if (!n) { $('#buyN').focus(); return; } money(-pr, 'ซื้อ ' + n); addInv(n); changed(); break; }
    case 'startcr': { const v = calc(S).start; money(v, 'เงินเริ่มต้น'); S.ledger[S.ledger.length - 1].id = 'start'; changed(); break; }
    case 'income': money(calc(S).income, 'รายได้ประจำ Episode'); changed(); break;
    case 'richter': addSample(); break;
    case 'firstaid': {
      const c = calc(S), d6 = rnd(6), r = c.robot ? d6 : d6 + 2;
      const cur = S.play.halo == null ? c.haloMax : S.play.halo; S.play.halo = Math.min(c.haloMax, cur + r); changed();
      openModal(c.robot ? 'Duct Tape' : 'First Aid Kit', `<div class="res ok">+${r}<small>Body ${S.play.halo} / ${c.haloMax}</small></div><p class="note">Body Wound ที่มีอยู่ยังไม่หาย อย่าลืมติ๊กว่าใช้ของไปแล้วใน Utility Items</p>`); break;
    }
    case 'clearmarks': S.marks = {}; changed(); break;
  }
});

function showInfo(what) {
  const c = calc(S);
  if (what === 'ex') {
    if (!c.sub) return openModal('EX Skill', '<p>เลือก Class และ Subclass ก่อน</p>');
    const e = c.sub.ex.find(x => x.name === S.ex);
    return openModal('EX Technique', `${!c.exOn ? `<p class="warn">ยังล็อก ใช้ Commendation ไป ${c.spent} จาก ${+S.exTh || EX_THRESHOLD} แต้ม <span class="prop" title="${esc(PROPOSALS[0][1])}">ข้อเสนอ</span></p>` : ''}
      ${c.sub.ex.map(x => `<div class="tech" aria-pressed="${x.name === S.ex}"><header><h4>${esc(x.name)}</h4><span class="cost">${esc(x.cost)}</span></header><p>${md(x.text)}</p>${x.over ? `<p class="adv"><b>${esc(x.over.name)}</b> (${esc(x.over.cost)})${c.exOver && x.name === S.ex ? ' ปลดล็อกแล้ว' : ''}: ${md(x.over.text)}</p>` : ''}</div>`).join('')}
      ${c.exOn && !e ? '<button type="button" class="btn pri" data-go="sub">เลือก EX</button>' : ''}`);
  }
  if (what === 'cls') return openModal('Class Passive', c.cd ? `<p><b>${esc(c.cd.passive.name)}</b></p><p>${md(c.cd.passive.text)}</p>` : '<p>เลือก Class ก่อน</p>');
  if (what === 'subp') return openModal('Subclass Passive', c.sub ? `<p><b>${esc(c.sub.passive.name)}</b></p><p>${md(c.sub.passive.text)}</p>` : '<p>เลือก Subclass ก่อน</p>');
  if (what === 'vt') return openModal('Vehicle Talent', c.sub ? `<p><b>${esc(c.sub.vt.name)}</b></p><p><b>เดินเท้า:</b> ${md(c.sub.vt.foot)}</p><p><b>${esc(c.sub.vt.vlabel || 'บนยานพาหนะ')}:</b> ${md(c.sub.vt.veh)}</p>` : '<p>เลือก Subclass ก่อน</p>');
  if (what === 'armor') return openModal('เกราะ', `<p><b>${esc(S.armor)}</b> ${c.hp} ${sign(c.armor.halo)}, Armor Penalty ${c.armor.ap}</p><p class="note">${esc(c.armor.e)}</p>
    <p>Defense Type: <b>${esc(c.armorEl)}</b> ${esc(DEF_WEAK[c.armorEl])}</p>${c.side.dr || c.side.ap ? `<p>${esc(S.sidearm)}: ${esc(c.side.e)}</p>` : ''}<button type="button" class="btn" data-go="gear">เปลี่ยนเกราะ</button>`);
  if (what === 'util') {
    const own = S.utils.filter(Boolean), items = [...own, ...c.kit.map(x => x[0])];
    const used = S.play.used || {};
    return openModal('Utility Items', `<p class="note">ใช้ได้หนึ่งครั้งต่อการรบ ใช้ 1 Action ติ๊กเมื่อใช้แล้ว</p>${items.map((n, i) => { const u = UTILITIES.find(x => x[0] === n); return `<label class="ck"><input type="checkbox" data-used="${i}"${used[i] ? ' checked' : ''}><span><b>${esc(n)}${i >= own.length ? ` (${esc(c.kit[i - own.length][1])})` : ''}</b><small>${esc(u?.[1] || (n === c.bg?.item ? c.bg.e : ''))}</small></span></label>`; }).join('')}
      <div class="navrow" style="border:0"><button type="button" class="btn sm" id="ureset">จบการรบ เติมคืนทั้งหมด</button><button type="button" class="btn sm" data-go="gear">แก้ไขของใช้</button></div>`, box => {
      box.addEventListener('change', e => { const i = e.target.dataset.used; if (i !== undefined) { S.play.used = { ...(S.play.used || {}), [i]: e.target.checked }; save(); } });
      $('#ureset').addEventListener('click', () => { S.play.used = {}; save(); box.querySelectorAll('[data-used]').forEach(x => x.checked = false); });
    });
  }
  if (what === 'veh') {
    if (!c.vehs.length) return openModal('ยานพาหนะ', '<p>ยังไม่มียานพาหนะ แลก Utility หนึ่งช่องได้</p><button type="button" class="btn" data-go="gear">เลือกยานพาหนะ</button>');
    return openModal('ยานพาหนะ', c.vehs.map(v => { const st = VEHICLES.find(x => x.n === v.type); const plus = (v.mods || []).map(m => VMODS.find(x => x[0] === m)?.[2]).filter(Boolean); const dur = st ? st.dur + sum(plus.map(p => p.dur || 0)) : 0, dr = st ? st.dr + sum(plus.map(p => p.dr || 0)) : 0;
      return `<div class="card"><div class="band">${esc(v.name || v.type || 'ยังไม่เลือก')}${v.free ? ' (ฟรี)' : ''}</div>${st ? `<p>${esc(st.n)} · Durability <b>${dur}</b> · DR <b>${dr}</b> · Move ${esc(st.move)} · Ram ${esc(st.ram)}</p>${st.gun ? `<p class="note">อาวุธ: ${esc(st.gun)}</p>` : ''}` : ''}${v.mods?.length ? `<p class="note">Mods: ${esc(v.mods.join(', '))}</p>` : ''}</div>`; }).join('') + (c.sub ? `<p><b>${esc(c.sub.vt.name)}</b> ${esc(c.sub.vt.vlabel || 'บนยานพาหนะ')}: ${md(c.sub.vt.veh)}</p>` : ''));
  }
}

$('#pick').addEventListener('change', e => { ui.mt = ''; store.cur = e.target.value; S = store.chars[store.cur]; changed(); });
$('#btnNew').addEventListener('click', () => { const c = blank(); store.chars[c.id] = c; store.order.push(c.id); store.cur = c.id; S = c; ui.view = 'build'; ui.step = 'concept'; changed(); });
for (const b of document.querySelectorAll('.mode button')) b.addEventListener('click', () => { ui.view = b.dataset.view; if (ui.view === 'camp') Camp.show(); render(); });
$('#btnMenu').addEventListener('click', e => { e.stopPropagation(); $('#menu').hidden = !$('#menu').hidden; });
document.addEventListener('click', e => { if (!e.target.closest('#menu')) $('#menu').hidden = true; });
$('#menu').addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act; $('#menu').hidden = true;
  if (a === 'export') exportJSON();
  if (a === 'richter') addSample();
  if (a === 'copy') copyModal();
  if (a === 'import') $('#fileImport').click();
  if (a === 'paste') openModal('วางข้อมูลตัวละคร', '<textarea class="code" id="pst" placeholder="วางข้อความ JSON ที่นี่"></textarea><button type="button" class="btn pri" id="pstok">นำเข้า</button>', () => $('#pstok').addEventListener('click', () => importData($('#pst').value)));
  if (a === 'dup') { const c = fix(JSON.parse(JSON.stringify(S))); c.id = uid(); c.camp = ''; c.name = (c.name || 'นักเรียน') + ' (สำเนา)'; store.chars[c.id] = c; store.order.push(c.id); store.cur = c.id; S = c; changed(); }
  if (a === 'del' && S === Camp.guest) openModal('ลบตัวละครนี้ไม่ได้', '<p>ตัวละครนี้เป็นของผู้เล่น ถ้าไม่ต้องการให้อยู่ใน campaign ให้กดนำออกจากหน้า Campaign</p>');
  else if (a === 'del') openModal('ลบตัวละคร', `<p>ลบ "${esc(S.name || 'ตัวละครไม่มีชื่อ')}" ออกจากเบราว์เซอร์นี้${S.camp ? 'และออกจาก campaign' : ''}? ส่งออกไฟล์ไว้ก่อนถ้ายังอยากเก็บ</p><div class="navrow" style="border:0"><button type="button" class="btn" data-close>ยกเลิก</button><button type="button" class="btn pri" id="delok" style="background:var(--red);border-color:var(--red)">ลบ</button></div>`, () => $('#delok').addEventListener('click', () => {
    Camp.drop(S); delete store.chars[S.id]; store.order = store.order.filter(id => id !== S.id);
    if (!store.order.length) { const c = blank(); store.chars[c.id] = c; store.order.push(c.id); }
    store.cur = store.order[0]; S = store.chars[store.cur]; closeModal(); changed();
  }));
});
$('#btnProposals').addEventListener('click', () => openModal('ตัวเลขที่ยังเป็นข้อเสนอ', `<p class="note">ตัวเลขเหล่านี้ใช้ตามร่างหนังสือล่าสุด แต่ยังไม่ยืนยันหรือยังไม่ผ่านการทดสอบเล่น ถ้าเปลี่ยนในหนังสือ ให้แก้ไฟล์ data.js</p>${PROPOSALS.map(p => `<p><span class="prop">ข้อเสนอ</span> <b>${esc(p[0])}</b><br><span class="note">${esc(p[1])}</span></p>`).join('')}`));

// ===================== boot =====================
function start(data) { loadStore(data); if (ui.view === 'camp' || location.hash.includes('r=')) ui.view = 'camp'; render(); Camp.boot(); }
if (hot?.ready) hot.ready(start); else start(hot?.data ?? null);
