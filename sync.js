  // ================= TÀI KHOẢN VÀ ĐỒNG BỘ (Firebase, mã hoá trên máy) =================
  // Dữ liệu được mã hoá AES-GCM ngay trên máy bằng "khoá dữ liệu" ngẫu nhiên.
  // Từ 2.9.6 (thầy An chốt 16/12/2026): khoá dữ liệu cất ở meta/key.raw trong chính tài khoản (luật Firebase: chỉ chủ
  // tài khoản đọc được) → cùng Gmail/tài khoản là TỰ đồng bộ, không mật khẩu đồng bộ, không hỏi.
  // Tài khoản cũ (chỉ có khoá bọc bằng mật khẩu đồng bộ wP/mã khôi phục wR): nhập mật khẩu một lần cuối → tự nâng lên kiểu mới.
  // Trên máy chủ: users/{uid}/meta/key (khoá đã bọc), meta/index (thời điểm sửa từng phần), data/cfg (năm học,
  // lớp theo năm, đợt đang chấm), dots/{id} (mỗi đợt chấm: đáp án, điểm, bài chấm – không gồm ảnh).
  const FB_CFG = window.FB_CFG || null;
  // Bản chamnhanh (dangnhap.js đặt window.SYNC_KHOA): chỉ được đồng bộ bằng đúng Gmail đã cấp quyền dùng app.
  // Trả về Gmail đó ('' khi chưa biết); bản khác (không có SYNC_KHOA) đồng bộ tài khoản nào cũng được.
  const khoaMail = () => window.SYNC_KHOA ? String(window.SYNC_KHOA() || '').toLowerCase() : null;
  const SY = { be: null, user: null, dk: null, busy: false, again: false, last: 0, st: 'off', err: '', unwatch: null, timer: 0, idx: null,
    dev: (() => { let d = localStorage.getItem('omr_dev'); if (!d) { d = 'm' + Math.random().toString(36).slice(2, 10); localStorage.setItem('omr_dev', d); } return d; })() };
  const kvGet = k => idb('kv', 'readonly', st => st.get(k)), kvSet = (k, v) => idb('kv', 'readwrite', st => st.put(v, k)), kvDel = k => idb('kv', 'readwrite', st => st.delete(k));

  // ---- mã hoá ----
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const normRc = s => String(s || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
  function recCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = rnd(20); return Array.from(r, x => A[x % 32]).join('').match(/.{4}/g).join('-'); }
  async function kek(secret, salt) {
    const base = await crypto.subtle.importKey('raw', te.encode(String(secret).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function aesEnc(key, u8) { const iv = rnd(12); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, u8))); }
  async function aesDec(key, s) { const [iv, c] = s.split('.'); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(iv) }, key, ub64(c))); }
  async function gz(u8, on) { const st = new Blob([u8]).stream().pipeThrough(on ? new CompressionStream('gzip') : new DecompressionStream('gzip')); return new Uint8Array(await new Response(st).arrayBuffer()); }
  async function encObj(o) { const u = te.encode(JSON.stringify(o)); return window.CompressionStream ? 'g1:' + await aesEnc(SY.dk, await gz(u, 1)) : 'p1:' + await aesEnc(SY.dk, u); }
  async function decObj(s) { const u = await aesDec(SY.dk, s.slice(3)); return JSON.parse(td.decode(s.startsWith('g1:') ? await gz(u, 0) : u)); }
  async function useRaw(raw) { SY.dk = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); await kvSet('dk_' + SY.user.uid, SY.dk); }
  async function keyCreate(pw) {
    const raw = rnd(32), salt = rnd(16), rc = recCode();
    await SY.be.set('meta/key', { v: 1, salt: b64(salt), wP: await aesEnc(await kek(pw, salt), raw), wR: await aesEnc(await kek(normRc(rc), salt), raw), t: Date.now() });
    await useRaw(raw); return rc;
  }
  async function keyRaw(secret, isRec) { const m = await SY.be.get('meta/key'); return { m, raw: await aesDec(await kek(isRec ? normRc(secret) : secret, ub64(m.salt)), isRec ? m.wR : m.wP) }; }
  async function keyUnlock(secret, isRec) { const { raw } = await keyRaw(secret, isRec); await useRaw(raw); await keyUpgrade(raw); }
  // 2.9.6: khoá dữ liệu nằm sẵn trong tài khoản → dùng luôn; chưa có khoá → tạo mới (không mật khẩu)
  async function keyAuto() {
    const m = await SY.be.get('meta/key');
    if (!m) { const raw = rnd(32); await SY.be.set('meta/key', { v: 2, raw: b64(raw), t: Date.now() }); await useRaw(raw); return true; }
    if (m.raw) { await useRaw(ub64(m.raw)); return true; }
    return false; // tài khoản cũ: cần mật khẩu đồng bộ một lần
  }
  // Mất cả mật khẩu đồng bộ lẫn mã khôi phục (tài khoản cũ): bỏ dữ liệu đã mã hoá trên máy chủ (không ai mở được nữa),
  // tạo khoá mới kiểu 2.9.6 rồi đẩy lại dữ liệu của máy này. Dữ liệu trên các máy KHÔNG bị xoá; máy khác tự nhận khoá mới và gộp lên.
  async function keyReset() {
    const ix = (await SY.be.get('meta/index')) || { dots: {} }, now = Date.now();
    for (const id in (ix.dots || {})) await SY.be.del('dots/' + id);
    await SY.be.del('data/cfg'); await SY.be.del('meta/devs');
    await SY.be.set('meta/index', { cfg: 0, dots: {}, dev: SY.dev, t: now, v: (ix.v || 0) + 1, reset: now });
    const raw = rnd(32); await SY.be.set('meta/key', { v: 2, raw: b64(raw), t: now, reset: now });
    await useRaw(raw); await kvDel('base_' + SY.user.uid);
  }
  async function keyUpgrade(raw) { try { const m = (await SY.be.get('meta/key')) || {}; if (!m.raw) { m.raw = b64(raw); m.v = 2; m.t = Date.now(); await SY.be.set('meta/key', m); } } catch (e) { } }
  async function keyChange(secret, isRec, npw) { const { m, raw } = await keyRaw(secret, isRec); m.wP = await aesEnc(await kek(npw, ub64(m.salt)), raw); m.t = Date.now(); m.raw = b64(raw); m.v = 2; await SY.be.set('meta/key', m); await useRaw(raw); }

  // ---- máy chủ: Firebase thật, hoặc máy chủ giả khi kiểm thử (window.FB_FAKE) ----
  async function fbBackend() {
    const U = new URL('vendor/firebase/', location.href).href;
    const [A, AU, F] = await Promise.all([import(U + 'firebase-app.js'), import(U + 'firebase-auth.js'), import(U + 'firebase-firestore.js')]);
    const app = A.initializeApp(FB_CFG), auth = AU.getAuth(app), db = F.getFirestore(app);
    auth.languageCode = 'vi';
    try { await AU.setPersistence(auth, AU.indexedDBLocalPersistence); } catch (e) { }
    const ref = p => F.doc(db, 'users', auth.currentUser.uid, ...p.split('/'));
    return {
      onAuth: cb => AU.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: u.email, name: u.displayName, photo: u.photoURL } : null)),
      ready: () => auth.authStateReady ? auth.authStateReady() : new Promise(r => setTimeout(r, 800)),
      googleToken: t => AU.signInWithCredential(auth, AU.GoogleAuthProvider.credential(t)), // thẻ Google từ trang đăng nhập chamnhanh
      google: async () => { const pv = new AU.GoogleAuthProvider(); pv.setCustomParameters({ prompt: 'select_account' }); try { await AU.signInWithPopup(auth, pv); } catch (e) { if (/popup-blocked|operation-not-supported|web-storage/.test(e.code || '')) return AU.signInWithRedirect(auth, pv); throw e; } },
      emailIn: (e, p) => AU.signInWithEmailAndPassword(auth, e, p), emailUp: (e, p) => AU.createUserWithEmailAndPassword(auth, e, p),
      reset: e => AU.sendPasswordResetEmail(auth, e), out: () => AU.signOut(auth),
      get: async p => { const s = await F.getDoc(ref(p)); return s.exists() ? s.data() : null; },
      set: (p, o) => F.setDoc(ref(p), o), del: p => F.deleteDoc(ref(p)),
      // ghi cả gói một lần; nếu máy khác vừa ghi trước (số phiên bản đã đổi) thì không ghi gì, trả false
      commit: (v, sets, dels, nidx) => F.runTransaction(db, async tx => {
        const s = await tx.get(ref('meta/index')); if ((s.exists() ? s.data().v || 0 : 0) !== v) return false;
        sets.forEach(([p, o]) => tx.set(ref(p), o)); dels.forEach(p => tx.delete(ref(p))); tx.set(ref('meta/index'), nidx); return true;
      }),
      watch: (p, cb) => F.onSnapshot(ref(p), s => cb(s.exists() ? s.data() : null), () => { })
    };
  }
  function fakeBackend(url) { // máy chủ giả để kiểm thử: REST + tài khoản giả
    let cb = null, user = JSON.parse(localStorage.getItem('fake_user') || 'null');
    const set = u => { user = u; localStorage.setItem('fake_user', JSON.stringify(u)); cb && cb(u); };
    const go = (m, p, b) => fetch(url + '/u/' + encodeURIComponent(user.uid) + '/' + p, { method: m, body: b ? JSON.stringify(b) : undefined }).then(r => { if (!r.ok && r.status !== 404) throw new Error('net'); return r.status === 404 ? null : r.json(); });
    const login = async (e, p, up) => { const r = await fetch(url + '/auth', { method: 'POST', body: JSON.stringify({ e, p, up }) }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.code), { code: j.code }); set({ uid: j.uid, email: e }); };
    return {
      onAuth: f => { cb = f; setTimeout(() => f(user), 0); return () => { }; },
      ready: async () => { },
      googleToken: async t => { const e = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email; try { await login(e, '__gtok', 0); } catch (er) { await login(e, '__gtok', 1); } },
      google: () => login('google@test', 'x', 1), emailIn: (e, p) => login(e, p, 0), emailUp: (e, p) => login(e, p, 1), reset: async () => { }, out: async () => set(null),
      get: p => go('GET', p), set: (p, o) => go('PUT', p, o), del: p => go('DELETE', p),
      commit: (v, sets, dels, nidx) => go('POST', 'commit', { v, sets, dels, nidx }).then(r => r.ok),
      watch: (p, f) => { let last = ''; const t = setInterval(async () => { try { const v = await go('GET', p); const s = JSON.stringify(v); if (s !== last) { last = s; f(v); } } catch (e) { } }, 400); return () => clearInterval(t); }
    };
  }

  // ---- gộp 3 chiều: base = lần đồng bộ trước, l = máy này, r = máy chủ ----
  const sj = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, kk) => (o[kk] = x[kk], o), {}) : x);
  const eq = (a, b) => sj(a) === sj(b);
  const isO = v => v && typeof v === 'object' && !Array.isArray(v);
  function m3(b, l, r, pr) {
    if (eq(l, r)) return l; if (eq(l, b)) return r; if (eq(r, b)) return l;
    if (isO(l) && isO(r)) { const o = {}; new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => { const v = m3(isO(b) ? b[k] : undefined, l[k], r[k], pr); if (v !== undefined) o[k] = v; }); return o; }
    if (l === undefined) return r; if (r === undefined) return l;
    return pr ? r : l; // sửa cùng một chỗ ở cả hai máy: giữ bản của máy đang dùng (lần đầu nối tài khoản: theo tài khoản)
  }
  function mRecs(b, l, r) { // bài chấm: theo id từng bài
    const B = new Map((b || []).map(x => [x.id, x])), L = new Map(l.map(x => [x.id, x])), Rm = new Map(r.map(x => [x.id, x])), out = [];
    [...new Set([...L.keys(), ...Rm.keys()])].forEach(id => { const v = m3(B.get(id), L.get(id), Rm.get(id)); if (v) out.push(v); });
    return out;
  }
  function mDot(b, l, r) {
    if (!l && !r) return null;
    if (!l) return b && eq(r, b) ? null : r;                     // máy này đã xoá (máy chủ không sửa) / đợt mới từ máy khác
    if (!r) return b && eq(l, b) ? null : l;                     // máy khác đã xoá / đợt mới của máy này
    const nb = b ? Object.assign({}, b, { R: undefined }) : undefined;
    const o = m3(nb, Object.assign({}, l, { R: undefined }), Object.assign({}, r, { R: undefined }));
    o.R = mRecs(b && b.R, l.R || [], r.R || []); 
    return o;
  }

  // ---- dữ liệu của máy này dưới dạng đồng bộ ----
  // 2.8: mỗi máy tự chọn đợt đang mở (không đồng bộ dotId); đợt nào cũng mang cờ done và các lớp đã tick (lops)
  const curDot = () => ({ id: S.dotId, nam: S.nam, ten: S.ten, tpl: S.tpl, keysBy: S.keysBy, ptsBy: S.ptsBy, vang: S.vang || {}, created: S.dotCreated, lops: S.lops || [], askedDone: S.askedDone || 0, done: false, R });
  const clean = o => JSON.parse(JSON.stringify(o));
  async function localView() {
    // đọc lại cho đúng lúc: cửa sổ khác vừa lưu, hoặc thầy cô vừa đổi đợt ngay trong lúc đang đọc
    // đọc danh sách đợt bị lỗi thì histRaw báo lỗi và dừng đồng bộ, không được coi là "không còn đợt nào"
    let H, k; syncFromStore(); await soatCap(); do { k = S.dotId; H = await histRaw(); } while (k !== S.dotId); H = H.filter(d => d.id !== k);
    const dots = {}; H.forEach(d => { dots[d.id] = clean(d); });
    if (!blankCur()) dots[S.dotId] = clean(curDot()); // đợt trống (chưa đặt tên, chưa có đáp án) không đẩy lên
    return { cfg: clean({ nam: S.nam, lopBy: S.lopBy, maLopBy: S.maLopBy || {} }), dots };
  }
  function syncSoon(ms) { if (!SY.dk) return; clearTimeout(SY.timer); SY.timer = setTimeout(syncNow, ms == null ? 4000 : ms); }
  async function syncNow() {
    if (!SY.dk || !SY.user) return;
    if (SY.busy) { SY.again = true; return; }
    SY.busy = true; SY.again = false; setSt('run');
    try {
      const uid = SY.user.uid, base = (await kvGet('base_' + uid)) || { cfg: undefined, dots: {}, idx: {} };
      const idx = (await SY.be.get('meta/index')) || { cfg: 0, dots: {} };
      // tải về phần máy chủ có thay đổi so với lần trước
      const remote = { cfg: base.cfg, dots: Object.assign({}, base.dots) };
      if (idx.cfg && idx.cfg !== base.idx.cfg) { const c = await SY.be.get('data/cfg'); if (c) remote.cfg = await decObj(c.d); }
      for (const id in base.dots) if (!(id in idx.dots)) delete remote.dots[id];
      for (const id in idx.dots) if (idx.dots[id] !== (base.idx.dots || {})[id] || !(id in base.dots)) { const d = await SY.be.get('dots/' + id); if (d) remote.dots[id] = await decObj(d.d); else delete remote.dots[id]; }
      if (!idx.cfg) remote.cfg = undefined;
      const local = await localView(), goc = await giuBaiMat(base.dots, local.dots);
      const first = !base.cfg && !!remote.cfg; // máy này lần đầu nối vào tài khoản đã có dữ liệu
      // gộp
      const cfg = remote.cfg ? m3(base.cfg, local.cfg, remote.cfg, first) : local.cfg; delete cfg.dotId;
      const dots = {};
      new Set([...Object.keys(local.dots), ...Object.keys(remote.dots)]).forEach(id => { const v = mDot(goc.dots[id], local.dots[id], remote.dots[id]); if (v) dots[id] = v; });
      // áp vào máy này (nếu khác)
      const changedLocal = !eq(cfg, local.cfg) || Object.keys(dots).some(id => !eq(dots[id], local.dots[id])) || Object.keys(local.dots).some(id => !dots[id]);
      if (changedLocal) {
        // vừa chấm, sửa thêm trong lúc đang gộp → không áp bản cũ đè lên, gộp lại lượt sau
        const duoc = await motViec(async () => { const nay = await localView(); if (!eq(nay, local)) return false; const ap = applyLocal(cfg, dots, local); await racDongBo(local.dots, dots); await ap; return true; });
        if (!duoc) { SY.again = true; SY.st = 'run'; return; }
      }
      if (goc.n && changedLocal) setTimeout(() => toast(`Đã lấy lại ${goc.n} bài bị thiếu từ bản đồng bộ`), 400);
      // đẩy lên phần khác máy chủ
      const now = Date.now(), v0 = idx.v || 0, nidx = { cfg: idx.cfg || 0, dots: Object.assign({}, idx.dots), dev: SY.dev, t: now, v: v0 + 1 };
      const sets = [], dels = [];
      if (!remote.cfg || !eq(cfg, remote.cfg)) { sets.push(['data/cfg', { d: await encObj(cfg), t: now }]); nidx.cfg = now; }
      for (const id in dots) if (!remote.dots[id] || !eq(dots[id], remote.dots[id])) { sets.push(['dots/' + id, { d: await encObj(dots[id]), t: now }]); nidx.dots[id] = now; }
      for (const id in remote.dots) if (!dots[id]) { dels.push('dots/' + id); delete nidx.dots[id]; }
      const pushed = sets.length + dels.length > 0;
      // máy khác ghi chen vào giữa chừng → không ghi đè, giữ nguyên mốc cũ và gộp lại lượt sau
      if (pushed && !(await SY.be.commit(v0, sets, dels, nidx))) { SY.again = true; SY.st = 'run'; return; }
      await kvSet('base_' + uid, { cfg, dots, idx: pushed ? nidx : idx });
      SY.last = Date.now(); SY.err = '';
      await devTouch();
      if (SY.announce) {
        SY.announce = false; const H = await window.__app.histAll(), nh = H.filter(d => d.done !== false).length, no = H.filter(d => d.done === false && d.id !== S.dotId).length, nl = Object.keys(S.classes || {}).length;
        SY.flash = [`✓ Đồng bộ thành công. Máy này đang có: ${nl} lớp (năm học ${S.nam || ''}), ` + (S.ten ? `đợt đang mở "${S.ten}" với ${R.length} bài đã chấm` : 'chưa mở đợt nào') + (no ? `, ${no} đợt khác đang chấm` : '') + `, ${nh} đợt trong Lịch sử.`, 0];
      }
      setSt('ok');
    } catch (e) {
      SY.err = navigator.onLine ? (e && (e.code || e.message)) || 'lỗi' : 'offline'; setSt(navigator.onLine ? 'err' : 'offline');
      if (/OperationError/.test(e && e.name)) { SY.err = 'khoá'; if (Date.now() - (SY.rekeyT || 0) > 60e3) { SY.rekeyT = Date.now();
        // tài khoản vừa "bắt đầu lại" ở máy khác: lấy khoá mới, quên mốc gộp cũ → lượt sau gộp toàn bộ dữ liệu máy này lên (không xoá gì)
        try { const m = await SY.be.get('meta/key'); if (m && m.raw) { await useRaw(ub64(m.raw)); await kvDel('base_' + SY.user.uid); SY.err = ''; SY.again = true; } } catch (e2) { } } }
      if (SY.announce) { SY.announce = false; SY.flash = ['⚠ Mở khoá được nhưng CHƯA đồng bộ được (' + SY.err + '). App sẽ tự thử lại khi có mạng; thầy cô cũng có thể bấm "Đồng bộ ngay".', 1]; renderAcct(); }
    } finally {
      SY.busy = false; if (SY.again) syncSoon(300);
    }
  }
  // danh sách các máy đã đồng bộ (mã hoá như dữ liệu khác), mỗi máy cập nhật dòng của mình tối đa 30 phút/lần
  function devName() {
    const u = navigator.userAgent, os = /iPad|Macintosh.*Mobile|Macintosh.*Touch/.test(u) && navigator.maxTouchPoints > 1 ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Điện thoại Android' : /Windows/.test(u) ? 'Máy tính Windows' : /Mac OS/.test(u) ? 'Máy Mac' : /CrOS/.test(u) ? 'Chromebook' : /Linux/.test(u) ? 'Máy Linux' : 'Thiết bị';
    const br = /Zalo/i.test(u) ? 'Zalo' : /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : '';
    const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'app đã cài' : br;
    return os + (app ? ' · ' + app : '');
  }
  async function devTouch(force) {
    if (!force && !SY.announce && Date.now() - (SY.devsT || 0) < 30 * 60e3) return;
    try {
      const d = await SY.be.get('meta/devs'), list = d ? await decObj(d.d) : {}, now = Date.now();
      list[SY.dev] = { n: devName(), t: now, f: (list[SY.dev] || {}).f || now };
      for (const k in list) if (now - list[k].t > 180 * 864e5) delete list[k];
      await SY.be.set('meta/devs', { d: await encObj(list), t: now }); SY.devs = list; SY.devsT = now;
    } catch (e) { }
  }
  async function applyLocal(cfg, dots, local) {
    SY.applying = true;
    try {
      const keep = { phongCham: S.phongCham, stopOnWarn: S.stopOnWarn, autoSave: S.autoSave, sound: S.sound, memSnooze: S.memSnooze, cur: S.cur, camMode: S.camMode, hold: S.hold };
      S.lopBy = clean(cfg.lopBy || {}); S.maLopBy = clean(cfg.maLopBy || S.maLopBy || {}); S.lopBy[S.nam] = S.lopBy[S.nam] || {};
      const was = S.dotId, cur = dots[was];
      if (cur && cur.done !== true) { // đợt máy này đang mở: lấy bản đã gộp (đáp án, lớp tick, bài máy khác chấm thêm)
        S.nam = cur.nam || S.nam; S.lopBy[S.nam] = S.lopBy[S.nam] || {}; S.classes = S.lopBy[S.nam];
        Object.assign(S, { ten: cur.ten, tpl: cur.tpl, keysBy: cur.keysBy || {}, ptsBy: cur.ptsBy || {}, vang: cur.vang || {}, dotCreated: cur.created, lops: Array.isArray(cur.lops) ? cur.lops : [...new Set((cur.R || []).map(r => r.cls))], askedDone: cur.askedDone || 0 }, keep);
        R = cur.R || [];
      } else {
        S.classes = S.lopBy[S.nam];
        if (local.dots[was]) blankInto(S.nam); // máy khác đã xoá hoặc chấm xong đợt này → máy này mở đợt khác
      }
      if (S.cur && !S.lops.includes(S.cur)) S.cur = S.lops.find(c => S.classes[c]) || '';
      for (const id in dots) if (id !== S.dotId && !eq(dots[id], local.dots[id])) { const d = dots[id]; if (!d.classes) d.classes = clean(S.lopBy[d.nam] || {}); await histPut(d); }
      for (const id in local.dots) if (!dots[id] && id !== S.dotId) { await histDel(id); } // ảnh giữ cùng bài trong Thùng rác
      saveCfg(); saveRes(); await loadDots(); await ensureActive();
      ED = null; XV = null; renderAll();
    } finally { SY.applying = false; }
  }

  // ---- giao diện tài khoản (góc phải tiêu đề) ----
  function setSt(s) { SY.st = s; paintAcct(); if ($('#acctModal').classList.contains('show')) renderAcct(); }
  function paintAcct() {
    const b = $('#acct'); if (!b) return;
    b.style.display = FB_CFG || window.FB_FAKE ? '' : 'none';
    const u = SY.user, ch = u ? ((u.name || u.email || '?').trim()[0] || '?').toUpperCase() : '';
    b.innerHTML = u ? (u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">` : `<b>${esc(ch)}</b>`) + `<i class="sd ${SY.dk ? SY.st : 'lock'}"></i>` : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Đăng nhập</span>';
    b.classList.toggle('in', !!u);
  }
  const tm = t => t ? new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + new Date(t).toLocaleDateString('vi-VN') : '';
  const AUTH_ERR = { 'auth/invalid-credential': 'Sai email hoặc mật khẩu', 'auth/wrong-password': 'Sai mật khẩu', 'auth/user-not-found': 'Chưa có tài khoản với email này – bấm Tạo tài khoản', 'auth/email-already-in-use': 'Email này đã có tài khoản – bấm Đăng nhập', 'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự', 'auth/invalid-email': 'Email không hợp lệ', 'auth/popup-closed-by-user': 'Đã đóng cửa sổ đăng nhập', 'auth/network-request-failed': 'Không có mạng', 'auth/too-many-requests': 'Thử quá nhiều lần, đợi một lát rồi thử lại', 'auth/unauthorized-domain': 'Tên miền app chưa được thêm vào Firebase (Authorized domains)' };
  const aerr = e => AUTH_ERR[e && e.code] || (e && (e.code || e.message)) || 'Lỗi';
  let acctView = '';
  function renderAcct(msg) {
    const u = SY.user; let h = '';
    if (!u && khoaMail() !== null) {
      const km = khoaMail();
      h = `<h3>Đồng bộ giữa các máy</h3><p class="help">Đồng bộ lớp, đáp án, điểm, lịch sử giữa điện thoại và máy tính bằng <b>đúng Gmail đã được cấp quyền dùng app</b>${km ? ' (' + esc(km) + ')' : ''}. Ảnh bài chấm chỉ ở máy đã chấm.</p>
        <button class="big" data-ac="gmail">Bật đồng bộ bằng Gmail ${km ? esc(km) : 'đã cấp quyền'}</button>`;
    } else if (!u) {
      h = `<h3>Đăng nhập để đồng bộ</h3><p class="help">Đăng nhập <b>cùng một Gmail</b> trên điện thoại và máy tính là tự đồng bộ: lớp, đáp án, điểm, lịch sử các đợt. Không cần mật khẩu đồng bộ. Không đăng nhập app vẫn dùng bình thường trên từng máy.</p>
        <button class="big" data-ac="google">Đăng nhập bằng Google</button>
        <p class="help" style="text-align:center;margin:8px 0">hoặc bằng email</p>
        <label>Email <input id="acEmail" type="email" autocomplete="username" inputmode="email" value="${esc(SY.email || '')}"></label>
        <label>Mật khẩu tài khoản <input id="acPw" type="password" autocomplete="current-password"></label>
        <div class="row"><button class="big" data-ac="in">Đăng nhập</button><button class="big sec" data-ac="up">Tạo tài khoản</button></div>
        <a href="#" data-ac="reset">Quên mật khẩu?</a>`;
    } else if (!SY.dk && acctView === 'rc') {
      h = `<h3>Mã khôi phục của thầy cô</h3><p class="help"><b>Cất mã này thật kỹ</b> (chụp màn hình gửi vào Zalo của mình, hoặc tải file). Quên mật khẩu đồng bộ thì dùng mã này để mở dữ liệu trên máy mới. Mất cả hai thì dữ liệu trên mạng không mở được – không ai lấy lại được, kể cả người quản lý app.</p>
        <div class="rc">${esc(SY.rc)}</div><button class="big sec" data-ac="rcdl">⬇ Tải file mã khôi phục</button>
        <label class="sw"><input type="checkbox" id="acRcOk"> Tôi đã cất mã khôi phục</label><button class="big" data-ac="rcdone">Bắt đầu đồng bộ</button>`;
    } else if (!SY.dk) {
      h = `<div class="acu">${esc(u.email || '')}</div>` + (SY.hasKey ? `<h3>Mở khoá dữ liệu đồng bộ</h3><p class="help">Nhập <b>mật khẩu đồng bộ</b> thầy cô đã đặt ở máy đầu tiên <b>một lần cuối</b> – từ bản 2.9.6, sau lần này mọi máy đăng nhập tài khoản này sẽ tự đồng bộ, không hỏi mật khẩu nữa.</p>
        <label>Mật khẩu đồng bộ <input id="acSp" type="password" autocomplete="off"></label><button class="big" data-ac="unlock">Mở khoá</button>
        <details class="sub"><summary>Quên mật khẩu đồng bộ? Dùng mã khôi phục</summary><label>Mã khôi phục <input id="acRc" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocapitalize="characters"></label><label>Mật khẩu đồng bộ mới <input id="acNp" type="password"></label><button class="big sec" data-ac="rcunlock">Mở khoá và đặt mật khẩu mới</button></details>
        <details class="sub"><summary>Quên cả mật khẩu lẫn mã khôi phục? Bắt đầu lại đồng bộ</summary><p class="help">Bản sao dữ liệu cũ trên mạng (đã khoá bằng mật khẩu cũ) sẽ bị bỏ vì không ai mở được nữa. <b>Dữ liệu trên máy này và các máy khác vẫn giữ nguyên</b>: máy này đẩy lại toàn bộ lên ngay, các máy khác khi mở app sẽ tự gộp phần của mình lên. Từ đó mọi máy đăng nhập tài khoản này tự đồng bộ, không cần mật khẩu.</p><button class="big sec" data-ac="lamlai">Bắt đầu lại đồng bộ từ máy này</button></details>`
        : `<h3>Chưa kết nối được máy chủ đồng bộ</h3><p class="help">${esc(SY.err || 'Kiểm tra mạng')} – app vẫn dùng bình thường trên máy này. Có mạng thì bấm thử lại.</p><button class="big" data-ac="retry">⟳ Thử lại</button>`) +
        '<button class="big sec" data-ac="out">Đăng xuất</button>';
    } else {
      const S2 = { run: '⟳ Đang đồng bộ…', ok: '✓ Đã đồng bộ lúc ' + tm(SY.last), err: '⚠ Chưa đồng bộ được: ' + esc(SY.err), offline: '○ Đang mất mạng – app vẫn dùng bình thường, có mạng sẽ tự đồng bộ', off: '' }[SY.st] || '';
      h = `<div class="acu">${u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">` : ''}<div><b>${esc(u.name || '')}</b><br>${esc(u.email || '')}</div></div>
        <p class="help syst ${SY.st}">${S2}</p><p class="help">Lớp, đáp án, điểm, lịch sử các đợt tự đồng bộ giữa các máy đăng nhập tài khoản này. Ảnh bài làm chỉ lưu ở máy đã chấm.</p>
        ${SY.legacy ? `<div class="flag"><b>Bỏ mật khẩu đồng bộ:</b> từ bản 2.9.6 máy mới chỉ cần đăng nhập đúng tài khoản là tự đồng bộ. Thầy cô nhập mật khẩu đồng bộ cũ <b>một lần cuối</b> ở đây để bật.<label>Mật khẩu đồng bộ cũ <input id="acSp" type="password" autocomplete="off"></label><button class="big sec" data-ac="upg">Bật tự đồng bộ</button><details class="sub"><summary>Quên mật khẩu? Dùng mã khôi phục</summary><label>Mã khôi phục <input id="acRc" autocapitalize="characters"></label><button class="big sec" data-ac="upgrc">Bật bằng mã khôi phục</button></details></div>` : ''}
        <button class="big" data-ac="sync">⟳ Đồng bộ ngay</button>
        ${SY.devs ? `<div class="devs"><b>Các máy đang đồng bộ tài khoản này</b>${Object.entries(SY.devs).sort((a, b) => b[1].t - a[1].t).map(([k, x]) => `<div class="dv${k === SY.dev ? ' me' : ''}"><span>${k === SY.dev ? '📍 ' : ''}${esc(x.n)}${k === SY.dev ? ' <i>(máy này)</i>' : ''}</span><small>lần cuối ${tm(x.t)}</small></div>`).join('')}<p class="help">Thấy máy lạ? Đổi mật khẩu tài khoản (Gmail) ngay.</p></div>` : ''}
        <button class="big sec" data-ac="out">Đăng xuất</button><p class="help">Đăng xuất vẫn giữ dữ liệu trên máy này.</p>`;
    }
    // giữ chữ đang gõ và mục đang mở khi khung tự vẽ lại (đăng nhập xong, trạng thái đồng bộ đổi…)
    const keep = msg && !msg[1] ? {} : Object.fromEntries([...$('#acBody').querySelectorAll('input[id]')].map(i => [i.id, i.type === 'checkbox' ? i.checked : i.value]));
    const opened = [...$('#acBody').querySelectorAll('details[open] summary')].map(x => x.textContent);
    if (!msg && u && SY.flash) msg = SY.flash;
    $('#acBody').innerHTML = (msg ? `<p class="help ${msg[1] ? 'bad' : 'ok'}">${esc(msg[0])}</p>` : '') + h;
    for (const [k, val] of Object.entries(keep)) { const i = $('#' + k); if (!i) continue; if (i.type === 'checkbox') i.checked = val; else if (val) i.value = val; }
    $('#acBody').querySelectorAll('details').forEach(d => { if (opened.includes(d.querySelector('summary').textContent)) d.open = true; });
    // nút 👁 hiện/ẩn chữ ở mọi ô mật khẩu
    $('#acBody').querySelectorAll('input[type=password]').forEach(i => { const w = document.createElement('span'); w.className = 'pww'; i.replaceWith(w); w.append(i); const e = document.createElement('button'); e.type = 'button'; e.className = 'eye'; e.setAttribute('aria-label', 'Hiện mật khẩu'); e.textContent = '👁'; w.append(e); });
  }
  document.addEventListener('click', ev => { const e = ev.target.closest && ev.target.closest('#acBody .eye'); if (!e) return; const i = e.previousElementSibling, show = i.type === 'password'; i.type = show ? 'text' : 'password'; e.classList.toggle('on', show); e.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'); i.focus(); });
  async function openAcct() { if (!SY.announce) SY.flash = null; $('#acctModal').classList.add('show'); renderAcct(); if (!SY.be) { try { await initSync(); } catch (e) { renderAcct(['Không tải được dịch vụ đăng nhập – kiểm tra mạng rồi thử lại', 1]); } } }
  $('#acct').onclick = openAcct;
  $('#acctModal').addEventListener('click', async e => {
    if (e.target.id === 'acctModal' || e.target.closest('[data-ac=close]')) { $('#acctModal').classList.remove('show'); return; }
    const b = e.target.closest('[data-ac]'); if (!b) return; e.preventDefault();
    const a = b.dataset.ac, v = id => ($('#' + id) || {}).value || '';
    if ($('#acEmail')) SY.email = $('#acEmail').value.trim();
    const busy = t => { b.disabled = true; b.dataset.t = b.textContent; b.textContent = t; };
    try {
      if (!SY.be) await initSync();
      if (a === 'gmail') { location.href = '/dang-nhap/?dongbo=1'; return; }
      if (a === 'google') { busy('Đang mở Google…'); await SY.be.google(); }
      if (a === 'in' || a === 'up') { if (!v('acEmail') || !v('acPw')) return renderAcct(['Nhập email và mật khẩu', 1]); busy('Đang xử lý…'); await (a === 'in' ? SY.be.emailIn(v('acEmail').trim(), v('acPw')) : SY.be.emailUp(v('acEmail').trim(), v('acPw'))); }
      if (a === 'reset') { if (!v('acEmail')) return renderAcct(['Nhập email ở ô Email rồi bấm lại "Quên mật khẩu?"', 1]); await SY.be.reset(v('acEmail').trim()); return renderAcct(['Đã gửi thư đặt lại mật khẩu tới ' + v('acEmail') + ' (xem cả hộp thư rác).']); }
      if (a === 'setkey') { if (await SY.be.get('meta/key')) { SY.hasKey = true; return renderAcct(['Tài khoản này đã có mật khẩu đồng bộ (đặt ở máy khác) – nhập mật khẩu đó để mở khoá', 1]); } if (v('acSp').length < 6) return renderAcct(['Mật khẩu đồng bộ cần ít nhất 6 ký tự', 1]); if (v('acSp') !== v('acSp2')) return renderAcct(['Hai lần nhập không khớp', 1]); busy('Đang mã hoá…'); SY.rc = await keyCreate(v('acSp')); SY.pendingDk = SY.dk; SY.dk = null; acctView = 'rc'; return renderAcct(); }
      if (a === 'rcdl') return download(new Blob(['MÃ KHÔI PHỤC – App Chấm trắc nghiệm\nTài khoản: ' + (SY.user.email || '') + '\nMã: ' + SY.rc + '\n\nDùng khi quên mật khẩu đồng bộ. Cất kỹ, không gửi cho người khác.\n'], { type: 'text/plain' }), 'ma_khoi_phuc_cham_tn.txt');
      if (a === 'rcdone') { if (!$('#acRcOk').checked) return renderAcct(['Đánh dấu "Tôi đã cất mã khôi phục" trước đã', 1]); SY.dk = SY.pendingDk; SY.rc = ''; acctView = ''; SY.announce = true; SY.flash = null; startSync(); return renderAcct(); }
      if (a === 'lamlai') { if (!confirm('Bắt đầu lại đồng bộ từ máy này?\n\nBản sao cũ trên mạng sẽ bị bỏ. Dữ liệu trên máy này và các máy khác vẫn giữ nguyên.')) return; busy('Đang bắt đầu lại…'); try { await keyReset(); } catch (er) { return renderAcct(['Chưa làm được (' + (er.code || er.message) + '). Kiểm tra mạng rồi thử lại.', 1]); } SY.hasKey = true; SY.legacy = false; SY.announce = true; SY.flash = ['Đã bắt đầu lại đồng bộ. Đang đẩy dữ liệu của máy này lên…', 0]; startSync(); return renderAcct(); }
      if (a === 'unlock') { busy('Đang mở khoá…'); try { await keyUnlock(v('acSp'), false); } catch (er) { return renderAcct(['Mật khẩu đồng bộ không đúng', 1]); } SY.announce = true; SY.flash = ['Đã mở khoá. Đang đồng bộ dữ liệu về máy này…', 0]; startSync(); return renderAcct(); }
      if (a === 'rcunlock') { if (v('acNp').length < 6) return renderAcct(['Mật khẩu đồng bộ mới cần ít nhất 6 ký tự', 1]); busy('Đang mở khoá…'); try { await keyChange(v('acRc'), true, v('acNp')); } catch (er) { return renderAcct(['Mã khôi phục không đúng', 1]); } SY.announce = true; SY.flash = ['Đã mở khoá và đặt mật khẩu đồng bộ mới. Đang đồng bộ…', 0]; startSync(); return renderAcct(); }
      if (a === 'chpw') { if (v('acNp').length < 6) return renderAcct(['Mật khẩu mới cần ít nhất 6 ký tự', 1]); busy('Đang đổi…'); try { await keyChange(v('acSp'), false, v('acNp')); } catch (er) { return renderAcct(['Mật khẩu đồng bộ hiện tại không đúng', 1]); } return renderAcct(['Đã đổi mật khẩu đồng bộ. Các máy đã mở khoá không cần nhập lại.']); }
      if (a === 'upg' || a === 'upgrc') { busy('Đang bật…'); try { const { raw } = await keyRaw(v(a === 'upg' ? 'acSp' : 'acRc'), a === 'upgrc'); await keyUpgrade(raw); } catch (er) { return renderAcct([a === 'upg' ? 'Mật khẩu đồng bộ không đúng' : 'Mã khôi phục không đúng', 1]); } SY.legacy = false; return renderAcct(['✓ Đã bật: các máy đăng nhập tài khoản này sẽ tự đồng bộ, không cần mật khẩu đồng bộ nữa.']); }
      if (a === 'retry') { busy('Đang kết nối…'); try { if (await keyAuto()) { SY.announce = true; SY.flash = ['Đã kết nối. Đang đồng bộ…', 0]; startSync(); } } catch (er) { SY.err = 'chưa kết nối được máy chủ'; } return renderAcct(); }
      if (a === 'sync') { SY.devsT = 0; SY.flash = null; await syncNow(); return; }
      if (a === 'out') { if (!confirm('Đăng xuất? Dữ liệu trên máy này vẫn giữ nguyên, chỉ ngừng đồng bộ.')) return; stopSync(); await kvDel('dk_' + SY.user.uid); await kvDel('base_' + SY.user.uid); acctView = ''; await SY.be.out(); return; }
    } catch (er) { renderAcct([aerr(er), 1]); }
  });
  async function initSync() {
    if (SY.be) return;
    SY.be = window.FB_FAKE ? fakeBackend(window.FB_FAKE) : await fbBackend();
    SY.be.onAuth(async u => {
      { const km = khoaMail(); if (u && km && String(u.email || '').toLowerCase() !== km) { // chamnhanh: tài khoản đồng bộ khác Gmail cấp quyền → thoát, chờ bật lại đúng Gmail
        SY.flash = ['Máy này đang đồng bộ bằng ' + (u.email || 'tài khoản khác') + ', khác Gmail được cấp quyền (' + km + ') – đã tắt. Bấm nút bên dưới để đồng bộ bằng đúng Gmail.', 1];
        await kvDel('dk_' + u.uid); await kvDel('base_' + u.uid); await SY.be.out(); return; } }
      SY.user = u; SY.dk = null; stopSync();
      if (u) localStorage.setItem('omr_sync_on', '1'); else localStorage.removeItem('omr_sync_on');
      if (u) { SY.dk = (await kvGet('dk_' + u.uid)) || null;
        if (!SY.dk) { try { if (await keyAuto()) { SY.announce = true; SY.flash = ['Đã đăng nhập. Đang đồng bộ dữ liệu của tài khoản này…', 0]; } } catch (e) { SY.err = 'chưa kết nối được máy chủ'; } }
        let mk = null; try { mk = await SY.be.get('meta/key'); SY.hasKey = !!mk; } catch (e) { SY.hasKey = true; }
        SY.legacy = !!(SY.dk && mk && !mk.raw); // máy đã mở khoá kiểu cũ: mời nhập mật khẩu đồng bộ một lần cuối để máy khác tự đồng bộ
        if (SY.dk) startSync(); else if ($('#acctModal').classList.contains('show') === false) openAcct(); }
      paintAcct(); if ($('#acctModal').classList.contains('show')) renderAcct();
    });
  }
  function startSync() {
    stopSync();
    SY.unwatch = SY.be.watch('meta/index', ix => { if (ix && ix.dev !== SY.dev) syncSoon(200); });
    syncSoon(50);
  }
  function stopSync() { if (SY.unwatch) { SY.unwatch(); SY.unwatch = null; } clearTimeout(SY.timer); }
  window.__syncSoon = () => { if (!SY.applying) syncSoon(); };
  window.addEventListener('online', () => syncSoon(200)); window.addEventListener('offline', () => setSt('offline'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncSoon(300); });
  paintAcct();
  // đã từng đăng nhập trên máy này → tự nạp dịch vụ và đồng bộ khi mở app
  if ((FB_CFG || window.FB_FAKE) && localStorage.getItem('omr_sync_on')) initSync().catch(() => setSt('offline'));
  // Bản chamnhanh: trang đăng nhập Gmail để lại thẻ Google 5 phút trong cookie ctn_gtok → dùng luôn Gmail đó để bật đồng bộ
  // (một lần đăng nhập cho cả quyền dùng app lẫn đồng bộ). Máy đang đồng bộ bằng tài khoản khác thì giữ nguyên.
  { const m = document.cookie.match(/(?:^|;\s*)ctn_gtok=([^;]+)/);
    if (m && (FB_CFG || window.FB_FAKE)) {
      document.cookie = 'ctn_gtok=; Path=/; Max-Age=0; Secure; SameSite=Lax';
      (async () => { try { await initSync(); await SY.be.ready(); await new Promise(r => setTimeout(r, 50)); const t = decodeURIComponent(m[1]), te = String(JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || '').toLowerCase(), km = khoaMail();
          if (km && te !== km) { SY.flash = ['Gmail ' + te + ' không phải Gmail được cấp quyền (' + km + ') – chưa bật đồng bộ.', 1]; return; }
          if (SY.user && String(SY.user.email || '').toLowerCase() === te) return; // đã đồng bộ đúng Gmail
          if (SY.user && km !== null) await window.__syncOut(); // chamnhanh: đổi sang đúng Gmail lời mời
          if (!SY.user || km !== null) await SY.be.googleToken(t); } catch (e) { SY.err = 'chưa bật được đồng bộ tự động (' + (e.code || e.message) + ')'; } })();
    } }
  window.__syncOut = async () => { try { if (SY.be && SY.user) { stopSync(); await kvDel('dk_' + SY.user.uid); await kvDel('base_' + SY.user.uid); await SY.be.out(); } } catch (e) { } };
  window.__sync = { SY, syncNow, m3, mDot };
