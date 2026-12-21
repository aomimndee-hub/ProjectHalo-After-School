{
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
  haloLook: '', momotalk: '', relation: '', notes: '', portrait: '', px: 50, py: 25,
  school: '', subj: { civics: 1, drill: 1, physical: 1, sciences: 1, technical: 1 },
  sp: {}, spSubj: {}, spSpecs: [], pSpec: { skill: '', name: '' },
  cls: '', sub: '', techs: [], ex: '',
  weapon: { type: '', name: '', att: [], mods: [], el1: 'Mystic', el2: 'Pierce', quirks: [], quirkNote: '', choose: 'Parry' },
  sidearm: 'ไม่มี', armor: 'Uniform', utils: [], vehicle: { trade: false, type: '', name: '', mods: [] }, free: { type: '', name: '', mods: [] },
  power: { name: '', what: '', source: '', cost: '', subject: 'sciences', minor: '', major: '', grand: '' },
  power2: { name: '', what: '', subject: 'sciences' },
  commendEarned: 0, commends: [], credit: 0, ledger: [], inv: [], exTh: EX_THRESHOLD, train: {}, marks: {},
  play: { halo: null, mom: 0, wound: 0, cond: '', used: {}, vdur: null },
});

// ===================== storage =====================
let store = { chars: {}, order: [], cur: null };
let ui = { view: 'sheet', tab: 'info', step: 'concept' };
let S;
let saveTimer;
const canLS = (() => { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; } catch { return false; } })();

function fix(c) { // fill fields missing in older saves
  const b = blank();
  for (const k in b) if (c[k] === undefined) c[k] = b[k];
  for (const k of ['weapon', 'vehicle', 'free', 'power', 'play', 'subj']) for (const j in b[k]) if (c[k][j] === undefined) c[k][j] = b[k][j];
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
  c.school = SCHOOLS.find(x => x.id === s.school);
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
    const bonus = c.school?.bonus.find(b => b[0] === k)?.[1] || 0;
    const create = base + (s.sp[k] || 0) + bonus;
    const later = (plus10[k] || 0) + (+s.train[k] || 0);
    c.sk[k] = { base, bonus, sp: s.sp[k] || 0, create, over: create > 80, later, v: later ? Math.min(90, create + later) : create };
  }
  // specialties
  c.specs = [];
  if (c.school) c.specs.push({ skill: c.school.spec[0], name: c.school.spec[1], src: 'โรงเรียน' });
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
  if (c.cb) {
    const raw = c.cb.halo + endB;
    c.hardEff = Math.min(c.hard * 5, Math.max(0, c.cb.maxHalo - raw));
    c.haloCore = raw + c.hardEff;
  } else { c.hardEff = 0; c.haloCore = endB; }
  c.endB = endB;
  c.haloMax = c.haloCore + c.armor.halo;
  c.ap = c.armor.ap + (c.side.ap || 0);
  if (s.sub === 'Juggernaut' && s.armor === 'Heavy Armor') c.ap += 1;
  c.dr = c.side.dr || 0;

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

