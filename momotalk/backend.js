// ตัวรับส่งข้อมูล มีสองแบบที่ใช้คำสั่งเหมือนกัน: Firebase (ของจริง) และ Demo (อยู่ในเครื่องนี้)
// on(path, cb, limit) คืนฟังก์ชันสำหรับเลิกฟัง, update({path: value}) เขียนหลายที่พร้อมกัน
const TS = { '.sv': 'timestamp' };
const PLUS1 = { '.sv': { increment: 1 } };

async function firebaseBackend(cfg) {
  const [app, auth, db] = await Promise.all(['app', 'auth', 'database'].map(n => import(`./vendor/firebase-${n}.js`)));
  const a = app.initializeApp(cfg), au = auth.getAuth(a), d = db.getDatabase(a);
  if (cfg.emulator) { auth.connectAuthEmulator(au, cfg.emulator.auth, { disableWarnings: true }); db.connectDatabaseEmulator(d, cfg.emulator.host, cfg.emulator.port); }
  await au.authStateReady();
  if (!au.currentUser) await auth.signInAnonymously(au);
  return {
    demo: false, uid: au.currentUser.uid,
    on(path, cb, limit, fail) {
      let r = db.ref(d, path); if (limit) r = db.query(r, db.limitToLast(limit));
      return db.onValue(r, s => cb(s.val()), e => { console.warn(path, e.code); fail?.(e); });
    },
    get: async path => (await db.get(db.ref(d, path))).val(),
    update: o => db.update(db.ref(d), o),
    id: () => db.push(db.ref(d, 'x')).key,
    // กลับมาออนไลน์ทุกครั้งต้องตั้งสถานะใหม่ เพราะเซิร์ฟเวอร์ล้างให้ตอนหลุด
    presence(path) {
      const r = db.ref(d, path);
      return db.onValue(db.ref(d, '.info/connected'), s => { if (s.val()) db.onDisconnect(r).set(false).then(() => db.set(r, true)).catch(() => {}); });
    },
    online: cb => db.onValue(db.ref(d, '.info/connected'), s => cb(!!s.val())),
  };
}

function demoBackend() {
  const KEY = 'momotalk.demo'; let tree = {}; const subs = new Set();
  const load = () => { try { tree = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} };
  const at = p => p.split('/').reduce((o, k) => o?.[k], tree) ?? null;
  const send = s => { let v = at(s.path); if (v && s.limit) v = Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1).slice(-s.limit)); const j = JSON.stringify(v); if (j !== s.last) { s.last = j; s.cb(j === 'null' ? null : JSON.parse(j)); } };
  const real = (v, old) => { if (!v || typeof v !== 'object') return v; if (v['.sv'] === 'timestamp') return Date.now(); if (v['.sv']) return (+old || 0) + v['.sv'].increment; return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, real(x, old?.[k])])); };
  const all = () => [...subs].forEach(s => { if (subs.has(s)) send(s); });
  load();
  addEventListener('storage', e => { if (e.key === KEY) { load(); all(); } });
  let seq = 0;
  return {
    demo: true, uid: 'demo',
    on(path, cb, limit) { const s = { path, cb, limit }; subs.add(s); queueMicrotask(() => { if (subs.has(s)) { s.last = undefined; send(s); } }); return () => subs.delete(s); },
    get: async path => at(path),
    async update(o) {
      load();
      for (const [p, v] of Object.entries(o)) {
        const ks = p.split('/'), last = ks.pop(); let n = tree;
        for (const k of ks) n = n[k] ??= {};
        if (v === null) delete n[last]; else n[last] = real(v, n[last]);
      }
      try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch {}
      all();
    },
    id: () => Date.now().toString(36).padStart(9, '0') + String(seq++).padStart(4, '0'),
    presence: () => () => {}, online: cb => { cb(true); return () => {}; },
  };
}