// ===================== modal =====================
function openModal(title, html, onMount) {
  $('#mtitle').textContent = title;
  $('#mbody').innerHTML = html;
  $('#modal').hidden = false;
  onMount?.($('#mbody'));
  $('#modal .x').focus();
}
function closeModal() { $('#modal').hidden = true; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

// ===================== top bar =====================
function renderTop() {
  $('#pick').innerHTML = store.order.map(id => {
    const c = store.chars[id];
    return `<option value="${esc(id)}"${id === store.cur ? ' selected' : ''}>${esc(c.name || 'นักเรียนไม่มีชื่อ')}${c.cls ? ' · ' + esc(c.cls) : ''}</option>`;
  }).join('');
  for (const b of document.querySelectorAll('.mode button')) b.setAttribute('aria-selected', b.dataset.view === ui.view);
  $('#sheet').hidden = ui.view !== 'sheet';
  $('#build').hidden = ui.view !== 'build';
}
function render() {
  renderTop();
  if (ui.view === 'sheet') renderSheet(); else renderBuild();
}

// ===================== SHEET =====================
function renderSheet() {
  const c = calc(S);
  const p = S.play;
  const hmax = c.haloMax;
  const hcur = p.halo == null ? hmax : Math.min(p.halo, hmax);
  const pct = hmax ? Math.max(0, hcur / hmax * 100) : 0;
  const stars = '★'.repeat(Math.max(1, Math.min(3, +S.year || 1)));
  const wound = +p.wound || 0;
  const wpen = wound >= 2;
  const clsCol = c.cb?.color || '#8a96a3';
  const w = c.w;
  const stage = `
  <div class="stage">
    ${S.portrait ? `<img class="portrait" src="${esc(S.portrait)}" alt="ภาพตัวละคร ${esc(S.name)}" style="object-position:${+S.px}% ${+S.py}%">` :
      `<div class="noart">${silhouette}<p>ยังไม่มีรูปตัวละคร</p><button type="button" class="btn pri" data-act="portrait">อัปโหลดรูป</button></div>`}
    <button type="button" class="hud" data-tab="bag" title="Credit"><svg viewBox="0 0 24 16" aria-hidden="true"><rect x="1" y="1" width="22" height="14" rx="2" fill="#ffd23f" stroke="#b8860b"/><rect x="1" y="4" width="22" height="3" fill="#b8860b"/></svg>${(+S.credit || 0).toLocaleString()}</button>
    <div class="tools">
      <button type="button" class="ic" data-act="portrait" title="เปลี่ยนรูป">รูป</button>
      ${S.portrait ? '<button type="button" class="ic" data-act="frame" title="จัดตำแหน่งรูป">จัดรูป</button>' : ''}
      <button type="button" class="ic" data-act="profile" title="Student Profile">โปรไฟล์</button>
    </div>
    <div class="plate">
      <div class="sch">${c.school ? `<img src="assets/${esc(c.school.id)}.png" alt="">` : ''}<span>${esc(c.school?.name || 'ยังไม่เลือกโรงเรียน')}</span>${S.cls ? `<span class="cls">${esc(S.cls.toUpperCase())}</span>` : ''}</div>
      <div class="nm">
        <div class="row1"><h1>${esc(S.name || 'นักเรียนไม่มีชื่อ')}</h1><span class="stars" title="ชั้นปี ${+S.year}">${stars}</span>
          <span class="heart" title="Momentum"><b>♥</b>${p.mom}/5</span></div>
        <div class="lvrow"><span title="Commendation ที่ใช้ไป">Lv.${c.spent}</span>
          <div class="bar${pct <= 30 ? ' low' : ''}"><i style="width:${pct}%"></i><span>Halo ${hcur} / ${hmax}</span></div></div>
      </div>
    </div>
  </div>`;

  let panel = '';
  if (ui.tab === 'info') {
    const elB = (lab, el, cols) => `<div class="bdg"><small>${lab}</small><b style="background:${cols[el] || '#8a96a3'}">${esc(el)}</b></div>`;
    const condTxt = w ? w.cond.join(' · ') : '';
    panel = `
    <div class="card">
      <div class="band">Basic Stats</div>
      <dl class="stats">
        <div class="stat hp"><dt>HALO</dt><dd>${hcur}<small> / ${hmax}</small></dd>
          <span class="hpctl"><button type="button" class="mini" data-hp="-5" aria-label="ลด Halo 5">−5</button><button type="button" class="mini" data-hp="-1" aria-label="ลด Halo 1">−</button><button type="button" class="mini" data-hp="1" aria-label="เพิ่ม Halo 1">+</button><button type="button" class="mini" data-act="hpset" aria-label="ตั้งค่า Halo">✎</button></span></div>
        <div class="stat"><dt>ATK</dt><dd>${w ? sign(w.atk - (wpen ? 2 : 0)) : '—'}<small>${w ? ' d20' : ''}${wpen ? ' (Wounded −2)' : ''}</small></dd></div>
        <div class="stat"><dt>DMG</dt><dd>${w ? esc(w.dmgStr) : '—'}<small>${S.cls === 'Enforcer' ? ' Scratch +2' : ''}</small></dd></div>
        <div class="stat"><dt>RANGE</dt><dd>${w ? w.range : '—'}<small>${w ? ` (${w.range * 30} ft)` : ''}</small></dd></div>
        <div class="stat"><dt>DR โล่</dt><dd>${c.dr}</dd></div>
        <div class="stat"><dt>Armor Pen.</dt><dd>${c.ap ? sign(c.ap) : '0'}</dd></div>
        <div class="stat"><dt>Guard</dt><dd>0<small> Fumble 1</small></dd></div>
        <div class="stat"><dt>Combat Tr.</dt><dd>${sign(c.ctR)}<small> ยิง / ${sign(c.ctM)} ประชิด</small></dd></div>
      </dl>
      ${condTxt ? `<p class="note">โบนัสมีเงื่อนไข: ${esc(condTxt)}</p>` : ''}
      <div class="badges">
        <div class="bdg"><small>${esc(c.cb ? S.cls : 'Class')}</small><b style="background:${clsCol}">${esc(S.sub ? S.sub.toUpperCase() : '—')}</b></div>
        ${elB('Attack Type', c.wEls.join('/'), ELEMENTS).replace(/background:[^"]+/, 'background:' + (ELEMENTS[c.wEls[0]] || '#8a96a3'))}
        ${elB('Defense Type', c.armorEl, DEF_ELEMENTS)}
        <div class="mom"><small>Momentum</small><div class="pips">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="pip${p.mom >= i ? ' on' : ''}" data-mom="${i}" aria-label="Momentum ${i}"></button>`).join('')}</div></div>
      </div>
    </div>
    <div class="card">
      <div class="skills">
        <button type="button" class="sk${c.exOn ? '' : ' lock'}" data-show="ex"><small>EX Skill</small>${hex(c.exOn ? clsCol : '#3a4554', c.exOn ? 'ex' : 'lock')}<span class="nmx">${c.exOn ? esc(S.ex || 'เลือก EX') : 'Lv.' + c.spent + '/' + (+S.exTh || EX_THRESHOLD)}</span></button>
        <button type="button" class="sk" data-show="cls"><small>Class Passive</small>${hex(clsCol, 'cls')}<span class="nmx">${esc(c.cd?.passive?.name || '—')}</span></button>
        <button type="button" class="sk" data-show="subp"><small>Subclass Passive</small>${hex(clsCol, 'sub')}<span class="nmx">${esc(c.sub?.passive.name || '—')}</span></button>
        <button type="button" class="sk" data-show="vt"><small>Vehicle Talent</small>${hex(clsCol, 'veh')}<span class="nmx">${esc(c.sub?.vt.name || '—')}</span></button>
        <button type="button" class="grow" data-go="sub"><span>Skill<br>Growth</span></button>
      </div>
      <div class="techs">${S.techs.map(t => `<button type="button" class="chip${c.adv.has(t) ? ' adv' : ''}" data-tech="${esc(t)}">${esc(t)}${c.adv.has(t) ? ' <em>ขั้นสูง</em>' : ''}</button>`).join('')}
        ${c.common.map(x => `<button type="button" class="chip" data-common="${esc(x.name)}">${esc(x.label || x.name)} <em>Lv.${+x.level || 1}</em></button>`).join('')}
        ${!S.techs.length ? '<span class="note">ยังไม่ได้เลือก Technique</span>' : ''}</div>
    </div>
    <div class="card">
      <div class="equip">
        <button type="button" class="eq" data-act="attack"><small>${esc(w ? w.w.id : 'อาวุธ')}</small><b>${esc(S.weapon.name || (w ? w.w.name : 'ยังไม่เลือกอาวุธ'))}</b><span class="note">${w ? esc(w.dmgStr + ' · R' + w.range + ' · ' + w.traits.join(', ')) : ''}</span>${w ? '<span class="t">ทอย</span>' : ''}</button>
        <button type="button" class="eq" data-show="armor"><small>เกราะ</small><b>${esc(S.armor)}</b><span class="big">+${c.armor.halo}</span></button>
        <button type="button" class="eq" data-show="util"><small>Utility</small><b>${S.utils.filter(Boolean).length + (c.school ? 1 : 0)} ชิ้น</b><span class="note">${esc([...S.utils.filter(Boolean), c.school?.item].filter(Boolean).slice(0, 3).join(', '))}</span></button>
        <button type="button" class="eq" data-show="veh"><small>ยานพาหนะ</small><b>${esc(c.vehs[0] ? (c.vehs[0].name || c.vehs[0].type || 'ยังไม่เลือก') : 'ไม่มี')}</b>${c.vehs.length > 1 ? `<span class="note">+${c.vehs.length - 1} คัน</span>` : ''}</button>
        <button type="button" class="grow" data-go="weapon"><span>Equipment<br>Growth</span></button>
      </div>
    </div>
    <div class="card">
      <div class="band">บันไดบาดแผล</div>
      <div class="wounds">${WOUNDS.map((x, i) => `<button type="button" class="wd${i && i <= wound ? ' on' : ''}${i === wound ? ' cur' : ''}" data-wound="${i}" title="${esc(x.e)}">${esc(x.n)}</button>`).join('')}</div>
      <p class="note" style="margin:6px 0 0">${esc(WOUNDS[wound].e)}</p>
      <label class="fld" style="margin-top:8px"><span>Conditions และบันทึกระหว่างรบ</span><input id="pCond" value="${esc(p.cond)}" placeholder="เช่น Suppression, Jammed"></label>
      <div class="navrow" style="border:0;padding:6px 0 0"><button type="button" class="btn sm" data-act="breather">Breather ฟื้น 1d6</button><button type="button" class="btn sm" data-act="rest">พักเต็ม (เริ่มใหม่)</button><button type="button" class="btn sm" data-act="mact">Momentum Actions</button></div>
    </div>`;
  } else if (ui.tab === 'skills') {
    panel = `<p class="note" style="margin:0">แตะชื่อ Skill เพื่อทอย d100 แตะชื่อ Subject เพื่อทอย Subject Test ช่องติ๊กคือเครื่องหมาย Training (ล้มเหลวในฉากสำคัญ)${wound >= 2 ? ' · ตอนนี้ Wounded: ทุก Test −10%' : ''}</p>
    <div class="subjgrid">${SUBJECTS.map(sb => `<div class="card subj">
      <h3><button type="button" class="linkbtn" style="color:inherit;text-decoration:none;padding:0;font:inherit;min-height:36px" data-subj="${sb.id}">${sb.name}</button><b>${c.subj[sb.id]}</b></h3>
      ${sb.skills.map(k => { const sp = c.specOf(k); return `<div class="skr"><input type="checkbox" data-mark="${k}" aria-label="Training ${k}"${S.marks[k] ? ' checked' : ''}>
        <button type="button" class="roll" data-roll="${k}">${k}${sp.length ? `<span class="sp">[${esc(sp.map(x => x.name).join('] ['))}]</span>` : ''}</button><span class="v">${c.sk[k].v}%</span></div>`; }).join('')}
    </div>`).join('')}</div>
    ${c.canPower ? `<div class="card"><div class="band">Supernal Power</div>${powerView(S.power, c)}${c.power2 ? powerView(S.power2, c) : ''}</div>` : ''}`;
  } else if (ui.tab === 'bag') {
    panel = bagView(c);
  } else {
    panel = growthView(c);
  }

  $('#sheet').innerHTML = `<div class="sheet">${stage}<div class="side">
    <div class="stabs" role="tablist">${[['info', 'Basic Info'], ['skills', 'Skills'], ['bag', 'กระเป๋า'], ['grow', 'การเติบโต']].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${ui.tab === k}">${l}</button>`).join('')}</div>
    ${panel}</div></div>`;
}

function powerView(pw, c) {
  if (!pw.name && !pw.what) return '<p class="note">มีสิทธิ์เสนอพลัง (Supernal หรือ Lore เกิน 60%) กรอกได้ในขั้นที่ 12</p>';
  const sv = c.subj[pw.subject] || 1;
  return `<p><b>${esc(pw.name || 'พลังไม่มีชื่อ')}</b> ${esc(pw.what)}</p>
  ${pw.cost ? `<p class="note">ราคา: ${esc(pw.cost)}</p>` : ''}
  <div class="pbox">${[['Minor', 6, pw.minor], ['Major', 4, pw.major], ['Grand', 2, pw.grand]].map(([n, m, t]) => `<div class="card"><b>${n} ${sv * m}%</b><p class="note">${esc(t || '')}</p></div>`).join('')}</div>`;
}

function growthView(c) {
  const left = (+S.commendEarned || 0) - c.spent;
  const kinds = COMMEND_KINDS.map(k => `<option value="${k.k}">${esc(k.n)}${typeof k.cost === 'number' ? ' (' + k.cost + ')' : ''}</option>`).join('');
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
  </div>
  <div class="card"><div class="band">Training และ Exam</div>
    <p class="note" style="margin:0 0 6px">ใส่แต้มที่ได้จาก Training (+1 หรือ +1d6) และ Exam ระบบรวมเข้ากับ Skill และคุมเพดาน 90%</p>
    <div class="subjgrid">${ALL_SKILLS.filter(k => S.marks[k] || +S.train[k]).concat(ALL_SKILLS.filter(k => !(S.marks[k] || +S.train[k]))).slice(0, 20).map(k => `<label class="skr" style="grid-template-columns:minmax(0,1fr) 84px"><span>${k}${S.marks[k] ? ' ●' : ''} <span class="note">${c.sk[k].v}%</span></span><input type="number" min="0" max="90" inputmode="numeric" data-train="${k}" value="${+S.train[k] || 0}" style="width:84px;min-height:40px;border:1px solid var(--line);border-radius:6px;padding:4px 8px"></label>`).join('')}</div>
    <div class="navrow" style="border:0"><button type="button" class="btn sm" data-act="clearmarks">ล้างเครื่องหมาย Training ทั้งหมด</button></div>
  </div>`;
}
const fmt = n => (+n || 0).toLocaleString();
function bagView(c) {
  const bal = +S.credit || 0;
  const inv = S.inv || [];
  return `<div class="card"><div class="band">Credit</div>
    <div class="credit"><svg viewBox="0 0 24 16" aria-hidden="true"><rect x="1" y="1" width="22" height="14" rx="2" fill="#ffd23f" stroke="#b8860b"/><rect x="1" y="4" width="22" height="3" fill="#b8860b"/></svg><b>${fmt(bal)}</b><span>Credit</span></div>
    <p class="note" style="margin:0 0 8px">ค่าใกล้เคียงเงินเยน (กาแฟกระป๋อง 150, ราเม็ง 900, งานพิเศษปกติได้ 10,000–30,000) หนังสือยังไม่กำหนดเงินเริ่มต้น ให้ Archiver กำหนด</p>
    <div class="addrow">
      <label class="fld" style="flex:0 1 150px"><span>จำนวน</span><input id="crAmt" type="number" min="0" step="100" inputmode="numeric" placeholder="0"></label>
      <label class="fld"><span>รายการ</span><input id="crNote" placeholder="เช่น ค่าจ้างงานพิเศษ, ค่าพาร์เฟ่ต์"></label>
      <button type="button" class="btn pri" data-cr="1">รับเงิน</button><button type="button" class="btn" data-cr="-1">จ่ายเงิน</button>
    </div>
    ${S.ledger.length ? `<details class="log" style="margin-top:10px"${S.ledger.length < 6 ? ' open' : ''}><summary>ประวัติเงิน (${S.ledger.length} รายการ)</summary>${S.ledger.slice().reverse().slice(0, 40).map(x => `<div class="it"><span>${esc(x.note || (x.amt > 0 ? 'รับเงิน' : 'จ่ายเงิน'))}<br><span class="note">${esc(x.when || '')}</span></span><b style="color:${x.amt < 0 ? 'var(--red)' : 'var(--ok)'}">${x.amt > 0 ? '+' : '−'}${fmt(Math.abs(x.amt))}</b><button type="button" class="mini" data-lundo="${esc(x.id)}" aria-label="ยกเลิกรายการนี้" title="ยกเลิกรายการนี้ (คืนยอดเงิน)">×</button></div>`).join('')}</details>` : ''}
  </div>
  <div class="card"><div class="band">กระเป๋า</div>
    <p class="note" style="margin:0 0 8px">ของที่พกหรือเก็บไว้นอกช่อง Utility ของสำรองใช้เติมช่อง Utility ได้ระหว่าง Episode ช่อง Utility ที่เลือกไว้ไม่ต้องใส่ซ้ำที่นี่</p>
    <div class="log">${inv.map((x, i) => `<div class="it inv"><span class="stepper"><button type="button" data-iq="${i}" data-d="-1" aria-label="ลดจำนวน">−</button><output>${+x.q || 0}</output><button type="button" data-iq="${i}" data-d="1" aria-label="เพิ่มจำนวน">+</button></span>
      <span><input class="iname" data-inv="${i}" data-k="n" id="inv_n${i}" value="${esc(x.n)}" aria-label="ชื่อของ"><input class="inote" data-inv="${i}" data-k="note" id="inv_t${i}" value="${esc(x.note || '')}" placeholder="หมายเหตุ" aria-label="หมายเหตุ"></span>
      <button type="button" class="mini" data-idel="${i}" aria-label="ทิ้ง">×</button></div>`).join('') || '<p class="note">กระเป๋าว่าง</p>'}</div>
    <div class="addrow" style="margin-top:10px">
      <label class="fld"><span>ของใหม่</span><input id="invN" placeholder="เช่น กุญแจห้องชมรม, แผนที่เขต"></label>
      <label class="fld" style="flex:0 1 90px"><span>จำนวน</span><input id="invQ" type="number" min="1" value="1" inputmode="numeric"></label>
      <button type="button" class="btn" data-act="invadd">ใส่กระเป๋า</button>
    </div>
  </div>
  <div class="card"><div class="band">ร้านค้า</div>
    <p class="note" style="margin:0 0 8px">ราคาตามบทที่ 7 เป็นแนวทาง Archiver ปรับตามเขตได้ ร้านใน Shanhaijing ต่อได้เสมอ กดซื้อแล้วหัก Credit และใส่กระเป๋าให้</p>
    <div class="log shop">${UTILITIES.map(([n, e, pr], i) => `<div class="it"><span><b>${esc(n)}</b><br><span class="note">${esc(e)}</span></span><b>${fmt(pr)}</b><button type="button" class="btn sm" data-buy="${i}"${bal < pr ? ' disabled title="Credit ไม่พอ"' : ''}>ซื้อ</button></div>`).join('')}</div>
    <div class="addrow" style="margin-top:10px">
      <label class="fld"><span>ซื้อของอื่น</span><input id="buyN" placeholder="เช่น กระสุนไรเฟิลหนึ่งกล่อง"></label>
      <label class="fld" style="flex:0 1 130px"><span>ราคา</span><input id="buyP" type="number" min="0" step="100" inputmode="numeric"></label>
      <button type="button" class="btn" data-act="buyother">ซื้อ</button>
    </div>
  </div>`;
}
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
    case 'hard': return 'Halo Hardening +5';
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
    case 'other': return '<label class="fld"><span>รายละเอียด</span><input id="cx1"></label><label class="fld" style="flex:0 0 90px"><span>ราคา</span><input id="cx2" type="number" min="0" value="1"></label>';
    default: return '<p class="note" style="margin:0 0 10px">ไม่ต้องเลือกเพิ่ม</p>';
  }
}