// ห้องหนึ่งห้องคือ campaign หนึ่งอัน ใช้ร่วมกันทั้งหน้า Character Sheet และ MomoTalk
const Rooms = {
  DEMO: { room: 'demoroom22', n: 'Campaign ตัวอย่าง' }, DEMO_PLAYER: 'pdemoplayer1',
  rand: (n, abc = 'abcdefghijkmnpqrstuvwxyz23456789') => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => abc[x % abc.length]).join(''),
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  list: () => Rooms.get('momotalk.rooms', []),
  remember(r) { Rooms.set('momotalk.rooms', [r, ...Rooms.list().filter(x => x.room !== r.room)].slice(0, 20)); },
  forget(room) { Rooms.set('momotalk.rooms', Rooms.list().filter(x => x.room !== room)); },
  connect() { return Rooms.b ??= (window.MOMO_CONFIG ? firebaseBackend(window.MOMO_CONFIG) : Promise.resolve(demoBackend())).catch(e => { Rooms.b = null; throw e; }); },
  identify: (B, r) => B.update({ [`who/${r.room}/${B.uid}`]: { pid: r.pid, key: r.key } }),
  async create(B, n) {
    const r = { room: Rooms.rand(10), pid: 'gm', key: Rooms.rand(24), n };
    await B.update({ [`keys/${r.room}/gm`]: r.key }); await Rooms.identify(B, r); await B.update({ [`rooms/${r.room}`]: { n, t: TS } });
    Rooms.remember(r); return r;
  },
  async join(B, room, n, profile) {
    const r = { room, pid: 'p' + Rooms.rand(10), key: Rooms.rand(24), n };
    await B.update({ [`keys/${room}/${r.pid}`]: r.key }); await Rooms.identify(B, r); await B.update({ [`players/${room}/${r.pid}`]: { ...profile, on: true } });
    Rooms.remember(r); return r;
  },
  parse(v) { const q = new URLSearchParams(v.includes('#') ? v.split('#')[1] : v.includes('r=') ? v : 'r=' + v), room = (q.get('r') || '').toLowerCase().trim(), k = (q.get('k') || '').split('.'); return /^[a-z0-9]{10}$/.test(room) ? { room, pid: k[1] ? k[0] : '', key: k[1] || '' } : null; },
  tables: ['messages', 'inbox', 'read', 'typing', 'groups', 'students', 'players', 'chars', 'roster', 'own', 'rooms', 'keys', 'who'],
  wipe: (B, room) => B.update(Object.fromEntries(Rooms.tables.map(k => [`${k}/${room}`, null]))),
  async seed(B) {
    const r = Rooms.DEMO.room, p = Rooms.DEMO_PLAYER, c = 'sdemoyuuka1_' + p, now = Date.now(), x = 'ใบเสร็จค่าอะไหล่เมื่อวานอยู่ที่ใครคะ';
    if (await B.get('rooms/' + r)) return;
    await B.update({ [`rooms/${r}`]: { n: Rooms.DEMO.n, t: now }, [`students/${r}`]: { sdemoyuuka1: { n: 'ยูกะ', st: 'ค่าใช้จ่ายเดือนนี้เกินอีกแล้ว', sch: 'millennium', img: '' }, sdemoshiro1: { n: 'ชิโรโกะ', st: 'ปั่นจักรยานอยู่', sch: 'abydos', img: '' } },
      [`players/${r}/${p}`]: { n: 'ผู้เล่น 1', st: 'บริษัทอะไหล่เครื่องจักร', sch: 'millennium', img: '', on: true }, [`messages/${r}/${c}/0a1`]: { by: 'gm', as: 'sdemoyuuka1', x, t: now - 6e4 },
      [`inbox/${r}/gm/${c}`]: { last: x, t: now - 6e4, by: 'gm', n: 0 }, [`inbox/${r}/${p}/${c}`]: { last: x, t: now - 6e4, by: 'gm', n: 1 } });
  },
};