// ===================== BUILDER =====================
const STEPS = [
  ['concept', '1', 'แนวคิดตัวละคร'], ['school', '2', 'โรงเรียน'], ['subjects', '3', 'Subjects'], ['skills', '4–6', 'Skills'],
  ['spec', '7', 'Specialty'], ['class', '8', 'Class'], ['sub', '9', 'Subclass & Techniques'], ['weapon', '10', 'อาวุธประจำตัว'],
  ['gear', '11', 'เกราะ ของใช้ ยานพาหนะ'], ['final', '12', 'สรุปและพลัง'],
];
function stepStatus(id, c) {
  switch (id) {
    case 'concept': return S.name ? 'done' : '';
    case 'school': return S.school ? 'done' : '';
    case 'subjects': return c.subjUsed === 25 ? 'done' : c.subjUsed > 25 ? 'bad' : '';
    case 'skills': { const anyOver = SUBJECTS.some(s => c.sp[s.id].left < 0) || ALL_SKILLS.some(k => c.sk[k].over); if (anyOver) return 'bad'; return SUBJECTS.every(s => c.sp[s.id].left === 0) ? 'done' : ''; }
    case 'spec': return S.pSpec.skill && S.pSpec.name ? 'done' : '';
    case 'class': return S.cls ? 'done' : '';
    case 'sub': return S.sub && S.techs.length === c.techMax ? 'done' : S.techs.length > c.techMax ? 'bad' : '';
    case 'weapon': return !c.w ? '' : (c.w.gpUsed > c.gpTotal || c.w.atts.length > c.w.w.slots || (c.cb && !c.cb.weapons.includes(c.w.w.id) && !c.w.melee)) ? 'bad' : 'done';
    case 'gear': return S.utils.filter(Boolean).length > c.utilSlots ? 'bad' : S.utils.filter(Boolean).length === c.utilSlots ? 'done' : '';
    case 'final': return S.momotalk && S.haloLook ? 'done' : '';
  }
  return '';
}
function renderBuild() {
  const c = calc(S);
  const i = STEPS.findIndex(s => s[0] === ui.step);
  const nav = STEPS.map(([id, n, l]) => `<button type="button" data-step="${id}" class="${stepStatus(id, c)}"${id === ui.step ? ' aria-current="true"' : ''}><span class="n">${n}</span><span class="lbl">${l}</span></button>`).join('');
  const prev = STEPS[i - 1], next = STEPS[i + 1];
  $('#build').innerHTML = `<div class="build"><nav class="steps" aria-label="ขั้นตอนสร้างตัวละคร">${nav}</nav>
    <div class="pane">${STEP_VIEW[ui.step](c)}
    <div class="navrow">${prev ? `<button type="button" class="btn" data-step="${prev[0]}">← ${prev[2]}</button>` : '<span></span>'}
    ${next ? `<button type="button" class="btn pri" data-step="${next[0]}">${next[2]} →</button>` : '<button type="button" class="btn pri" data-view="sheet">ดู Student Record →</button>'}</div></div></div>`;
}
const fld = (id, label, val, extra = '') => `<label class="fld"><span>${label}</span><input data-f="${id}" id="f_${id}" value="${esc(val)}" ${extra}></label>`;
const area = (id, label, val, ph = '') => `<label class="fld"><span>${label}</span><textarea data-f="${id}" id="f_${id}" placeholder="${esc(ph)}">${esc(val)}</textarea></label>`;
const stepper = (key, val, label) => `<span class="stepper"><button type="button" data-inc="${key}" data-d="-1" aria-label="ลด ${label}">−</button><output>${val}</output><button type="button" data-inc="${key}" data-d="1" aria-label="เพิ่ม ${label}">+</button></span>`;

const STEP_VIEW = {
  concept: () => `<h2>ขั้นที่ 1: แนวคิดตัวละคร</h2>
    <p class="lead">ก่อนแตะตัวเลข ลองตอบสั้น ๆ ว่าเธอเป็นใคร ไม่ต้องครบตั้งแต่ต้น ตัวละครหลายตัวเริ่มจากภาพเดียว</p>
    <div class="cols">${fld('name', 'ชื่อนักเรียน', S.name, 'placeholder="เช่น อามาเนะ คาโฮะ"')}
      <label class="fld"><span>ชั้นปี</span><select data-f="year" id="f_year">${[1, 2, 3].map(y => `<option value="${y}"${+S.year === y ? ' selected' : ''}>ปี ${y}</option>`).join('')}</select></label>
      ${fld('club', 'ชมรม หรือหน่วยงานที่สังกัด', S.club)}</div>
    <div class="cols">${area('concept', 'เธอเป็นคนแบบไหน (ประโยคเดียว)', S.concept, 'เด็กเนิร์ดที่สร้างโดรนเก่งกว่าคุยกับคน')}
      ${area('teamRole', 'ในทีมเธอทำหน้าที่อะไร', S.teamRole, 'บุกหน้า ยิงจากหลัง ดูแลเพื่อน หรือรับกระสุนแทน')}
      ${area('after', 'หลังเลิกเรียนเธอไปไหน', S.after)}
      ${area('want', 'เธออยากได้อะไร', S.want)}${area('fear', 'เธอกลัวอะไร', S.fear)}</div>
    <div class="card"><div class="band">รูปตัวละคร</div>
      <p class="note" style="margin:0 0 8px">รูปแนวตั้งดูดีที่สุด ระบบย่อรูปให้อัตโนมัติก่อนเก็บ</p>
      <div class="navrow" style="border:0;padding:0"><button type="button" class="btn pri" data-act="portrait">${S.portrait ? 'เปลี่ยนรูป' : 'อัปโหลดรูป'}</button>${S.portrait ? '<button type="button" class="btn" data-act="frame">จัดตำแหน่งรูป</button><button type="button" class="btn" data-act="noportrait">เอารูปออก</button>' : ''}</div></div>`,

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

  skills: c => `<h2>ขั้นที่ 4–6: Base Skill, Skill Points และโบนัสโรงเรียน</h2>
    <p class="lead">Base Skill = Subject × 5 Skill Points ของแต่ละหมวดใช้ได้เฉพาะในหมวดนั้น ตอนสร้างตัวละคร Skill สูงสุด 80% หลังรวมโบนัสโรงเรียน แต้มที่ไม่ได้ใช้จะหายไป</p>
    ${!S.school ? '<p class="warn">ยังไม่ได้เลือกโรงเรียน โบนัสโรงเรียนจึงยังไม่ถูกบวก</p>' : ''}
    ${SUBJECTS.map(s => { const sp = c.sp[s.id]; const inc = S.spSubj[s.id] || 0; return `<div class="card">
      <div class="subjhead"><h3>${s.name} <span class="note">Subject ${S.subj[s.id]}</span></h3><span class="counter ${sp.left < 0 ? 'over' : sp.left === 0 ? 'zero' : ''}">เหลือ ${sp.left} / ${sp.pool}</span></div>
      <table class="stack"><thead><tr><th>Skill</th><th>Base</th><th>Skill Points</th><th>โรงเรียน</th><th>รวม</th></tr></thead><tbody>
      ${s.skills.map(k => { const x = c.sk[k]; return `<tr><td><b>${k}</b><br><span class="note">${esc(SKILL_INFO[k])}</span></td><td class="n">${x.base}%</td>
        <td><span class="stepper"><button type="button" data-inc="sp.${k}" data-d="-5" aria-label="ลด ${k} 5">−5</button><button type="button" data-inc="sp.${k}" data-d="-1" aria-label="ลด ${k}">−</button><output>${x.sp}</output><button type="button" data-inc="sp.${k}" data-d="1" aria-label="เพิ่ม ${k}">+</button><button type="button" data-inc="sp.${k}" data-d="5" aria-label="เพิ่ม ${k} 5">+5</button></span></td>
        <td class="n">${x.bonus ? '+' + x.bonus : ''}</td><td class="n${x.over ? ' cap' : ''}">${x.create}%${x.over ? ' เกิน 80' : ''}</td></tr>`; }).join('')}
      </tbody></table>
      <p class="note" style="margin:6px 0 0">ซื้อ Subject +1 ด้วยแต้มหมวดนี้ (ราคา = ค่าใหม่ × 5, ไม่เพิ่ม Base Skill ย้อนหลัง): ${stepper('spSubj.' + s.id, inc, 'Subject ' + s.name)} ${inc ? `ค่าจริง ${S.subj[s.id] + inc}` : ''}</p>
      <p class="note" style="margin:4px 0 0">Specialty ที่ซื้อด้วยแต้มหมวดนี้ (10 แต้ม): ${S.spSpecs.filter(x => subjOf(x.skill) === s.id).map(x => esc(`${x.skill} [${x.name}]`)).join(', ') || 'ไม่มี'} <button type="button" class="linkbtn" data-step="spec">จัดการในขั้น 7</button></p>
    </div>`; }).join('')}`,

  spec: c => `<h2>ขั้นที่ 7: Specialty</h2>
    <p class="lead">Specialty ทำให้กลับหลักลูกเต๋า d100 ได้เมื่อ Test เกี่ยวข้อง ยิ่งตั้งชื่อชัดยิ่งรู้ง่ายว่าใช้ได้เมื่อไร</p>
    <div class="card"><div class="band">School Specialty (ได้อัตโนมัติ)</div><p>${c.school ? esc(`${c.school.spec[0]} [${c.school.spec[1]}]`) : 'เลือกโรงเรียนก่อน'}</p></div>
    <div class="card"><div class="band">Personal Specialty (ฟรีหนึ่งรายการ)</div>
      <div class="cols"><label class="fld"><span>Skill</span><select data-f="pSpec.skill" id="f_pspec_skill"><option value="">—</option>${ALL_SKILLS.map(k => `<option${S.pSpec.skill === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      ${fld('pSpec.name', 'ชื่อ Specialty', S.pSpec.name, 'placeholder="เช่น Drones"')}</div></div>
    <div class="card"><div class="band">ซื้อเพิ่มด้วย Skill Points (10 แต้มจากหมวดของ Skill นั้น)</div>
      <div class="log">${S.spSpecs.map((x, i) => `<div class="it"><label class="fld" style="flex:1"><span>Skill</span><select data-spspec="${i}" data-k="skill" id="sps_s${i}">${ALL_SKILLS.map(k => `<option${x.skill === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
        <label class="fld" style="flex:1"><span>ชื่อ</span><input data-spspec="${i}" data-k="name" id="sps_n${i}" value="${esc(x.name)}"></label><button type="button" class="mini" data-spdel="${i}" aria-label="ลบ">×</button></div>`).join('')}</div>
      <button type="button" class="btn sm" data-act="spadd" style="margin-top:8px">+ เพิ่ม Specialty</button></div>
    <details class="card"><summary>ตัวอย่าง Specialty</summary><p class="note">Agility: Parkour, Speed · Athletics: Strength, Swimming · Computers: Hacking, Security · Driving: Motorcycle, Tank, Drone · Marksmanship: Pistol, Rifle, Trick Shots · Mechanics: Firearms, Vehicles, Drones · Medical: First Aid, Surgery · Recon: Urban, Desert · Speech: Diplomacy, Intimidation, Lies · Streetwise: Gangs, Black Market · Supernal: Halo Studies, Artifacts · Survival: Stealth, Tracking · Tactics: Urban, Ambush</p></details>`,

  class: c => `<h2>ขั้นที่ 8: Class</h2>
    <p class="lead">Class คือบทบาทใน Strike Team ให้ Halo พื้นฐาน, Class Passive, อาวุธที่ถนัด, เกราะ และสิทธิ์ยานพาหนะ</p>
    <div class="pick">${CLASSES.map(k => { const b = CLASS_BASE[k.name]; return `<button type="button" class="opt" data-cls="${k.name}" aria-pressed="${S.cls === k.name}">
      <h3><span class="tag" style="background:${b.color}">${b.abbr}</span>${k.name}</h3>
      <p><b>Halo ${b.halo}</b> · ${esc(b.role)}</p>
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
    <p class="lead">อาวุธเป็นตัวแทนของตัวเธอ ตั้งชื่อให้มันด้วย ชนิดอาวุธกำหนดดาเมจ ระยะ Trait ช่อง Attachment และ Gear Points (GP) สำหรับ Signature Mods <span class="prop" title="${esc(PROPOSALS[2][1])}">ข้อเสนอ N-05</span></p>
    <div class="cols">${fld('weapon.name', 'ชื่ออาวุธ', S.weapon.name, 'placeholder="เช่น บิทเรท"')}</div>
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
    const armorOk = a => !c.cb || c.cb.armor.includes(a.n) || a.special;
    const free = S.utils.filter(Boolean).length;
    const vsizes = c.cb ? c.cb.veh.slice() : ['Light'];
    if (S.sub === 'Juggernaut') vsizes.push('Power');
    const vopts = VEHICLES.filter(v => vsizes.includes(v.size));
    const utilRows = Array.from({ length: Math.max(c.utilSlots, 0) }, (_, i) => `<label class="fld"><span>ช่องที่ ${i + 1}</span><select data-util="${i}" id="util${i}"><option value="">—</option>${UTILITIES.map(u => `<option${S.utils[i] === u[0] ? ' selected' : ''}>${u[0]}</option>`).join('')}</select></label>`).join('');
    return `<h2>ขั้นที่ 11: เกราะ, Utility Items และยานพาหนะ</h2>
    <p class="lead">เกราะเพิ่ม Halo แต่มี Armor Penalty (ใช้กับ Reposition และการโจมตีแบบ Reaction) Utility Item ใช้ได้ครั้งละหนึ่งต่อการรบ และเติมคืนเมื่อจบการรบ</p>
    <div class="pick">${ARMORS.map(a => `<button type="button" class="opt${armorOk(a) ? '' : ' dis'}" data-armor="${esc(a.n)}" aria-pressed="${S.armor === a.n}"><h3>${esc(a.n)}</h3><p><b>Halo ${a.halo >= 0 ? '+' : ''}${a.halo}</b> · Armor Penalty ${a.ap}</p><p>${esc(a.e)}</p></button>`).join('')}</div>
    <div class="subjhead"><h3>Utility Items</h3><span class="counter ${free > c.utilSlots ? 'over' : free === c.utilSlots ? 'zero' : ''}">${free} / ${c.utilSlots} ช่อง</span></div>
    <p class="note" style="margin:0">ของติดตัวจากโรงเรียน (ไม่กินช่อง): <b>${esc(c.school?.item || '—')}</b>${S.vehicle.trade ? ' · แลกไปหนึ่งช่องเป็นยานพาหนะ' : ''}</p>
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
      <div><small>Halo Durability</small><b>${c.haloMax}</b><small>${c.cb ? `${c.cb.halo} Class + ${c.endB} Endurance${c.hardEff ? ' + ' + c.hardEff + ' Hardening' : ''} + ${c.armor.halo} เกราะ` : 'เลือก Class ก่อน'} <span class="prop" title="${esc(PROPOSALS[1][1])}">N-04</span></small></div>
      <div><small>Combat Training ยิง</small><b>${sign(c.ctR)}</b><small>Marksmanship ${c.sk.Marksmanship.v}%</small></div>
      <div><small>Combat Training ประชิด</small><b>${sign(c.ctM)}</b><small>Self-Defense ${c.sk['Self-Defense'].v}%</small></div>
      <div><small>Armor Penalty</small><b>${c.ap || 0}</b></div>
    </div>
    <div class="cols">${fld('haloLook', 'รูปลักษณ์ของ Halo (สี รูปร่าง สิ่งที่ไม่เหมือนใคร)', S.haloLook)}${fld('momotalk', 'ข้อความแนะนำตัวใน MomoTalk', S.momotalk)}${fld('relation', 'ความสัมพันธ์กับตัวละครของผู้เล่นอื่น', S.relation)}</div>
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
  const items = STEPS.map(([id, n, l]) => [n, l, stepStatus(id, c)]);
  return `<div class="card"><div class="band">ตรวจความครบ</div>${items.map(([n, l, st]) => `<p>${st === 'done' ? '✓' : st === 'bad' ? '⚠' : '○'} ขั้น ${n} ${l}${st === 'bad' ? ' <span class="note">(มีค่าเกินกติกา)</span>' : ''}</p>`).join('')}</div>`;
}

// ===================== dice =====================
function rollD100Modal(k) {
  const c = calc(S);
  const val = c.sk[k].v;
  const sp = c.specOf(k);
  openModal(`${k} ${val}%`, `<p class="note">${esc(SKILL_INFO[k])}${sp.length ? ` · Specialty: ${esc(sp.map(x => x.name).join(', '))} (กลับหลักได้)` : ''}</p>
   <div class="dice">${[['Simple', 20], ['Easy', 10], ['Average', 0], ['Hard', -10], ['Painful', -20]].map(([n, m]) => `<button type="button" class="btn sm${m === 0 ? ' pri' : ''}" data-diff="${m}">${n} ${m ? sign(m) + '%' : ''}</button>`).join('')}</div>
   <label class="fld"><span>ตัวปรับอื่น (%)</span><input id="rmod" type="number" value="0" inputmode="numeric"></label>
   <div id="rout"></div>`, box => {
    let diff = 0;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-diff]'); if (!b) return;
      diff = +b.dataset.diff;
      box.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('pri', x === b));
      const target = Math.max(1, val + diff + (+$('#rmod').value || 0) - (S.play.wound >= 2 ? 10 : 0));
      const r = rnd(100);
      const flip = r < 100 && sp.length ? (r % 10) * 10 + Math.floor(r / 10) : null;
      const best = flip != null && flip !== 0 && flip < r ? flip : r;
      const ok = best <= target && r !== 100;
      const dbl = r < 100 && r % 11 === 0;
      const tag = r === 100 ? 'Fumble' : dbl ? (ok ? 'Critical Success' : 'Fumble') : ok ? 'สำเร็จ' : 'ล้มเหลว';
      $('#rout').innerHTML = `<div class="res ${ok ? 'ok' : 'bad'}">${String(r).padStart(2, '0')}${flip != null && best === flip ? ` → ${String(flip).padStart(2, '0')}` : ''}<small>${tag} · เป้า ${target}%${S.play.wound >= 2 ? ' (Wounded −10%)' : ''}</small></div>`;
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
  const wpen = S.play.wound >= 2 ? -2 : 0;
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
   <p class="note">โบนัสถาวร ${sign(w.atk)}${wpen ? ' และ Wounded −2' : ''}${w.cond.length ? ' · ยังไม่รวม: ' + esc(w.cond.join(', ')) : ''}</p>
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
$('#filePortrait').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const url = URL.createObjectURL(f);
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const max = 900, sc = Math.min(1, max / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    S.portrait = cv.toDataURL('image/jpeg', 0.84);
    changed();
  } catch { openModal('อ่านรูปไม่ได้', '<p>ลองใช้ไฟล์ JPG หรือ PNG</p>'); }
});
function frameModal() {
  openModal('จัดตำแหน่งรูป', `<p class="note">เลื่อนเพื่อเลือกส่วนของรูปที่จะแสดง</p>
   <label class="fld"><span>ซ้าย–ขวา</span><input type="range" id="fx" min="0" max="100" value="${+S.px}"></label>
   <label class="fld"><span>บน–ล่าง</span><input type="range" id="fy" min="0" max="100" value="${+S.py}"></label>`, box => {
    box.addEventListener('input', () => { S.px = +$('#fx').value; S.py = +$('#fy').value; const im = document.querySelector('.portrait'); if (im) im.style.objectPosition = `${S.px}% ${S.py}%`; save(); });
  });
}
function profileModal() {
  const c = calc(S);
  const row = (l, v) => v ? `<p><b>${l}</b><br>${esc(v)}</p>` : '';
  openModal('Student Profile', `${row('ชื่อ', S.name)}${row('โรงเรียน / ชั้นปี / ชมรม', [c.school?.name, 'ปี ' + S.year, S.club].filter(Boolean).join(' · '))}
   ${row('เธอเป็นคนแบบไหน', S.concept)}${row('หน้าที่ในทีม', S.teamRole)}${row('หลังเลิกเรียน', S.after)}${row('อยากได้', S.want)}${row('กลัว', S.fear)}
   ${row('Halo', S.haloLook)}${row('MomoTalk', S.momotalk)}${row('ความสัมพันธ์', S.relation)}${row('บันทึก', S.notes)}
   <button type="button" class="btn" data-go="concept" data-close>แก้ไขโปรไฟล์</button>`);
}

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
function importData(txt) {
  try {
    const d = JSON.parse(txt);
    const list = Array.isArray(d) ? d : d.chars ? Object.values(d.chars) : [d];
    let last;
    for (const x of list) { if (!x || typeof x !== 'object' || !x.subj) continue; const c = fix(x); c.id = uid(); store.chars[c.id] = c; store.order.push(c.id); last = c.id; }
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
  else if (t.id === 'pCond') { S.play.cond = t.value; save(); }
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
  if (d.view) { ui.view = d.view; closeModal(); render(); scrollTo({ top: 0 }); return; }
  if (d.go) { ui.view = 'build'; ui.step = d.go; closeModal(); render(); scrollTo({ top: 0 }); return; }
  if (d.step) { ui.step = d.step; render(); document.querySelector('.pane')?.scrollIntoView({ block: 'start' }); return; }
  if (d.tab) { ui.tab = d.tab; render(); if (d.tab === 'grow') $('#cextra').innerHTML = commendExtra($('#ckind').value); return; }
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
  if (d.buy !== undefined) { const [n, , pr] = UTILITIES[+d.buy]; if ((+S.credit || 0) < pr) return; money(-pr, 'ซื้อ ' + n); addInv(n); changed(); return; }
  if (d.iq !== undefined) { const x = S.inv[+d.iq]; x.q = Math.max(0, (+x.q || 0) + +d.d); changed(); return; }
  if (d.idel !== undefined) { S.inv.splice(+d.idel, 1); changed(); return; }
  if (d.ce) { S.commendEarned = Math.max(0, (+S.commendEarned || 0) + +d.ce); changed(); return; }
  if (d.exth) { S.exTh = Math.max(1, (+S.exTh || EX_THRESHOLD) + +d.exth); changed(); return; }
  if (d.cdel !== undefined) { S.commends.splice(+d.cdel, 1); changed(); $('#cextra').innerHTML = commendExtra($('#ckind').value); return; }
  if (d.spdel !== undefined) { S.spSpecs.splice(+d.spdel, 1); changed(); return; }
  if (d.roll) { rollD100Modal(d.roll); return; }
  if (d.subj) { rollSubjectModal(d.subj); return; }
  if (d.tech || d.common) {
    if (d.common) { const t = COMMON.find(x => x.name === d.common); openModal(t.name, `<table><tbody>${t.lv.map((l, i) => `<tr><td>ระดับ ${i + 1}</td><td>${esc(l)}</td></tr>`).join('')}</tbody></table><p class="note">Class: ${esc(t.cls)} · ราคา 1 Momentum</p>`); return; }
    const t = calc(S).sub?.techs.find(x => x.name === d.tech); if (t) openModal(t.name, techCard(t, true, calc(S).adv.has(t.name)).replace(/<label>.*?<\/label>/, '')); return;
  }
  if (d.show) { showInfo(d.show); return; }
  switch (d.act) {
    case 'portrait': $('#filePortrait').click(); break;
    case 'noportrait': S.portrait = ''; changed(); break;
    case 'frame': frameModal(); break;
    case 'profile': profileModal(); break;
    case 'attack': attackModal(); break;
    case 'spadd': S.spSpecs.push({ skill: ALL_SKILLS[0], name: '' }); changed(); break;
    case 'breather': { const c = calc(S); const r = rnd(6); const cur = S.play.halo == null ? c.haloMax : S.play.halo; S.play.halo = Math.min(c.haloMax, cur + r); changed(); openModal('Breather', `<div class="res ok">+${r}<small>Halo ${S.play.halo} / ${c.haloMax}</small></div>`); break; }
    case 'rest': S.play = { ...S.play, halo: null, mom: 0, cond: '' }; changed(); break;
    case 'hpset': { const c = calc(S); openModal('ตั้งค่า Halo', `<label class="fld"><span>Halo ปัจจุบัน (สูงสุด ${c.haloMax})</span><input id="hpv" type="number" min="0" max="${c.haloMax}" value="${S.play.halo ?? c.haloMax}" inputmode="numeric"></label><button type="button" class="btn pri" id="hpok">ตกลง</button>`, () => $('#hpok').addEventListener('click', () => { S.play.halo = Math.max(0, Math.min(c.haloMax, +$('#hpv').value || 0)); closeModal(); changed(); })); break; }
    case 'mact': openModal('Momentum Actions', `<p class="note">ใช้ได้หนึ่งครั้งต่อเทิร์น ไม่นับเป็น Action · Momentum สูงสุด 5 ต่อคน</p><table><tbody>${MOMENTUM_ACTIONS.map(m => `<tr><td><b>${m[0]}</b></td><td class="n">${m[1]}</td><td>${m[2]}</td></tr>`).join('')}</tbody></table>`); break;
    case 'cadd': {
      const k = $('#ckind').value; const v1 = $('#cx1')?.value, v2 = $('#cx2')?.value, v3 = $('#cx3')?.value;
      const x = { k };
      if (k === 'skill') x.skill = v1;
      if (k === 'spec') { x.skill = v1; x.name = v2 || ''; }
      if (k === 'subject') x.subj = v1;
      if (k === 'tech') { x.name = v1 || ''; if (v1 && !S.techs.includes(v1)) S.techs.push(v1); }
      if (k === 'adv') { if (!v1) return; x.name = v1; }
      if (k === 'common') { x.name = v1; x.level = +v2 || 1; x.label = v3 || ''; }
      if (k === 'element') { x.target = v1; x.el = v2; }
      if (k === 'other') { x.note = v1 || ''; x.cost = +v2 || 0; }
      S.commends.push(x); changed(); $('#ckind').value = k; $('#cextra').innerHTML = commendExtra(k); break;
    }
    case 'invadd': { const n = $('#invN').value.trim(); if (!n) { $('#invN').focus(); return; } addInv(n, Math.max(1, +$('#invQ').value || 1)); changed(); break; }
    case 'buyother': { const n = $('#buyN').value.trim(), pr = Math.max(0, Math.round(+$('#buyP').value || 0)); if (!n) { $('#buyN').focus(); return; } money(-pr, 'ซื้อ ' + n); addInv(n); changed(); break; }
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
  if (what === 'armor') return openModal('เกราะ', `<p><b>${esc(S.armor)}</b> Halo +${c.armor.halo}, Armor Penalty ${c.armor.ap}</p><p class="note">${esc(c.armor.e)}</p>
    <p>Defense Type: <b>${esc(c.armorEl)}</b> ${esc(DEF_WEAK[c.armorEl])}</p>${c.side.dr || c.side.ap ? `<p>${esc(S.sidearm)}: ${esc(c.side.e)}</p>` : ''}<button type="button" class="btn" data-go="gear">เปลี่ยนเกราะ</button>`);
  if (what === 'util') {
    const items = [...S.utils.filter(Boolean), c.school?.item].filter(Boolean);
    const used = S.play.used || {};
    return openModal('Utility Items', `<p class="note">ใช้ได้หนึ่งครั้งต่อการรบ ใช้ 1 Action ติ๊กเมื่อใช้แล้ว</p>${items.map((n, i) => { const u = UTILITIES.find(x => x[0] === n); return `<label class="ck"><input type="checkbox" data-used="${i}"${used[i] ? ' checked' : ''}><span><b>${esc(n)}${i === items.length - 1 && c.school ? ' (โรงเรียน)' : ''}</b><small>${esc(u?.[1] || '')}</small></span></label>`; }).join('')}
      <div class="navrow" style="border:0"><button type="button" class="btn sm" id="ureset">จบการรบ เติมคืนทั้งหมด</button><button type="button" class="btn sm" data-go="gear">แก้ไขของใช้</button></div>`, box => {
      box.addEventListener('change', e => { const i = e.target.dataset.used; if (i !== undefined) { S.play.used = { ...(S.play.used || {}), [i]: e.target.checked }; save(); } });
      $('#ureset').addEventListener('click', () => { S.play.used = {}; save(); box.querySelectorAll('[data-used]').forEach(x => x.checked = false); });
    });
  }
  if (what === 'veh') {
    if (!c.vehs.length) return openModal('ยานพาหนะ', '<p>ยังไม่มียานพาหนะ แลก Utility หนึ่งช่องได้ในขั้นที่ 11</p><button type="button" class="btn" data-go="gear">ไปขั้นที่ 11</button>');
    return openModal('ยานพาหนะ', c.vehs.map(v => { const st = VEHICLES.find(x => x.n === v.type); const plus = (v.mods || []).map(m => VMODS.find(x => x[0] === m)?.[2]).filter(Boolean); const dur = st ? st.dur + sum(plus.map(p => p.dur || 0)) : 0, dr = st ? st.dr + sum(plus.map(p => p.dr || 0)) : 0;
      return `<div class="card"><div class="band">${esc(v.name || v.type || 'ยังไม่เลือก')}${v.free ? ' (ฟรี)' : ''}</div>${st ? `<p>${esc(st.n)} · Durability <b>${dur}</b> · DR <b>${dr}</b> · Move ${esc(st.move)} · Ram ${esc(st.ram)}</p>${st.gun ? `<p class="note">อาวุธ: ${esc(st.gun)}</p>` : ''}` : ''}${v.mods?.length ? `<p class="note">Mods: ${esc(v.mods.join(', '))}</p>` : ''}</div>`; }).join('') + (c.sub ? `<p><b>${esc(c.sub.vt.name)}</b> ${esc(c.sub.vt.vlabel || 'บนยานพาหนะ')}: ${md(c.sub.vt.veh)}</p>` : ''));
  }
}

$('#pick').addEventListener('change', e => { store.cur = e.target.value; S = store.chars[store.cur]; changed(); });
$('#btnNew').addEventListener('click', () => { const c = blank(); store.chars[c.id] = c; store.order.push(c.id); store.cur = c.id; S = c; ui.view = 'build'; ui.step = 'concept'; changed(); });
for (const b of document.querySelectorAll('.mode button')) b.addEventListener('click', () => { ui.view = b.dataset.view; render(); });
$('#btnMenu').addEventListener('click', e => { e.stopPropagation(); $('#menu').hidden = !$('#menu').hidden; });
document.addEventListener('click', e => { if (!e.target.closest('#menu')) $('#menu').hidden = true; });
$('#menu').addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act; $('#menu').hidden = true;
  if (a === 'export') exportJSON();
  if (a === 'copy') copyModal();
  if (a === 'import') $('#fileImport').click();
  if (a === 'paste') openModal('วางข้อมูลตัวละคร', '<textarea class="code" id="pst" placeholder="วางข้อความ JSON ที่นี่"></textarea><button type="button" class="btn pri" id="pstok">นำเข้า</button>', () => $('#pstok').addEventListener('click', () => importData($('#pst').value)));
  if (a === 'dup') { const c = fix(JSON.parse(JSON.stringify(S))); c.id = uid(); c.name = (c.name || 'นักเรียน') + ' (สำเนา)'; store.chars[c.id] = c; store.order.push(c.id); store.cur = c.id; S = c; changed(); }
  if (a === 'del') openModal('ลบตัวละคร', `<p>ลบ "${esc(S.name || 'นักเรียนไม่มีชื่อ')}" ออกจากเบราว์เซอร์นี้? ส่งออกไฟล์ไว้ก่อนถ้ายังอยากเก็บ</p><div class="navrow" style="border:0"><button type="button" class="btn" data-close>ยกเลิก</button><button type="button" class="btn pri" id="delok" style="background:var(--red);border-color:var(--red)">ลบ</button></div>`, () => $('#delok').addEventListener('click', () => {
    delete store.chars[S.id]; store.order = store.order.filter(id => id !== S.id);
    if (!store.order.length) { const c = blank(); store.chars[c.id] = c; store.order.push(c.id); }
    store.cur = store.order[0]; S = store.chars[store.cur]; closeModal(); changed();
  }));
});
$('#btnProposals').addEventListener('click', () => openModal('ตัวเลขที่ยังเป็นข้อเสนอ', `<p class="note">ตัวเลขเหล่านี้ใช้ตามร่างหนังสือล่าสุด แต่ยังไม่ยืนยันหรือยังไม่ผ่านการทดสอบเล่น ถ้าเปลี่ยนในหนังสือ ให้แก้ไฟล์ data.js</p>${PROPOSALS.map(p => `<p><span class="prop">ข้อเสนอ</span> <b>${esc(p[0])}</b><br><span class="note">${esc(p[1])}</span></p>`).join('')}`));

// ===================== boot =====================
function start(data) { loadStore(data); render(); }
if (hot?.ready) hot.ready(start); else start(hot?.data ?? null);
}
