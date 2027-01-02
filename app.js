/* Giao diện app chấm trắc nghiệm – nhiều mẫu phiếu (5 mẫu vòng 2 + phiếu 20 câu cũ) */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const LET = 'ABCD', DS = 'ĐS', LEG = 'tn20_cu', ALL = '__all__';
  const round2 = x => Math.round(x * 100) / 100;
  // chỉ vẽ lại khi nội dung đổi: tránh mất lần chạm của thầy cô khi ô vừa rời (vd gõ tên đợt xong chạm ô điểm) làm vẽ lại cả khung
  const setH = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
  const MUC = [0.2, 0.25, 0.5, 0.75, 1];                 // mức điểm mỗi câu
  const BO = [0, 0.1, 0.25, 0.5, 1];                      // Đ/S theo Bộ: đúng 0–4 ý (nhân điểm tối đa câu)
  const PTS0 = { tn20_cu: { d1: 0.5 }, tn20_4: { d1: 0.5 }, tn40_3: { d1: 0.25 }, p3_2: { d1: 0.25, d2: 1, d3: 0.25 },
    tnds_3: { d1: 0.25, d2: 1 }, tnl_2: { d1: 0.25, d3: 0.25 } };

  // ---------------- DỮ LIỆU ----------------
  const DEF = {
    ten: '', tpl: 'tn20_4', keysBy: {},
    ptsBy: {}, classes: {}, cur: '', stopOnWarn: true, autoSave: false, sound: true
  };
  let S = load('omr_cfg', DEF);
  let R = load('omr_res', []);
  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ? (Array.isArray(d) ? v : Object.assign(JSON.parse(JSON.stringify(d)), v)) : JSON.parse(JSON.stringify(d)); } catch (e) { return JSON.parse(JSON.stringify(d)); } }
  // Ghi an toàn khi mở app ở nhiều cửa sổ/tab: trước khi ghi, đọc lại bản đang lưu; lớp/bài do cửa sổ khác thêm
  // (không có trong bản gốc mà cửa sổ này đọc lần trước) được giữ lại, không bị ghi đè mất.
  let baseCfg = localStorage.getItem('omr_cfg'), baseRes = localStorage.getItem('omr_res');
  const parse = t => { try { return JSON.parse(t); } catch (e) { return null; } };
  // 'omr_res_dot': mã đợt của các bài trong omr_res, ghi SAU omr_res. Khác mã đợt trong omr_cfg = cửa sổ khác đang ghi dở, chưa được đọc.
  let daCuu = '';
  const capDu = () => { const c = parse(localStorage.getItem('omr_cfg')), d = localStorage.getItem('omr_res_dot'); return !c || !d || c.dotId === d; };
  function cuuDot() { // cửa sổ khác đã mở đợt khác mà cửa sổ này chưa biết: cất đợt đó vào danh sách trước khi ghi đè
    const c = localStorage.getItem('omr_cfg'); if (!c || c === baseCfg || c === daCuu) return; const st = parse(c);
    if (!st || !st.dotId || st.dotId === S.dotId || !capDu()) return; daCuu = c;
    const rs = parse(localStorage.getItem('omr_res')) || []; if (!st.ten && !rs.length && !Object.values(st.keysBy || {}).some(k => k && Object.keys(k).length)) return;
    histPut({ id: st.dotId, nam: st.nam, ten: st.ten, tpl: st.tpl, keysBy: st.keysBy || {}, ptsBy: st.ptsBy || {}, vang: st.vang || {}, cur: st.cur, classes: (st.lopBy || {})[st.nam] || {}, lops: st.lops || [], askedDone: st.askedDone || 0, R: rs, created: st.dotCreated, saved: Date.now(), done: false });
  }
  function saveCfg() {
    try { cuuDot(); } catch (e) { }
    try {
      const cur = localStorage.getItem('omr_cfg');
      if (cur && cur !== baseCfg) {
        const st = parse(cur) || {}, bs = parse(baseCfg) || {}, L = st.lopBy || {}, B = bs.lopBy || {};
        for (const y in L) for (const c in L[y]) {
          const mine = S.lopBy[y] && S.lopBy[y][c], base = B[y] && B[y][c];
          if (!mine && !base) (S.lopBy[y] = S.lopBy[y] || {})[c] = L[y][c];                 // lớp mới từ cửa sổ khác
          else if (mine && base && JSON.stringify(mine) === JSON.stringify(base) && JSON.stringify(L[y][c]) !== JSON.stringify(base)) S.lopBy[y][c] = L[y][c]; // cửa sổ khác sửa, cửa sổ này không sửa
        }
        if (!st.classes && S.lopBy[S.nam]) S.classes = S.lopBy[S.nam];
        const K = st.keysBy || {}, KB = bs.keysBy || {};
        for (const t in K) for (const m in K[t]) if (!(KB[t] && KB[t][m]) && !(S.keysBy[t] && S.keysBy[t][m]) && S.dotId === st.dotId) (S.keysBy[t] = S.keysBy[t] || {})[m] = K[t][m];
      }
      const o = Object.assign({}, S); delete o.classes; const txt = JSON.stringify(o);
      localStorage.setItem('omr_cfg', txt); if (txt !== baseCfg) setTimeout(syncHook, 0); baseCfg = txt;
      localStorage.setItem('omr_lop_safe', JSON.stringify(S.lopBy));
    } catch (e) { }
  }
  // năm học: từ tháng 8 tính sang năm học mới
  const namNow = () => { const d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? y + '–' + (y + 1) : (y - 1) + '–' + y; };
  const newId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let saveLoi = false; // lần lưu gần nhất bị lỗi (bộ nhớ đầy)
  function saveRes() {
    try { cuuDot(); } catch (e) { }
    try {
      const cur = localStorage.getItem('omr_res');
      if (cur && cur !== baseRes && (parse(cur) || [])) {
        const st = parse(cur) || [], had = new Set((parse(baseRes) || []).map(r => r.id)), mine = new Set(R.map(r => r.id)), cfg = parse(localStorage.getItem('omr_cfg')) || {};
        if (cfg.dotId === S.dotId) st.forEach(r => { if (!had.has(r.id) && !mine.has(r.id)) R.push(r); }); // bài cửa sổ khác vừa chấm cùng đợt
      }
      const txt = JSON.stringify(R); localStorage.setItem('omr_res', txt); if (txt !== baseRes) setTimeout(syncHook, 0); baseRes = txt; localStorage.setItem('omr_res_dot', S.dotId); saveLoi = false;
    } catch (e) { saveLoi = true; toast('Bộ nhớ trình duyệt đầy – hãy xuất Excel và sao lưu', 1); }
  }
  function migrate() {
    if (!S || Array.isArray(S) || typeof S !== 'object') S = JSON.parse(JSON.stringify(DEF));
    if (!Array.isArray(R)) R = [];
    // bản vòng 1: S.keys = {101:'CAAA…'}, S.perQ; bài: read.ans
    if (S.keys) { S.keysBy = S.keysBy || {}; S.keysBy[LEG] = {}; for (const m in S.keys) S.keysBy[LEG][+m] = { p1: S.keys[m] }; delete S.keys; }
    if (S.perQ !== undefined) { S.ptsBy = S.ptsBy || {}; S.ptsBy[LEG] = { d1: S.perQ }; delete S.perQ; }
    S.keysBy = S.keysBy || {}; S.ptsBy = S.ptsBy || {};
    if (!S.v272) { S.autoSave = false; S.v272 = 1; } // 2.7.2: mặc định chụp xong xem bài rồi mới lưu
    // danh sách lớp lưu theo năm học: S.classes trỏ tới S.lopBy[năm học đang chấm]
    S.nam = S.nam || namNow(); S.lopBy = S.lopBy || {};
    // lưới an toàn: bản sao danh sách lớp ở khoá riêng; lớp nào chỉ còn trong bản sao (bị cửa sổ cũ ghi đè mất) thì lấy lại
    const safe = parse(localStorage.getItem('omr_lop_safe')) || {};
    for (const y in safe) for (const c in safe[y]) if (!(S.lopBy[y] && S.lopBy[y][c]) && !(y === S.nam && S.classes && S.classes[c])) (S.lopBy[y] = S.lopBy[y] || {})[c] = safe[y][c];
    if (S.lopBy[S.nam]) { if (S.classes && S.classes !== S.lopBy[S.nam]) for (const c in S.classes) if (!S.lopBy[S.nam][c]) S.lopBy[S.nam][c] = S.classes[c]; S.classes = S.lopBy[S.nam]; } else S.lopBy[S.nam] = S.classes = S.classes || {};
    S.dotId = S.dotId || newId(); S.dotCreated = S.dotCreated || Date.now(); S.vang = S.vang || {};
    // 2.8: lớp chấm trong đợt đang mở (bản cũ: các lớp đã có bài, hoặc lớp đang chọn)
    if (!Array.isArray(S.lops)) { S.lops = [...new Set(R.map(r => r.cls).filter(Boolean))]; if (!S.lops.length && S.cur && S.classes[S.cur]) S.lops.push(S.cur); }
    if (!TPL.LIST.some(x => x[0] === S.tpl)) S.tpl = LEG;
    R.forEach(r => {
      if (!r.tpl) r.tpl = LEG;
      if (r.read && r.read.ans && !r.read.p1) { r.read.p1 = r.read.ans; r.read.p2 = []; r.read.p3 = []; delete r.read.ans; }
      if (r.ov && r.ov.q) { r.ov.p1 = r.ov.q; delete r.ov.q; }
    });
  }
  migrate(); saveCfg();

  const keysOf = tpl => S.keysBy[tpl] || (S.keysBy[tpl] = {});
  const KP = { cur: null }; // ô đáp án đang chọn trên bảng sửa trực tiếp: {m, p, ix}
  const ptsOf = tpl => Object.assign({ d1: 0.25, d2: 1, d2mode: 'bo', d3: 0.25, c1: null, c2: null, c3: null }, PTS0[tpl] || {}, S.ptsBy[tpl] || {});
  const shortTpl = id => tplName(id).replace(/^Mẫu \d+\s*[–-]\s*/, '').split(' (')[0];
  const tplName = id => (TPL.LIST.find(x => x[0] === id) || [id, id])[1];
  const isLeg = tp => tp.id === LEG;
  const pad3 = m => String(m).padStart(3, '0');

  // IndexedDB lưu ảnh
  let db = null;
  const dbReady = new Promise(res => {
    try {
      const rq = indexedDB.open('omr_img', 3);
      rq.onupgradeneeded = () => { const d = rq.result; ['img', 'hist', 'kv'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
      rq.onsuccess = () => { db = rq.result; res(); };
      rq.onerror = () => res();
    } catch (e) { res(); }
  });
  function idbPut(k, v) { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').put(v, k); tx.oncomplete = r; tx.onerror = tx.onabort = r; })); }
  function idbGet(k) { return dbReady.then(() => new Promise(r => { if (!db) return r(null); const q = db.transaction('img').objectStore('img').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); })); }
  // lịch sử các đợt (IndexedDB 'hist'), xoá ảnh theo danh sách
  function idb(store, mode, fn) { return dbReady.then(() => new Promise(r => { if (!db) return r(null); let out = null; try { const tx = db.transaction(store, mode), q = fn(tx.objectStore(store)); if (q) q.onsuccess = () => out = q.result; tx.oncomplete = () => r(out); tx.onerror = tx.onabort = () => r(null); } catch (e) { r(null); } })); }
  // đợt đang mở vẫn còn một bản cất trong 'hist' (bản lúc mở), phòng khi trang bị tắt ngang hoặc cửa sổ khác ghi đè; histAll bỏ qua bản đó
  const histRaw = () => idb('hist', 'readonly', st => st.getAll()).then(a => { if (!a) throw new Error('hist'); return a; });
  const histAll = () => histRaw().catch(() => []).then(a => a.filter(d => !d || d.id !== S.dotId));
  const syncHook = () => { if (window.__syncSoon) window.__syncSoon(); };
  const histPut = d => idb('hist', 'readwrite', st => st.put(JSON.parse(JSON.stringify(d)), d.id)).then(x => (syncHook(), x));
  const histDel = id => idb('hist', 'readwrite', st => st.delete(id)).then(x => (syncHook(), x));
  const imgDel = ids => idb('img', 'readwrite', st => { ids.forEach(id => { st.delete(id); st.delete('org_' + id); }); }); // 'org_' + id: ảnh gốc giữ tạm của bài định vị nghi sai
  function imgSizes() { return dbReady.then(() => new Promise(r => { const m = new Map(); if (!db) return r(m); try { const q = db.transaction('img').objectStore('img').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return r(m); m.set(c.key, (c.value && c.value.size) || 0); c.continue(); }; q.onerror = () => r(m); } catch (e) { r(m); } })); }
  function idbClear() { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').clear(); tx.oncomplete = r; })); }

  // ---------------- TIỆN ÍCH ----------------
  // đang xem bài: thông báo hiện ở dưới, không che cảnh báo đầu bài
  function toast(msg, warn) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (warn ? ' warn' : '') + ($('#rv') && $('#rv').classList.contains('show') ? ' low' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 2600); }
  let actx = null;
  function beep(ok) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = ok === 'w' ? [[784, 0, .1], [784, .17, .1]] : ok ? [[1046, 0, .12]] : [[440, 0, .14], [330, .18, .18]];
      for (const [f, t0, d] of seq) {
        const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(.25, actx.currentTime + t0); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + t0 + d);
        o.start(actx.currentTime + t0); o.stop(actx.currentTime + t0 + d + .02);
      }
    } catch (e) { }
    try { navigator.vibrate && navigator.vibrate(ok ? 80 : [120, 80, 120]); } catch (e) { }
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = x => round2(x).toString().replace('.', ',');
  // danh sách kì thi chung (có dòng tiêu đề với cột SBD): STT, SBD, Họ và tên (hoặc Họ đệm + Tên), Lớp, Phòng thi
  function parseExamRows(rows) {
    const low = r => Array.from(r || [], x => String(x == null ? '' : x).trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' '));
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const l = low(rows[i]), cB = l.findIndex(x => /^(sbd|số báo danh|so bao danh)$/.test(x)); if (cB < 0) continue;
      const cHo = l.findIndex(x => /^h[oọ]( |$)|^họ$/.test(x)), cTen = l.findIndex((x, j) => j > cHo && /^t[eê]n( riêng)?$/.test(x));
      const cL = l.findIndex(x => /^l[oớ]p( học)?$/.test(x)), cP = l.findIndex(x => /^ph[oò]ng( thi)?$/.test(x)), cS = l.findIndex(x => /^(stt|tt|số tt|số thứ tự)$/.test(x));
      const cM = l.findIndex(x => /^(các môn|môn thi|môn|các môn thi)$/.test(x)); // danh sách chung nhiều môn: phòng nào thi môn nào
      if (cHo < 0) return [];
      const out = [];
      rows.slice(i + 1).forEach(r0 => {
        const r = Array.from(r0 || [], x => String(x == null ? '' : x).trim()), sbd = onlyDg(r[cB]); if (!sbd) return;
        const ten = ((r[cHo] || '') + (cTen > 0 && r[cTen] ? ' ' + r[cTen] : '')).replace(/\s+/g, ' ').trim(); if (!/\p{L}/u.test(ten)) return;
        out.push({ stt: cS >= 0 && /^\d{1,4}$/.test(r[cS]) ? +r[cS] : null, ten, sbd: r[cB].replace(/\s/g, ''), lop: cL >= 0 ? (r[cL] || '').toUpperCase() : '', phong: cP >= 0 ? (r[cP] || '').replace(/^ph[oò]ng\s*/i, '') : '', mon: cM >= 0 ? (r[cM] || '').replace(/\s+/g, ' ').trim() : '' });
      });
      // STT trong file thường đánh lại theo từng phòng → trùng thì đánh số liên tục 1, 2, 3… cho cả kì thi
      const seen = new Set(); if (out.some(x => x.stt == null || seen.has(x.stt) || !seen.add(x.stt))) out.forEach((x, k) => x.stt = k + 1);
      return out;
    }
    return [];
  }
  const examToText = list => 'STT\tSBD\tHọ và tên\tLớp\tPhòng\n' + list.map(x => [x.stt, x.sbd, x.ten, x.lop, x.phong].join('\t')).join('\n');
  function parseList(txt) {
    if (/\t/.test(txt) && /(^|\t)\s*(sbd|số báo danh)\s*(\t|$)/im.test(txt)) { const ex = parseExamRows(txt.split(/\r?\n/).map(l => l.split('\t'))); if (ex.length) return ex; }
    const out = [];
    txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((l, i) => {
      const m = l.match(/^(\d{1,3})[\s\t.,;:)\-]+(.+)$/);
      if (m) out.push({ stt: +m[1], ten: m[2].replace(/\t.*$/, '').trim() });
      else out.push({ stt: i + 1, ten: l.split('\t')[0].trim() });
    });
    return out;
  }
  function students(cls) { return (S.classes[cls] || []); }
  function nameOf(cls, stt) { const s = students(cls).find(x => x.stt === stt); return s ? s.ten : null; }
  const stuOf = (cls, stt) => students(cls).find(x => x.stt === stt) || null;
  // Kì thi chung (Mẫu 6): danh sách trường xuất theo phòng thi – có cột SBD, Lớp, Phòng
  const isExam = cls => students(cls).some(x => x.sbd);
  const onlyDg = v => String(v == null ? '' : v).replace(/\D/g, '');
  function findSbd(cls, sbd) { // khớp đúng; danh sách SBD dài hơn (vd 8 số) thì so phần cuối; bỏ qua số 0 đầu
    const d = onlyDg(sbd); if (!d) return null; const L = students(cls);
    return L.find(x => onlyDg(x.sbd) === d) || L.find(x => { const t = onlyDg(x.sbd); return t.length > d.length && t.endsWith(d); }) || L.find(x => onlyDg(x.sbd) && +onlyDg(x.sbd) === +d) || null;
  }
  // Mã lớp 2 số tô trên phiếu (5 mẫu trên lớp), gán theo năm học: S.maLopBy[năm][lớp] = số
  const maLopMap = () => { S.maLopBy = S.maLopBy || {}; return S.maLopBy[S.nam] || (S.maLopBy[S.nam] = {}); };
  const maLopOf = cls => { const v = maLopMap()[cls]; return v == null || v === '' ? null : +v; };
  const clsOfMaLop = n => Object.keys(S.classes || {}).find(c => maLopOf(c) === n) || null;
  const pad2 = n => String(n).padStart(2, '0');
  // chuẩn hoá đáp án nhập tay
  const normP1 = s => String(s || '').toUpperCase().replace(/[^ABCD?]/g, ''); // '?' = câu chưa có đáp án (giữ chỗ, không làm lệch câu sau)
  const normP2 = s => String(s || '').replace(/[ĐđDdTt1]/g, 'Đ').replace(/[SsFf0]/g, 'S').replace(/[^ĐS?]/g, '');
  const normP3 = s => String(s || '').trim().split(/[\s;|\/]+/).filter(Boolean).map(x => x.replace('.', ',').replace(/[−–]/g, '-'));
  const numVal = s => { const v = parseFloat(String(s).replace(',', '.').replace(/[−–]/, '-')); return isNaN(v) ? null : v; };

  // ---------------- CHẤM MỘT BÀI ----------------
  function eff(rec) { // áp dụng sửa tay
    const tp = TPL.get(rec.tpl), ov = rec.ov || {}, rd = rec.read;
    const stt = ov.stt !== undefined ? ov.stt : rd.stt;
    const ma = ov.ma !== undefined ? ov.ma : rd.ma;
    const fx = v => ({ pick: v, state: v >= 0 ? 'ok' : 'blank', fixed: true });
    const p1 = rd.p1.map((a, i) => ov.p1 && ov.p1[i] !== undefined ? fx(ov.p1[i]) : a);
    const p2 = (rd.p2 || []).map((q, i) => q.map((a, j) => ov.p2 && ov.p2[i * 4 + j] !== undefined ? fx(ov.p2[i * 4 + j]) : a));
    const p3 = (rd.p3 || []).map((q, k) => {
      const t = ov.p3s && ov.p3s[k]; // thầy cô gõ thẳng số trả lời ngắn
      if (t !== undefined && t !== null) return t === '' ? { state: 'blank', str: '', cols: q.cols, fixed: true } : { state: /^-?\d+(,\d+)?$/.test(t) ? 'ok' : 'invalid', str: t, cols: q.cols, fixed: true };
      const o = ov.p3 && ov.p3[k]; if (!o) return q;
      const cols = q.cols.map((c, j) => o[j] !== undefined ? fx(o[j]) : c);
      return Object.assign({ cols, fixed: true }, OMR.p3String(cols, tp.p3[k]));
    });
    return { stt, ma, p1, p2, p3 };
  }
  function grade(e, K, P) { // K: đáp án của 1 mã; P: điểm
    const n1 = K ? Math.min(K.p1 ? K.p1.length : 0, e.p1.length) : 0;
    const nq = K ? Math.min(Math.floor((K.p2 || '').length / 4), e.p2.length) : 0;
    const n3 = K ? Math.min((K.p3 || []).length, e.p3.length) : 0;
    let r1 = 0, r2 = 0, r3 = 0, s2 = 0, units = 0;
    const i1 = e.p1.map((a, i) => {
      const k = i < n1 ? LET.indexOf(K.p1[i]) : -1, c = k >= 0 && a.state === 'ok' && a.pick === k; if (c) r1++;
      return { pick: a.pick, pick2: a.pick2, state: a.state, key: k, correct: c, fixed: a.fixed, light: a.light && !a.ro };
    });
    const i2 = e.p2.map((q, i) => {
      let k4 = 0;
      const it = q.map((a, j) => { const k = i < nq ? DS.indexOf(K.p2[i * 4 + j]) : -1, c = k >= 0 && a.state === 'ok' && a.pick === k; if (c) k4++; return { pick: a.pick, pick2: a.pick2, state: a.state, key: k, correct: c, fixed: a.fixed, light: a.light && !a.ro }; });
      if (i < nq) { r2 += k4; s2 += (P.d2mode === 'deu' ? k4 / 4 : BO[k4]) * P.d2; }
      return { items: it, right: k4, has: i < nq };
    });
    const i3 = e.p3.map((a, i) => {
      const key = i < n3 ? K.p3[i] : null, c = key != null && a.state === 'ok' && numVal(a.str) !== null && Math.abs(numVal(a.str) - numVal(key)) < 1e-9; if (c) r3++;
      return { state: a.state, str: a.str, key, correct: c, fixed: a.fixed, cols: a.cols, light: a.yeu };
    });
    units = r1 + r2 + r3;
    const d1 = r1 * P.d1, d3 = r3 * P.d3;
    return { i1, i2, i3, n1, nq, n3, r1, r2, r3, d1: round2(d1), d2: round2(s2), d3: round2(d3), diem: round2(d1 + s2 + d3),
      max: round2(n1 * P.d1 + nq * P.d2 + n3 * P.d3), units };
  }
  // ---- NHẬT KÝ SỬA TAY: rec.nk = { 'p3:2': [giờ, tên máy] } – chỉ lưu lần sửa cuối của từng câu.
  // Số app đọc (rec.read) và số đã sửa (rec.ov) có sẵn trong bài nên không chép lại; bài sửa ở bản cũ thì không có giờ, máy.
  function ghiSua(rec, id) { if (rec.isKey) return; rec.nk = Object.assign({}, rec.nk, { [id]: [Date.now(), devName()] }); }
  const pickTxt = (a, L) => !a || a.state === 'blank' ? 'bỏ trống' : a.state === 'multi' ? (a.pick2 ? a.pick2.map(j => L[j]).join('') : '') + ' (tô nhiều ô)' : a.state === 'doubt' ? (a.pick >= 0 ? L[a.pick] : '') + ' (tô mờ/tẩy)' : L[a.pick];
  const tlTxt = q => !q || q.state === 'blank' ? 'bỏ trống' : q.state === 'ok' ? q.str : q.state === 'invalid' ? (q.str || '') + ' (tô sai dạng)' : q.state === 'multi' ? 'chưa ra số (tô nhiều ô)' : 'chưa chắc (tô mờ/tẩy)';
  function dsSua(rec) { // danh sách chỗ đã sửa: { id, lb, a: app đọc, b: đã sửa thành, t: giờ, m: máy }
    const e = eff(rec), rd = rec.read || {}, ov = rec.ov || {}, out = [];
    const add = (id, lb, a, b) => { if (a !== b) { const k = (rec.nk || {})[id] || []; out.push({ id, lb, a, b, t: k[0], m: k[1] }); } };
    if (ov.stt !== undefined) { const st = e.stt != null ? stuOf(rec.cls, e.stt) : null, sb = st && st.sbd;
      add('stt', sb ? 'SBD' : 'STT', String((sb ? rd.sbd : rd.stt) ?? 'chưa rõ'), String(sb || (e.stt ?? 'chưa rõ'))); }
    if (ov.ma !== undefined) add('ma', 'Mã đề', rd.ma != null ? pad3(rd.ma) : 'chưa rõ', e.ma != null ? pad3(e.ma) : 'chưa rõ');
    e.p1.forEach((a, i) => { if (a.fixed) add('p1:' + i, 'C' + (i + 1), pickTxt(rd.p1[i], LET), pickTxt(a, LET)); });
    e.p2.forEach((q, i) => q.forEach((a, j) => { if (a.fixed) add('p2:' + i + ':' + j, 'Đ/S ' + (i + 1) + 'abcd'[j], pickTxt(rd.p2[i][j], 'ĐS'), pickTxt(a, 'ĐS')); }));
    e.p3.forEach((q, i) => { if (q.fixed) add('p3:' + i, 'TL' + (i + 1), tlTxt(rd.p3[i]), tlTxt(q) + (nhanGhi(rec, i) ? ' (GV chấp nhận theo số ghi)' : '')); });
    return out;
  }
  const gioSua = t => t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  function score(rec) {
    const e = eff(rec), keys = rec.isKey ? {} : keysOf(rec.tpl), K = e.ma != null ? keys[e.ma] : null, P = ptsOf(rec.tpl);
    const g = grade(e, K, P);
    // gợi ý tô nhầm mã đề: chấm thử với mọi mã
    let maGoiY = null;
    if (!(rec.ov && rec.ov.maOk)) {
      let best = null;
      let sec = 0;
      for (const m in keys) { const x = grade(e, keys[m], P); const tot = x.n1 + x.nq * 4 + x.n3; if (!best || x.units > best.c) { if (best) sec = Math.max(sec, best.c); best = { m: +m, c: x.units, tot }; } else sec = Math.max(sec, x.units); }
      if (best && best.m !== e.ma && best.c >= Math.max(8, best.tot * 0.6) && best.c >= g.units + Math.max(4, best.tot * 0.2)) maGoiY = best.m;
      // không đọc được mã đề: gợi ý mã khớp nhất nếu vượt hẳn các mã khác
      else if (best && e.ma == null && best.c >= Math.max(4, best.tot * 0.3) && best.c >= sec + 3) maGoiY = best.m;
    }
    const txt = [g.n1 ? 'I ' + g.r1 + '/' + g.n1 : '', g.nq ? 'II ' + fmt(g.d2) + 'đ' : '', g.n3 ? 'III ' + g.r3 + '/' + g.n3 : ''].filter(Boolean);
    // câu in sẵn trên phiếu mà đề không có; chưa biết mã đề thì theo mã nhiều câu nhất của đợt
    const ks = Object.values(keys), dai = [k => (k.p1 || '').length, k => Math.ceil((k.p2 || '').length / 4), k => (k.p3 || []).length].map(f => Math.max(0, ...ks.map(f)));
    const ngoai = (k, i) => K ? i >= [g.n1, g.nq, g.n3][k] : ks.length > 0 && i >= dai[k];
    return Object.assign(g, { e, hasKey: !!K, ngoai, maGoiY, rightTxt: (g.nq || g.n3) ? txt.join(' · ') : g.r1 + '/' + g.n1 });
  }
  function flags(rec) {
    const s = score(rec), f = [], e = s.e;
    const ex = isExam(rec.cls), tp = TPL.get(rec.tpl);
    if (e.stt == null) f.push(['stt', rec.read.sbdLa && !(rec.ov && rec.ov.stt !== undefined) ? 'SBD ' + rec.read.sbd + ' không có trong danh sách' : (rec.read.bl || '').includes('s') ? 'Học sinh không tô ' + (ex && tp.sbd ? 'SBD' : 'STT') : ex && tp.sbd ? 'Không đọc được SBD' : 'Không đọc được STT']);
    else if (!nameOf(rec.cls, e.stt)) f.push(['stt', 'STT ' + e.stt + ' không có trong danh sách lớp']);
    else { const o = R.find(o => o.id !== rec.id && o.cls === rec.cls && eff(o).stt === e.stt); if (o) { const st = students(rec.cls).find(x => x.stt === e.stt), src = o.src === 'camera' ? 'bài chụp lúc ' + new Date(o.t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'ảnh ' + o.src; f.push(['dup', (ex && st && st.sbd ? 'Trùng SBD ' + st.sbd : 'Trùng STT ' + e.stt) + ' với ' + src]); } }
    if (cam.target && cam.target.cls === rec.cls && e.stt != null && !cam.target.left.has(e.stt) && R.every(o => o.id !== rec.id)) f.push(['ngoai', (nameOf(rec.cls, e.stt) || 'STT ' + e.stt) + ' không nằm trong số em đang chấm lại']);
    if (e.ma == null && !s.maGoiY) f.push(['ma', (rec.read.bl || '').includes('m') ? 'Học sinh không tô mã đề' : 'Không đọc được mã đề']);
    else if (e.ma != null && !s.hasKey) f.push(['ma', 'Mã đề ' + pad3(e.ma) + ' không có trong đợt "' + (S.ten || '') + '" (đợt có mã ' + (Object.keys(keysOf(rec.tpl)).map(pad3).join(', ') || '–') + ')']);
    if (s.maGoiY) f.push(['maNham', e.ma == null ? ((rec.read.bl || '').includes('m') ? 'Học sinh không tô mã đề' : 'Không đọc được mã đề') + ' – bài làm khớp nhất với mã ' + pad3(s.maGoiY) : 'Có thể tô nhầm mã đề (khớp mã ' + pad3(s.maGoiY) + ' tốt hơn)']);
    // kì thi chung: đang chấm túi bài của 1 phòng mà gặp bài phòng khác
    const st = e.stt != null ? stuOf(rec.cls, e.stt) : null;
    if (ex && S.phongCham && st && st.phong && String(st.phong) !== S.phongCham && !(rec.ov && rec.ov.phongOk)) f.push(['phong', `Bài của phòng ${st.phong} (lớp ${st.lop || '?'}), không thuộc túi phòng ${S.phongCham} đang chấm`]);
    // 5 mẫu trên lớp: đối chiếu mã lớp tô trên phiếu với lớp đang chấm
    if (!ex && tp.lop && tp.lop.length && rec.read) {
      const L = rec.read.lop, mine = maLopOf(rec.cls);
      if (L != null) {
        const t0 = clsOfMaLop(L);
        if (mine == null && t0 && t0 !== rec.cls && !(rec.ov && rec.ov.lopOk)) f.push(['lop', `Phiếu tô mã lớp ${pad2(L)} = lớp ${t0}, không phải lớp ${rec.cls} đang chấm`]);
        else if (mine == null) f.push(['lopGan', `Lớp ${rec.cls} chưa gán mã lớp – phiếu tô mã ${pad2(L)}`]);
        else if (L !== mine && !(rec.ov && rec.ov.lopOk)) { const t = clsOfMaLop(L); f.push(['lop', `Phiếu tô mã lớp ${pad2(L)}` + (t ? ` = lớp ${t}` : ' (chưa gán cho lớp nào)') + `, không phải lớp ${rec.cls} (mã ${pad2(mine)})`]); }
      } else if (rec.ov && rec.ov.lopOk) { /* thầy cô đã chọn lớp */ }
      else if (rec.read.lopState === 'blank') f.push(['lopTrong', `Phiếu bỏ trống mã lớp – tính vào lớp ${rec.cls}`]);
      else if (rec.read.lopState) f.push(['lopTrong', `Mã lớp tô chưa rõ – tính vào lớp ${rec.cls}`]);
    }
    const wk = weakParts(rec, s);
    if (rec.read.che && !(rec.ov && rec.ov.lechOk)) f.push(['lech', 'Có chỗ bị che hoặc mờ khi chụp, có thể đọc sót – đối chiếu ảnh với bài làm']);
    else if (wk.length && !(rec.ov && rec.ov.lechOk)) f.push(['lech', 'Ảnh lệch, app có thể đọc sót (đối chiếu khung vàng với bài làm): ' + wk.map(x => x.lab).join(', ')]);
    const dq = [], mq = [], lq = [], tq = [], trong = x => x.state === 'blank' && x.key >= 0 && !x.fixed;
    s.i1.forEach((x, i) => { if (s.ngoai(0, i)) return; if (x.state === 'doubt') dq.push(i + 1); if (x.state === 'multi') mq.push(i + 1); if (x.light && !x.fixed) lq.push(i + 1); if (trong(x)) tq.push(i + 1); });
    s.i2.forEach((q, i) => { if (s.ngoai(1, i)) return; q.items.forEach((x, j) => { const l = 'II.' + (i + 1) + 'abcd'[j]; if (x.state === 'doubt') dq.push(l); if (x.state === 'multi') mq.push(l); if (x.light && !x.fixed) lq.push(l); if (trong(x)) tq.push(l); }); });
    s.i3.forEach((x, i) => { if (s.ngoai(2, i)) return; const l = 'III.' + (i + 1); if (x.state === 'doubt') dq.push(l); if (x.state === 'multi' || x.state === 'invalid') mq.push(l); if (x.light && !x.fixed) lq.push(l); });
    if (dq.length && !(rec.ov && rec.ov.doubtOk)) f.push(['doubt', 'Câu nghi ngờ (tô mờ/tẩy): ' + dq.join(', ')]);
    if (mq.length && !(rec.ov && rec.ov.multiOk)) f.push(['multi', 'Tô nhiều ô / tô sai dạng: câu ' + mq.join(', ')]);
    if (lq.length && !(rec.ov && rec.ov.lightOk)) f.push(['light', 'Tô nhạt, máy đã nhận (khung vàng nhạt – thầy cô liếc lại): câu ' + lq.join(', ')]);
    if (tq.length && !(rec.ov && rec.ov.trongOk)) f.push(['trong', 'Bỏ trống: câu ' + tq.join(', ')]);
    return f;
  }
  // khối app căn ô không khớp (phiếu Bộ): 0–3 = cột 10 câu phần I, 4–7 = cặp câu Đ/S, 8–13 = câu trả lời ngắn; chỉ lấy khối có câu trong đề, chưa sửa tay
  function weakParts(rec, s) {
    const tp = TPL.get(rec.tpl), out = [], use = n => i => !s.hasKey || i < n;
    ((rec.read || {}).weak || []).forEach(b => {
      if (b < 4) { const q = [...Array(10).keys()].map(i => b * 10 + i).filter(use(s.n1)); if (q.length) out.push({ lab: 'câu ' + (q[0] + 1) + '–' + (q[q.length - 1] + 1), bs: q.flatMap(i => tp.p1[i]) }); }
      else if (b < 8) { const q = [(b - 4) * 2, (b - 4) * 2 + 1].filter(use(s.nq)); if (q.length) out.push({ lab: q.map(i => 'II.' + (i + 1)).join(', '), bs: q.flatMap(i => tp.p2[i].flat()) }); }
      else if (use(s.n3)(b - 8) && !(s.i3[b - 8] || {}).fixed) out.push({ lab: 'III.' + (b - 7), bs: tp.p3[b - 8].flat() });
    });
    return out;
  }
  const BLOCK = ['stt', 'dup', 'ma', 'maNham', 'lech', 'doubt', 'lop', 'phong'];
  const LOOK = [['stt', 'chưa rõ học sinh'], ['dup', 'trùng'], ['ma', 'lỗi mã đề'], ['maNham', 'nghi nhầm mã đề'], ['lop', 'lớp khác'], ['phong', 'lẫn phòng'], ['lech', 'ảnh lệch'], ['multi', 'tô nhiều ô'], ['doubt', 'tô mờ/tẩy'], ['light', 'tô nhạt'], ['trong', 'bỏ trống câu']];
  function lookK(f) { const i = LOOK.findIndex(([k]) => f.some(x => x[0] === k)); return i < 0 ? 99 : i; }

  // ---------------- VẼ ẢNH KẾT QUẢ ----------------
  const scaleOf = tp => tp.unit === 'px' ? 0.5 : 6; // ảnh nắn lưu: phiếu cũ 1/2 px gốc; mẫu mới 6 px/mm
  function drawResult(canvas, baseImg, rec, noLabel) { // noLabel: màn xem bài – điểm hiện ở khung kết quả bên dưới, không đè lên ảnh
    const tp = TPL.get(rec.tpl), k = scaleOf(tp), W = Math.round(tp.W * k), H = Math.round(tp.H * k);
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.drawImage(baseImg, 0, 0, W, H);
    const s = score(rec), lw = Math.max(2, W / 400);
    const R0 = b => b.r * k * 1.35;
    const circle = (b, col, w) => { c.beginPath(); c.arc(b.x * k, b.y * k, R0(b), 0, 7); c.strokeStyle = col; c.lineWidth = w || lw * 1.2; c.stroke(); };
    const boxOf = bs => { const xs = bs.map(b => b.x * k), ys = bs.map(b => b.y * k), r = R0(bs[0]); return [Math.min(...xs) - r - 1, Math.min(...ys) - r - 1, Math.max(...xs) - Math.min(...xs) + 2 * r + 2, Math.max(...ys) - Math.min(...ys) + 2 * r + 2]; };
    const yellow = bs => { const [x, y, w, h] = boxOf(bs); c.fillStyle = 'rgba(255,200,0,.28)'; c.fillRect(x, y, w, h); c.strokeStyle = '#e6a700'; c.lineWidth = lw; c.strokeRect(x, y, w, h); };
    const strike = bs => { const a = bs[0], b = bs[bs.length - 1], r = R0(a);
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      c.beginPath(); c.moveTo(a.x * k - ux * r * 1.1 - uy * r * 0.6, a.y * k - uy * r * 1.1 + ux * r * 0.6); c.lineTo(b.x * k + ux * r * 1.1 + uy * r * 0.6, b.y * k + uy * r * 1.1 - ux * r * 0.6); c.strokeStyle = '#e11d2e'; c.lineWidth = lw; c.stroke(); };
    const dot = (b, col) => { c.beginPath(); c.arc(b.x * k, b.y * k, R0(b) * 0.38, 0, 7); c.fillStyle = col; c.fill(); };
    const pen = bs => { const xs = bs.map(b => b.x * k), ys = bs.map(b => b.y * k), r = R0(bs[0]), vert = Math.max(...ys) - Math.min(...ys) > Math.max(...xs) - Math.min(...xs);
      c.font = 'bold ' + Math.round(r * 1.5) + 'px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#2563eb';
      if (vert) c.fillText('✎', (Math.min(...xs) + Math.max(...xs)) / 2, Math.min(...ys) - r * 1.15); else c.fillText('✎', Math.min(...xs) - r * 1.7, (Math.min(...ys) + Math.max(...ys)) / 2 + r * 0.5); };
    const lightBox = bs => { const [x, y, w, h] = boxOf(bs); c.setLineDash([lw * 3, lw * 2]); c.strokeStyle = '#e6a700'; c.lineWidth = lw; c.strokeRect(x, y, w, h); c.setLineDash([]); };
    const mark = (bs, it) => { // một câu (một nhóm ô loại trừ nhau)
      if (it.fixed) pen(bs);
      // ô học sinh tô mà máy thấy (câu nghi ngờ / tô 2 ô): vòng xanh dương nét đứt – khác hẳn vòng đỏ đáp án đúng
      const seen = () => { const ps = it.pick2 || (it.pick >= 0 ? [it.pick] : []); c.setLineDash([lw * 2, lw * 1.5]); ps.forEach(j => { if (bs[j]) { c.beginPath(); c.arc(bs[j].x * k, bs[j].y * k, R0(bs[j]) * 0.8, 0, 7); c.strokeStyle = '#2563eb'; c.lineWidth = lw * 1.3; c.stroke(); } }); c.setLineDash([]); };
      if (it.state === 'doubt') { yellow(bs); if (it.key >= 0) circle(bs[it.key], '#e11d2e'); seen(); return; }
      if (it.state === 'multi' && !it.fixed) seen();
      if (it.light && !it.fixed) lightBox(bs);
      if (rec.isKey) { if (it.state === 'ok' && bs[it.pick]) circle(bs[it.pick], '#12a34a'); return; } // phiếu đáp án: khoanh xanh ô đã đọc làm đáp án
      if (it.key < 0) return;
      if (it.correct) circle(bs[it.key], '#12a34a');
      else if (it.state === 'ok') { circle(bs[it.key], '#e11d2e'); if (!it.fixed) seen(); } // câu sai: vòng đỏ đáp án đúng + vòng xanh dương nét đứt ô học sinh chọn
      else { strike(bs); circle(bs[it.key], '#e11d2e'); }
    };
    s.i1.forEach((it, i) => { if (!s.ngoai(0, i)) mark(tp.p1[i], it); });
    s.i2.forEach((q, i) => { if (!s.ngoai(1, i)) q.items.forEach((it, j) => mark(tp.p2[i][j], it)); });
    s.i3.forEach((it, i) => {
      if (s.ngoai(2, i)) return;
      const bs = [].concat(...tp.p3[i]);
      if (it.state === 'doubt') return yellow(bs);
      if (rec.isKey) { if (it.state === 'ok') { const [x, y, w, h] = boxOf(bs); c.strokeStyle = '#12a34a'; c.lineWidth = lw * 1.3; c.strokeRect(x, y, w, h); } return; }
      if (it.key == null) return;
      const [x, y, w, h] = boxOf(bs);
      c.strokeStyle = it.correct ? '#12a34a' : '#e11d2e'; c.lineWidth = lw * 1.3; c.strokeRect(x, y, w, h);
      if (it.light && !it.fixed) lightBox(bs);
      if (!it.correct) { // đáp án đúng ghi ở chỗ trống cạnh ô dấu trừ (mẫu nào hàng đó cũng chỉ có một ô), không đè lên ô đã tô
        const q = tp.p3[i], t0 = q[0][0], xa = q[1][0].x * k - R0(t0), xb = q[q.length - 1][0].x * k + R0(t0), cao = (q[1][0].y - t0.y) * k, lb = 'ĐA ' + it.key;
        let fs = Math.round(cao * 0.88); c.font = 'bold ' + fs + 'px sans-serif'; const rong = c.measureText(lb).width; if (rong > xb - xa) { fs = Math.max(8, Math.floor(fs * (xb - xa) / rong)); c.font = 'bold ' + fs + 'px sans-serif'; }
        c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, fs / 7); const ty = t0.y * k + cao * 0.04 + fs * 0.35; c.strokeText(lb, (xa + xb) / 2, ty); c.fillStyle = '#e11d2e'; c.fillText(lb, (xa + xb) / 2, ty); }
    });
    if (!(rec.ov && rec.ov.lechOk)) weakParts(rec, s).forEach(x => yellow(x.bs)); // khối ảnh lệch, chờ thầy cô xem
    // STT, mã đề: khoanh xanh dương ô đọc được
    const e = s.e;
    const digits = (cols, v) => { if (v == null) return; String(v).padStart(cols.length, '0').slice(-cols.length).split('').forEach((d, i) => { if (v >= Math.pow(10, cols.length - i - 1) || i === cols.length - 1) circle(cols[i][+d], '#2563eb', lw); }); };
    if (rec.isKey) { /* phiếu đáp án: không cần STT */ } else if (tp.sbd && rec.read.sbd != null) String(rec.read.sbd).split('').forEach((d, i) => tp.sbd[i] && circle(tp.sbd[i][+d], '#2563eb', lw)); else digits(tp.sbd || tp.stt, e.stt);
    if (tp.lop && tp.lop.length && rec.read.lop != null) digits(tp.lop, rec.read.lop);
    if (isLeg(tp)) { const i = tp.fixedCodes.indexOf(e.ma); if (i >= 0) circle(tp.ma[i], '#2563eb', lw); }
    else if (e.ma != null) String(e.ma).padStart(3, '0').split('').forEach((d, i) => circle(tp.ma[i][+d], '#2563eb', lw));
    if (rec.isKey || noLabel) return;
    const label = fmt(s.diem) + ' điểm (' + s.rightTxt + ')';
    if (isLeg(tp)) { c.font = 'bold 30px sans-serif'; c.fillStyle = '#e11d2e'; c.textAlign = 'right'; c.fillText(label, W - 50, 34); return; }
    // mẫu mới: ghi điểm ở dải trống giữa 2 ô góc dưới
    const fs = Math.round(tp.corner.size * 0.95 * k), yb = (tp.corner.pts[2][1] + tp.corner.size * 0.45) * k;
    c.font = 'bold ' + fs + 'px sans-serif'; c.textAlign = 'center';
    const tw = c.measureText(label).width; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(W / 2 - tw / 2 - 6, yb - fs, tw + 12, fs * 1.2);
    c.fillStyle = '#e11d2e'; c.fillText(label, W / 2, yb);
  }
  function grayToImage(g) { // {w,h,data rgba}
    const cv = document.createElement('canvas'); cv.width = g.w; cv.height = g.h;
    cv.getContext('2d').putImageData(new ImageData(g.data, g.w, g.h), 0, 0); return cv;
  }
  function canvasToBlob(cv, q) { return new Promise(r => cv.toBlob(b => r(b), 'image/jpeg', q || .82)); }
  function blobToImg(b) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = URL.createObjectURL(b); }); }

  // ---------------- XỬ LÝ ẢNH -> BẢN GHI ----------------
  // crop (tuỳ chọn): {x,y,w,h} trên ảnh nguồn – chỉ xử lý vùng có phiếu (camera: nhanh gấp 2–3 lần)
  function readPixels(source, w, h, crop) {
    const cv = readImage.cv || (readImage.cv = document.createElement('canvas'));
    const k = crop ? w / (source.videoWidth || source.width) : 1, cw = crop ? Math.max(8, Math.round(crop.w * k)) : w, ch = crop ? Math.max(8, Math.round(crop.h * k)) : h;
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (crop) ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, cw, ch); else ctx.drawImage(source, 0, 0, w, h);
    return { px: ctx.getImageData(0, 0, cw, ch).data, w: cw, h: ch };
  }
  // phần tính toán thuần (chạy được cả trong Worker): điểm ảnh → kết quả đọc + ảnh nắn
  function analyze(px, w, h, tplId, pts, ink) {
    OMR.setInk(ink || 'normal');
    const img = OMR.toGray(px, w, h), tp = TPL.get(tplId);
    if (tp.official) { const r = new Uint8Array(w * h); for (let i = 0, j = 0; i < r.length; i++, j += 4) r[i] = px[j]; img.r = r; } // phiếu Bộ in hồng: đọc ô tô trên kênh đỏ
    if (tp.id === 'tn20_cu') { // phiếu cũ: giữ nguyên bộ đọc vòng 1 (đã kiểm thử 189 ảnh)
      const r = pts ? OMR.readSheet(img, [pts]) : OMR.process(img);
      if (!r.ok) return { ok: false, reason: r.reason };
      const read = { stt: r.stt, ma: r.ma, lop: null, p1: r.ans.map(a => a.light ? { pick: a.pick, state: a.state, light: 1 } : { pick: a.pick, state: a.state }), p2: [], p3: [] };
      return { ok: true, read, warp: OMR.warp(img, r.H, 0.5) };
    }
    const r = OMR.processT(img, tp, pts ? { pts } : undefined);
    if (!r.ok) return { ok: false, reason: r.reason };
    const pk = a => Object.assign({ pick: a.pick, state: a.state }, a.light ? { light: 1 } : null, a.ro ? { ro: 1 } : null, a.pick2 ? { pick2: a.pick2 } : null, a.erased ? { er: 1 } : null);
    const read = { stt: r.stt, ma: r.ma, lop: r.lop, lopState: r.lopState, p1: r.p1.map(pk), p2: r.p2.map(q => q.map(pk)),
      p3: r.p3.map(q => Object.assign({ state: q.state, str: q.str, cols: q.cols.map(pk) }, q.yeu ? { yeu: 1 } : null)) };
    if (tp.sbd) { read.sbd = r.sbd; read.sbdState = r.sbdState; }
    { const bl = (r.sttState === 'blank' ? 's' : '') + (r.maState === 'blank' ? 'm' : ''); if (bl) read.bl = bl; } // học sinh không tô STT (s), mã đề (m): khác với tô mà đọc không ra
    if (r.weak && r.weak.length) read.weak = r.weak; // khối căn không khớp: có thể đọc sót
    return { ok: true, read, che: r.che || [], pts: r.pts, warp: OMR.warpT(img, r.H, tp, tp.unit === 'px' ? 0.5 : 6) };
  }
  function readImage(source, w, h, tplId, pts, crop) {
    const P = readPixels(source, w, h, crop), res = analyze(P.px, P.w, P.h, tplId, pts, S.ink);
    if (res.ok) { res.base = grayToImage(res.warp); delete res.warp; }
    return res;
  }
  // Đọc ảnh ở luồng nền (Worker) để khung camera không bị khựng; máy không hỗ trợ thì đọc ngay tại chỗ
  const omrWorker = {
    w: null, seq: 0, wait: new Map(), dead: false,
    get() {
      if (this.w || this.dead) return this.w;
      try {
        const src = ['sCore', 'sTpl'].map(id => (document.getElementById(id) || {}).textContent || '').join('\n');
        if (!/root\.OMR/.test(src)) { this.dead = true; return null; }
        const code = src + '\nconst analyze = ' + analyze.toString() + ';\nonmessage = e => { const d = e.data; let r; try { r = analyze(new Uint8ClampedArray(d.buf), d.w, d.h, d.tpl, d.pts, d.ink); } catch (err) { r = { ok: false, reason: String(err), err: 1 }; } postMessage({ id: d.id, r }, r && r.warp ? [r.warp.data.buffer] : []); };';
        this.w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
        this.w.onmessage = e => { const f = this.wait.get(e.data.id); if (f) { this.wait.delete(e.data.id); f(e.data.r); } };
        this.w.onerror = () => { this.dead = true; this.w = null; this.wait.forEach(f => f(null)); this.wait.clear(); };
      } catch (e) { this.dead = true; this.w = null; }
      return this.w;
    },
    run(P, tplId, pts) {
      const w = this.get(); if (!w) return Promise.resolve(null);
      const id = ++this.seq; return new Promise(res => { this.wait.set(id, res); w.postMessage({ id, buf: P.px.buffer, w: P.w, h: P.h, tpl: tplId, pts, ink: S.ink }, [P.px.buffer]); setTimeout(() => { if (this.wait.has(id)) { this.wait.delete(id); res(null); } }, 8000); });
    }
  };
  async function readImageAsync(source, w, h, tplId, crop) {
    const P = readPixels(source, w, h, crop);
    let res = window.__noWorker ? null : await omrWorker.run({ px: new Uint8ClampedArray(P.px), w: P.w, h: P.h }, tplId);
    if (!res || res.err) res = analyze(P.px, P.w, P.h, tplId, undefined, S.ink);
    if (res.ok) { res.base = grayToImage(res.warp); delete res.warp; }
    return res;
  }
  // ---- ĐỌC NHIỀU ẢNH SCAN CÙNG LÚC ----
  // Mỗi luồng nền tự giải nén, đọc phiếu (vẫn đúng hàm analyze) và nén ảnh nắn. Ảnh nào luồng nền không trả lời
  // (treo, lỗi, máy cũ) thì đọc lại bằng cách từng ảnh như trước, nên không bao giờ đứng cả đợt.
  const scanPool = {
    url: null, idle: [], q: [], n: 0,
    size() { const c = navigator.hardwareConcurrency || 2, phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)); return window.__scanN || Math.max(1, Math.min(phone ? 3 : 6, c - 1)); },
    open() {
      this.close(); if (window.__noWorker || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return 0;
      const src = ['sCore', 'sTpl'].map(id => (document.getElementById(id) || {}).textContent || '').join('\n'); if (!/root\.OMR/.test(src)) return 0;
      const code = src + '\nconst analyze = ' + analyze.toString() + `;
      let cv; onmessage = async e => { const d = e.data; let r; try {
        const bm = await createImageBitmap(new Blob([d.buf], { type: d.type }), { imageOrientation: 'from-image' });
        const k = Math.min(1, 2600 / Math.max(bm.width, bm.height)), w = Math.round(bm.width * k), h = Math.round(bm.height * k);
        cv = cv || new OffscreenCanvas(w, h); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(bm, 0, 0, w, h); bm.close();
        r = analyze(c.getImageData(0, 0, w, h).data, w, h, d.tpl, undefined, d.ink);
        if (r.ok) { const o = new OffscreenCanvas(r.warp.w, r.warp.h); o.getContext('2d').putImageData(new ImageData(r.warp.data, r.warp.w, r.warp.h), 0, 0); r.blob = await o.convertToBlob({ type: 'image/jpeg', quality: .8 }); delete r.warp; }
      } catch (err) { r = { err: String(err) }; } postMessage(r); };`;
      try { this.url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); this.n = this.size(); for (let i = 0; i < this.n; i++) this.idle.push(new Worker(this.url)); } catch (e) { this.close(); }
      return this.n;
    },
    close() { this.idle.forEach(w => w.terminate()); this.idle = []; this.q = []; this.n = 0; if (this.url) URL.revokeObjectURL(this.url); this.url = null; },
    // trả null khi luồng nền không đọc được / quá hạn
    async run(buf, type, tpl) {
      if (!this.n) return null;
      const w = this.idle.pop() || await new Promise(r => this.q.push(r)); let tm;
      const r = await new Promise(res => { w.onmessage = e => res(e.data); w.onerror = () => res(null); tm = setTimeout(() => res(null), window.__scanWait || 20000);
        try { w.postMessage({ buf, type, tpl, ink: S.ink }); } catch (e) { res(null); } });
      clearTimeout(tm); let w2 = w; if (!r) { w.terminate(); w2 = new Worker(this.url); this.lost = (this.lost || 0) + 1; }
      const nx = this.q.shift(); if (nx) nx(w2); else this.idle.push(w2);
      return r && !r.err ? r : null;
    }
  };
  async function readFileOne(file) { // cách cũ: đọc từng ảnh ở luồng chính
    const img = await blobToImg(file); if (!img) return { ok: false, reason: 'không mở được ảnh', noOpen: 1 };
    let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 2600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const res = readImage(img, w, h, S.tpl); URL.revokeObjectURL(img.src);
    if (res.ok) { res.blob = await canvasToBlob(res.base, .8); delete res.base; }
    return res;
  }
  // đọc cả loạt; each(i, res) được gọi lần lượt theo đúng thứ tự ảnh đã chọn; tick(xong) để vẽ tiến trình
  async function readFiles(files, each, tick) {
    const n = scanPool.open(), out = new Array(files.length); let next = 0, done = 0, put = 0, chain = Promise.resolve(), one = Promise.resolve();
    const lane = async () => { while (next < files.length) { const i = next++; let r = null;
      if (n) { let buf = null; try { buf = await files[i].arrayBuffer(); } catch (e) { } if (buf) r = await scanPool.run(buf, files[i].type, S.tpl); }
      if (!r) r = await (one = one.then(() => readFileOne(files[i])).catch(e => ({ ok: false, reason: String(e && e.message || e) }))); // đọc lại lần lượt
      out[i] = r; done++; tick(done);
      chain = chain.then(async () => { while (put < files.length && out[put]) { const j = put++, x = out[j]; out[j] = 1; await each(j, x); } }); await chain;
      if (!n) await new Promise(r => setTimeout(r, 0)); } };
    // mở trước thêm vài ảnh (ảnh trên ổ mạng tải lâu) trong lúc các luồng đang đọc
    try { await Promise.all(Array.from({ length: n ? n + 2 : 1 }, lane)); await chain; } finally { scanPool.close(); }
  }
  function makeRec(read, cls, src, tplId) {
    { const tp = TPL.get(tplId); // lớp chưa có mã: bài đầu tiên đọc được mã nào (chưa lớp nào dùng) thì tự gán
      if (cls && tp.lop && tp.lop.length && read.lop != null && !isExam(cls) && maLopOf(cls) == null && !clsOfMaLop(read.lop)) {
        maLopMap()[cls] = read.lop; saveCfg(); setTimeout(() => { try { renderSetup(); } catch (e) { } toast(`Đã gán mã lớp ${pad2(read.lop)} = ${cls} (theo phiếu đầu tiên) – đổi ở Thiết lập › Lớp & danh sách`); }, 50); } }
    if (TPL.get(tplId).sbd && isExam(cls)) { // kì thi chung: SBD tô trên phiếu → tra danh sách ra STT của học sinh
      const st = read.sbd != null ? findSbd(cls, read.sbd) : null; read.stt = st ? st.stt : null; read.sbdLa = read.sbd != null && !st;
    }
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cls, src, tpl: tplId, t: Date.now(), ov: {}, read };
  }

  // ---------------- MÀN HÌNH KẾT QUẢ MỘT BÀI (sửa) ----------------
  let cur = null; // {rec, base, isNew}
  function openReview(rec, base, isNew) {
    cur = { rec, base, isNew };
    $('#rv').classList.add('show'); zReset();
    renderReview(); if (isNew) $('#rv').scrollTop = 0;
  }
  function renderReview() {
    const { rec, base } = cur; renderNav();
    drawResult($('#rvCanvas'), base, rec, true);
    $('#rv').classList.toggle('key', !!rec.isKey); if (!rec.isKey) { $('#rvSave').disabled = false; $('#rvSave').textContent = '✔ Lưu'; }
    if (rec.isKey) return renderKeyReview();
    const s = score(rec), f = flags(rec);
    const nm = s.e.stt != null ? nameOf(rec.cls, s.e.stt) : null;
    const stR = s.e.stt != null ? stuOf(rec.cls, s.e.stt) : null;
    $('#rvName').innerHTML = (nm ? esc(nm) : '<span class="bad">Chưa rõ học sinh</span>') + ' <small>' + (stR && stR.sbd ? 'SBD ' + esc(stR.sbd) + ' · lớp ' + esc(stR.lop || '?') + ' · phòng ' + esc(stR.phong || '?') : 'STT ' + (s.e.stt ?? '?')) + ' · ' + esc(rec.cls || '') + '</small> <button data-suan aria-label="Sửa học sinh, mã đề, lớp">✎ Sửa</button>';
    $('#rvScore').innerHTML = '<b>' + fmt(s.diem) + '</b><small> điểm · ' + esc(s.rightTxt) + ' · mã ' + (s.e.ma != null ? pad3(s.e.ma) : '?') + '</small>';
    // khung kết quả ngay dưới bảng đáp án: học sinh + mã đề + điểm (đầu trang cuộn đi vẫn thấy); nút Lưu ghi kèm điểm
    $('#rvRes').className = f.length ? 'w' : '';
    $('#rvRes').innerHTML = `<div class="who">${s.e.stt != null ? (stR && stR.sbd ? 'SBD ' + esc(stR.sbd) : s.e.stt + '.') + ' ' : ''}${nm ? esc(nm) : '<span class="bad">Chưa rõ học sinh</span>'} · Mã ${s.e.ma != null ? pad3(s.e.ma) : '?'}</div><div><b>${fmt(s.diem)} điểm</b> <small>· ${esc(s.rightTxt.replace(/\b(I{1,3})\b/g, 'Phần $1'))}</small>${f.length ? '<div class="note">⚠ Còn ' + f.length + ' mục cần xem bên dưới</div>' : ''}</div>`;
    $('#rvSave').textContent = '✔ Lưu · ' + fmt(s.diem) + ' điểm';
    const opts = students(rec.cls).map(x => `<option value="${x.stt}" ${x.stt === s.e.stt ? 'selected' : ''}>${x.sbd ? esc(x.sbd) + ' · ' : x.stt + '. '}${esc(x.ten)}${x.lop ? ' · ' + esc(x.lop) : ''}</option>`).join('');
    $('#rvStt').innerHTML = '<option value="">– chọn học sinh –</option>' + opts;
    { const ex = isExam(rec.cls), fi = $('#rvFind'); fi.placeholder = ex ? 'Gõ SBD hoặc tên học sinh' : 'Gõ STT hoặc tên học sinh'; $('#rvFindL').firstChild.textContent = ex ? 'Sửa SBD ' : 'Tìm học sinh ';
      if (document.activeElement !== fi) { fi.value = ''; $('#rvFindR').innerHTML = s.e.stt == null ? `<span class="bad">${ex ? 'Chưa đọc được SBD – gõ SBD trên phiếu (hoặc tên) để gán bài cho đúng em.' : 'Chưa đọc được STT – gõ STT hoặc tên.'}</span>` + goiYHtml(rec, x => `data-fs="${x.stt}"`) : ''; }
      $('#rvFind').closest('.rvFind').classList.toggle('need', s.e.stt == null); }
    $('#rvMa').innerHTML = '<option value="">–</option>' + Object.keys(keysOf(rec.tpl)).map(m => `<option value="${m}" ${+m === s.e.ma ? 'selected' : ''}>${pad3(m)}</option>`).join('');
    // lý do cần xem hiện ngay dưới tên (không phải cuộn xuống dưới bảng mới thấy); chạm để tới chỗ sửa
    $('#rvWhy').innerHTML = f.length ? `<a href="#" data-why class="${f.some(([k]) => BLOCK.includes(k)) ? '' : 'w'}">⚠ ${f.map(([, t]) => esc(t.replace(/\s*\(.*?\)/, ''))).join(' · ')} <b>↓ Sửa</b></a>` : '';
    $('#rvFlags').innerHTML = f.length ? f.map(([k, t]) => `<div class="flag ${BLOCK.includes(k) ? 'blk' : ''}">⚠ ${esc(t)}${k === 'maNham' ? ` <button data-act="doiMa" data-ma="${s.maGoiY}">${s.e.ma == null ? 'Dùng mã' : 'Đổi sang'} ${pad3(s.maGoiY)}</button>${s.e.ma == null ? '' : ' <button data-act="giuMa">Giữ</button>'}` : ''}${k === 'lech' ? ' <button data-act="lechOk">✓ Đã xem</button>' : ''}${k === 'multi' ? ' <button data-act="multiOk">✓ Đã xem</button>' : ''}${k === 'doubt' ? ' <button data-act="doubtOk">✓ Đã xem</button>' : ''}${k === 'light' || k === 'trong' ? ` <button data-act="${k}Ok">✓ Đã xem</button>` : ''}${k === 'dup' ? ' <button data-act="dupRep">Thay bài cũ bằng bài này</button> <button data-act="dupStt">' + (isExam(rec.cls) ? 'Sửa SBD' : 'Sửa STT') + '</button>' : ''}${k === 'lop' ? (clsOfMaLop(rec.read.lop) ? ` <button data-act="moveCls" data-cls="${esc(clsOfMaLop(rec.read.lop))}">Chuyển sang ${esc(clsOfMaLop(rec.read.lop))}</button>` : '') + ` <button data-act="lopOk">Giữ ở ${esc(rec.cls)}</button>` : ''}${k === 'lopGan' ? ` <button data-act="ganLop">Gán mã ${pad2(rec.read.lop)} = ${esc(rec.cls)}</button>` : ''}${k === 'phong' ? ' <button data-act="phongOk">Vẫn chấm</button>' : ''}${k === 'stt' ? ` <button data-act="dupStt">${isExam(rec.cls) ? 'Gõ SBD' : 'Chọn học sinh'}</button>` : ''}${k === 'dup' ? '' : ''}</div>`).join('') : '<div class="okmsg">✔ Không có lỗi</div>';
    renderDup(rec);
    // khung sửa nhanh ngay dưới tên: chưa rõ học sinh → ô gõ STT/tên; chưa rõ mã đề → hàng nút mã đề; phiếu không tô hoặc tô khác lớp → chọn lớp. Chạm ✎ cạnh tên thì hiện đủ cả ba
    { const co = k => f.some(x => x[0] === k), hi = cur.hien = cur.hien || {};   // mục nào thiếu thì hiện, sửa xong vẫn để đó (kể cả bài quét đã lưu)
      hi.s = hi.s || s.e.stt == null || co('stt') || co('dup'); hi.m = hi.m || co('ma') || co('maNham'); hi.l = hi.l || co('lop') || cur.isNew && co('lopTrong');
      const o = $('#rvFind').closest('.rvFind'), het = !!cur.suaNhanh, tren = het || hi.s, cho = tren ? $('#rvWhy') : $('#rvRes'); if (o.previousElementSibling !== cho && document.activeElement !== $('#rvFind')) cho.after(o);
      const ms = Object.keys(keysOf(rec.tpl)), ma = (het || hi.m) && ms.length, lop = !isExam(rec.cls) && (het || hi.l);
      // nhiều hơn 8 mã (kì thi chung) thì chỉ để nút mã đang dùng / mã gợi ý, còn lại nằm trong danh sách chọn
      const nhieu = ms.length > 8, nut = nhieu ? ms.filter(m => +m === s.e.ma || +m === s.maGoiY) : ms;
      const ls = [...new Set([...S.lops, rec.cls])].filter(c => S.classes[c]), L = rec.read.lop;
      $('#rvNhanh').innerHTML = (ma ? `<div class="nh"><span>Mã đề${s.maGoiY ? ` <small>bài làm khớp nhất với mã ${pad3(s.maGoiY)}</small>` : ''}</span><div>${nut.map(m => `<button data-nma="${m}" class="${+m === s.e.ma ? 'on' : +m === s.maGoiY ? 'goi' : ''}">${+m === s.maGoiY ? '✓ ' : ''}${pad3(m)}</button>`).join('')}${nhieu ? `<select data-nmas aria-label="Chọn mã đề"><option value="">${nut.length ? 'Chọn mã khác…' : 'Chọn mã đề…'}</option>${ms.map(m => `<option value="${m}">${pad3(m)}</option>`).join('')}</select>` : ''}</div></div>` : '') +
        (lop && ls.length > 1 ? `<div class="nh"><span>Lớp <small>${L != null ? 'phiếu tô mã lớp ' + pad2(L) : rec.read.lopState === 'blank' ? 'phiếu không tô mã lớp' : rec.read.lopState ? 'mã lớp tô chưa rõ' : ''}</small></span><div>${ls.map(c => `<button data-nlop="${esc(c)}" class="${c === rec.cls ? 'on' : ''}">${esc(c)}</button>`).join('')}</div></div>` : ''); }
    renderGrid(s);
    $('#rvSkip').textContent = cur.reloc ? 'Giữ bài cũ' : cur.isNew ? 'Bỏ qua' : 'Xoá bài'; $('#rvRetake').style.display = cur.isNew && cur.fromCam ? '' : 'none';
    $('#rvLoc').style.display = cur.fromCam || rec.src === 'camera' || !rec.src ? 'none' : '';
    clearTimeout(cur.auto); $('#rvAuto').textContent = '';
    if (false) {
      let n = 2; const tick = () => { if (!cur || !cur.isNew) return; if (n <= 0) return doSave(); $('#rvAuto').textContent = 'Tự lưu sau ' + n + ' giây – chạm ảnh để sửa'; n--; cur.auto = setTimeout(tick, 1000); };
      tick();
    }
  }
  function renderKeyReview() {
    const rec = cur.rec, e = eff(rec), k = keyFromRead(e), ma = e.ma, old = ma != null && keysOf(rec.tpl)[ma];
    const have = Object.keys(keysOf(rec.tpl)).filter(x => x !== String(ma));
    const mi = $('#rvKeyMaIn'); if (document.activeElement !== mi) mi.value = ma != null ? pad3(ma) : ''; $('#rvKeyMa').classList.toggle('bad', ma == null);
    $('#rvName').innerHTML = '📝 Phiếu đáp án ' + (ma != null ? 'mã ' + pad3(ma) : '<span class="bad">– chưa đọc được mã đề</span>');
    $('#rvScore').innerHTML = '<small>' + [k.p1.length ? 'TN ' + k.p1.length + ' câu' : '', k.p2 ? 'Đ/S ' + k.p2.length / 4 + ' câu' : '', k.p3.length ? 'TL ngắn ' + k.p3.length + ' câu' : ''].filter(Boolean).join(' · ') + (have.length ? ' · đợt đã có mã ' + have.map(pad3).join(', ') : '') + '</small>';
    const fl = [];
    if (ma == null) fl.push([1, 'Chưa đọc được mã đề: tô đủ 3 chữ số mã đề rồi chụp lại, hoặc chạm ô mã đề trên ảnh để sửa.']);
    if (k.bad.length) fl.push([1, 'Chưa rõ (tô mờ, tô 2 ô): ' + k.bad.join(', ') + '. Chạm câu đó trong bảng để chọn đáp án đúng.']);
    if (old) fl.push([0, 'Mã ' + pad3(ma) + ' đã có đáp án – Lưu sẽ thay bằng phiếu này.']);
    fl.push([0, 'Câu bỏ trống ở cuối mỗi phần được hiểu là đề không có câu đó.']);
    $('#rvFlags').innerHTML = fl.map(([b, t]) => `<div class="flag ${b ? 'blk' : ''}">${b ? '⚠' : 'ℹ'} ${esc(t)}</div>`).join('');
    renderGrid(score(rec));
    $('#rvSkip').textContent = 'Xong, tắt camera'; $('#rvRetake').style.display = ''; $('#rvAuto').textContent = '';
    $('#rvSave').textContent = ma != null ? '✔ Lưu mã ' + pad3(ma) : '✔ Lưu'; $('#rvSave').disabled = ma == null;
  }
  // Bảng đáp án lớn dưới ảnh: mỗi câu 1 ô (chữ HS chọn, màu đúng/sai/chưa chắc); chạm ô → hàng nút A B C D to để sửa
  function renderGrid(s) {
    const tp = TPL.get(cur.rec.tpl), cells = [];
    const st = it => it.state === 'ok' ? (it.key < 0 ? '' : it.correct ? 'g' : 'r') + (it.light && !it.fixed ? ' y' : '') : (it.state === 'blank' ? (it.key >= 0 ? 'r' : '') : 'y');
    const txt = (it, L) => it.state === 'ok' ? L[it.pick] : it.state === 'multi' ? (it.pick2 ? it.pick2.map(j => L[j]).join('') : '2 ô') : it.state === 'doubt' ? '?' : '–';
    s.i1.forEach((it, i) => { if (s.ngoai(0, i)) return; cells.push({ id: 'p1:' + i, lb: String(i + 1), it, L: LET }); });
    s.i2.forEach((q, i) => { if (s.ngoai(1, i)) return; q.items.forEach((it, j) => cells.push({ id: 'p2:' + i + ':' + j, lb: 'II.' + (i + 1) + 'abcd'[j], it, L: 'ĐS' })); });
    s.i3.forEach((it, i) => { if (s.ngoai(2, i)) return; cells.push({ id: 'p3:' + i, lb: 'TL' + (i + 1), it: Object.assign({}, it, { pick: 0 }), L: [it.state === 'ok' ? it.str : it.state === 'blank' ? '–' : '?'], p3: 1 }); });
    const sel = cur.gsel;
    $('#rvGrid').innerHTML = cells.map(c => { const it = c.it, cls = c.p3 ? (it.state === 'ok' && it.key != null ? (it.correct ? 'g' : 'r') + (it.light && !it.fixed ? ' y' : '') : it.state === 'blank' ? (it.key != null ? 'r' : '') : 'y') : st(it);
      const wrong = !c.p3 && it.key >= 0 && !it.correct ? `<i>ĐA ${c.L[it.key]}</i>` : c.p3 && it.key != null && !it.correct ? `<i>ĐA ${esc(it.key)}</i>` : '';
      return `<button data-g="${c.id}" class="${cls}${sel === c.id ? ' sel' : ''}"><small>${c.lb}${it.fixed ? ' ✎' : ''}</small><b>${esc(c.p3 ? c.L[0] : txt(it, c.L))}</b>${wrong}</button>`; }).join('');
    const c = cells.find(x => x.id === sel);
    if (c && c.p3) { const k = +c.id.split(':')[1], it = c.it;
      const ov = cur.rec.ov || {}, sua = (ov.p3s && ov.p3s[k] !== undefined) || (ov.p3 && ov.p3[k]);
      $('#rvPick').innerHTML = `<span>Trả lời ngắn câu ${k + 1}: ${cur.rec.isKey ? 'gõ đáp án đúng' : 'gõ số học sinh đã tô'} · app đọc từ ảnh: <b id="rvTlRd">${esc(tlTxt(cur.rec.read.p3[k]))}</b></span><div class="tlIn"><button data-tl="sign" aria-label="Đổi dấu">±</button><input id="rvTl" type="text" inputmode="decimal" autocomplete="off" value="${esc(it.state === 'blank' ? '' : it.str || '')}" placeholder="vd 600 hoặc -1,5"><button data-tl="ok" class="on">✔</button><button data-tl="blank">Trống</button>${sua ? '<button data-tl="img">Theo ảnh</button>' : ''}</div>${suaTxt(c.id)}`;
      const inp = $('#rvTl'); setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { } }, 30); inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); setTl('ok'); } }; return; }
    if (!c) { $('#rvPick').innerHTML = ''; return; }
    $('#rvPick').innerHTML = `<span>Câu ${c.lb}: ${cur.rec.isKey ? 'chọn đáp án đúng' : 'chọn ô học sinh đã tô'}</span>` + [...c.L].map((l, j) => `<button data-v="${j}" class="${c.it.state === 'ok' && c.it.pick === j ? 'on' : ''}${c.it.key === j ? ' k' : ''}">${l}</button>`).join('') + `<button data-v="-1" style="font-size:14px">Bỏ trống</button>` + suaTxt(c.id);
  }
  // dòng nhật ký dưới ô sửa: câu này app đọc gì, sửa lúc nào, ở máy nào
  function suaTxt(id) {
    if (cur.rec.isKey) return ''; const x = dsSua(cur.rec).find(x => x.id === id);
    return x ? `<span class="suaLog">✎ Đã sửa tay: ${esc(x.a)} → <b>${esc(x.b)}</b>${x.t ? ' · ' + esc(gioSua(x.t)) + ' · ' + esc(x.m) : ' (sửa từ bản cũ, không có giờ)'}</span>` : '';
  }
  $('#rvGrid').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b || !cur) return; stopAuto(); cur.gsel = cur.gsel === b.dataset.g ? null : b.dataset.g; renderGrid(score(cur.rec)); });
  const tlGuess = (rec, k) => { const tq = TPL.get(rec.tpl).p3[k]; return rec.read.p3[k].cols.map((c, j) => c.pick >= 0 && tq[j][c.pick] ? tq[j][c.pick].l : '').join('').replace('−', '-'); };
  const chuanTl = v => String(v || '').trim().replace(/\s+/g, '').replace('.', ',').replace(/[−–]/g, '-');
  // gõ số khác ô học sinh đã tô → hỏi lại, kèm ảnh câu đó; trả về false nếu thầy cô muốn gõ lại
  async function hoiTl(rec, k, v, base) {
    const ov = rec.ov || {}, old = rec.read.p3[k], same = (x, y) => x === y || (numVal(x) !== null && numVal(x) === numVal(y));
    if (rec.isKey || (v === '' ? old.state === 'blank' : same(v, tlGuess(rec, k)))) return true;
    const s1 = score(Object.assign({}, rec, { ov: Object.assign({}, ov, { p3s: Object.assign({}, ov.p3s, { [k]: v }) }) })), d0 = score(rec).diem, moi = v === '' ? 'bỏ trống' : v;
    let pic = ''; try { pic = cropRect(base, rec, vungTl(TPL.get(rec.tpl), k), 200); } catch (e) { }
    return await ask(`<h3>Số gõ khác ô đã tô</h3><div class="tlHoi">${pic ? `<img src="${pic}" alt="Ảnh câu ${k + 1} trên phiếu">` : ''}<div><p>Trả lời ngắn câu ${k + 1}</p><p>App đọc từ ảnh: <b>${esc(tlTxt(old))}</b></p><p>Thầy cô gõ: <b class="bad">${esc(moi)}</b></p><p>Điểm bài: ${d0 === s1.diem ? 'vẫn ' + fmt(d0) : fmt(d0) + ' → <b>' + fmt(s1.diem) + '</b>'}</p></div></div><p class="help">Học sinh ghi đúng số nhưng tô nhầm ô (vd tô dấu phẩy thay cho số 0) thì chọn Sửa. App ghi lại giờ sửa và máy sửa.</p>`, ['↩ Gõ lại', '✎ Sửa thành ' + esc(moi)]) === 1;
  }
  async function setTl(a) { // trả lời ngắn: lưu số thầy cô gõ (dấu chấm hay phẩy đều được)
    if (!cur || !cur.gsel) return; const c0 = cur, rec = cur.rec, k = +cur.gsel.split(':')[1], ov = rec.ov = rec.ov || {}, inp = $('#rvTl');
    if (a === 'sign') { const v = inp.value.trim(); inp.value = v.startsWith('-') ? v.slice(1) : '-' + v; inp.focus(); return; }
    if (a === 'img') { if (ov.p3s) delete ov.p3s[k]; if (ov.p3) delete ov.p3[k]; if (rec.nk) delete rec.nk['p3:' + k]; cur.gsel = null; return afterEdit(); }
    const v = a === 'blank' ? '' : chuanTl(inp.value);
    if (v && !/^-?\d+(,\d+)?$/.test(v)) { toast('Chỉ gõ số, vd 600 hoặc -1,5', 1); return; }
    const now = eff(rec).p3[k], doi = !(now.fixed && (now.state === 'ok' || now.state === 'blank') && now.str === v);
    if (doi) { inp.blur(); const ch = await hoiTl(rec, k, v, cur.base); if (cur !== c0) return; if (!ch) { const i2 = $('#rvTl'); if (i2) { i2.focus(); i2.select(); } return; } }
    if (doi) { (ov.p3s = ov.p3s || {})[k] = v; ghiSua(rec, 'p3:' + k); }
    cur.gsel = null; afterEdit();
  }
  $('#rvPick').addEventListener('click', e => {
    const t = e.target.closest('[data-tl]'); if (t) return setTl(t.dataset.tl);
    const b = e.target.closest('[data-v]'); if (!b || !cur || !cur.gsel) return; const v = +b.dataset.v, [k, i, j] = cur.gsel.split(':').map((x, n) => n ? +x : x), ov = cur.rec.ov = cur.rec.ov || {};
    if (k === 'p1') (ov.p1 = ov.p1 || {})[i] = v; else if (k === 'p2') (ov.p2 = ov.p2 || {})[i * 4 + j] = v;
    ghiSua(cur.rec, cur.gsel); cur.gsel = null; afterEdit();
  });
  function stopAuto() { if (cur) { clearTimeout(cur.auto); $('#rvAuto').textContent = ''; } }
  // danh sách mọi ô tròn của mẫu để chạm sửa
  const hitCache = {};
  function hits(tp) {
    if (hitCache[tp.id]) return hitCache[tp.id];
    const L = [];
    (tp.sbd || tp.stt).forEach((col, c) => col.forEach((b, d) => L.push({ b, k: 'stt', c, d })));
    if (isLeg(tp)) tp.ma.forEach((b, i) => L.push({ b, k: 'maL', i }));
    else tp.ma.forEach((col, c) => col.forEach((b, d) => L.push({ b, k: 'ma', c, d })));
    tp.p1.forEach((q, i) => q.forEach((b, j) => L.push({ b, k: 'p1', i, j })));
    tp.p2.forEach((q, i) => q.forEach((it, j) => it.forEach((b, v) => L.push({ b, k: 'p2', i, j, v }))));
    tp.p3.forEach((q, i) => q.forEach((col, c) => col.forEach((b, d) => L.push({ b, k: 'p3', i, c, d }))));
    return (hitCache[tp.id] = L);
  }
  const setDigit = (v, n, c, d) => { const s = String(v ?? 0).padStart(n, '0').slice(-n).split(''); s[c] = String(d); return parseInt(s.join(''), 10) || null; };
  // ---- phóng to ảnh bài: 2 ngón / nút ＋－ / chạm đúp; kéo 1 ngón khi đang phóng ----
  const ZM = { s: 1, x: 0, y: 0, pts: new Map(), start: null, moved: false, lastTap: 0 };
  function zApply() {
    const box = $('#rvZoom'), cv = $('#rvCanvas'), W = box.clientWidth, H = cv.offsetHeight;
    ZM.s = Math.min(6, Math.max(1, ZM.s)); ZM.x = Math.min(0, Math.max(W - W * ZM.s, ZM.x)); ZM.y = Math.min(0, Math.max(H - H * ZM.s, ZM.y));
    if (ZM.s === 1) { ZM.x = ZM.y = 0; }
    cv.style.transform = ZM.s === 1 ? '' : `translate(${ZM.x}px,${ZM.y}px) scale(${ZM.s})`; box.classList.toggle('zoomed', ZM.s > 1);
  }
  function zTo(s, cx, cy) { // phóng quanh điểm (cx, cy) trong khung
    const k = s / ZM.s; ZM.x = cx - (cx - ZM.x) * k; ZM.y = cy - (cy - ZM.y) * k; ZM.s = s; zApply();
  }
  function zReset() { ZM.s = 1; ZM.x = ZM.y = 0; zApply(); }
  const zBox = $('#rvZoom');
  zBox.querySelector('.zb').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation(); stopAuto();
    const W = zBox.clientWidth, H = $('#rvCanvas').offsetHeight;
    if (b.dataset.z === 'fit') return zReset();
    zTo(b.dataset.z === 'in' ? ZM.s * 1.6 : ZM.s / 1.6, W / 2, H / 2);
  });
  const rel = ev => { const r = zBox.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  zBox.addEventListener('pointerdown', ev => {
    if (ev.target.closest('.zb')) return;
    ZM.pts.set(ev.pointerId, rel(ev)); ZM.moved = false;
    if (ZM.pts.size === 2) { const [a, b] = [...ZM.pts.values()]; ZM.start = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: ZM.s, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], x: ZM.x, y: ZM.y }; stopAuto(); }
    else ZM.start = { p: rel(ev), x: ZM.x, y: ZM.y };
  });
  zBox.addEventListener('pointermove', ev => {
    if (!ZM.pts.has(ev.pointerId) || !ZM.start) return; ZM.pts.set(ev.pointerId, rel(ev));
    if (ZM.pts.size >= 2 && ZM.start.d) {
      const [a, b] = [...ZM.pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const s = Math.min(6, Math.max(1, ZM.start.s * d / ZM.start.d)), k = s / ZM.start.s;
      ZM.s = s; ZM.x = m[0] - (ZM.start.m[0] - ZM.start.x) * k; ZM.y = m[1] - (ZM.start.m[1] - ZM.start.y) * k; ZM.moved = true; zApply();
    } else if (ZM.s > 1 && ZM.start.p) {
      const p = rel(ev), dx = p[0] - ZM.start.p[0], dy = p[1] - ZM.start.p[1];
      if (Math.hypot(dx, dy) > 6) { ZM.moved = true; ZM.x = ZM.start.x + dx; ZM.y = ZM.start.y + dy; zApply(); }
    }
  });
  const zUp = ev => { ZM.pts.delete(ev.pointerId); if (ZM.pts.size === 1) { const p = [...ZM.pts.values()][0]; ZM.start = { p, x: ZM.x, y: ZM.y }; } else if (!ZM.pts.size) ZM.start = null; };
  zBox.addEventListener('pointerup', zUp); zBox.addEventListener('pointercancel', zUp);
  zBox.addEventListener('dblclick', ev => { ev.preventDefault(); const [x, y] = rel(ev); ZM.s > 1 ? zReset() : zTo(2.5, x, y); });
  $('#rvCanvas').addEventListener('click', ev => {
    if (!cur || ZM.moved) { ZM.moved = false; return; } stopAuto();
    const rec = cur.rec, tp = TPL.get(rec.tpl), cv = $('#rvCanvas'), bb = cv.getBoundingClientRect();
    const tx = (ev.clientX - bb.left) / bb.width * tp.W, ty = (ev.clientY - bb.top) / bb.height * tp.H;
    let h = null, hd = 1e9;
    for (const x of hits(tp)) { const d = Math.hypot(x.b.x - tx, x.b.y - ty); if (d < x.b.r * 1.7 && d < hd) { hd = d; h = x; } }
    if (!h) return;
    const ov = rec.ov = rec.ov || {}, e = eff(rec);
    if (h.k === 'p1') { ov.p1 = ov.p1 || {}; const a = e.p1[h.i]; ov.p1[h.i] = a.state === 'ok' && a.pick === h.j ? -1 : h.j; }
    else if (h.k === 'p2') { ov.p2 = ov.p2 || {}; const a = e.p2[h.i][h.j]; ov.p2[h.i * 4 + h.j] = a.state === 'ok' && a.pick === h.v ? -1 : h.v; }
    else if (h.k === 'p3') { if (ov.p3s) delete ov.p3s[h.i]; ov.p3 = ov.p3 || {}; const o = ov.p3[h.i] = ov.p3[h.i] || {}; const a = e.p3[h.i].cols[h.c]; o[h.c] = a.state === 'ok' && a.pick === h.d ? -1 : h.d; }
    else if (h.k === 'stt') ov.stt = setDigit(e.stt, (tp.sbd || tp.stt).length, h.c, h.d);
    else if (h.k === 'ma') { ov.ma = setDigit(e.ma, 3, h.c, h.d); ov.maOk = true; }
    else if (h.k === 'maL') { ov.ma = tp.fixedCodes[h.i]; ov.maOk = true; }
    ghiSua(rec, h.k === 'p1' || h.k === 'p3' ? h.k + ':' + h.i : h.k === 'p2' ? 'p2:' + h.i + ':' + h.j : h.k === 'stt' ? 'stt' : 'ma');
    afterEdit();
  });
  function afterEdit() { if (!cur.isNew) persist(cur.rec); renderReview(); }
  // tìm học sinh: gõ SBD/STT (số) hoặc một phần họ tên → chạm để gán bài
  function findStu(cls, q) {
    q = String(q || '').trim(); if (!q) return [];
    const L = students(cls), d = onlyDg(q);
    if (/^\d+$/.test(q)) { const ex = isExam(cls);
      if (ex) { const hit = findSbd(cls, d); const pre = L.filter(x => x.sbd && onlyDg(x.sbd).includes(d)); return hit ? [hit].concat(pre.filter(x => x !== hit)) : pre; }
      return L.filter(x => String(x.stt) === d).concat(L.filter(x => String(x.stt).startsWith(d) && String(x.stt) !== d)); }
    const n = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    const w = n(q).split(/\s+/); return L.filter(x => { const t = n(x.ten); return w.every(v => t.includes(v)); });
  }
  $('#rvFind').addEventListener('input', e => {
    if (!cur) return; stopAuto(); const L = findStu(cur.rec.cls, e.target.value).slice(0, 6);
    $('#rvFindR').innerHTML = !e.target.value.trim() ? '' : L.length ? L.map(x => `<button data-fs="${x.stt}">${x.sbd ? esc(x.sbd) + ' · ' : x.stt + '. '}${esc(x.ten)}${x.lop ? ' · ' + esc(x.lop) : ''}${x.phong ? ' · P' + esc(x.phong) : ''}</button>`).join('') : '<span class="bad">Không có trong danh sách</span>';
  });
  $('#rvFind').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('#rvFindR [data-fs]'); if (b) b.click(); } });
  $('#rvFindR').addEventListener('click', e => { const b = e.target.closest('[data-fs]'); if (!b || !cur) return; cur.rec.ov.stt = +b.dataset.fs; ghiSua(cur.rec, 'stt'); $('#rvFind').value = ''; $('#rvFind').blur(); afterEdit(); toast('Đã gán bài cho ' + (nameOf(cur.rec.cls, +b.dataset.fs) || '')); });
  $('#rvStt').addEventListener('change', e => { stopAuto(); cur.rec.ov.stt = e.target.value ? +e.target.value : null; ghiSua(cur.rec, 'stt'); afterEdit(); });
  $('#rvName').addEventListener('click', e => { if (!e.target.closest('[data-suan]') || !cur) return; stopAuto(); cur.suaNhanh = !cur.suaNhanh; renderReview(); });
  $('#rvNhanh').addEventListener('change', e => { const v = e.target.value; if (!cur || !v || !e.target.matches('[data-nmas]')) return; stopAuto(); cur.rec.ov.ma = +v; cur.rec.ov.maOk = true; ghiSua(cur.rec, 'ma'); afterEdit(); });
  $('#rvNhanh').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !cur) return; stopAuto();
    if (b.dataset.nma) { cur.rec.ov.ma = +b.dataset.nma; cur.rec.ov.maOk = true; ghiSua(cur.rec, 'ma'); }
    if (b.dataset.nlop) { const t = b.dataset.nlop; if (!S.classes[t]) return; if (t !== cur.rec.cls) { cur.rec.cls = t; toast('Đã chuyển bài sang lớp ' + t + (cur.isNew ? ' – bấm Lưu' : '')); } cur.rec.ov.lopOk = true; }
    afterEdit(); });
  $('#rvMa').addEventListener('change', e => { stopAuto(); cur.rec.ov.ma = e.target.value ? +e.target.value : null; cur.rec.ov.maOk = true; ghiSua(cur.rec, 'ma'); afterEdit(); });
  $('#rvFlags').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; stopAuto();
    if (b.dataset.act === 'doiMa') { cur.rec.ov.ma = +b.dataset.ma; cur.rec.ov.maOk = true; ghiSua(cur.rec, 'ma'); }
    if (b.dataset.act === 'giuMa') cur.rec.ov.maOk = true;
    if (b.dataset.act === 'multiOk') cur.rec.ov.multiOk = true;
    if (b.dataset.act === 'lechOk') cur.rec.ov.lechOk = true;
    if (b.dataset.act === 'lightOk') cur.rec.ov.lightOk = true;
    if (b.dataset.act === 'trongOk') cur.rec.ov.trongOk = true;
    if (b.dataset.act === 'doubtOk') { const t = acceptDoubt(cur.rec); if (t.length) toast('Đã lấy ô đậm nhất: ' + t.join(', ')); } // GV đã xem câu tô mờ/tẩy, đồng ý như máy gợi ý
    if (b.dataset.act === 'lopOk') cur.rec.ov.lopOk = true;
    if (b.dataset.act === 'phongOk') cur.rec.ov.phongOk = true;
    if (b.dataset.act === 'ganLop') { const L = cur.rec.read.lop, o = clsOfMaLop(L); if (o && o !== cur.rec.cls && !confirm(`Mã ${pad2(L)} đang gán cho lớp ${o}. Chuyển mã này sang lớp ${cur.rec.cls}?`)) return; if (o) delete maLopMap()[o]; maLopMap()[cur.rec.cls] = L; saveCfg(); renderSetup(); toast(`Đã gán mã lớp ${pad2(L)} = ${cur.rec.cls}`); }
    if (b.dataset.act === 'moveCls') { const t = b.dataset.cls; if (!S.classes[t]) return; cur.rec.cls = t; if (!S.lops.includes(t)) { S.lops.push(t); saveCfg(); } toast('Đã chuyển bài sang lớp ' + t + (cur.isNew ? ' – bấm Lưu' : '')); }
    if (b.dataset.act === 'dupStt') { $('#rvFind').scrollIntoView({ block: 'center' }); $('#rvFind').focus(); return; }
    if (b.dataset.act === 'dupRep') { const st = eff(cur.rec).stt, old = R.filter(o => o.id !== cur.rec.id && o.cls === cur.rec.cls && eff(o).stt === st);
      if (!confirm('Xoá ' + old.length + ' bài cũ cùng STT ' + st + ' và giữ bài này?')) return;
      boRac(old, 'thay bằng bài chấm lại', { anh: false }); R = R.filter(o => !old.includes(o)); saveRes(); renderResults(); toast('Đã thay bài cũ – bấm Lưu để lưu bài này'); }
    afterEdit();
  });
  // "Đã xem"/"Giữ nguyên" câu nghi ngờ: câu chưa sửa tay lấy luôn ô đậm nhất máy gợi ý (không để câu đó 0 điểm âm thầm)
  function acceptDoubt(rec) {
    const ov = rec.ov = rec.ov || {}, e = eff(rec), done = [];
    e.p1.forEach((a, i) => { if (a.state === 'doubt' && a.pick >= 0) { (ov.p1 = ov.p1 || {})[i] = a.pick; ghiSua(rec, 'p1:' + i); done.push('câu ' + (i + 1) + ' = ' + 'ABCD'[a.pick]); } });
    (e.p2 || []).forEach((q, i) => q.forEach((a, j) => { if (a.state === 'doubt' && a.pick >= 0) { (ov.p2 = ov.p2 || {})[i * 4 + j] = a.pick; ghiSua(rec, 'p2:' + i + ':' + j); done.push('câu II.' + (i + 1) + 'abcd'[j] + ' = ' + 'ĐS'[a.pick]); } }));
    ov.doubtOk = true; return done;
  }
  function persist(rec) {
    const i = R.findIndex(x => x.id === rec.id); if (i >= 0) R[i] = rec; else R.push(rec);
    saveRes(); renderResults();
  }
  // Mỗi học sinh chỉ giữ 1 bài: lưu trùng STT → bài giống hệt thì giữ ảnh rõ hơn; khác thì hỏi thay bài cũ
  // số câu/ý đọc khác nhau giữa hai bài (khác mã đề coi như khác hẳn)
  const lechBai = (a, b) => { const x = eff(a), y = eff(b), v = e => [...e.p1.map(q => q.state === 'ok' ? q.pick : q.state[0]), ...e.p2.flat().map(q => q.state === 'ok' ? q.pick : q.state[0]), ...e.p3.map(q => q.state === 'ok' ? q.str : q.state[0])], p = v(x), q = v(y); return x.ma !== y.ma || p.length !== q.length ? 99 : p.filter((k, i) => k !== q[i]).length; };
  // số chỗ hai lần đọc mâu thuẫn RÕ RÀNG (ô mờ, tẩy, chưa chắc ở một bên thì không tính; câu đề không dùng thì bỏ qua)
  const lechRo = (a, b) => { const x = eff(a), y = eff(b), P = ptsOf(a.tpl), v = e => [...e.p1.slice(0, P.c1 ?? 99), ...(e.p2 || []).slice(0, P.c2 ?? 99).flat(), ...(e.p3 || []).slice(0, P.c3 ?? 99)], k = q => q.state === 'ok' ? '=' + (q.str ?? q.pick) : q.state === 'blank' ? '-' : null, p = v(x), q = v(y);
    if (x.ma != null && y.ma != null && x.ma !== y.ma || p.length !== q.length) return 99;
    return p.filter((m, i) => { const s = k(m), t = k(q[i]); return s != null && t != null && s !== t && !(s === '-' && q[i].light) && !(t === '-' && m.light); }).length; };
  const sigOf = r => { const e = eff(r); return JSON.stringify([e.ma, e.p1.map(q => q.state === 'ok' ? q.pick : q.state[0]), e.p2.map(q => q.map(x => x.state === 'ok' ? x.pick : x.state[0])), e.p3.map(q => q.state === 'ok' ? q.str : q.state[0])]); };
  async function saveRec(rec, base, quiet) {
    const st = eff(rec).stt, old = st == null ? [] : R.filter(o => o.id !== rec.id && o.cls === rec.cls && eff(o).stt === st);
    const tg = cam.target && cam.target.cls === rec.cls && st != null && cam.target.left.has(st) ? cam.target : null;
    if (old.length && tg) { await boRac(old, 'thay bằng bài chấm lại', { anh: false }); R = R.filter(o => !old.includes(o)); }
    else if (old.length) {
      const nm = nameOf(rec.cls, st) || 'STT ' + st, same = old.every(o => sigOf(o) === sigOf(rec));
      if (same && quiet) { // tự chụp lại đúng tờ cũ: giữ ảnh nét hơn
        if (old.every(o => (o.sharp || 0) >= (rec.sharp || 0))) { toast('Bài của ' + nm + ' đã có – giữ ảnh cũ rõ hơn'); return true; }
      } else if (quiet) return false; // khác bài cũ → mở màn hình bài để thầy cô quyết
      else if (!(old.length === 1 && lechRo(old[0], rec) === 0 && score(old[0]).diem === score(rec).diem && !dsSua(old[0]).length)) { // giống bài cũ, cùng điểm → thay luôn bằng ảnh mới, không hỏi
        const c = await ask(`<h3>${esc(nm)} đã có bài ${fmt(score(old[0]).diem)} điểm</h3><p class="help">Bài vừa chụp được <b>${fmt(score(rec).diem)} điểm</b>${dsSua(old[0]).length ? '. Bài cũ có chỗ thầy cô đã sửa tay' : ''}. Nếu đây là học sinh khác tô nhầm STT thì bấm Quay lại để sửa ô Học sinh.</p>`, ['Giữ bài cũ', 'Thay bằng bài vừa chụp', 'Quay lại']);
        if (c === 0) return 'giu'; if (c !== 1) return null;
      }
      await boRac(old, 'thay bằng bài chấm lại', same ? { dau: true } : { anh: false }); R = R.filter(o => !old.includes(o));
    }
    await idbPut(rec.id, await canvasToBlob(base, .8)); persist(rec);
    if (tg) { tg.left.delete(st); if (!tg.left.size) { cam.target = null; setTimeout(() => { if (cam.on) cam.stop(); toast('✔ Đã chấm lại xong ' + tg.n + ' em lớp ' + tg.cls); }, 900); } else cam.paintTarget(); }
    return true;
  }
  async function doSave() {
    if (!cur) return;
    const { rec, base, isNew, failId, reloc } = cur; stopAuto();
    if (rec.isKey) return saveKeyRec(rec);
    if (isNew) {
      const ok = await saveRec(rec, base, false); if (ok === null || !cur || cur.rec !== rec) return; if (ok === 'giu') { const o = cur.fromCam && R.find(x => x.cls === rec.cls && eff(x).stt === eff(rec).stt); closeReview(); if (o && cam.on) cam.hit(o, 'g'); return; }
      if (failId) { failDrop(FAILS.filter(f => f.id === failId)); renderFails(); }
      const s = score(rec); if (!(cur.fromCam && S.camMode !== 'manual')) toast('Đã lưu: ' + (nameOf(rec.cls, s.e.stt) || 'STT ' + s.e.stt) + ' – ' + fmt(s.diem) + ' điểm');
    }
    const v = reloc && !reloc.isNew ? reloc : isNew ? {} : cur, nv = v.navTit === 'rà soát' && v.nav, tit = v.navTit, nx = nv ? R.find(x => x.id === nv[nv.indexOf(rec.id) + 1]) : null;
    const lt = isNew && cur.fromCam && S.camMode !== 'manual'; closeReview(); if (lt) cam.hit(rec, score(rec).e.stt == null ? 'Đã lưu. Chưa rõ học sinh, xem lại sau' : needLook({ f: flags(rec) }) ? 'Đã lưu. Có chỗ chưa rõ, xem lại sau' : ''); if (isNew) maybeAskDone();
    if (nx) openRec(nx, nv).then(() => { if (cur) { cur.navTit = tit; renderNav(); } }); // đang rà soát: Lưu xong sang bài tiếp
    else if (nv) { toast('✔ Đã xem hết ' + nv.length + ' bài'); maybeAskDone(); }
  }
  $('#rvKeyMaIn').addEventListener('input', e => { // sửa mã đề phiếu đáp án bằng bàn phím số
    if (!cur || !cur.rec.isKey) return; const v = e.target.value.replace(/\D/g, '').slice(0, 3); e.target.value = v;
    cur.rec.ov.ma = v.length === 3 ? +v : null; cur.rec.ov.maOk = true; renderReview();
  });
  function saveKeyRec(rec) {
    const e = eff(rec), k = keyFromRead(e), ma = e.ma; if (ma == null) return;
    const b0 = diemNow(); keysOf(S.tpl)[ma] = { p1: k.p1, p2: k.p2, p3: k.p3 }; const ac = autoCounts(keysOf(S.tpl)); saveCfg(); renderSetup(); renderResults();
    const dd = doiDiem(b0); $('#keysMsg').innerHTML = `<b style="color:#12a34a">✔ Đã lưu đáp án mã ${pad3(ma)} từ phiếu chụp.</b>` + esc(ac) + esc(dd);
    toast('Đã lưu mã ' + pad3(ma) + ' – đưa phiếu đáp án mã tiếp theo vào khung'); closeReview(); cam.paintTarget();
  }
  const khongTo = (rds, ...ks) => ks.every(k => rds.every(r => (r.bl || '').includes(k))); // mọi lần đọc đều thấy cột số để trống
  const soTo = rd => rd.sbd ?? rd.stt; // số học sinh tô trên phiếu
  function closeReview() { stopAuto(); $('#rv').classList.remove('show', 'key'); $('#rvSave').disabled = false; $('#rvSave').textContent = '✔ Lưu'; if (cur && cur.fromCam && !cur.rec.isKey) cam.doneRd = cur.rec.read; const wasCam = cur && cur.fromCam, st = cur && (cur.rec.isKey ? eff(cur.rec).ma : soTo(cur.rec.read)); cur = null; if (wasCam) { cam.armedAfterSave(); cam.doneStt = st; } }
  $('#rvSave').onclick = doSave;
  $('#rvRetake').onclick = () => { if (!cur) return; stopAuto(); $('#rv').classList.remove('show'); cur = null; cam.rearm(); cam.ep = true; $('#camMsg').textContent = 'Chụp lại: giữ phiếu trong khung…'; };
  $('#rvSkip').onclick = () => { if (cur && cur.reloc) { const o = cur.reloc; openReview(o.rec, o.base, o.isNew); Object.assign(cur, { nav: o.nav, navTit: o.navTit, failId: o.failId }); renderNav(); return; } if (cur && cur.rec.isKey) { closeReview(); cam.stop(); return; } if (cur && !cur.isNew && confirm('Xoá bài này khỏi kết quả?')) { R = R.filter(x => x.id !== cur.rec.id); saveRes(); renderResults(); } const bo = cur && cur.isNew && cur.fromCam && S.camMode !== 'manual'; closeReview(); if (bo) cam.boQua(); };
  // Định vị lại: bài quét đã đọc nhưng sai vị trí (ảnh nghiêng, vòng tô lệch ô) → chọn 4 góc trên ảnh gốc rồi đọc lại.
  // Bài cũ còn nguyên cho đến khi bấm Lưu; bấm Giữ bài cũ thì quay về bài cũ.
  const pickFile = () => new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => r(i.files[0] || null); i.oncancel = () => r(null); i.click(); });
  $('#rvLoc').onclick = async () => {
    if (!cur || cur.rec.isKey) return; const c0 = cur, old = c0.rec; stopAuto();
    let f = await idbGet('org_' + old.id);
    if (!f) { // máy chỉ giữ ảnh gốc của bài nghi sai (từ bản 3.0.1) → bài khác thì chọn lại ảnh
      if (await ask(`<h3>Chọn lại ảnh quét của bài này</h3><p class="help">App chỉ lưu ảnh đã cắt thẳng, nên cần ảnh gốc: <b>${esc(old.src)}</b></p>`, ['📁 Chọn ảnh', 'Huỷ']) !== 0) return;
      f = await pickFile(); if (!f || cur !== c0) return;
      if (f.name !== old.src && await ask(`<h3>Ảnh khác tên</h3><p class="help">Bài này chấm từ ảnh <b>${esc(old.src)}</b>, thầy cô vừa chọn <b>${esc(f.name)}</b>. Vẫn dùng ảnh này?</p>`, ['Dùng ảnh này', 'Huỷ']) !== 0) return;
    }
    const cv = await failToCanvas({ file: f }); if (!cv) return toast('Không mở được ảnh này', 1);
    if (cur !== c0) return;
    const pts = await pickCorners(cv); if (!pts || cur !== c0) return;
    const fr = pickCorners.frame; let res = readImage(fr, fr.width, fr.height, old.tpl, pts);
    if (!res.ok) { const r2 = readImage(fr, fr.width, fr.height, old.tpl, pickCorners.raw); if (r2.ok) res = r2; }
    if (!res.ok) return toast('Vẫn không đọc được: ' + res.reason, 1);
    // đọc lại từ đầu: giữ học sinh thầy cô đã gán tay, bỏ các câu sửa tay (sửa theo ảnh sai vị trí)
    const n = makeRec(res.read, old.cls, old.src, old.tpl); n.id = old.id; n.t = old.t;
    if (old.ov && old.ov.stt !== undefined) { n.ov.stt = old.ov.stt; if (old.nk && old.nk.stt) n.nk = { stt: old.nk.stt }; }
    const lost = !!old.ov && ['p1', 'p2', 'p3', 'p3s', 'ma'].some(k => old.ov[k] !== undefined && (typeof old.ov[k] !== 'object' || old.ov[k] === null || Object.keys(old.ov[k]).length));
    openReview(n, res.base, true); cur.reloc = c0.reloc || { rec: old, base: c0.base, isNew: c0.isNew, nav: c0.nav, navTit: c0.navTit, failId: c0.failId }; cur.failId = c0.failId;
    renderReview();
    toast('Đã đọc lại theo 4 góc mới – xem rồi bấm Lưu' + (lost ? '. Các câu sửa tay trước đó đã bỏ, thầy cô xem lại' : ''));
  };
  $('#rvDl').onclick = () => $('#rvCanvas').toBlob(b => download(b, fileName(cur.rec) + '.jpg'), 'image/jpeg', .85);
  function fileName(rec) { const s = score(rec); const nm = nameOf(rec.cls, s.e.stt) || 'chua-ro'; return (rec.cls || '') + '_' + String(s.e.stt ?? 0).padStart(2, '0') + '_' + nm.replace(/\s+/g, '_'); }

  // ---------------- CAMERA ----------------
  function markerOpt(tp) {
    if (isLeg(tp)) return undefined;
    const c = tp.corner.pts, L = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), Sh = Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]);
    return { ratio: L / Sh, rel: tp.corner.size / L, maxAreaRatio: 2.2 };
  }
  function ready() { // chấm được khi: có đợt, đợt đủ đáp án (không lỗi), đã chọn lớp của đợt
    if (blankCur()) { toast('Chưa có đợt chấm – tạo đợt ở Thiết lập › Đợt chấm', 1); goSet('dot'); return false; }
    const pr = dotProblem(snapCur());
    if (pr) { toast('Đợt "' + (S.ten || '') + '": ' + pr + ' – sửa đợt rồi mới chấm được', 1); openEditor(S.dotId, false); return false; }
    if (S.cur && S.classes[S.cur] && !S.lops.includes(S.cur)) { S.lops.push(S.cur); saveCfg(); }
    if (!S.cur || !S.classes[S.cur]) { toast('Chưa chọn lớp – tick lớp cho đợt ở Thiết lập › Lớp & danh sách', 1); goSet('lop'); return false; }
    return true;
  }
  // độ nét: phương sai Laplace trên vùng phiếu (ảnh xám nhỏ)
  function sharpness(img, p) {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    const x0 = Math.max(1, Math.floor(Math.min(...xs))), x1 = Math.min(img.w - 2, Math.ceil(Math.max(...xs))), y0 = Math.max(1, Math.floor(Math.min(...ys))), y1 = Math.min(img.h - 2, Math.ceil(Math.max(...ys)));
    let s = 0, s2 = 0, n = 0; const g = img.g, w = img.w;
    for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; s2 += l * l; n++; }
    return n ? s2 / n - (s / n) * (s / n) : 0;
  }
  // nhắc căn phiếu: xa, nghiêng, tối, loá
  function frameHint(img, p) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const area = Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % 4]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2 / (img.w * img.h);
    const tilt = Math.max(d(p[0], p[1]) / d(p[3], p[2]), d(p[3], p[2]) / d(p[0], p[1]), d(p[0], p[3]) / d(p[1], p[2]), d(p[1], p[2]) / d(p[0], p[3]));
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]); let sum = 0, hot = 0, n = 0;
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(img.h, Math.max(...ys)); y += 3) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(img.w, Math.max(...xs)); x += 3) { const v = img.g[y * img.w + x]; sum += v; if (v >= 250) hot++; n++; }
    const mean = n ? sum / n : 128;
    if (tilt > 1.3) return { msg: 'Phiếu đang nghiêng – để điện thoại song song mặt giấy', block: true };
    const torch = !$('#btnTorch').style.display && !cam.torch; $('#btnTorch').classList.toggle('pulse', torch && mean < 100);
    if (mean < 75) return { msg: 'Thiếu sáng – ' + (torch ? 'chạm 🔦 Đèn (góc trên) hoặc ' : '') + 'bật đèn phòng, ra chỗ sáng', block: true };
    if (mean < 100 && torch) return { msg: 'Hơi tối – nên chạm 🔦 Đèn ở góc trên để ảnh rõ hơn', block: false };
    if (hot / n > 0.04) return { msg: 'Có chỗ loá sáng trên phiếu – nghiêng nhẹ điện thoại', block: false };
    { const tp = TPL.get(S.tpl), ar = tp.W / tp.H, bw = Math.min(img.w * 0.9, img.h * 0.9 * ar), g = bw * (bw / ar) / (img.w * img.h); // so với khung ngắm (phiếu dài nằm ngang không thể chiếm hết màn hình dọc)
      if (area < Math.min(0.22, g * 0.6)) return { msg: 'Chụp được – lại gần hơn sẽ rõ hơn', block: false }; }
    return null;
  }
  const cam = {
    on: false, stream: null, stable: 0, last: null, armed: true, missing: 0, busy: false, sharpMax: 0, seen: 0,
    async start() {
      if (!this.keyMode && !ready()) return;
      try { // xin độ phân giải cao nhất máy cho phép (ảnh nét → ô bút chì nhạt vẫn đọc được)
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } } });
      } catch (e) {
        try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
        catch (e2) { toast('Không mở được camera: ' + e2.name + '. Hãy mở app qua địa chỉ https và cho phép camera.', 1); return; }
      }
      const v = $('#video'); v.srcObject = this.stream; await v.play().catch(() => { });
      this.on = true; this.net = []; this.pre = null; this.cheT = 0; this.netT = 0; this.lan = 0; this.moi = 0; this.ep = false; this.xoaVe(); $('#camHit').classList.remove('show'); this.rearm(); $('#camBox').classList.add('on'); document.body.classList.add('camon'); $('#btnCam').textContent = '■ Tắt camera'; this.paintMode();
      this.paintTarget();
      try { this.wake = await navigator.wakeLock.request('screen'); } catch (e) { }
      const tr = this.stream.getVideoTracks()[0];
      try { const cap = tr.getCapabilities ? tr.getCapabilities() : {}; $('#btnTorch').style.display = cap.torch ? '' : 'none';
        if (cap.focusMode && cap.focusMode.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { });
        this.cap = cap; this.zoom = cap.zoom ? (tr.getSettings().zoom || cap.zoom.min || 1) : null; this.zoomT = 0; } catch (e) { this.cap = {}; }
      try { this.ic = window.ImageCapture ? new ImageCapture(tr) : null; } catch (e) { this.ic = null; }
      this.loop();
    },
    xoaVe() { const o = $('#overlay'); o.width = o.width; }, // xoá khung xanh còn sót khi tắt/bật camera
    paintTarget() { $('#camTpl').textContent = this.keyMode ? '📝 Chụp phiếu đáp án · ' + shortTpl(S.tpl) + ' · ' + (Object.keys(keysOf(S.tpl)).length ? 'đã có mã ' + Object.keys(keysOf(S.tpl)).map(pad3).join(', ') : 'chưa có mã nào') : (S.ten || '') + ' · lớp ' + (S.cur || '?') + (this.target ? ` · chấm lại: còn ${this.target.left.size}/${this.target.n} em` : ` · đã chấm ${R.filter(r => r.cls === S.cur).length}/${students(S.cur).length}` + (n => n ? ` · ${n} bài cần xem lại` : '')(S.autoSave ? this.canXem() : 0)); },
    canXem() { return R.filter(r => r.cls === S.cur && needLook({ f: flags(r) })).length; },
    stop() {
      this.on = false; this.target = null; this.keyMode = false; this.zoom = null; $('#btnTorch').textContent = '🔦 Đèn'; $('#btnTorch').classList.remove('pulse'); if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; this.torch = false;
      this.xoaVe(); $('#camHit').classList.remove('show');
      $('#camBox').classList.remove('on'); document.body.classList.remove('camon'); $('#btnCam').textContent = '📷 Bật camera chấm nhanh';
      try { this.wake && this.wake.release(); } catch (e) { }
    },
    paintMode() { const m = S.camMode || 'auto'; $('#camBox').classList.toggle('manual', m === 'manual'); $$('#camMode button').forEach(b => b.classList.toggle('on', b.dataset.cm === (m === 'auto' && S.autoSave ? 'lt' : m))); if (m === 'manual') $('#camHit').classList.remove('show'); },
    armedAfterSave() { this.armed = false; this.missing = 0; this.stable = 0; this.sharpMax = 0; this.prev = null; this.chkT = Date.now(); },
    // tờ vừa chấm vẫn trong khung: cứ ~1 giây đọc thử, thấy STT khác (đặt tờ mới đè lên) thì chấm luôn, không cần rút phiếu ra
    async checkNew() {
      if (this.busy || this.armed || Date.now() - (this.chkT || 0) < 400) return; this.busy = true; this.chkT = Date.now();
      try { const r = await this.docKhung(), v = r.ok ? (this.keyMode ? r.read.ma : soTo(r.read)) : null; // Liên tục: tờ mới không đọc được số, hoặc tô trùng số tờ trước → nhận ra nhờ bài làm khác hẳn (khác ít thì phải hai lần đọc liền)
        const tho = read => ({ ov: {}, tpl: S.tpl, cls: S.cur, read }), khac = this.keyMode || !r.ok || !this.doneRd ? 0 : lechRo(tho(r.read), tho(this.doneRd)); this.khacN = khac > 5 && !r.che ? 2 : khac > 2 ? (this.khacN || 0) + 1 : 0;
        // Từng bài, phiếu đáp án: số khác tờ trước phải đọc được hai lần liền, để ảnh nhoè không làm mở lại bài cũ
        const la = v != null && v !== this.doneStt; this.laN = la ? (this.laV === v ? this.laN + 1 : 1) : 0; this.laV = v;
        if ((la && (this.laN >= 2 || S.autoSave && !this.keyMode || khac > 5 && !r.che)) || this.khacN >= 2) { this.khacN = 0; this.laN = 0; this.armed = true; this.stable = 0; this.rut = true; $('#camHit').classList.remove('show'); if (S.autoSave && !this.keyMode) { this.lan = 0; this.cheT = 0; this.pre = r.ok && !r.che ? { t: Date.now(), read: r.read } : null; } else beep(true); $('#camMsg').textContent = 'Tờ mới – đang chấm…'; } }
      finally { this.busy = false; this.chkT = Date.now(); }
    },
    rearm() { this.armed = true; this.missing = 0; this.stable = 0; this.sharpMax = 0; this.last = null; this.prev = null; },
    loop() {
      if (!this.on) return;
      const v = $('#video'), manual = (S.camMode || 'auto') === 'manual';
      if (!cur && !this.busy && v.videoWidth && !document.querySelector('#helpModal.show')) {
        const w = 640, h = Math.round(v.videoHeight / v.videoWidth * 640);
        const cv = this.small || (this.small = document.createElement('canvas')); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(v, 0, 0, w, h);
        const img = OMR.toGray(ctx.getImageData(0, 0, w, h).data, w, h);
        const tpc = TPL.get(S.tpl), fd = tpc.dash ? OMR.findDashSheet(img, tpc) : null; // phiếu Bộ: tìm bằng vạch đen ở mép
        let m = tpc.dash ? (fd ? [fd.pts] : null) : OMR.findMarkers(img, markerOpt(tpc));
        // khung nhỏ không thấy đủ góc (phiếu xa máy, hơi tối, hơi nhoè) → tìm lại ngay trên ảnh to gấp rưỡi; máy chậm thì thưa bớt
        if (!m && !tpc.dash && v.videoWidth > 900 && Date.now() > (this.toT || 0)) { const t0 = performance.now(), W = 960, H = Math.round(v.videoHeight / v.videoWidth * W), c2 = this.to || (this.to = document.createElement('canvas')); c2.width = W; c2.height = H;
          const x2 = c2.getContext('2d', { willReadFrequently: true }); x2.drawImage(v, 0, 0, W, H); const m2 = OMR.findMarkers(OMR.toGray(x2.getImageData(0, 0, W, H).data, W, H), markerOpt(tpc));
          if (m2) m = m2.map(s => s.map(q => [q[0] * w / W, q[1] * h / H])); this.toT = Date.now() + Math.min(600, Math.max(0, performance.now() - t0 - 60) * 2); }
        const nSeen = m ? 4 : this.countCorners(img);
        this.drawOverlay(m ? m[0] : null, w, h, nSeen); this.seen = m ? Date.now() : this.seen; this.lastSmall = img; this.autoZoom(m ? m[0] : null, w, h);
        $('#btnShot').classList.toggle('ready', !!m);
        if (!m) { this.missing++; this.stable = 0; this.sharpMax = 0; if (this.missing >= 3) { this.armed = true; this.pre = null; this.rut = true; this.lan = 0; this.cheT = 0; }
          // thấy rõ 3 góc liền mấy nhịp: thử chụp đọc trên ảnh lớn (góc thứ 4 thường chỉ bị mờ ở khung nhỏ); app tự kiểm tra đủ 4 góc trước khi chấm
          this.three = nSeen === 3 ? (this.three || 0) + 1 : 0;
          if (!manual && this.armed && this.three >= 4 && !this.busy && Date.now() - (this.try3 || 0) > 1500) { this.try3 = Date.now(); this.last = null; this.capture(true); }
          $('#camMsg').textContent = !this.armed ? 'Đổi tờ tiếp theo…' : nSeen ? `Đã thấy ${nSeen}/4 góc – ${nSeen < 3 ? 'nâng điện thoại lên cho thấy cả phiếu' : 'chỉnh nhẹ cho thấy góc còn lại'}` : (tpc.dash ? 'Đưa cả tờ phiếu vào khung – thấy đủ các vạch đen ở 4 góc' : 'Đưa phiếu vào khung – thấy đủ 4 ô vuông đen ở góc'); }
        else {
          const p = m[0];
          const mv = this.last ? Math.max(...p.map((q, i) => Math.hypot(q[0] - this.last[i][0], q[1] - this.last[i][1]))) : 99;
          this.last = p; this.missing = 0;
          this.stable = mv < w * 0.012 ? this.stable + 1 : 0;
          // như quét QR: không bắt giữ yên lâu – thấy phiếu đứng yên 1 nhịp là đọc, 2 lần đọc liền nhau khớp hệt nhau thì chốt
          const need = Math.max(1, Math.round((S.hold || 200) / 100) - 1);
          const sh = sharpness(img, p); if (this.stable <= 1) this.sharpMax = sh; else this.sharpMax = Math.max(this.sharpMax, sh);
          const hint = frameHint(img, p) || (this.inFrame < 4 && this.stable < need ? { msg: 'Đưa 4 góc phiếu vào đúng 4 khung ngắm', block: false } : null);
          if (manual) $('#camMsg').textContent = hint ? hint.msg : 'Khung xanh: bấm nút tròn để chụp';
          else if (!this.armed) { $('#camMsg').textContent = this.keyMode ? 'Đã chấm tờ này – đổi tờ tiếp theo' : S.autoSave ? 'Xong. Rút tờ này ra' : 'Xong tờ này. Đặt tờ tiếp theo vào khung'; if (this.stable >= 1) this.checkNew(); }
          else if (hint && (hint.block || this.stable < need)) $('#camMsg').textContent = hint.msg;
          else {
            // tự chụp: đứng yên đủ thời gian đã chọn và đang nét gần bằng khung nét nhất vừa thấy
            const sharpOk = sh >= this.sharpMax * 0.85 && this.duNet(sh);
            $('#camMsg').textContent = this.stable >= need && sharpOk ? 'Đang chấm…' : this.netT ? 'Đang lấy nét…' : 'Giữ yên…';
            if (this.stable >= need && sharpOk) { this.lastSh = sh; this.capture(true); }
          }
        }
      }
      setTimeout(() => this.loop(), 100);
    },
    // tự phóng to nhẹ khi phiếu nhỏ giữa khung (như app quét QR), thu lại khi phiếu sát mép hoặc mất phiếu
    autoZoom(p, w, h) {
      const z = this.cap && this.cap.zoom; if (p && S.autoSave && this.net && this.net.length) return; // liên tục: đang chấm xấp thì giữ nguyên độ phóng
      if (!z || this.zoom == null || Date.now() - this.zoomT < 700 || this.busy) return;
      const zmax = Math.min(z.max || 1, (z.min || 1) * 2.5); let nz = this.zoom;
      if (p) {
        const xs = p.map(q => q[0]), ys = p.map(q => q[1]), fill = Math.max((Math.max(...xs) - Math.min(...xs)) / w, (Math.max(...ys) - Math.min(...ys)) / h);
        const k = 1.25, after = p.every(q => Math.abs((q[0] - w / 2) * k) < w * 0.44 && Math.abs((q[1] - h / 2) * k) < h * 0.44);
        if (fill < 0.6 && after && this.zoom * k <= zmax + 1e-6) nz = this.zoom * k;
        else if (fill > 0.93 && this.zoom > (z.min || 1)) nz = Math.max(z.min || 1, this.zoom / k);
      } else if (Date.now() - this.seen > 1500 && this.zoom > (z.min || 1)) nz = z.min || 1;
      if (Math.abs(nz - this.zoom) < 1e-3) return;
      if (z.step) nz = Math.round(nz / z.step) * z.step;
      this.zoom = nz; this.zoomT = Date.now(); this.last = null; this.stable = 0; this.prev = null;
      try { this.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: nz }] }).catch(() => { }); } catch (e) { }
    },
    // chạm vào màn hình camera: lấy nét tại chỗ chạm rồi trở lại lấy nét liên tục
    focusAt(ev) {
      const tr = this.stream && this.stream.getVideoTracks()[0], cap = this.cap || {}, b = $('#overlay').getBoundingClientRect(), bx = $('#camBox').getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)), y = Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height));
      const ring = $('#focusRing'); ring.style.left = (ev.clientX - bx.left) + 'px'; ring.style.top = (ev.clientY - bx.top) + 'px'; ring.classList.remove('show'); void ring.offsetWidth; ring.classList.add('show');
      if (!tr || !cap.focusMode) return;
      const mode = cap.focusMode.includes('single-shot') ? 'single-shot' : cap.focusMode.includes('manual') ? null : 'continuous';
      const c = { pointsOfInterest: [{ x, y }] }; if (mode) c.focusMode = mode;
      tr.applyConstraints({ advanced: [c] }).catch(() => { });
      clearTimeout(this.focusT); this.focusT = setTimeout(() => { if (cap.focusMode.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { }); }, 2500);
      this.stable = 0; this.prev = null;
    },
    // đếm ô vuông đen ở 4 góc khung hình (khi chưa đủ 4 góc) để nhắc "Đã thấy n/4 góc"
    countCorners(img) {
      this.quads = null; if (TPL.get(S.tpl).dash) return 0;
      const bl = OMR.findMarkers(img, Object.assign({ blobs: true }, markerOpt(TPL.get(S.tpl)) || {})) || [];
      const big = bl.filter(c => c.area >= Math.pow(Math.min(img.w, img.h) * 0.018, 2));
      const q = new Set(big.map(c => (c.cx < img.w / 2 ? 0 : 1) + (c.cy < img.h / 2 ? 0 : 2))); this.quads = q;
      return Math.min(3, q.size);
    },
    drawOverlay(p, w, h, nSeen) {
      const o = $('#overlay');
      o.width = w; o.height = h; const c = o.getContext('2d'); c.clearRect(0, 0, w, h);
      { const v = $('#video'), cw = v.clientWidth, ch = v.clientHeight, k = Math.min(cw / w, ch / h) || 1, dw = w * k, dh = h * k; // khớp đúng phần hình video đang hiện
        Object.assign(o.style, { left: (cw - dw) / 2 + 'px', top: (ch - dh) / 2 + 'px', width: dw + 'px', height: dh + 'px', right: 'auto', bottom: 'auto' }); }
      // khung ngắm 4 góc cố định (đúng tỉ lệ mẫu đang chọn): góc phiếu vào đúng ô ngắm → ô đó chuyển xanh; thấy góc nhưng lệch → vàng; chưa thấy → trắng
      const tp = TPL.get(S.tpl), ar = tp.W / tp.H, mw = w * 0.9, bw = Math.min(mw, h * 0.9 * ar), bh = bw / ar, x0 = (w - bw) / 2, y0 = (h - bh) / 2, L = Math.min(bw, bh) * 0.16;
      const sc = bw / tp.W, cp = tp.corner ? tp.corner.pts : [[0, 0], [tp.W, 0], [tp.W, tp.H], [0, tp.H]], sg = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      const G = cp.map((q, i) => [x0 + q[0] * sc, y0 + q[1] * sc, sg[i][0], sg[i][1]]), tol = Math.min(bw, bh) * 0.15;
      let inFrame = 0;
      G.forEach(([x, y, sx, sy], i) => {
        let col = 'rgba(255,255,255,.9)';
        if (p) { const d = Math.min(...p.map(q => Math.hypot(q[0] - x, q[1] - y))); col = d <= tol ? '#22c55e' : '#facc15'; if (d <= tol) inFrame++; }
        else if (this.quads && this.quads.has(i === 0 ? 0 : i === 1 ? 1 : i === 2 ? 3 : 2)) col = '#22c55e';
        c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + sx * L, y); c.lineTo(x, y); c.lineTo(x, y + sy * L); c.stroke();
        c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.moveTo(x + sx * L, y); c.lineTo(x, y); c.lineTo(x, y + sy * L); c.stroke();
      });
      this.inFrame = inFrame;
      if (!p) return;
      c.strokeStyle = this.armed || (S.camMode === 'manual') ? '#22c55e' : '#94a3b8'; c.lineWidth = 3; c.beginPath();
      p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke();
    },
    // liên tục: khung mờ hơn hẳn các tờ vừa chấm thì chờ máy lấy nét (tối đa 1 giây, sau đó vẫn phải qua hai lần đọc khớp nhau)
    duNet(sh) {
      if (!S.autoSave || this.keyMode || !this.net || this.net.length < 3) return true;
      const m = [...this.net].sort((a, b) => a - b)[(this.net.length - 1) >> 1]; if (sh >= m * 0.5) { this.netT = 0; return true; }
      this.netT = this.netT || Date.now(); if (Date.now() - this.netT < 1000) return false; this.netT = 0; this.net = []; return true;
    },
    async docKhung() { const f = await this.grab(); try { return await this.readFrame(f); } finally { if (f.close) f.close(); } },
    // LIÊN TỤC: không ai xem bài trước khi lưu, nên chỉ chốt khi hai khung cách nhau đọc giống hệt (kể cả ô bỏ trống).
    // Số báo danh/STT, mã đề, mã lớp khác nhau → bỏ cả hai, đọc lại; ba lượt vẫn khác → để trống cho app dừng lại hỏi.
    // Câu trả lời khác nhau → đọc khung thứ ba; chỉ nhận khi khung lẻ là khung không chắc, còn lại ghi "tô mờ" để xem lại.
    async chac(res) {
      const rd = res.read, cho = msg => { this.stable = 0; this.pre = null; $('#camMsg').textContent = msg; return false; };
      if (res.che) { this.cheT = this.cheT || Date.now(); if (Date.now() - this.cheT < 3000) return cho('Có chỗ bị che – bỏ tay ra khỏi phiếu'); rd.che = 1; }
      const so = ['stt', 'sbd', 'ma', 'lop'], khopSo = o => so.every(k => (o[k] ?? null) === (rd[k] ?? null)), doc = async () => { await new Promise(r => setTimeout(r, 180)); const r = await this.docKhung(); return r.ok && (!r.che || rd.che) ? r.read : null; };
      const p = this.pre; this.pre = null; let b = p && Date.now() - p.t < 1500 && khopSo(p.read) ? p.read : await doc();
      if (!b) return cho('Giữ yên…');
      const o = r => [...r.p1, ...(r.p2 || []).flat(), ...(r.p3 || [])], v = q => q.state === 'ok' ? 'ok' + (q.str ?? q.pick) : q.state, A = o(rd), B = o(b), kho = ['doubt', 'light'];
      // khác quá nhiều câu: hai khung là hai tờ khác nhau (đang đổi tờ) → bỏ, đọc lại từ đầu, không trộn hai bài
      if (A.filter((q, i) => v(q) !== v(B[i])).length > 5 && ++this.lan < 8) return cho('Giữ yên…');
      if ((rd.stt == null && (rd.sbd == null) && !khongTo([rd, b], 's')) || (rd.ma == null && !khongTo([rd, b], 'm'))) { if (++this.lan < 4) return cho('Đang đọc lại để chắc chắn…'); }
      if (!khopSo(b)) { this.lan++; if (this.lan < 4) return cho('Đang đọc lại để chắc chắn…'); so.forEach(k => { if ((b[k] ?? null) !== (rd[k] ?? null)) { if (k === 'sbd') rd.stt = null; rd[k] = null; } }); }
      if (A.some((q, i) => v(q) !== v(B[i]))) {
        const c = await doc(); if (!c) return cho('Giữ yên…'); const C = o(c); if ((!khopSo(c) || A.filter((q, i) => v(q) !== v(C[i])).length > 5) && ++this.lan < 8) return cho('Đang đọc lại để chắc chắn…');
        A.forEach((q, i) => { const a = v(q), x = v(B[i]), y = v(C[i]); if (a === x) return;
          if (y === x && (kho.includes(a) || q.light)) Object.assign(q, B[i]); else if (y === a && (kho.includes(x) || B[i].light)) return; else q.state = 'doubt'; });
      }
      // trả lời ngắn vẫn chưa chắc: đọc thêm hai khung của đúng tờ này, cả hai cùng ra một số thì nhận, không thì để cam cho thầy cô xem
      const ch = (rd.p3 || []).slice(0, ptsOf(S.tpl).c3 ?? 99).map((q, i) => i).filter(i => !['ok', 'blank'].includes(rd.p3[i].state));
      if (ch.length) { const c = await doc(), d = c && khopSo(c) && await doc(); if (d && khopSo(d)) ch.forEach(i => { const x = c.p3[i], y = d.p3[i]; if (x.state === 'ok' && y.state === 'ok' && x.str === y.str) rd.p3[i] = x; }); }
      this.lan = 0; this.cheT = 0; return true;
    },
    // lấy 1 khung hình độ phân giải đầy đủ của video
    async grab() {
      if (this.ic && this.ic.grabFrame && !/iPhone|iPad|Macintosh/.test(navigator.userAgent)) { try { const bm = await this.ic.grabFrame(); return bm; } catch (e) { } }
      const v = $('#video'), c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); return c;
    },
    // dải kết quả của chế độ Liên tục: tên, điểm; đứng yên tới bài sau để kịp nhìn
    hit(rec, ghi) {
      const s = score(rec), nm = nameOf(rec.cls, s.e.stt) || 'STT ' + (s.e.stt ?? '?');
      $('#camHit').innerHTML = `<div class="${ghi === 'g' ? 'g' : ghi ? 'w' : ''}"><span><b>${esc(nm)}</b><small>Mã đề ${s.e.ma == null ? '?' : pad3(s.e.ma)} · ${ghi === 'g' ? 'Đã chấm rồi, không lưu thêm' : esc(ghi || (S.autoSave ? 'Đã lưu. Đưa phiếu tiếp theo' : 'Đã lưu. Đặt tờ tiếp theo'))}</small><small class="sua">Sai tên? Chạm để sửa</small></span><i><em>${fmt(s.diem)}</em>${ghi === 'g' || !S.autoSave ? this.nutLai : ''}</i></div>`;
      $('#camHit').dataset.id = rec.id; $('#camHit').classList.add('show'); this.paintTarget();
    },
    nutLai: '<button data-lai>↻ Chấm lại</button>',
    boQua() { $('#camHit').innerHTML = '<div class="g"><span><b>Đã bỏ qua tờ này</b><small>Chưa lưu. Đặt tờ tiếp theo</small></span><i>' + this.nutLai + '</i></div>'; delete $('#camHit').dataset.id; $('#camHit').classList.add('show'); },
    chamLai() { $('#camHit').classList.remove('show'); this.rearm(); this.ep = true; this.lan = 0; this.cheT = 0; this.pre = null; $('#camMsg').textContent = 'Chấm lại: giữ phiếu trong khung…'; },
    // chọn 4 góc bằng tay trên ảnh vừa chụp
    async pick(frame, why) {
      const pts = await pickCorners(frame, why); if (!pts) { this.rearm(); return; }
      frame = pickCorners.frame; const [w, h] = [frame.width, frame.height], k = Math.min(1, 2600 / Math.max(w, h));
      // hút vào tâm vạch có thể bắt nhầm vạch bên cạnh → không đọc được thì thử đúng chỗ thầy cô chạm
      let res = readImage(frame, Math.round(w * k), Math.round(h * k), S.tpl, pts.map(p => [p[0] * k, p[1] * k]));
      if (!res.ok) { const r2 = readImage(frame, Math.round(w * k), Math.round(h * k), S.tpl, pickCorners.raw.map(p => [p[0] * k, p[1] * k])); if (r2.ok) res = r2; }
      if (!res.ok) { toast('Vẫn không đọc được: ' + res.reason, 1); this.rearm(); return; }
      if (this.keyMode) return this.onKey(res);
      const rec = makeRec(res.read, S.cur, 'camera', S.tpl); openReview(rec, res.base, true); cur.fromCam = true; renderReview();
    },
    // phiếu đáp án thầy cô tô: đọc mã đề + đáp án từng câu → hỏi lưu vào đáp án của đợt
    // phiếu đáp án thầy cô tô: hiện ảnh như chấm bài (khoanh ô đã tô, bảng đáp án chạm sửa), bấm Lưu mới lưu mã đề đó
    onKey(res) {
      const rec = makeRec(res.read, '', 'key', S.tpl); rec.isKey = true;
      beep(res.read.ma != null && !keyFromRead(eff(rec)).bad.length);
      openReview(rec, res.base, true); cur.fromCam = true; renderReview();
    },
    // vùng phiếu trên khung hình lớn, suy từ 4 góc thấy ở khung xem trước (+ lề 10%) – chỉ xử lý vùng này cho nhanh
    cropOf(f) {
      const p = this.last, sm = this.small; if (!p || !sm || !sm.width) return null;
      const fw = f.videoWidth || f.width, fh = f.videoHeight || f.height;
      if (Math.abs(fw / fh - sm.width / sm.height) > 0.02) return null;
      const sx = fw / sm.width, sy = fh / sm.height, xs = p.map(q => q[0] * sx), ys = p.map(q => q[1] * sy);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), m = 0.1 * Math.max(x1 - x0, y1 - y0);
      const c = { x: Math.max(0, Math.floor(x0 - m)), y: Math.max(0, Math.floor(y0 - m)) }; c.w = Math.min(fw, Math.ceil(x1 + m)) - c.x; c.h = Math.min(fh, Math.ceil(y1 + m)) - c.y;
      return c.w * c.h > fw * fh * 0.85 || c.w < 50 || c.h < 50 ? null : c;
    },
    async readFrame(f) {
      const fw = f.videoWidth || f.width, fh = f.videoHeight || f.height, k = Math.min(1, 2600 / Math.max(fw, fh)), w = Math.round(fw * k), h = Math.round(fh * k), c = this.cropOf(f);
      let r = await readImageAsync(f, w, h, S.tpl, c); this.reads = (this.reads || 0) + 1;
      if (!r.ok && c) r = await readImageAsync(f, w, h, S.tpl); // lệch khỏi vùng cắt → đọc cả khung
      // chỗ bị che chỉ tính ở câu đề có dùng (đề 10 câu thì bỏ qua câu 11–20 in sẵn trên phiếu)
      if (r.ok) { const P = ptsOf(S.tpl), co = { p1: P.c1, p2: P.c2, p3: P.c3 }; r.che = (r.che || []).filter(([k, i]) => this.keyMode || co[k] == null || i < co[k]).length; }
      return r;
    },
    async capture(auto) {
      if (this.busy) return; this.busy = true; if (!auto) $('#camMsg').textContent = 'Đang chấm…';
      try {
        // đọc ngay khung vừa chụp (đã chọn lúc nét nhất). Tờ rõ ràng → chốt luôn sau 1 lần đọc.
        // Còn câu nghi ngờ/tô nhạt/STT, mã đề chưa rõ → chụp thêm 2 khung, mỗi câu lấy kết quả ít nhất 2/3 lần đọc trùng nhau
        const t0 = performance.now(), main = await this.grab();
        const res = await this.readFrame(main);
        if (!res.ok) { this.stable = 0; $('#camMsg').textContent = res.reason; if (S.camMode === 'manual') this.pick(main, res.reason); return; }
        if (main.close) main.close();
        const bad = q => q.state === 'doubt' || (auto && q.er); // tô 2 ô rõ ràng (lệch <25%) không cần đọc lại
        const rd = res.read, items = [...rd.p1.map((q, i) => [r => r.p1[i], v => { rd.p1[i] = v; }]), ...(rd.p2 || []).flatMap((q, i) => q.map((x, j) => [r => r.p2[i] && r.p2[i][j], v => { rd.p2[i][j] = v; }])), ...(rd.p3 || []).slice(0, ptsOf(S.tpl).c3 ?? 99).map((q, i) => [r => (r.p3 || [])[i], v => { rd.p3[i] = v; }, 1])];
        const nhat = items.filter(([g]) => g(rd).light).length, mo = (q, k) => bad(q) || (k ? q.state !== 'ok' && q.state !== 'blank' : nhat >= 2 && q.light), gt = q => q.str ?? q.pick; // ảnh hơi nhoè: câu nhạt, số trả lời ngắn chưa chắc cũng đọc thêm khung
        if (!(auto && S.autoSave && !this.keyMode) && (items.some(([g, , k]) => mo(g(rd), k)) || rd.stt == null || rd.ma == null)) { // chấm liên tục có cách đọc lại riêng: chac()
          $('#camMsg').textContent = 'Đang đọc lại để chắc chắn…';
          const others = [];
          // đọc thêm từng khung; mọi câu chưa chắc đã có 2 lần đọc trùng nhau thì dừng sớm (thường chỉ cần 1 khung nữa)
          const settled = () => items.every(([g, , k]) => { const q = g(rd); if (!mo(q, k)) return true; const x = others[0] && g(others[0]); return q.state === 'ok' && x && x.state === 'ok' && gt(x) === gt(q); })
            && ['stt', 'ma'].every(k => rd[k] != null || khongTo([rd, ...others], k === 'ma' ? 'm' : 's') || (others[0] && others[0][k] != null && others[1] && others[1][k] === others[0][k]));
          for (let i = 0; i < 2; i++) { await new Promise(r => setTimeout(r, 120)); const r = await this.docKhung(); if (r.ok && ['stt', 'ma'].every(k => r.read[k] == null || rd[k] == null || r.read[k] === rd[k])) others.push(r.read); if (others.length === 1 && settled()) break; }
          if (others.length) {
            const all = [rd, ...others];
            items.forEach(([g, set, k]) => { const q = g(rd); if (!mo(q, k)) return;
              if (k || !bad(q)) { const c = others.map(g).filter(x => x && x.state === 'ok' && !x.light); // phần III chưa chắc: hai khung kia phải cùng ra một số; câu nhạt: khung khác thấy rõ cùng đáp án thì hết nhạt
                if (k ? c.length === 2 && gt(c[0]) === gt(c[1]) : c.length && c.every(x => gt(x) === gt(q))) set(c[0]); return; }
              const cnt = {}; all.forEach(r => { const x = g(r); if (x && x.state === 'ok') cnt[x.pick] = (cnt[x.pick] || 0) + 1; });
              const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
              if (best && best[1] >= 2) { if (q.state !== 'ok' || q.pick !== +best[0]) set({ pick: +best[0], state: 'ok', light: 1 }); }
              else if (q.state === 'ok' && q.light && others.length === 2) set(Object.assign({}, q, { state: 'doubt' })); // 3 lần đọc mỗi lần một kiểu → hỏi thầy cô
            });
            const vote = k => { if (rd[k] != null) return; const v = others.map(r => r[k]).filter(x => x != null); if (v.length === 2 && v[0] === v[1]) rd[k] = v[0]; };
            vote('stt'); vote('ma'); vote('sbd');
          }
        }
        this.lastMs = Math.round(performance.now() - t0);
        if (this.keyMode) { await this.onKey(res); return; }
        const lt = auto && S.autoSave; if (lt && !(await this.chac(res))) return; if (!this.on || cur) return;
        const rec = makeRec(res.read, S.cur, 'camera', S.tpl);
        const f = flags(rec), so = soTo(rec.read), tho = o => ({ ov: {}, tpl: o.tpl, cls: o.cls, read: o.read });
        // so với số học sinh tô trên phiếu, nên bài đã sửa STT bằng tay vẫn nhận ra
        // đúng tờ đang nằm yên thì cho lệch 1–2 chỗ do ảnh; tờ đưa lại sau thì phải không mâu thuẫn chỗ nào
        const ep = this.ep; this.ep = false; const nam = this.doneStt === so && !this.rut, cu = auto && !ep && so != null && !cam.target ? R.filter(o => o.cls === rec.cls && soTo(o.read) === so && o.tpl === rec.tpl && lechRo(tho(o), tho(rec)) <= (nam ? 2 : 0)) : [];
        // Liên tục: vẫn tờ vừa chấm (hoặc tờ đã chấm rồi) nằm trong khung → bỏ qua, không lưu lần hai, không hỏi
        if (cu.length) { const lap = nam && $('#camHit').classList.contains('show'); this.armedAfterSave(); this.lan = 0; this.cheT = 0; this.doneStt = so; this.doneRd = rec.read; this.rut = false; if (!lap) { beep('w'); this.hit(cu[0], 'g'); } return; }
        // Liên tục: câu tô mờ, ảnh lệch thì vẫn lưu, để dành ở Rà soát lỗi; chưa rõ học sinh, mã đề, trùng bài thì dừng lại hỏi ngay
        const chuaLop = lt && maLopOf(rec.cls) != null && f.some(x => x[0] === 'lopTrong'), nhe = lt && (chuaLop || f.some(x => ['doubt', 'lech', 'multi'].includes(x[0]))), block = f.some(x => BLOCK.includes(x[0]) && !(lt && ['doubt', 'lech'].includes(x[0])));
        beep(block ? false : nhe ? 'w' : true); if (block || nhe) try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) { }
        // Chụp xong luôn mở bài cho thầy cô xem, bấm Lưu mới lưu (thầy An chốt 09/12/2026).
        // Riêng chế độ Tự chụp + tuỳ chọn "lưu nhanh": bài không lỗi lưu ngay (chụp lại cùng STT, bài giống hệt → giữ ảnh rõ hơn)
        if (auto && S.autoSave && !block && !ep) {
          rec.sharp = this.sharpMax || 0; if (!(await saveRec(rec, res.base, true))) { openReview(rec, res.base, true); cur.fromCam = true; renderReview(); return; }
          if (saveLoi) { beep(false); $('#camHit').innerHTML = '<div class="r"><span><b>CHƯA lưu được bài này</b><small>Bộ nhớ trình duyệt đầy – tắt camera, xuất Excel và sao lưu trước</small></span></div>'; $('#camHit').classList.add('show'); this.armedAfterSave(); this.lan = 0; this.cheT = 0; this.doneStt = so; this.doneRd = rec.read; return; }
          this.armedAfterSave(); this.lan = 0; this.cheT = 0; this.doneStt = so; this.doneRd = rec.read; this.rut = false; this.moi++; if (this.lastSh) { this.net.push(this.lastSh); if (this.net.length > 5) this.net.shift(); }
          this.hit(rec, nhe && (f.some(x => ['doubt', 'multi'].includes(x[0])) ? 'Đã lưu. Có câu tô chưa rõ, xem lại sau' : chuaLop && !f.some(x => x[0] === 'lech') ? 'Đã lưu vào ' + rec.cls + '. Phiếu chưa tô lớp' : 'Đã lưu. Ảnh chưa rõ, xem lại sau'));
          if (lopFull(rec.cls) && !S.lops.every(lopFull)) toast('✔ Lớp ' + rec.cls + ' đã đủ bài'); maybeAskDone(); return;
        }
        rec.sharp = this.sharpMax || 0;
        $('#camHit').classList.remove('show'); this.moi++; this.rut = false; openReview(rec, res.base, true); cur.fromCam = true; renderReview();
      } finally { this.busy = false; }
    }
  };
  // tải 1 phiếu (PNG 300 dpi, cắt sát 4 ô góc + lề trắng 5 mm) để chèn vào cuối đề
  $('#btnTplPng').onclick = async () => {
    const tp = TPL.get(S.tpl); if (isLeg(tp)) return toast('Mẫu phiếu cũ không có file để tải – chọn một trong 5 mẫu mới', 1);
    const c = tp.corner, h2 = c.size / 2, m = 5, x0 = Math.max(0, c.pts[0][0] - h2 - m), y0 = Math.max(0, c.pts[0][1] - h2 - m), x1 = Math.min(tp.W, c.pts[2][0] + h2 + m), y1 = Math.min(tp.H, c.pts[2][1] + h2 + m);
    const svg = TPL.svg(tp, {}).replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" width="${x1 - x0}mm" height="${y1 - y0}mm"`);
    const px = 300 / 25.4, img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await new Promise((r, j) => { img.onload = r; img.onerror = j; }).catch(() => { });
    const cv = document.createElement('canvas'); cv.width = Math.round((x1 - x0) * px); cv.height = Math.round((y1 - y0) * px);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const a = document.createElement('a'); a.download = 'phieu_' + tp.id + '_1phieu.png'; a.href = cv.toDataURL('image/png'); a.click();
    toast('Đã tải phiếu – chèn vào Word, đặt Width 18 cm (giữ tỉ lệ). Xem hướng dẫn bên dưới.');
  };
  // ---- xem trước mẫu phiếu: hình 1 phiếu ngay dưới ô chọn + khung xem tất cả mẫu để chọn ----
  const LEG_IMG = '/*LEGIMG*/', BO25_IMG = '/*BO25IMG*/'; // ảnh phiếu Bộ nhúng sẵn lúc build (chạy cả khi không có mạng)
  const TPL_USE = {
    tn20_4: 'Kiểm tra 15 phút, đề tối đa 20 câu trắc nghiệm. 4 phiếu/tờ A4, tiết kiệm giấy.',
    tn40_3: 'Kiểm tra 1 tiết, giữa kì chỉ có trắc nghiệm, tối đa 40 câu.',
    p3_2: 'Đề theo cấu trúc mới 2025 đủ 3 phần: trắc nghiệm, đúng/sai, trả lời ngắn.',
    tnds_3: 'Đề có trắc nghiệm và đúng/sai, không có trả lời ngắn.',
    tnl_2: 'Đề có trắc nghiệm và trả lời ngắn (điền số), không có đúng/sai.',
    bo25: 'Kì thi chung cả khối, phiếu giống hệt phiếu thi tốt nghiệp THPT, học sinh tô số báo danh 6 số.',
    tn20_cu: 'Phiếu 20 câu cũ in sẵn trong đề kiểm tra B10–B13 (chỉ dùng khi còn phiếu cũ).'
  };
  function tplParts(tp) {
    if (isLeg(tp)) return '20 câu trắc nghiệm';
    const a = [tp.p1.length ? tp.p1.length + ' câu TN' : '', tp.p2.length ? tp.p2.length + ' câu Đ/S' : '', tp.p3.length ? tp.p3.length + ' câu trả lời ngắn' : ''].filter(Boolean);
    return a.join(' + ') + ' · ' + (tp.sbd ? 'SBD ' + tp.sbd.length + ' số' : 'STT ' + tp.stt.length + ' số') + ' · mã đề 3 số' + (tp.lop && tp.lop.length ? ' · mã lớp ' + tp.lop.length + ' số' : '') + ' · ' + (tp.per || 1) + ' phiếu/A4';
  }
  function tplThumb(id) { // SVG 1 phiếu, cắt sát 4 ô góc, co theo khung
    const tp = TPL.get(id); if (isLeg(tp)) return '<img src="' + LEG_IMG + '" alt="Phiếu 20 câu cũ">';
    if (!tp.corner || !tp.corner.pts) return '<div class="tpNo">Chưa có hình xem trước</div>';
    if (tp.official) return '<img src="' + BO25_IMG + '" alt="Phiếu chuẩn của Bộ">'; // phiếu Bộ: ảnh dựng sẵn từ PDF
    const c = tp.corner, h2 = c.size / 2, m = 3, x0 = Math.max(0, c.pts[0][0] - h2 - m), y0 = Math.max(0, c.pts[0][1] - h2 - m), x1 = Math.min(tp.W, c.pts[2][0] + h2 + m), y1 = Math.min(tp.H, c.pts[2][1] + h2 + m);
    return TPL.svg(tp, {}).replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, 'viewBox="' + x0 + ' ' + y0 + ' ' + (x1 - x0) + ' ' + (y1 - y0) + '" preserveAspectRatio="xMidYMid meet"');
  }
  function renderTplPrev() {
    const id = S.tpl, tp = TPL.get(id);
    $('#tplPrev').innerHTML = `<button class="tpImg" data-tpz="${id}" aria-label="Phóng to mẫu phiếu">${tplThumb(id)}<span class="tpZ">🔍 Phóng to</span></button>` +
      `<div class="tpCap"><b>${esc(tplParts(tp))}</b><br>${esc(TPL_USE[id] || '')}</div>`;
  }
  function openTplGallery() {
    $('#helpBody').innerHTML = '<h3>Chọn mẫu phiếu</h3><p class="help">Mẫu phiếu phải giống phiếu đã phát cho học sinh. Bấm vào hình để phóng to.</p>' +
      TPL.LIST.map(([id, nm]) => `<div class="tpCard ${id === S.tpl ? 'on' : ''}"><button class="tpImg" data-tpz="${id}">${tplThumb(id)}</button><div class="tpCap"><b>${esc(nm)}</b><br><small>${esc(tplParts(TPL.get(id)))}</small><br>${esc(TPL_USE[id] || '')}</div>` +
        `<button class="big ${id === S.tpl ? 'sec' : ''}" data-tpsel="${id}">${id === S.tpl ? '✓ Đang chọn mẫu này' : 'Chọn mẫu này'}</button></div>`).join('');
    $('#helpModal').classList.add('show'); $('#helpModal .im').scrollTop = 0;
  }
  function zoomTpl(id) {
    const nm = (TPL.LIST.find(x => x[0] === id) || [, id])[1];
    $('#helpBody').innerHTML = `<h3>${esc(nm)}</h3><div class="tpBig">${tplThumb(id)}</div><p class="help">${esc(tplParts(TPL.get(id)))}. Kéo ngang để xem hết; trên điện thoại có thể xoay ngang máy.</p>` +
      `<div class="row"><button class="big sec" data-tpgal>← Xem các mẫu khác</button>${id === S.tpl ? '' : `<button class="big" data-tpsel="${id}">Chọn mẫu này</button>`}</div>`;
    $('#helpModal').classList.add('show'); $('#helpModal .im').scrollTop = 0;
  }
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-tpz]'), s = e.target.closest('[data-tpsel]'), g = e.target.closest('[data-tpgal]');
    if (z) return zoomTpl(z.dataset.tpz);
    if (g) return openTplGallery();
    if (s) { $('#helpModal').classList.remove('show'); const sel = $('#stTpl'); if (sel.value !== s.dataset.tpsel) { sel.value = s.dataset.tpsel; sel.onchange({ target: sel }); } }
  });
  renderTplPrev();
  $('#camMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const lt = b.dataset.cm === 'lt'; S.camMode = lt ? 'auto' : b.dataset.cm; if (S.camMode === 'auto') { S.autoSave = lt; $('#optAuto').checked = lt; } saveCfg(); cam.paintMode(); cam.rearm(); });
  $('#btnShot').onclick = async () => { if (cam.busy || cur) return;
    if (Date.now() - cam.seen > 700) { cam.busy = true; try { const f = await cam.grab(); cam.busy = false; await cam.pick(f, 'Chưa thấy đủ 4 ô vuông đen ở góc phiếu'); } finally { cam.busy = false; } return; } // không thấy góc: chụp rồi chạm 4 góc
    cam.capture(); };
  // ---- chạm 4 góc bằng tay ----
  function pickCorners(frame, why) {
    return new Promise(done => {
      const box = $('#cornerPick'), cv = $('#cpCanvas'), pts = [], raw = [], names = ['trên trái', 'trên phải', 'dưới phải', 'dưới trái'];
      cv.width = frame.width; cv.height = frame.height; const c = cv.getContext('2d');
      const draw = () => { cv.width === frame.width && cv.height === frame.height || (cv.width = frame.width, cv.height = frame.height); c.drawImage(frame, 0, 0); const r = Math.max(8, frame.width / 80); c.lineWidth = r / 3;
        pts.forEach((p, i) => { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = 'rgba(34,197,94,.6)'; c.fill(); c.strokeStyle = '#22c55e'; c.stroke(); });
        if (pts.length > 1) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (pts.length === 4) c.closePath(); c.strokeStyle = '#22c55e'; c.stroke(); }
        $('#cpWhy').textContent = why && !pts.length ? '⚠ App chưa tự đọc được phiếu: ' + why.replace(/ – .*/, '') + '. Thầy cô chạm 4 góc để đọc, hoặc Huỷ để chụp lại.' : '';
        $('#cpMsg').textContent = pts.length < 4 ? `Chạm vào ${TPL.get(S.tpl).dash ? 'vạch đen ở' : 'tâm ô vuông đen'} góc ${names[pts.length]} của phiếu (${pts.length + 1}/4)${pts.length ? '' : ' – phiếu nằm ngang thì bấm ⟳ Xoay cho đứng thẳng trước'}` : 'Đang đọc…'; };
      // phiếu scan nằm ngang/ngược: xoay ảnh 90° cho đứng thẳng rồi mới chạm góc
      $('#cpRot').onclick = () => { const r = document.createElement('canvas'); r.width = frame.height; r.height = frame.width; const g = r.getContext('2d'); g.translate(r.width, 0); g.rotate(Math.PI / 2); g.drawImage(frame, 0, 0); frame = r; pts.length = 0; raw.length = 0; draw(); };
      // hút vào tâm ô vuông đen gần chỗ chạm (chạm lệch vài mm vẫn đúng)
      const AR = TPL.get(S.tpl).dash ? 4.5 : 1.8; // phiếu Bộ: vạch đen dài ~2,7 lần bề ngang
      const snap = (x, y) => { try {
        const r = Math.round(Math.max(12, frame.width / 30)), x0 = Math.max(0, Math.round(x - r)), y0 = Math.max(0, Math.round(y - r)), ww = Math.min(cv.width - x0, 2 * r), hh = Math.min(cv.height - y0, 2 * r);
        c.drawImage(frame, 0, 0); const d = c.getImageData(x0, y0, ww, hh).data; let mn = 255, mx = 0; const g = new Uint8Array(ww * hh);
        for (let i = 0; i < g.length; i++) { g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; mn = Math.min(mn, g[i]); mx = Math.max(mx, g[i]); }
        if (mx - mn < 60) return [x, y];
        const th = mn + (mx - mn) * 0.4, seen = new Uint8Array(g.length); let best = null;
        for (let i = 0; i < g.length; i++) { if (seen[i] || g[i] >= th) continue; let n = 0, sx = 0, sy = 0; const st = [i]; seen[i] = 1;
          let a = ww, b = 0, t = hh, u = 0;
          while (st.length) { const k = st.pop(), kx = k % ww, ky = (k - kx) / ww; n++; sx += kx; sy += ky; a = Math.min(a, kx); b = Math.max(b, kx); t = Math.min(t, ky); u = Math.max(u, ky);
            for (const q of [k - 1, k + 1, k - ww, k + ww]) if (q >= 0 && q < g.length && !seen[q] && g[q] < th && Math.abs((q % ww) - kx) <= 1) { seen[q] = 1; st.push(q); } }
          // chỉ nhận khối đặc gần vuông, không chạm mép vùng tìm (loại nền bàn, viền giấy)
          const bw = b - a + 1, bh = u - t + 1;
          if (n < 9 || a === 0 || t === 0 || b === ww - 1 || u === hh - 1 || n < bw * bh * 0.6 || bw > bh * AR || bh > bw * AR) continue;
          const cx = sx / n + x0, cy = sy / n + y0, sc = n / (1 + Math.hypot(cx - x, cy - y) / r * 3);
          if (!best || sc > best.sc) best = { sc, p: [cx, cy] }; }
        return best ? best.p : [x, y]; } catch (e) { return [x, y]; } };
      const end = v => { box.classList.remove('show'); cv.onclick = null; $('#cpCancel').onclick = null; $('#cpUndo').onclick = null; $('#cpRot').onclick = null; pickCorners.frame = frame; pickCorners.raw = raw.slice(); done(v); };
      cv.onclick = ev => { const b = cv.getBoundingClientRect(), sc = Math.min(b.width / cv.width, b.height / cv.height), ox = (b.width - cv.width * sc) / 2, oy = (b.height - cv.height * sc) / 2;
        const x = (ev.clientX - b.left - ox) / sc, y = (ev.clientY - b.top - oy) / sc; if (x < 0 || y < 0 || x > cv.width || y > cv.height) return;
        pts.push(snap(x, y)); raw.push([x, y]); draw(); if (pts.length === 4) setTimeout(() => end(pts), 150); };
      $('#cpUndo').onclick = () => { pts.pop(); raw.pop(); draw(); }; $('#cpCancel').onclick = () => end(null);
      box.classList.add('show'); draw();
    });
  }
  // đọc phiếu đáp án: câu bỏ trống ở cuối mỗi phần = đề không có câu đó; ô chưa rõ ghi '?'
  function keyFromRead(rd) {
    const bad = [], q2 = rd.p2 || [], q3 = rd.p3 || [];
    let n1 = rd.p1.length; while (n1 > 0 && rd.p1[n1 - 1].state === 'blank') n1--;
    let n2 = q2.length; while (n2 > 0 && q2[n2 - 1].every(a => a.state === 'blank')) n2--;
    let n3 = q3.length; while (n3 > 0 && q3[n3 - 1].state === 'blank') n3--;
    const p1 = rd.p1.slice(0, n1).map((a, i) => { if (a.state === 'ok') return LET[a.pick]; bad.push('câu ' + (i + 1)); return '?'; }).join('');
    const p2 = q2.slice(0, n2).map((q, i) => q.map((a, j) => { if (a.state === 'ok') return DS[a.pick]; bad.push('Đ/S ' + (i + 1) + 'abcd'[j]); return '?'; }).join('')).join('');
    const p3 = q3.slice(0, n3).map((q, i) => { if (q.state === 'ok' && q.str) return String(q.str).replace('.', ','); bad.push('TL ' + (i + 1)); return '?'; });
    (rd.weak || []).forEach(b => { if (b < 4 ? b * 10 < n1 : b < 8 ? (b - 4) * 2 < n2 : b - 8 < n3 + 1) bad.push(b < 4 ? `câu ${b * 10 + 1}–${Math.min(b * 10 + 10, n1)} (ảnh lệch)` : b < 8 ? `Đ/S ${(b - 4) * 2 + 1}–${(b - 4) * 2 + 2} (ảnh lệch)` : `TL ${b - 7} (ảnh lệch)`); });
    return { p1, p2, p3, bad };
  }
  const keyPreview = k => `<div class="kp">TN (${k.p1.length} câu): ${esc(k.p1 || '–')}${k.p2 ? `<br>Đ/S (${k.p2.length / 4} câu): ${esc((showP2(k.p2).match(/.{1,4}/g) || []).join(' '))}` : ''}${k.p3.length ? `<br>TL ngắn (${k.p3.length} câu): ${esc(k.p3.join(' '))}` : ''}</div>`;
  $('#btnKeyCam').onclick = () => {
    if (cam.on) cam.stop(); cam.keyMode = true; cam.doneStt = undefined; cam.start();
    toast('Đưa phiếu đáp án (đã tô mã đề và đáp án) vào khung – mỗi mã đề 1 phiếu');
  };
  window.__pickCorners = pickCorners; window.__cam = cam; window.__frameHint = frameHint; // cho kiểm thử
  $('#optInk').onchange = e => { S.ink = e.target.value; saveCfg(); };
  $('#optHold').onchange = e => { S.hold = +e.target.value; saveCfg(); };
  $('#btnCam').onclick = () => cam.on ? cam.stop() : cam.start();
  $('#btnCamOff').onclick = e => { e.stopPropagation(); const lt = S.autoSave && S.camMode !== 'manual' && !cam.keyMode && !cam.target && cam.moi; cam.stop(); if (lt) tomTatLop(); };
  $('#camHit').addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('[data-lai]')) return cam.chamLai(); const r = !cur && !cam.busy && R.find(x => x.id === $('#camHit').dataset.id); if (r) { $('#camHit').classList.remove('show'); openRec(r); } });
  // tắt camera sau khi chấm liên tục: còn thiếu em nào, còn mấy bài cần xem
  async function tomTatLop() {
    const c = S.cur, v = (S.vang && S.vang[c]) || [], has = new Set(R.filter(r => r.cls === c).map(r => eff(r).stt)), st = students(c), thieu = st.filter(x => !has.has(x.stt) && !v.includes(x.stt)), n = cam.canXem(), ex = isExam(c);
    const L = thieu.slice(0, 12).map(x => `${esc(x.ten)} (${esc(String(ex ? x.sbd : x.stt))})`).join(', ') + (thieu.length > 12 ? ` và ${thieu.length - 12} em nữa` : '');
    const k = await ask(`<h3>Lớp ${esc(c)}: đã chấm ${st.filter(x => has.has(x.stt)).length}/${st.length}</h3><p class="help">${thieu.length ? 'Chưa có bài: ' + L + '.' : 'Đã có bài của mọi học sinh' + (v.length ? ' (trừ em vắng)' : '') + '.'}</p>${n ? `<p class="help"><b>${n} bài cần xem lại.</b></p>` : ''}`, [n ? `Xem lại ${n} bài` : 'Xong', 'Chấm tiếp']);
    if (k === 1) return cam.start(); if (k === 0 && n) { XV = { cls: c, f: 'all', pick: null }; renderChDone(); const el = $('#chDone .rsBox'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  // chuyển sang app khác, có cuộc gọi rồi quay lại: xin giữ sáng màn hình lần nữa, camera bị ngắt thì mở lại
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !cam.on) return; const tr = cam.stream && cam.stream.getVideoTracks()[0];
    if (!tr || tr.readyState === 'ended') { const t = cam.target, k = cam.keyMode, m = cam.moi; cam.stop(); cam.target = t; cam.keyMode = k; await cam.start(); cam.moi = m; return; }
    $('#video').play().catch(() => { }); try { cam.wake = await navigator.wakeLock.request('screen'); } catch (e) { }
  });
  $('#video').addEventListener('click', ev => { if (cam.on) cam.focusAt(ev); });
  $('#btnTorch').onclick = async () => { try { const tr = cam.stream.getVideoTracks()[0]; cam.torch = !cam.torch; $('#btnTorch').classList.remove('pulse'); $('#btnTorch').textContent = cam.torch ? '🔦 Tắt đèn' : '🔦 Đèn'; await tr.applyConstraints({ advanced: [{ torch: cam.torch }] }); } catch (e) { toast('Máy không hỗ trợ đèn', 1); } };

  // ---------------- TẢI ẢNH SCAN ----------------
  $('#fileIn').addEventListener('change', async e => {
    if (!ready()) { e.target.value = ''; return; }
    let files = Array.from(e.target.files); e.target.value = '';
    { const old = files.filter(f => R.some(r => r.src === f.name && r.cls === S.cur));
      // ảnh có bài mà app chưa rõ học sinh (thường do định vị sai): cho chấm lại riêng nhóm này, không đụng bài khác
      const unk = old.filter(f => { const L = R.filter(r => r.src === f.name && r.cls === S.cur); return L.length && L.every(r => flags(r).some(x => x[0] === 'stt')); });
      if (old.length) {
        const c = await ask(`<h3>${old.length} ảnh đã chấm rồi</h3><p class="help">Trong ${files.length} ảnh vừa chọn có <b>${old.length} ảnh</b> trùng tên với ảnh đã chấm của lớp ${esc(S.cur)} trong đợt này (vd ${esc(old[0].name)}). Chấm lại sẽ thành 2 bài cho cùng một em.</p>`,
          (unk.length ? [`↻ Chỉ chấm lại ${unk.length} ảnh chưa rõ học sinh` + (files.length > old.length ? ` và ${files.length - old.length} ảnh mới` : '') + ', giữ nguyên các bài khác'] : [])
            .concat([`Bỏ qua ${old.length} ảnh đã chấm` + (files.length > old.length ? `, chỉ chấm ${files.length - old.length} ảnh mới` : ''), `↻ Chấm lại ${old.length} ảnh, thay bài cũ`, 'Huỷ'])) - (unk.length ? 1 : 0);
        if (c === 0) files = files.filter(f => !old.includes(f));
        else if (c === 1 || c === -1 && unk.length) { const re = c === 1 ? old : unk; files = files.filter(f => !old.includes(f) || re.includes(f));
          const bo = R.filter(r => r.cls === S.cur && re.some(f => f.name === r.src)); await boRac(bo, 'chấm lại ảnh, thay bài cũ', { anh: false }); R = R.filter(r => !bo.includes(r)); saveRes(); }
        else return;
        if (!files.length) { $('#upMsg').textContent = 'Không có ảnh mới để chấm.'; return; }
      } }
    let ok = 0; const bad = [], t0 = Date.now(); failDrop(FAILS.filter(f => f.cls === S.cur && files.some(x => x.name === f.name)));
    const prog = n => { const pc = Math.round(n / files.length * 100), el = (Date.now() - t0) / 1000, left = n ? Math.round(el / n * (files.length - n)) : null;
      $('#upMsg').innerHTML = `<div class="prog"><i style="width:${pc}%"></i></div><div class="progT"><span>Đang chấm: xong <b>${n}</b>/${files.length} ảnh · đọc được ${ok}${bad.length ? ` · <span class="bad">lỗi ${bad.length}</span>` : ''}</span><span>${pc}%${left != null ? ` · còn ~${left < 60 ? left + ' giây' : Math.ceil(left / 60) + ' phút'}` : ''}</span></div>`; };
    prog(0); $('#upMsg').scrollIntoView({ block: 'nearest' });
    await readFiles(files, async (i, res) => {
      if (!res.ok) { bad.push(files[i].name + (res.noOpen ? '' : ' (' + res.reason + ')')); await failAdd(files[i], res.reason); return; }
      const rec = makeRec(res.read, S.cur, files[i].name, S.tpl);
      await idbPut(rec.id, res.blob);
      if (flags(rec).some(x => x[0] === 'stt' || x[0] === 'lech')) await idbPut('org_' + rec.id, files[i]); // giữ ảnh gốc để Định vị lại được ngay
      R.push(rec); ok++;
    }, prog);
    saveRes(); renderAll();
    const rq = S.cur ? reviewQueue(S.cur) : [], nq = rq.length;
    $('#upMsg').innerHTML = `Đã chấm <b>${ok}</b>/${files.length} ảnh.` + (bad.length ? ` <span class="bad">${bad.length} ảnh chưa định vị được (có trong khung Rà soát lỗi).</span>` : '') + (nq ? ` <span class="bad">${nq} bài cần xem lại: ${lookSum(rq)}.</span>` : bad.length ? '' : ' ✔ Không có bài nào cần xem lại.') + (nq || bad.length ? '<button class="big go" data-up="rsb">⚠ Mở khung Rà soát lỗi</button>' : '');
    upXong = { cls: S.cur, dot: S.dotId, ok, files: files.length, bad: bad.length }; renderFails(); if (!nq && !bad.length) maybeAskDone();
  });

  // ảnh scan không đọc được: lưu ảnh trên máy (IndexedDB) theo đợt + lớp, tải lại trang vẫn còn – xem lý do, chọn 4 góc bằng tay hoặc bỏ
  let FAILS = [];
  const failSave = () => idbPut('fails_meta', JSON.stringify(FAILS));
  idbGet('fails_meta').then(v => { try { const L = JSON.parse(v || '[]'); if (Array.isArray(L)) { FAILS = L.concat(FAILS.filter(f => !L.some(x => x.id === f.id))); renderFails(); } } catch (e) { } });
  async function failAdd(file, why) {
    const f = { id: 'fail_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: file.name, why, cls: S.cur, dot: S.dotId, t: Date.now() };
    await idbPut(f.id, file); FAILS.push(f); failSave();
  }
  function failDrop(L) { if (!L.length) return; const ids = L.map(f => f.id); FAILS = FAILS.filter(f => !ids.includes(f.id)); imgDel(ids); failSave(); }
  // sửa bớt ở khung Rà soát lỗi thì dòng "N bài cần xem lại" đổi theo
  let upXong = null;
  function renderUp() {
    const u = upXong; if (!u || u.dot !== S.dotId || u.cls !== S.cur || $('#upMsg .prog')) return;
    const rq = reviewQueue(u.cls), nf = failsNow().length;
    $('#upMsg').innerHTML = `Đã chấm <b>${u.ok}</b>/${u.files} ảnh.` + (nf ? ` <span class="bad">Còn ${nf} ảnh chưa định vị được (có trong khung Rà soát lỗi).</span>` : '') + (rq.length ? ` <span class="bad">Còn ${rq.length} bài cần xem lại: ${lookSum(rq)}.</span>` : nf ? '' : ' ✔ Không còn bài nào cần xem lại.') + (rq.length || nf ? '<button class="big go" data-up="rsb">⚠ Mở khung Rà soát lỗi</button>' : '');
  }
  const failsNow = () => FAILS.filter(f => f.dot === S.dotId && f.cls === S.cur);
  const failRow = f => { const i = FAILS.indexOf(f); return `<div class="hr e"><span class="n">${esc(f.name)}<br><small class="bad">${esc(f.why)}</small></span><button data-fl="see" data-i="${i}">Xem</button><button class="go" data-fl="pick" data-i="${i}">✋ Chọn 4 góc</button><button data-fl="drop" data-i="${i}">Bỏ</button></div>`; };
  function renderFails() {
    const el = $('#upFails'); if (!el) return; const L = failsNow();
    el.innerHTML = L.length ? '<p class="help"><b>Ảnh chưa định vị được</b> (' + L.length + ') – app không tự tìm được 4 góc phiếu. Bấm Xem để biết lý do; ✋ Chọn 4 góc để định vị và chấm (ảnh được giữ trên máy đến khi lưu bài):</p>' + L.map(failRow).join('') : '';
    try { if (XV && $('#chDone .rsBox')) renderChDone(); } catch (e) { } // khung Rà soát lỗi có mục ảnh chưa định vị được
  }
  async function failToCanvas(f) {
    const bl = f.file || await idbGet(f.id), img = bl ? await blobToImg(bl) : null; if (!img) return null; const k = Math.min(1, 2600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); return c;
  }
  $('#tCham').addEventListener('click', async e => {
    const u = e.target.closest('[data-up]'); if (u && S.cur) { XV = { cls: S.cur, f: 'all', pick: null }; renderChDone(); const el = $('#chDone .rsBox'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    const b = e.target.closest('[data-fl]'); if (!b) return; const f = FAILS[+b.dataset.i]; if (!f) return;
    if (b.dataset.fl === 'drop') { failDrop([f]); return renderFails(); }
    const cv = await failToCanvas(f); if (!cv) return toast('Không mở được ảnh này', 1);
    if (b.dataset.fl === 'see') { $('#helpBody').innerHTML = `<h3>${esc(f.name)}</h3><p class="help bad">Lý do: ${esc(f.why)}</p><p class="help">Thường do ảnh nghiêng mạnh, mất góc, mờ, hoặc không phải mẫu phiếu đang chọn. Bấm ✋ Chọn 4 góc để chạm vào 4 góc phiếu.</p><img src="${cv.toDataURL('image/jpeg', .7)}" style="max-width:100%;border:1px solid #ccc">`; $('#helpModal').classList.add('show'); $('#helpModal .im').scrollTop = 0; return; }
    if (!ready()) return;
    const pts = await pickCorners(cv, f.why); if (!pts) return;
    const fr = pickCorners.frame; let res = readImage(fr, fr.width, fr.height, S.tpl, pts);
    if (!res.ok) { const r2 = readImage(fr, fr.width, fr.height, S.tpl, pickCorners.raw); if (r2.ok) res = r2; }
    if (!res.ok) return toast('Vẫn không đọc được: ' + res.reason, 1);
    const rec = makeRec(res.read, S.cur, f.name, S.tpl); openReview(rec, res.base, true); cur.failId = f.id; // Lưu bài thì mới xoá khỏi danh sách ảnh lỗi
  });

  // ---------------- KẾT QUẢ ----------------
  let filter = '';
  function renderResults() {
    $('#doneCard').style.display = R.length && S.dotId && openDots().some(x => x.id === S.dotId) ? '' : 'none';
    // lớp của đợt: các lớp đã tick + lớp có bài; nhiều lớp thì có "Tất cả lớp"
    const opts = [...new Set(S.lops.filter(c => S.classes[c]).concat(R.map(r => r.cls)).filter(Boolean))];
    const v0 = $('#rsCls').value, cls = opts.includes(v0) || (v0 === ALL && opts.length > 1) ? v0 : opts.includes(S.cur) ? S.cur : opts[0] || '';
    $('#rsCls').innerHTML = (opts.map(c => `<option ${c === cls ? 'selected' : ''}>${esc(c)}</option>`).join('') + (opts.length > 1 ? `<option value="${ALL}" ${cls === ALL ? 'selected' : ''}>Tất cả lớp (${opts.length})</option>` : '')) || '<option value="">(chưa có lớp)</option>';
    const all = cls === ALL, clsL = all ? opts : cls ? [cls] : [];
    $('#btnImgs').style.display = all || opts.length < 2 && !isPhone() ? 'none' : ''; // đợt chỉ có một danh sách: trùng với Ảnh cả đợt (điện thoại vẫn cần để lưu từng ảnh)
    // kì thi chung: lọc theo lớp / phòng
    const exR = !all && isExam(cls), sub = exR ? subOpts(cls) : [];
    $('#rsSubL').style.display = exR ? '' : 'none';
    if (exR) { const cur0 = $('#rsSub').value; $('#rsSub').innerHTML = '<option value="">Cả khối</option>' + sub.map(([v, t]) => `<option value="${esc(v)}" ${v === cur0 ? 'selected' : ''}>${esc(t)}</option>`).join(''); }
    const subF = exR ? $('#rsSub').value : '', inSub = st => !subF || (st && (subF[0] === 'L' ? st.lop === subF.slice(2) : String(st.phong) === subF.slice(2)));
    const list = R.filter(r => clsL.includes(r.cls) && (!subF || inSub(stuOf(cls, eff(r).stt))));
    const sc = list.map(r => ({ r, s: score(r), f: flags(r) }));
    const types = [['stt', exR ? 'SBD lỗi / không có trong danh sách' : 'STT lỗi / không có trong danh sách'], ['dup', exR ? 'Trùng SBD' : 'Trùng STT'], ['ma', 'Mã đề lỗi'], ['maNham', 'Nghi tô nhầm mã đề'], ['lech', 'Ảnh lệch (có thể đọc sót)'], ['doubt', 'Câu nghi ngờ (tô mờ, tẩy)'], ['multi', 'Tô nhiều ô (cần xem)'], ['light', 'Tô nhạt (máy đã nhận)'], ['trong', 'Bỏ trống câu'], ['lop', 'Bài lớp khác'], ['phong', 'Lẫn phòng']].filter(([k]) => !['lop', 'phong'].includes(k) || sc.some(x => x.f.some(f => f[0] === k)));
    const cnt = {}; types.forEach(([k]) => cnt[k] = sc.filter(x => x.f.some(f => f[0] === k)).length);
    const doneBy = {}; sc.forEach(x => (doneBy[x.r.cls] = doneBy[x.r.cls] || new Set()).add(x.s.e.stt));
    const vangOf = c => (S.vang && S.vang[c]) || [];
    const chua = [].concat(...clsL.map(c => students(c).filter(x => inSub(x) && !(doneBy[c] && doneBy[c].has(x.stt)) && !vangOf(c).includes(x.stt)).map(x => Object.assign({ c }, x))));
    const tong = types.reduce((a, [k]) => a + (BLOCK.includes(k) ? cnt[k] : 0), 0);
    const nLook = sc.filter(x => needLook(x)).length;
    $('#rsErr').innerHTML = (nLook ? `<p class="help bad">⚠ Còn <b>${nLook}</b> bài cần xem (${types.filter(([k]) => cnt[k]).map(([k]) => cnt[k] + ' ' + lookName(k, exR).toLowerCase()).join(' · ')}). <a href="#" data-gors="1">Rà soát ở Chấm bài ›</a></p>` : '') + (filter && filter !== 'chua' ? `<button class="chip sel" data-f="${filter}">Đang lọc: ${esc((types.find(([k]) => k === filter) || [, filter])[1])}</button>` : '') +
      `<button class="chip ${chua.length ? 'yel' : ''} ${filter === 'chua' ? 'sel' : ''}" data-f="chua">Chưa có bài: <b>${chua.length}</b></button>` +
      (filter ? '<button class="chip" data-f="">✕ Bỏ lọc</button>' : '') +
      `<div class="done ${nLook ? '' : 'ok'}">${tong ? 'Còn ' + tong + ' lỗi phải xử lý trước khi hoàn tất' : nLook ? 'Còn ' + nLook + ' bài nên xem lại (tô nhiều ô, tô nhạt, bỏ trống) trước khi xuất điểm' : '✔ Đã rà soát xong lỗi – có thể xuất điểm'}</div>`;
    const ds = sc.map(x => x.s.diem), nHS = clsL.reduce((a, c) => a + students(c).filter(inSub).length, 0);
    let sum = blankCur() ? 'Chưa có đợt chấm – tạo đợt ở Thiết lập.' : list.length ? `Đã chấm <b>${list.length}</b>/${nHS || '?'} bài · TB <b>${fmt(ds.reduce((a, b) => a + b, 0) / ds.length)}</b> · cao nhất ${fmt(Math.max(...ds))} · thấp nhất ${fmt(Math.min(...ds))}` : 'Chưa có bài nào.';
    if (all && list.length) sum += '<table class="chk" style="margin-top:6px"><tr><th>Lớp</th><th>Bài</th><th>Điểm TB</th></tr>' + clsL.map(c => { const d = sc.filter(x => x.r.cls === c).map(x => x.s.diem); return `<tr><td><b>${esc(c)}</b></td><td>${d.length}/${students(c).length}</td><td>${d.length ? fmt(d.reduce((a, b) => a + b, 0) / d.length) : '–'}</td></tr>`; }).join('') + '</table>';
    $('#rsSum').innerHTML = sum;
    const nmL = (c, stt) => { const st = stuOf(c, stt); return (st ? esc(st.ten) + (st.sbd ? ` <small class="muted">${esc(st.lop || '')}${st.phong ? ' · P' + esc(st.phong) : ''}</small>` : '') : '—') + (all ? ` <small class="muted">${esc(c)}</small>` : ''); };
    let rows; const xau = x => x.f.some(f => BLOCK.includes(f[0]) || f[0] === 'multi');
    if (filter === 'chua') rows = chua.map(x => `<tr><td>${x.stt}</td><td>${nmL(x.c, x.stt)}</td><td colspan="3" class="muted">chưa có bài</td><td><button data-vang="${x.stt}" data-c="${esc(x.c)}">Vắng</button></td></tr>`).join('');
    // bài có thể chấm sai (lỗi chặn, tô nhiều ô) xếp lên đầu, kèm lý do ngắn dưới tên; sau đó bài chỉ cần liếc; cuối cùng bài ổn
    else rows = sc.filter(x => !filter || x.f.some(f => f[0] === filter)).sort((a, b) => rankF(a) - rankF(b) || cmpVi(a.r.cls, b.r.cls) || (a.s.e.stt ?? 999) - (b.s.e.stt ?? 999))
      .map(x => `<tr data-id="${x.r.id}" class="${xau(x) ? 'err' : x.f.length ? 'warn' : ''}"><td>${x.s.e.stt ?? '?'}</td><td>${nmL(x.r.cls, x.s.e.stt)}${needLook(x) ? '<br><small class="bad">' + esc(x.f.filter(f => LOOK.some(([k]) => k === f[0])).map(f => f[1].replace(/\s*\(.*?\)/, '')).join(' · ')) + '</small>' : ''}</td><td>${x.s.e.ma != null ? pad3(x.s.e.ma) : '?'}</td><td>${esc(x.s.rightTxt)}</td><td><b>${fmt(x.s.diem)}</b></td><td>${x.f.length ? '⚠' : '✔'}</td></tr>`).join('');
    $('#rsTable tbody').innerHTML = rows || '<tr><td colspan="6" class="muted">Không có bài</td></tr>';
    // dọn bài trùng (một học sinh có nhiều bài – bản cũ chụp lại nhiều lần)
    const dg = dupGroups(); $('#btnDedup').style.display = dg.length ? '' : 'none'; $('#btnDedup').textContent = `🧹 Dọn bài trùng: ${dg.length} em có nhiều bài (xem trước khi xoá)`;
    // tỉ lệ đúng từng câu (theo mẫu đang chọn)
    const same = sc.filter(x => x.r.tpl === S.tpl && x.s.hasKey);
    if (same.length) {
      const n1 = Math.max(...same.map(x => x.s.n1)), nq = Math.max(...same.map(x => x.s.nq)), n3 = Math.max(...same.map(x => x.s.n3));
      const bars = [];
      for (let i = 0; i < n1; i++) bars.push([String(i + 1), same.filter(x => x.s.i1[i] && x.s.i1[i].correct).length / same.length]);
      for (let i = 0; i < nq; i++) bars.push(['Đ/S' + (i + 1), same.reduce((a, x) => a + (x.s.i2[i] ? x.s.i2[i].right : 0), 0) / 4 / same.length]);
      for (let i = 0; i < n3; i++) bars.push(['TL' + (i + 1), same.filter(x => x.s.i3[i] && x.s.i3[i].correct).length / same.length]);
      $('#rsQ').innerHTML = bars.map(([l, v]) => { const p = Math.round(v * 100); return `<div class="qb"><span>${l}</span><i style="height:${p}%;background:${p < 40 ? '#e11d2e' : p < 70 ? '#f59e0b' : '#12a34a'}"></i><em>${p}%</em></div>`; }).join('');
    } else $('#rsQ').innerHTML = '';
    renderChDone();
  }
  // nhóm bài trùng: cùng lớp, cùng STT (STT đọc được) – giữ bài chấm sau cùng
  function dupGroups() {
    const g = new Map(); R.forEach(r => { const s = eff(r).stt; if (s == null) return; const k = r.cls + '|' + s; if (!g.has(k)) g.set(k, []); g.get(k).push(r); });
    return [...g.values()].filter(a => a.length > 1).map(a => a.sort((x, y) => y.t - x.t));
  }
  $('#btnDedup').onclick = async () => {
    const dg = dupGroups(); if (!dg.length) return;
    const tm = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }), del = dg.reduce((a, g) => a + g.length - 1, 0);
    const c = await ask(`<h3>Dọn bài trùng</h3><p class="help">${dg.length} học sinh có từ 2 bài trở lên. Mỗi em giữ <b>bài chấm sau cùng</b>, xoá ${del} bài cũ (cả ảnh):</p><div class="lst" style="max-height:40vh">` +
      dg.map(g => { const r = g[0], e = eff(r); return `<div class="hr"><span class="n">${esc(r.cls)} · ${e.stt}. ${esc(nameOf(r.cls, e.stt) || '?')}</span><span class="m">${g.length} bài: ${g.map(x => fmt(score(x).diem)).join(' · ')} → giữ ${fmt(score(r).diem)} (${tm(r.t)})</span></div>`; }).join('') + '</div>',
      ['🗑 Xoá ' + del + ' bài cũ', 'Huỷ']);
    if (c !== 0) return;
    const ids = new Set(dg.flatMap(g => g.slice(1).map(r => r.id)));
    await boRac(R.filter(r => ids.has(r.id)), 'dọn bài trùng'); R = R.filter(r => !ids.has(r.id)); saveRes(); renderAll(); toast('Đã xoá ' + ids.size + ' bài trùng');
  };
  $('#rsErr').addEventListener('click', e => { const g = e.target.closest('[data-gors]'); if (g) { e.preventDefault(); const c = S.cur || S.lops.find(x => R.some(r => r.cls === x)); document.querySelector('nav button[data-tab=tCham]').click(); if (c) { XV = { cls: c, f: 'all', pick: null }; renderChDone(); setTimeout(() => { const el = $('#chDone .rsBox'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 50); } return; }
    const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; renderResults(); });
  $('#rsTable').addEventListener('click', async e => {
    const v = e.target.closest('[data-vang]');
    if (v) { const cls = v.dataset.c; S.vang = S.vang || {}; (S.vang[cls] = S.vang[cls] || []).push(+v.dataset.vang); saveCfg(); renderAll(); maybeAskDone(); return; }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const rec = R.find(x => x.id === tr.dataset.id); if (rec) openRec(rec, [...$('#rsTable').querySelectorAll('tr[data-id]')].map(x => x.dataset.id));
  });
  $('#rsCls').addEventListener('change', () => { $('#rsSub').value = ''; renderResults(); });
  $('#rsSub').addEventListener('change', renderResults);
  function subOpts(cls) {
    const st = students(cls), L = [...new Set(st.map(x => x.lop).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true })), P = [...new Set(st.map(x => String(x.phong || '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    return [...L.map(l => ['L:' + l, 'Lớp ' + l]), ...P.map(p => ['P:' + p, 'Phòng ' + p])];
  }

  // ---------------- XUẤT EXCEL (xlsx tự viết) ----------------
  function crc32(u8) { let c, crc = -1; const tb = crc32.t || (crc32.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); for (let i = 0; i < u8.length; i++) crc = (crc >>> 8) ^ tb[(crc ^ u8[i]) & 255]; return (crc ^ -1) >>> 0; }
  function zip(files) { // [{name, data:Uint8Array}] – không nén
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const t = new Date(), dt = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), dd = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate(); // ngày giờ hợp lệ (iPhone từ chối tháng 0)
    for (const f of files) {
      const nm = enc.encode(f.name), d = f.data, crc = crc32(d), z = f.z || d, mt = f.z ? 8 : 0; // f.z: dữ liệu đã nén (deflate)
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, mt, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, z.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, z);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, mt, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, z.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + z.length;
    }
    const cs = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
  // tô màu ô: g = đúng (xanh), r = sai (đỏ), o = bỏ trống (cam), h = dòng tiêu đề (đậm, xuống dòng), y = ô thầy cô điền (vàng)
  // bảng thống kê (có kẻ khung): t = tên bảng, H = tiêu đề, L/N/P = nhãn/số/tỉ lệ, LB/NB/PB = như trên nhưng đậm, w = dòng nhắc
  const XS = { g: 1, r: 2, o: 3, h: 4, y: 5, t: 6, H: 7, L: 8, N: 9, P: 10, LB: 11, NB: 12, PB: 13, w: 14 }, fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FFC00000"/><name val="Calibri"/></font></fonts>' +
    '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fill('C6EFCE') + fill('FFC7CE') + fill('FFD8A8') + fill('DDEBF7') + fill('FFF2CC') + '</fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + ['left', 'right', 'top', 'bottom'].map(k => `<${k} style="thin"><color rgb="FF7F7F7F"/></${k}>`).join('') + '<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="15"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="center" horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="6" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center" horizontal="center"/></xf>' +
    [[0, 0, 0], [0, 0, 1], [164, 0, 1], [0, 1, 0], [0, 1, 1], [164, 1, 1]].map(([n, f, c]) => `<xf numFmtId="${n}" fontId="${f}" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${c ? 'center' : 'left'}"/></xf>`).join('') +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '<dxfs count="2">' + ['C6EFCE', 'FFD8A8'].map(c => `<dxf><fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor rgb="FF${c}"/></patternFill></fill></dxf>`).join('') + '</dxfs></styleSheet>';
  // Kiểu ô tự khai cho trang trình bày: { bg, b, c, sz, h, v, wrap, ind, nf, bt/bb/bl/br: [nét, màu] } → số thứ tự kiểu, nối sau 15 kiểu cố định của STYLES
  function styleBook() {
    const fo = [], fi = [], bo = [], nf = [], xf = [], add = (a, t) => { const i = a.indexOf(t); return i < 0 ? a.push(t) - 1 : i; }, seen = new Map();
    const id = k => { const j = JSON.stringify(k); if (seen.has(j)) return seen.get(j);
      const f = 3 + add(fo, `<font>${k.b ? '<b/>' : ''}<sz val="${k.sz || 11}"/><color rgb="FF${k.c || '1E293B'}"/><name val="Calibri"/></font>`), g = k.bg ? 7 + add(fi, fill(k.bg)) : 0;
      const e = ['l', 'r', 't', 'b'].map((d, i) => { const n = ['left', 'right', 'top', 'bottom'][i], v = k['b' + d]; return v ? `<${n} style="${v[0]}"><color rgb="FF${v[1]}"/></${n}>` : `<${n}/>`; }).join(''), b = k.bl || k.br || k.bt || k.bb ? 2 + add(bo, `<border>${e}<diagonal/></border>`) : 0;
      const n = k.nf ? 165 + add(nf, k.nf) : 0;
      const r = 15 + add(xf, `<xf numFmtId="${n}" fontId="${f}" fillId="${g}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${k.h || 'left'}" vertical="${k.v || 'center'}"${k.wrap ? ' wrapText="1"' : ''}${k.ind ? ` indent="${k.ind}"` : ''}/></xf>`); seen.set(j, r); return r; };
    const xml = () => { let t = STYLES; const noi = (tag, a) => { if (a.length) t = t.replace(new RegExp(`<${tag} count="(\\d+)">(.*?)</${tag}>`, 's'), (m, n, b) => `<${tag} count="${+n + a.length}">${b}${a.join('')}</${tag}>`); };
      noi('numFmts', nf.map((f, i) => `<numFmt numFmtId="${165 + i}" formatCode="${f.replace(/"/g, '&quot;')}"/>`)); noi('fonts', fo); noi('fills', fi); noi('borders', bo); noi('cellXfs', xf); return t; };
    return { id, xml };
  }
  const colL = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  // Đồ thị thật của Excel (sửa, chép sang Word được). kind 'dem': cột số bài, số ghi trên cột (trang Phan tich); 'muc': thanh ngang xếp chồng 100% theo lớp; 'pho': cột theo khoảng điểm + đường nét đứt "Chung"
  function chartXml(c, x) {
    const fill = h => `<a:solidFill><a:srgbClr val="${h}"/></a:solidFill>`, txt = (sz, col, b) => `<a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b ? 1 : 0}">${fill(col)}</a:defRPr></a:pPr><a:endParaRPr lang="vi-VN"/></a:p>`;
    const sc = (f, v) => `<c:strRef><c:f>${x(f)}</c:f><c:strCache><c:ptCount val="${v.length}"/>${v.map((t, i) => `<c:pt idx="${i}"><c:v>${x(t)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef>`;
    const nc = (f, v) => `<c:numRef><c:f>${x(f)}</c:f><c:numCache><c:formatCode>${c.kind === 'dem' ? 'General' : '0.0%'}</c:formatCode><c:ptCount val="${v.length}"/>${v.map((t, i) => `<c:pt idx="${i}"><c:v>${t}</c:v></c:pt>`).join('')}</c:numCache></c:numRef>`;
    const muc = c.kind === 'muc', dem = c.kind === 'dem', bars = c.ser.filter(s => !s.line), lines = c.ser.filter(s => s.line);
    const ser = s => { const i = c.ser.indexOf(s); return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx>${sc(s.nf, [s.n])}</c:tx>` +
      (s.line ? `<c:spPr><a:ln w="22225" cap="rnd">${fill(s.c)}<a:prstDash val="sysDash"/><a:round/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker>` : `<c:spPr>${fill(s.c)}<a:ln w="12700">${fill('FFFFFF')}</a:ln></c:spPr><c:invertIfNegative val="0"/>`) +
      (muc ? `<c:dLbls><c:numFmt formatCode="${x('[>=0.055]0%;""')}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr>${txt(900, s.ink)}</c:txPr><c:dLblPos val="ctr"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>` : '') +
      (dem && c.so ? `<c:dLbls><c:numFmt formatCode="0;;" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr>${txt(900, '334155', 1)}</c:txPr><c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>` : '') +
      `<c:cat>${c.cat.num ? nc(c.cat.f, c.cat.v).replace('0.0%', 'General') : sc(c.cat.f, c.cat.v)}</c:cat><c:val>${nc(s.f, s.v)}</c:val>${s.line ? '<c:smooth val="0"/>' : ''}</c:ser>`; };
    const ax = '<c:axId val="111"/><c:axId val="112"/>', grid = `<c:majorGridlines><c:spPr><a:ln w="6350">${fill('E3E3E3')}</a:ln></c:spPr></c:majorGridlines>`, ln = `<c:spPr><a:ln w="6350">${fill('BFBFBF')}</a:ln></c:spPr>`;
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>' +
      `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1300" b="1">${fill('191919')}</a:defRPr></a:pPr><a:r><a:rPr lang="vi-VN" sz="1300" b="1">${fill('191919')}</a:rPr><a:t>${x(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>` +
      `<c:barChart><c:barDir val="${muc ? 'bar' : 'col'}"/><c:grouping val="${muc ? 'percentStacked' : 'clustered'}"/><c:varyColors val="0"/>${bars.map(ser).join('')}<c:gapWidth val="${muc ? 45 : dem ? 25 : 60}"/>${muc ? '<c:overlap val="100"/>' : ''}${ax}</c:barChart>` +
      (lines.length ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${lines.map(ser).join('')}<c:marker val="1"/>${ax}</c:lineChart>` : '') +
      `<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="${muc ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${muc ? 'l' : 'b'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${ln}<c:txPr>${c.doc ? txt(900, '404040').replace('<a:bodyPr/>', '<a:bodyPr rot="-5400000" vert="horz"/>') : txt(900, '404040')}</c:txPr><c:crossAx val="112"/><c:crosses val="autoZero"/><c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/>${c.skip ? `<c:tickLblSkip val="${c.skip}"/>` : ''}<c:noMultiLvlLbl val="0"/></c:catAx>` +
      `<c:valAx><c:axId val="112"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="${muc || dem ? 1 : 0}"/><c:axPos val="${muc ? 'b' : 'l'}"/>${muc || dem ? '' : grid}<c:numFmt formatCode="0%" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr><c:txPr>${txt(900, '666666')}</c:txPr><c:crossAx val="111"/><c:crosses val="${muc ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx></c:plotArea>` +
      (c.ser.length > 1 ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/><c:txPr>${txt(900, '404040')}</c:txPr></c:legend>` : '') + '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' + `<c:spPr>${fill('FFFFFF')}<a:ln w="6350">${fill('D9D9D9')}</a:ln></c:spPr></c:chartSpace>`;
  }
  // sheets: [{name, rows, hd, fc}] – hd: dòng 1 là tiêu đề (tô đậm, cố định khi cuộn), fc: số cột cố định bên trái
  // ô: giá trị | {v, s} (tô màu) | {f, v, s} công thức: {r} = số dòng hiện tại, [Tiêu đề] = chữ cột có tiêu đề bắt đầu như vậy
  // file nhiều ô tô màu: nén lại cho nhẹ; trình duyệt cũ không nén được thì để nguyên
  async function xlsxNen(sheets) {
    const fs = xlsx(null, sheets, 1);
    try { for (const f of fs) f.z = new Uint8Array(await new Response(new Blob([f.data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { fs.forEach(f => delete f.z); }
    return zip(fs);
  }
  function xlsx(rows, sheets, tho) {
    sheets = sheets || [{ name: 'Diem', rows }];
    const enc = new TextEncoder(), x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const col = colL, SB = styleBook();
    const rich = a => a.map(([t, k]) => `<r><rPr>${k && k.b ? '<b/>' : ''}<sz val="${k && k.sz || 11}"/><color rgb="FF${k && k.c || '1E293B'}"/><rFont val="Calibri"/></rPr><t xml:space="preserve">${x(t)}</t></r>`).join('');
    const sheetXml = sh => {
      const rows = sh.rows, H = (rows[0] || []).map(h => String(h && typeof h === 'object' ? h.v : h ?? ''));
      const fml = (f, rn) => f.replace(/\{r\}/g, rn).replace(/\[([^\]]+)\]/g, (m, t) => { const k = H.findIndex(h => h.startsWith(t)); return k < 0 ? m : col(k); });
      const nc = Math.max(1, ...rows.map(r => r.length)), w = Array(nc).fill(4);
      rows.forEach((r, ri) => { if (sh.hd && ri === 0) return; r.forEach((v0, ci) => { if (v0 && v0.nw) { w[ci] = Math.max(w[ci], v0.mw || 0); return; } const v = v0 && typeof v0 === 'object' ? v0.v : v0; w[ci] = Math.max(w[ci], Math.min(45, String(v ?? '').length + 2)); }); });
      if (sh.hd) H.forEach((h, ci) => { w[ci] = Math.max(w[ci], Math.min(14, h.length + 2)); });
      sh.wpx = sh.px || w.map(v => Math.trunc(v * 7 + 5));
      const wd = sh.px ? sh.px.map(v => v / 7) : w, brk = sh.brk || [];
      const fz = sh.px ? `<sheetViews><sheetView showGridLines="0" workbookViewId="0">${sh.fr ? `<pane ySplit="${sh.fr}" topLeftCell="A${sh.fr + 1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews>` : sh.hd || sh.fc ? (() => { const fr = sh.hd ? 1 : 0, fc = sh.fc || 0, tl = col(fc) + (fr + 1);
        return `<sheetViews><sheetView workbookViewId="0"><pane${fc ? ` xSplit="${fc}"` : ''}${fr ? ` ySplit="${fr}"` : ''} topLeftCell="${tl}" activePane="${fc && fr ? 'bottomRight' : fr ? 'bottomLeft' : 'topRight'}" state="frozen"/></sheetView></sheetViews>`; })() : '';
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + fz +
        '<cols>' + wd.map((v, i) => `<col min="${i + 1}" max="${i + 1}" width="${v}" customWidth="1"/>`).join('') + '</cols><sheetData>' +
        rows.map((r, ri) => `<row r="${ri + 1}"${sh.hd && ri === 0 ? ' ht="45" customHeight="1"' : sh.hts && sh.hts[ri + 1] ? ` ht="${sh.hts[ri + 1]}" customHeight="1"` : sh.ht0 ? ` ht="${sh.ht0}" customHeight="1"` : ''}>` + r.map((v0, ci) => {
          const o = v0 && typeof v0 === 'object' ? v0 : null, st = sh.hd && ri === 0 ? 4 : o ? o.k ? SB.id(o.k) : XS[o.s] || 0 : 0, v = o ? o.v : v0, sa = st ? ` s="${st}"` : '', ref = col(ci) + (ri + 1);
          if (!st && !(o && o.f) && (v == null || v === '')) return ''; // ô trống thật (để công thức đếm, tìm max/min không vướng chuỗi rỗng)
          if (o && o.f) return `<c r="${ref}"${sa}${typeof v === 'number' ? '' : ' t="str"'}><f${o.arr ? ` t="array" ref="${ref}"` : ''}>${x(fml(o.f, ri + 1))}</f>${v == null || v === '' ? '' : `<v>${x(v)}</v>`}</c>`;
          if (o && o.rt) return `<c r="${ref}"${sa} t="inlineStr"><is>${rich(o.rt)}</is></c>`;
          if (v == null || v === '') return `<c r="${ref}"${sa}/>`;
          return typeof v === 'number' ? `<c r="${ref}"${sa}><v>${v}</v></c>` : `<c r="${ref}"${sa} t="inlineStr"><is><t>${x(v ?? '')}</t></is></c>`; }).join('') + '</row>').join('') + '</sheetData>' +
        (sh.mg && sh.mg.length ? `<mergeCells count="${sh.mg.length}">${sh.mg.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '') +
        (sh.cf || []).map((c, i) => `<conditionalFormatting sqref="${c.ref}"><cfRule type="expression" dxfId="0" priority="${i * 2 + 1}"><formula>${x(c.hi)}</formula></cfRule><cfRule type="expression" dxfId="1" priority="${i * 2 + 2}"><formula>${x(c.lo)}</formula></cfRule></conditionalFormatting>`).join('') +
        (sh.lk && sh.lk.length ? `<hyperlinks>${sh.lk.map(([ref, to]) => `<hyperlink ref="${ref}" location="${x(`'${to.replace(/'/g, "''")}'!A1`)}" display="${x(to)}"/>`).join('')}</hyperlinks>` : '') +
        (sh.px ? '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" scale="75" orientation="portrait"/>' + (brk.length ? `<rowBreaks count="${brk.length}" manualBreakCount="${brk.length}">${brk.map(b => `<brk id="${b}" max="16383" man="1"/>`).join('')}</rowBreaks>` : '') : '') + (sh.charts && sh.charts.length ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
    };
    const F = (n, s) => ({ name: n, data: enc.encode(s) });
    const body = sheets.map(sheetXml), dr = sheets.map((sh, i) => ({ sh, i })).filter(o => o.sh.charts && o.sh.charts.length), charts = [], X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const extra = dr.flatMap(({ sh, i }, d) => { const ids = sh.charts.map(c => charts.push(c));
      const neo = (c, k) => { let q = c.x, ci = 0; while (q >= (sh.wpx[ci] ?? 64)) q -= sh.wpx[ci++] ?? 64;
        return `<xdr:oneCellAnchor><xdr:from><xdr:col>${ci}</xdr:col><xdr:colOff>${Math.round(q * 9525)}</xdr:colOff><xdr:row>${c.y}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${c.w * 9525}" cy="${c.h * 9525}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${k + 2}" name="Do thi ${k + 1}" descr="${x(c.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${k + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`; };
      return [F(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `${X}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${RN}/drawing" Target="../drawings/drawing${d + 1}.xml"/></Relationships>`),
        F(`xl/drawings/drawing${d + 1}.xml`, `${X}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${RN}">${sh.charts.map(neo).join('')}</xdr:wsDr>`),
        F(`xl/drawings/_rels/drawing${d + 1}.xml.rels`, `${X}<Relationships xmlns="${PR}">${ids.map((n, k) => `<Relationship Id="rId${k + 1}" Type="${RN}/chart" Target="../charts/chart${n}.xml"/>`).join('')}</Relationships>`),
        ...sh.charts.map((c, k) => F(`xl/charts/chart${ids[k]}.xml`, chartXml(c, x)))]; });
    const fs = [
      F('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
        dr.map((_, d) => `<Override PartName="/xl/drawings/drawing${d + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join('') + charts.map((_, k) => `<Override PartName="/xl/charts/chart${k + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
      F('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      F('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        sheets.map((sh, i) => `<sheet name="${x(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>'),
      F('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
      F('xl/styles.xml', SB.xml()),
      ...body.map((t, i) => F(`xl/worksheets/sheet${i + 1}.xml`, t)), ...extra
    ];
    return tho ? fs : zip(fs);
  }
  const isPhone = () => /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  function dlLink(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  // Điện thoại (nhất là iPhone, app cài màn hình chính): tải file bằng thẻ <a> hay hỏng → mở bảng chia sẻ của máy để Lưu vào Tệp/Ảnh hoặc gửi Zalo
  async function shareFiles(files, title) {
    if (!isPhone() || !navigator.canShare || !navigator.canShare({ files })) return false;
    try { await navigator.share({ files, title }); return true; }
    catch (e) {
      if (e && e.name === 'AbortError') return true; // thầy cô tự đóng bảng chia sẻ
      // quá lâu sau lần chạm (đang gói file) → máy chặn; hiện nút để chạm lại
      return new Promise(res => { const b = $('#shareNow'); b.textContent = '📤 Lưu / gửi ' + (files.length > 1 ? files.length + ' ảnh' : files[0].name); b.classList.add('show');
        b.onclick = async () => { b.classList.remove('show'); try { await navigator.share({ files, title }); } catch (er) { if (er.name !== 'AbortError') dlLink(files[0], files[0].name); } res(true); }; });
    }
  }
  async function download(blob, name) {
    if (await shareFiles([new File([blob], name, { type: blob.type || 'application/octet-stream' })], name)) return;
    dlLink(blob, name);
  }
  const cellP = it => it.state === 'ok' ? null : it.state === 'blank' ? '' : it.state === 'multi' ? '*' : '?';
  // lời nhắc cho học sinh: câu tô nhiều ô, tô sai dạng, bỏ trống, tô nhạt, tẩy chưa sạch (theo phiếu gốc, kể cả câu thầy cô đã sửa)
  function hsNote(rec, s) {
    const rd = rec.read || {}, G = { 'Tô nhiều ô': [], 'Tô sai dạng': [], 'Tẩy chưa sạch': [], 'Bỏ trống': [], 'Tô nhạt': [] };
    const one = (lab, o, x, hasK) => { o = o || {};
      if (o.state === 'multi') G['Tô nhiều ô'].push(lab); else if (o.state === 'invalid') G['Tô sai dạng'].push(lab); else if (o.state === 'doubt') G['Tẩy chưa sạch'].push(lab);
      else if (x.state === 'blank' && hasK) G['Bỏ trống'].push(lab);
      if (x.light || o.light && !o.ro || o.yeu) G['Tô nhạt'].push(lab); };
    s.i1.forEach((x, i) => { if (s.hasKey && i >= s.n1) return; one('câu ' + (i + 1), (rd.p1 || [])[i], x, x.key >= 0); });
    s.i2.forEach((q, i) => { if (s.hasKey && !q.has) return; q.items.forEach((x, j) => one('Đ/S ' + (i + 1) + 'abcd'[j], ((rd.p2 || [])[i] || [])[j], x, x.key >= 0)); });
    s.i3.forEach((x, i) => { if (s.hasKey && i >= s.n3) return; one('TLN ' + (i + 1), (rd.p3 || [])[i], x, x.key != null); });
    return Object.keys(G).filter(k => G[k].length).map(k => k + ': ' + G[k].join(', ')).join('. ');
  }
  // điểm tối đa phần trắc nghiệm của một nhóm bài; đề có tự luận khi < 10
  const tnMaxOf = sc => Math.max(0, ...sc.map(x => x.s.max));
  // bảng điểm một lớp (theo đợt đang tính): rows (dòng 1 là tiêu đề); kì thi chung thì thêm sheets (Cả khối + mỗi lớp)
  // opt.q = false: bỏ các cột từng câu (trang Tổng hợp); opt.tl = false: bỏ cột Điểm tự luận + Tổng (trang chi tiết từng lớp)
  function clsData(cls, opt) {
    opt = Object.assign({ q: true, tl: true }, opt);
    const list = R.filter(r => r.cls === cls);
    const sc = list.map(r => ({ r, s: score(r) }));
    const n1 = Math.max(0, ...sc.map(x => x.s.n1)), nq = Math.max(0, ...sc.map(x => x.s.nq)), n3 = Math.max(0, ...sc.map(x => x.s.n3));
    const multi = nq || n3, tnMax = tnMaxOf(sc), tl = opt.tl && tnMax > 0 && tnMax < 10 - 1e-9, tlMax = round2(10 - tnMax);
    const partH = multi ? [].concat(n1 ? ['P.I số câu đúng (/' + n1 + ')', 'Điểm P.I'] : [], Array.from({ length: nq }, (_, i) => 'Đ/S câu ' + (i + 1) + ' số ý đúng (/4)'), nq ? ['Điểm Đ/S'] : [], n3 ? ['TLN số câu đúng (/' + n3 + ')', 'Điểm TLN'] : [])
      : ['Số câu đúng (/' + n1 + ')'];
    const midH = ['Mã đề'].concat(partH, tl ? ['Điểm TN (/' + fmt(tnMax) + ')', 'Điểm tự luận (/' + fmt(tlMax) + ')', 'Tổng (/10)'] : ['Điểm'], ['Ghi chú', 'Nhắc học sinh', 'Ảnh', 'Sửa tay']);
    const qH = opt.q ? [].concat(Array.from({ length: n1 }, (_, i) => 'C' + (i + 1)), [].concat(...Array.from({ length: nq }, (_, i) => 'abcd'.split('').map(l => 'Đ/S ' + (i + 1) + l))), Array.from({ length: n3 }, (_, i) => 'TL' + (i + 1))) : [];
    const TONG = { f: 'IF([Điểm tự luận]{r}="","",ROUND([Điểm TN]{r}+[Điểm tự luận]{r},2))', v: '' };
    const line = x => {
      const s = x.s, parts = multi ? [].concat(n1 ? [s.r1, s.d1] : [], Array.from({ length: nq }, (_, i) => s.i2[i] && s.i2[i].has ? s.i2[i].right : ''), nq ? [s.d2] : [], n3 ? [s.r3, s.d3] : []) : [s.r1];
      const base = [pad3(s.e.ma ?? '')].concat(parts, [s.diem], tl ? [{ v: '', s: 'y' }, TONG] : [], [flags(x.r).filter(f => f[0] !== 'trong').map(f => f[1]).join('; '), hsNote(x.r, s), fileName(x.r) + '.jpg', edited(x.r) ? '✎ ' + (dsSua(x.r).map(f => f.lb + ': ' + f.a + ' → ' + f.b).join('; ') || 'có') : '']);
      if (!opt.q) return base;
      const col3 = (it, v) => it.key == null || it.key < 0 ? v : { v, s: it.correct ? 'g' : it.state === 'blank' ? 'o' : 'r' }; // đúng xanh · sai đỏ · bỏ trống cam
      const a1 = Array.from({ length: n1 }, (_, i) => { const it = s.i1[i]; if (!it) return ''; const c = cellP(it); return col3(it, c === null ? LET[it.pick] : c); });
      const a2 = [].concat(...Array.from({ length: nq }, (_, i) => [0, 1, 2, 3].map(j => { const it = s.i2[i] && s.i2[i].items[j]; if (!it) return ''; const c = cellP(it); return col3(it, c === null ? 'DS'[it.pick] : c); })));
      const a3 = Array.from({ length: n3 }, (_, i) => { const it = s.i3[i]; if (!it) return ''; return col3(it, it.state === 'ok' ? it.str : it.state === 'blank' ? '' : '?'); });
      return base.concat(a1, a2, a3);
    };
    const kGhi = midH.indexOf('Ghi chú');
    const none = why => { const a = Array(midH.length).fill(''); a[kGhi] = why; return a; };
    const byStt = {}; sc.forEach(x => { byStt[x.s.e.stt] = x; });
    const vang = S.vang && S.vang[cls] || [];
    const byName = (a, b) => a.ten.split(' ').pop().localeCompare(b.ten.split(' ').pop(), 'vi') || a.ten.localeCompare(b.ten, 'vi');
    if (isExam(cls)) { // kì thi chung: trang "Cả khối" + mỗi lớp một trang
      const hd = ['STT', 'SBD', 'Họ và tên', 'Lớp', 'Phòng'].concat(midH, qH);
      const rowOf = st => { const x = byStt[st.stt], a = [st.stt, st.sbd, st.ten, st.lop || '', st.phong || ''];
        return x ? a.concat(line(x)) : a.concat(none(vang.includes(st.stt) ? 'Vắng' : 'Chưa có bài')); };
      const all = students(cls), lops = [...new Set(all.map(x => x.lop).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
      const extra = sc.filter(x => !stuOf(cls, x.s.e.stt) || byStt[x.s.e.stt] !== x).map(x => { const st = stuOf(cls, x.s.e.stt);
        return st ? [st.stt, st.sbd, st.ten + ' (bài trùng)', st.lop || '', st.phong || ''].concat(line(x)) : [x.s.e.stt ?? '', x.r.read.sbd || '', x.r.read.sbd ? '(SBD không có trong danh sách)' : '(chưa đọc được SBD)', '', ''].concat(line(x)); });
      const sn = t => t.replace(/[\[\]:*?\/\\]/g, '-').slice(0, 31);
      const sheets = [{ name: 'Ca khoi', sc, rows: [hd, ...all.map(rowOf), ...extra], hd: 1, fc: 3 }].concat(lops.map(l => ({ name: sn('Lop ' + l), lop: l, sc: sc.filter(x => { const st = stuOf(cls, x.s.e.stt); return st && st.lop === l && byStt[x.s.e.stt] === x; }), rows: [hd, ...all.filter(x => x.lop === l).sort(byName).map(rowOf)], hd: 1, fc: 3 })));
      return { rows: sheets[0].rows, sheets, tl, tnMax };
    }
    const rows = [['STT', 'Họ và tên', 'Lớp'].concat(midH, qH)];
    students(cls).forEach(st => {
      const x = byStt[st.stt];
      rows.push([st.stt, st.ten, cls].concat(x ? line(x) : none(vang.includes(st.stt) ? 'Vắng' : 'Chưa có bài')));
    });
    sc.filter(x => !stuOf(cls, x.s.e.stt) || byStt[x.s.e.stt] !== x).forEach(x => { const st = stuOf(cls, x.s.e.stt); rows.push([x.s.e.stt ?? '', st ? st.ten + ' (bài trùng)' : '(không có trong danh sách)', cls].concat(line(x))); });
    return { rows, sc, tl, tnMax };
  }
  // ---- THỐNG KÊ THEO MỨC ĐIỂM (cuối trang từng lớp và trang tổng) ----
  // Mức điểm theo điểm tối đa: 10 → Giỏi/Khá/Trung bình/Yếu/Kém; 7 → 7 · 5 · 3,5 (thầy An chốt 30/12/2026); số khác → quy theo tỉ lệ của thang 7, làm tròn cho dễ đọc
  function mucDiem(max) {
    const f = fmt, half = round2(max / 2);
    if (Math.abs(max - 10) < 1e-9) return { dat: 5, dau: 10, b: [['Giỏi: từ 8 đến 10', 8, null], ['Khá: từ 6,5 đến dưới 8', 6.5, 8], ['Trung bình: từ 5 đến dưới 6,5', 5, 6.5], ['Yếu: từ 3,5 đến dưới 5', 3.5, 5], ['Kém: dưới 3,5', null, 3.5]] };
    let m = round2(max * 5 / 7); for (const st of [.5, .25, .05]) { const v = round2(Math.round(max * 5 / 7 / st) * st); if (v > half && v < max) { m = v; break; } }
    return { dat: half, b: [[f(max) + ' điểm', max, null], [`Từ ${f(m)} đến dưới ${f(max)}`, m, max], [`Từ ${f(half)} đến dưới ${f(m)}`, half, m], ['Dưới ' + f(half), null, half]] };
  }
  const tkO = (v, s, f, mw, arr) => ({ v, s, f, nw: 1, mw, arr }); // arr: công thức mảng
  // MAX/MIN/MEDIAN theo lớp: công thức mảng (Excel mọi bản, LibreOffice, Google Sheets đều tính được); chưa có điểm nào → để trống
  const tkMang = (fn, q) => { const d = `(${q.L}=${q.C})*ISNUMBER(${q.T})`; return `IF(SUMPRODUCT(${d})=0,"",${fn}(IF(${d},${q.T})))`; };
  // nguồn số liệu: T = cột điểm; L + C = chỉ lấy dòng có cột lớp L bằng C; vals = điểm tính sẵn (để máy không tính lại công thức vẫn thấy đúng số)
  const tkDem = (q, lo, hi) => ({ f: `COUNTIFS(${q.L ? q.L + ',' + q.C + ',' : ''}${q.T},">="&${lo ?? 0}${hi != null ? `,${q.T},"<"&${hi}` : ''})`, v: q.vals.filter(v => v >= (lo ?? 0) - 1e-9 && (hi == null || v < hi - 1e-9)).length });
  const tkTB = q => ({ f: `IFERROR(ROUND(${q.L ? `AVERAGEIFS(${q.T},${q.L},${q.C},${q.T},">=0")` : `AVERAGE(${q.T})`},2),"")`, v: q.vals.length ? round2(q.vals.reduce((a, b) => a + b, 0) / q.vals.length) : '' });
  const trungVi = a => { if (!a.length) return ''; const b = [...a].sort((x, y) => x - y), n = b.length; return round2(n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2); };
  const cotDiem = H => H.findIndex(h => h === 'Điểm' || h.startsWith('Điểm TN'));
  const tkNhac = rows => rows.slice(1).filter(r => r.some(v => typeof v === 'string' && /\(bài trùng\)$|^\((chưa đọc được SBD|SBD không có trong danh sách|không có trong danh sách)\)$/.test(v))).length;
  // câu sai nhiều nhất: các mã đảo câu nên tính riêng từng mã đề
  function cauSai(sc) {
    const m = new Map(), add = (ma, lab, it) => { const k = ma + '|' + lab, o = m.get(k) || m.set(k, { ma, lab, n: 0, sai: 0 }).get(k); o.n++; if (!it.correct) o.sai++; };
    sc.filter(x => x.s.hasKey).forEach(({ s }) => { const ma = s.e.ma;
      s.i1.slice(0, s.n1).forEach((it, i) => add(ma, 'câu ' + (i + 1), it)); s.i2.slice(0, s.nq).forEach((q, i) => q.items.forEach((it, j) => add(ma, 'Đ/S câu ' + (i + 1) + ' ý ' + 'abcd'[j], it))); s.i3.slice(0, s.n3).forEach((it, i) => add(ma, 'trả lời ngắn câu ' + (i + 1), it)); });
    return [...m.values()].filter(o => o.sai).sort((a, b) => b.sai - a.sai || b.sai / b.n - a.sai / a.n).slice(0, 3);
  }
  // cuối trang một lớp: bảng mức điểm trắc nghiệm, (có tự luận) bảng mức điểm cả bài, 3 câu sai nhiều nhất
  // tong = { L, T }: cột Lớp, cột Tổng ở trang Tong hop, dùng khi trang này không có cột Tổng riêng
  function themTK(sh, tnMax, tong) {
    const rows = sh.rows, n = rows.length, H = rows[0].map(String), iT = cotDiem(H), iG = H.indexOf('Ghi chú'), k = H.indexOf('Lớp'), iTo = H.findIndex(h => h.startsWith('Tổng'));
    if (!(tnMax > 0) || n < 2 || iT < 0) return sh;
    const rg = i => `$${colL(i)}$2:$${colL(i)}$${n}`, mg = sh.mg = [], hts = sh.hts = {}, cN = colL(k), G = rg(iG), ten = sh.lop ? ' – LỚP ' + sh.lop : '';
    const row = (lb, a, p, s) => { const e = rows.length + 1, B = s === 'H' ? ['H', 'H', 'H'] : s ? ['LB', 'NB', 'PB'] : ['L', 'N', 'P']; rows.push([tkO(lb, B[0]), ...Array(k - 1).fill(tkO('', B[0])), tkO(a.v, B[1], a.f, 9, a.arr), tkO(p.v, B[2], p.f, 9)]); mg.push(`A${e}:${colL(k - 1)}${e}`); return e; };
    const bang = (tit, q, max) => {
      const M = mucDiem(max), N = q.vals.length, tot = rows.length + 4 + M.b.length;
      rows.push([''], [tkO(tit, 't')]); hts[row('Mức điểm', { v: 'Số lượng' }, { v: 'Tỉ lệ' }, 'H')] = 30;
      const dong = (lb, d, s) => row(lb, d, { f: `IF($${cN}$${tot}=0,0,$${cN}${rows.length + 1}/$${cN}$${tot})`, v: N ? d.v / N : 0 }, s);
      M.b.forEach(([lb, lo, hi]) => dong(lb, tkDem(q, lo, hi)));
      dong('Tổng số HS có điểm', tkDem(q), 1); dong(`Đạt: từ ${fmt(M.dat)} trở lên`, tkDem(q, M.dat)); if (M.dau) dong('Trong đó được 10 điểm', tkDem(q, M.dau));
      const o = (lb, f, v) => { const e = row(lb, { f: `IFERROR(ROUND(${f},2),"")`, v, arr: !!q.L }, { v: '' }); mg.push(`${cN}${e}:${colL(k + 1)}${e}`); };
      { const e = row('Điểm trung bình', tkTB(q), { v: '' }, 1); mg.push(`${cN}${e}:${colL(k + 1)}${e}`); }
      o('Trung vị', q.L ? tkMang('MEDIAN', q) : `MEDIAN(${q.T})`, trungVi(q.vals));
      o('Cao nhất', q.L ? tkMang('MAX', q) : `IF(COUNT(${q.T}),MAX(${q.T}),"")`, N ? Math.max(...q.vals) : ''); o('Thấp nhất', q.L ? tkMang('MIN', q) : `IF(COUNT(${q.T}),MIN(${q.T}),"")`, N ? Math.min(...q.vals) : '');
      return row;
    };
    const vals = rows.slice(1).map(r => r[iT]).filter(v => typeof v === 'number'), vang = rows.filter(r => r[iG] === 'Vắng').length, chua = rows.filter(r => r[iG] === 'Chưa có bài').length, dup = tkNhac(rows);
    const all = Math.abs(tnMax - 10) < 1e-9;
    bang(`THỐNG KÊ ĐIỂM${all ? '' : ' TRẮC NGHIỆM'} (tối đa ${fmt(tnMax)} điểm)${ten}`, { T: rg(iT), vals }, tnMax);
    const o2 = (lb, w, v) => { const e = row(lb, { f: `COUNTIF(${G},"${w}")`, v }, { v: '' }); mg.push(`${cN}${e}:${colL(k + 1)}${e}`); }; o2('Số em vắng', 'Vắng', vang); o2('Số em chưa có bài', 'Chưa có bài', chua);
    if (dup) rows.push([tkO(`⚠ Có ${dup} bài trùng hoặc chưa rõ học sinh đang tính trong bảng này – xử lý xong ở app rồi xuất lại`, 'w')]);
    const S3 = cauSai(sh.sc || []); if (S3.length) { rows.push([''], [tkO('CÂU SAI NHIỀU NHẤT' + ten + ' (theo từng mã đề)', 't')]); S3.forEach((c, i) => rows.push([tkO(`${i + 1}. Mã ${pad3(c.ma)}, ${c.lab}: ${c.sai}/${c.n} em sai`)])); }
    const q2 = iTo >= 0 ? { T: rg(iTo), vals: [] } : tong && { T: tong.T, L: tong.all ? null : tong.L, C: `"${String(sh.lop).replace(/"/g, '""')}"`, vals: [] };
    if (q2) bang(`THỐNG KÊ TỔNG ĐIỂM CẢ BÀI (tối đa 10 điểm)${ten} – tự tính khi nhập điểm tự luận${tong ? ' ở trang Tong hop' : ''}`, q2, 10);
    return sh;
  }
  // cuối trang tổng: bảng so các lớp (mỗi lớp 1 dòng + dòng Chung); lớp trung bình cao nhất tô xanh, thấp nhất tô cam
  function themSoLop(sh, tnMax) {
    const rows = sh.rows, n = rows.length, H = rows[0].map(String), iT = cotDiem(H), k = H.indexOf('Lớp'), iTo = H.findIndex(h => h.startsWith('Tổng'));
    if (!(tnMax > 0) || n < 2 || iT < 0) return sh;
    const body = rows.slice(1), rg = i => `$${colL(i)}$2:$${colL(i)}$${n}`, L = rg(k), lops = [...new Set(body.map(r => r[k]).filter(Boolean))].sort(cmpVi), mg = sh.mg = [], hts = sh.hts = {}, cf = sh.cf = [], dup = tkNhac(rows);
    const bang = (tit, i, max) => {
      const M = mucDiem(max), hd = ['Số bài', 'Trung bình', `Đạt (từ ${fmt(M.dat)})`].concat(M.b.map(b => b[0]), M.dau ? ['Được 10 điểm'] : []);
      rows.push([''], [tkO(tit, 't')], [tkO('Lớp', 'H'), ...Array(k - 1).fill(tkO('', 'H')), ...hd.map((h, j) => tkO(h, 'H', null, j < 2 ? 8 : 12))]); const h = rows.length; hts[h] = 48; mg.push(`A${h}:${colL(k - 1)}${h}`);
      const dong = (lb, q, bold) => { const e = rows.length + 1, cN = '$' + colL(k) + e, N = q.vals.length, sN = bold ? 'NB' : 'N';
        const tl = d => tkO(d.v ? `${d.v} (${fmt(Math.round(d.v / N * 1000) / 10)}%)` : 0, sN, `IF(${d.f}=0,0,${d.f}&" ("&ROUND(${d.f}/${cN}*100,1)&"%)")`), t = tkTB(q), c = tkDem(q);
        rows.push([tkO(lb, bold ? 'LB' : 'L'), ...Array(k - 1).fill(tkO('', bold ? 'LB' : 'L')), tkO(c.v, sN, c.f), tkO(t.v, sN, t.f), tl(tkDem(q, M.dat)), ...M.b.map(b => tl(tkDem(q, b[1], b[2]))), ...(M.dau ? [tl(tkDem(q, M.dau))] : [])]); mg.push(`A${e}:${colL(k - 1)}${e}`); };
      const vals = l => body.filter(r => l == null || r[k] === l).map(r => r[i]).filter(v => typeof v === 'number');
      lops.forEach(l => dong(l, { T: rg(i), L, C: '$A' + (rows.length + 1), vals: vals(l) })); const e = rows.length; dong(lops.length > 1 ? 'Chung các lớp' : 'Cả đợt', { T: rg(i), vals: vals() }, 1);
      if (lops.length > 1) { const c = colL(k + 1), g = `$${c}$${h + 1}:$${c}$${e}`, d = w => `AND(MAX(${g})<>MIN(${g}),$${c}${h + 1}=${w}(${g}))`; cf.push({ ref: `A${h + 1}:${colL(k + hd.length - 1)}${e}`, hi: d('MAX'), lo: d('MIN') }); }
    };
    const chu = lops.length > 1 ? ' – xanh: lớp trung bình cao nhất, cam: thấp nhất' : '';
    bang(`THỐNG KÊ ĐIỂM${Math.abs(tnMax - 10) < 1e-9 ? '' : ' TRẮC NGHIỆM'} THEO LỚP (tối đa ${fmt(tnMax)} điểm)${chu}`, iT, tnMax);
    if (dup) rows.push([tkO(`⚠ Có ${dup} bài trùng hoặc chưa rõ học sinh đang tính trong bảng này – xử lý xong ở app rồi xuất lại`, 'w')]);
    if (iTo >= 0) bang('THỐNG KÊ TỔNG ĐIỂM CẢ BÀI THEO LỚP (tối đa 10 điểm) – tự tính khi nhập điểm tự luận vào cột vàng', iTo, 10);
    return sh;
  }
  // trang Nhật ký sửa: mỗi chỗ sửa tay một dòng (lớp nào không sửa gì thì không có trang này)
  function suaSheet(lops) {
    const rows = [['Lớp', 'STT', 'SBD', 'Họ và tên', 'Chỗ sửa', 'App đọc', 'Đã sửa thành', 'Giờ sửa', 'Máy sửa']];
    R.filter(r => lops.includes(r.cls)).map(r => ({ r, stt: eff(r).stt })).sort((a, b) => cmpVi(a.r.cls, b.r.cls) || (a.stt ?? 1e9) - (b.stt ?? 1e9)).forEach(({ r, stt }) => {
      const st = stt != null ? stuOf(r.cls, stt) : null;
      dsSua(r).forEach(f => rows.push([st && st.lop || r.cls, stt ?? '', st && st.sbd || r.read.sbd || '', st ? st.ten : '(chưa rõ)', f.lb, f.a, f.b, gioSua(f.t) || 'không có (sửa từ bản cũ)', f.m || '']));
    });
    return rows.length > 1 ? [{ name: 'Nhat ky sua', rows, hd: 1, fc: 4 }] : [];
  }
  const fnSafe = s => String(s).replace(/[^\p{L}\d]+/gu, '_');
  // trang Đáp án: đáp án từng mã + cách tính điểm của đợt
  function keySheet(tnMax) {
    const keys = keysOf(S.tpl), ms = Object.keys(keys).sort((a, b) => a - b), P = ptsOf(S.tpl);
    const n1 = Math.max(0, ...ms.map(m => (keys[m].p1 || '').length)), nq = Math.max(0, ...ms.map(m => Math.floor((keys[m].p2 || '').length / 4))), n3 = Math.max(0, ...ms.map(m => (keys[m].p3 || []).length));
    const rows = [['Mã đề'].concat(Array.from({ length: n1 }, (_, i) => 'C' + (i + 1)), Array.from({ length: nq }, (_, i) => 'Đ/S ' + (i + 1)), Array.from({ length: n3 }, (_, i) => 'TL' + (i + 1)))];
    ms.forEach(m => { const K = keys[m]; rows.push([pad3(m)].concat(Array.from({ length: n1 }, (_, i) => (K.p1 || '')[i] || ''), Array.from({ length: nq }, (_, i) => showP2((K.p2 || '').slice(i * 4, i * 4 + 4))), Array.from({ length: n3 }, (_, i) => (K.p3 || [])[i] != null ? String(K.p3[i]) : ''))); });
    rows.push([''], ['Cách tính điểm']);
    if (n1) rows.push(['Phần I: mỗi câu đúng ' + fmt(P.d1) + ' điểm']);
    if (nq) rows.push(['Phần II (Đ/S, D = Đúng, S = Sai): mỗi câu tối đa ' + fmt(P.d2) + ' điểm; ' + (P.d2mode === 'deu' ? 'mỗi ý đúng ' + fmt(P.d2 / 4) + ' điểm' : 'đúng 1/2/3/4 ý được ' + [1, 2, 3, 4].map(k => fmt(BO[k] * P.d2)).join('/') + ' điểm (theo Bộ)')]);
    if (n3) rows.push(['Phần III (trả lời ngắn): mỗi câu đúng ' + fmt(P.d3) + ' điểm, chấm theo ô tô trên phiếu']);
    if (tnMax) rows.push(['Điểm trắc nghiệm tối đa: ' + fmt(tnMax) + (tnMax < 10 - 1e-9 ? '; tự luận ' + fmt(10 - tnMax) + ' điểm – thầy cô điền vào cột vàng "Điểm tự luận" ở trang Tong hop, cột Tổng tự cộng, trang từng lớp tự hiện theo' : '')]);
    rows.push(['Màu ở trang từng lớp: xanh = đúng, đỏ = sai hoặc tô nhiều ô (*), cam = bỏ trống; ? = tô chưa rõ']);
    return { name: 'Dap an', rows, hd: 1, fc: 1 };
  }
  // Phân tích câu cả đợt: mỗi mã đề, mỗi câu – % đúng chung và từng lớp
  function qRows() {
    const keys = keysOf(S.tpl), lops = [...new Set(R.map(r => r.cls))].sort(cmpVi), P = ptsOf(S.tpl);
    const out = [['Mã đề', 'Câu', 'Đáp án', 'Số bài', '% đúng (Đ/S: % điểm)'].concat(lops.map(c => '% ' + c))];
    Object.keys(keys).sort((a, b) => a - b).forEach(m => {
      const L = R.filter(r => r.tpl === S.tpl).map(r => ({ r, s: score(r) })).filter(x => x.s.hasKey && x.s.e.ma === +m); if (!L.length) return;
      const K = keys[m], line = (lab, key, f) => { const pc = g => g.length ? Math.round(g.reduce((a, x) => a + f(x), 0) / g.length * 100) : ''; out.push([pad3(m), lab, key, L.length, pc(L)].concat(lops.map(c => pc(L.filter(x => x.r.cls === c))))); };
      for (let i = 0; i < (K.p1 || '').length; i++) line('Câu ' + (i + 1), K.p1[i], x => x.s.i1[i] && x.s.i1[i].correct ? 1 : 0);
      for (let i = 0; i < Math.floor((K.p2 || '').length / 4); i++) line('Đ/S câu ' + (i + 1), showP2(K.p2.slice(i * 4, i * 4 + 4)), x => { const q = x.s.i2[i]; return q ? (P.d2mode === 'deu' ? q.right / 4 : BO[q.right]) : 0; });
      for (let i = 0; i < (K.p3 || []).length; i++) line('TL ngắn câu ' + (i + 1), K.p3[i], x => x.s.i3[i] && x.s.i3[i].correct ? 1 : 0);
    });
    return out;
  }
  // trang Thống kê: mỗi lớp (theo cột Lớp của trang Tong hop) – công thức Excel, sửa điểm tự luận thì tự tính lại
  // Ngưỡng điểm viết ">="&3.5 chứ không ">=3.5": Excel tiếng Việt dùng dấu phẩy thập phân, không hiểu "3.5" trong chuỗi nên đếm ra 0
  // nm = tên trang chứa danh sách (trang tổng). Bảng so lớp → tỉ lệ mức điểm → đồ thị → bảng phổ điểm → danh sách vắng / chưa có bài
  function statSheet(tong, tnMax, tl, nm) {
    const H = tong[0].map(String), n = tong.length, iL = H.indexOf('Lớp'), iT = cotDiem(H), iG = H.indexOf('Ghi chú'), iTo = H.findIndex(h => h.startsWith('Tổng')), iN = H.indexOf('Họ và tên');
    const rg = i => `'${nm}'!$${colL(i)}$2:$${colL(i)}$${Math.max(2, n)}`, L = rg(iL), T = rg(iT), G = rg(iG), TO = tl && iTo >= 0 ? rg(iTo) : null;
    const body = tong.slice(1), num = v => typeof v === 'number', lops = [...new Set(body.map(r => r[iL]).filter(Boolean))].sort(cmpVi), M = mucDiem(tnMax > 0 ? tnMax : 10), nb = M.b.length;
    const vals = l => body.filter(r => l == null || r[iL] === l).map(r => r[iT]).filter(num), dG = (l, w) => body.filter(r => (l == null || r[iL] === l) && r[iG] === w).length, many = lops.length > 1;
    const sh = { name: 'Thong ke', rows: [], mg: [], hts: {}, cf: [], charts: [], ht0: 16 }, rows = sh.rows, h = (v, mw) => tkO(v, 'H', null, mw || 11), head = a => { rows.push(a); sh.hts[rows.length] = 48; };
    const ref = (c, a, b) => `'Thong ke'!$${c}$${a}` + (b ? `:$${c}$${b}` : '');
    // 1. so các lớp
    rows.push([tkO(`SO SÁNH CÁC LỚP – điểm${tnMax > 0 && Math.abs(tnMax - 10) > 1e-9 ? ' trắc nghiệm' : ''} tối đa ${fmt(tnMax)}${many ? ' (xanh: lớp trung bình cao nhất, cam: thấp nhất)' : ''}`, 't')]);
    head([h('Lớp', 18), h('Số HS'), h('Số bài'), h('Vắng'), h('Chưa có bài'), h('Trung bình'), h('Cao nhất'), h('Thấp nhất'), ...M.b.map(b => h(b[0], 13)), h(`Đạt: từ ${fmt(M.dat)}`, 13), h('Tỉ lệ đạt'), ...(TO ? [h('Đã nhập tự luận'), h('Tổng cả bài trung bình')] : [])]);
    const r1 = rows.length + 1, cB = 8;
    const dong = l => { const e = rows.length + 1, all = l == null, v = vals(l), S = all && many ? 'NB' : 'N', q = { T, L: all ? null : L, C: '$A' + e, vals: v }, k = all ? '' : `${L},$A${e},`;
      const mm = f => tkO(v.length ? Math[f](...v) : '', S, all ? `IF(COUNT(${T}),${f.toUpperCase()}(${T}),"")` : tkMang(f.toUpperCase(), q), 0, !all), c = d => tkO(d.v, S, d.f), dat = tkDem(q, M.dat);
      rows.push([tkO(all ? (many ? 'Chung các lớp' : 'Cả đợt') : l, all && many ? 'LB' : 'L'), tkO(body.filter(r => all || r[iL] === l).length, S, all ? `COUNTA(${rg(iN)})` : `COUNTIF(${L},$A${e})`), c(tkDem(q)), tkO(dG(l, 'Vắng'), S, `COUNTIFS(${k}${G},"Vắng")`), tkO(dG(l, 'Chưa có bài'), S, `COUNTIFS(${k}${G},"Chưa có bài")`),
        c(tkTB(q)), mm('max'), mm('min'), ...M.b.map(b => c(tkDem(q, b[1], b[2]))), c(dat), tkO(v.length ? dat.v / v.length : 0, all && many ? 'PB' : 'P', `IF($C${e}=0,0,$${colL(cB + nb)}${e}/$C${e})`),
        ...(TO ? [tkO(0, S, `COUNTIFS(${k}${TO},">=0")`), tkO('', S, all ? `IFERROR(ROUND(AVERAGE(${TO}),2),"")` : `IFERROR(ROUND(AVERAGEIFS(${TO},${L},$A${e},${TO},">=0"),2),"")`)] : [])]); };
    lops.forEach(l => dong(l)); const r1e = Math.max(r1, rows.length); dong(null);
    if (many) { const g = `$F$${r1}:$F$${r1e}`, d = w => `AND(MAX(${g})<>MIN(${g}),$F${r1}=${w}(${g}))`; sh.cf.push({ ref: `A${r1}:${colL(rows[1].length - 1)}${r1e}`, hi: d('MAX'), lo: d('MIN') }); }
    const dup = tkNhac(tong); if (dup) rows.push([tkO(`⚠ Có ${dup} bài trùng hoặc chưa rõ học sinh đang tính trong bảng này – xử lý xong ở app rồi xuất lại`, 'w')]);
    // 2. tỉ lệ các mức điểm (số liệu của đồ thị mức điểm)
    const ds = lops.length ? [...lops, ...(many ? [null] : [])] : [null], ten = l => l ?? (many ? 'Chung các lớp' : 'Cả đợt');
    rows.push([''], [tkO('TỈ LỆ CÁC MỨC ĐIỂM', 't')]); head([h('Lớp', 18), ...M.b.map(b => h(b[0]))]); const r2 = rows.length + 1;
    ds.forEach((l, i) => { const v = vals(l), a = r1 + i, B = l == null && many; rows.push([tkO(ten(l), B ? 'LB' : 'L'), ...M.b.map((b, j) => tkO(v.length ? tkDem({ vals: v }, b[1], b[2]).v / v.length : 0, B ? 'PB' : 'P', `IF($C${a}=0,0,${colL(cB + j)}${a}/$C${a})`))]); });
    const r2e = rows.length, tyLe = (l, lo, hi) => { const v = vals(l); return v.length ? tkDem({ vals: v }, lo, hi).v / v.length : 0; };
    // 3. chỗ đặt đồ thị: 1 đồ thị mức điểm + mỗi 3 lớp 1 đồ thị phổ điểm (nhiều lớp chung một hình thì không đọc được)
    rows.push([''], [tkO('ĐỒ THỊ', 't')]); const r3 = rows.length, nhom = []; for (let i = 0; i < Math.max(1, lops.length); i += 3) nhom.push(lops.length ? lops.slice(i, i + 3) : [null]);
    const h1 = Math.max(340, 130 + ds.length * 36), hR = 340, rong = 640, cao = [Math.max(h1, hR)]; for (let i = 1; i < nhom.length; i += 2) cao.push(hR);
    const tongCao = cao.reduce((a, b) => a + b + 16, 0); for (let i = Math.ceil(tongCao / 20) + 1; i > 0; i--) rows.push(['']);
    // 4. phổ điểm từng lớp (%): mốc 0,5 điểm (thang trên 8: mốc 1 điểm)
    const st = tnMax > 8 ? 1 : .5, K = Math.max(1, Math.ceil(tnMax / st - 1e-9)), lab = b => `${fmt(b * st)} – ${b === K - 1 ? '' : '<'}${fmt(Math.min(tnMax, (b + 1) * st))}`, hiB = b => b === K - 1 ? null : round2((b + 1) * st);
    rows.push([tkO('PHỔ ĐIỂM THEO LỚP (% số bài của lớp)', 't')]); head([h('Khoảng điểm', 18), ...ds.map(l => h(ten(l)))]); const r4 = rows.length + 1;
    for (let b = 0; b < K; b++) rows.push([tkO(lab(b), 'L'), ...ds.map((l, i) => { const a = r1 + i, q = { T, L: l == null ? null : L, C: '$A$' + a, vals: vals(l) }, d = tkDem(q, round2(b * st), hiB(b)); return tkO(q.vals.length ? d.v / q.vals.length : 0, 'P', `IF($C$${a}=0,0,${d.f}/$C$${a})`); })]);
    const r4e = rows.length;
    // đồ thị: xanh = từ mốc đạt trở lên (càng đậm càng cao), cam = dưới mốc đạt
    const nd = M.b.filter(b => b[1] != null && b[1] >= M.dat).length, mau = M.b.map((b, i) => i < nd ? ['1757AC', '338CED', '9DC8F7'][i] : nb - nd === 1 ? 'F47230' : ['F9B48F', 'D9541A'][i - nd]);
    if (tnMax > 0) {
      sh.charts.push({ kind: 'muc', y: r3, x: 0, w: rong, h: cao[0], title: `Tỉ lệ các mức điểm từng lớp (tối đa ${fmt(tnMax)} điểm)`, cat: { f: ref('A', r2, r2e), v: ds.map(ten) },
        ser: M.b.map((b, j) => ({ nf: ref(colL(j + 1), r2 - 1), n: b[0], f: ref(colL(j + 1), r2, r2e), v: ds.map(l => tyLe(l, b[1], b[2])), c: mau[j], ink: ['9DC8F7', 'F9B48F', 'F47230'].includes(mau[j]) ? '191919' : 'FFFFFF' })) });
      const CL = ['257DE0', 'F47230', '00B894'], sr = (l, c, line) => { const i = ds.indexOf(l), C = colL(i + 1); return { nf: ref(C, r4 - 1), n: ten(l), f: ref(C, r4, r4e), v: Array.from({ length: K }, (_, b) => tyLe(l, round2(b * st), hiB(b))), c, line }; };
      let y = 0; nhom.forEach((g, i) => { const hang = i === 0 ? 0 : Math.floor((i + 1) / 2); y = cao.slice(0, hang).reduce((a, b) => a + b + 16, 0);
        sh.charts.push({ kind: 'pho', y: r3 + Math.round(y / 20), x: i === 0 ? rong + 16 : i % 2 ? 0 : rong + 16, w: rong, h: hR, title: 'Phổ điểm ' + (g[0] == null ? 'cả đợt' : (g.length > 1 ? 'các lớp ' : 'lớp ') + g.join(', ')) + ' (% số bài)', cat: { f: ref('A', r4, r4e), v: Array.from({ length: K }, (_, b) => lab(b)) },
          ser: g.map((l, k) => sr(l, CL[k])).concat(many ? [sr(null, '666666', 1)] : []) }); });
    }
    // 5. phổ điểm chung: 10 khoảng và từng mức 0,25
    { const ts = vals(), cnt = (lo, hi, last) => { const d = tkDem({ T, vals: ts }, round2(lo), last ? null : round2(hi)); return tkO(d.v, 'N', d.f); };
      rows.push([''], [tkO('Phổ điểm 10 khoảng', 'H'), tkO('Số bài', 'H')]);
      for (let b = 0; b < 10; b++) rows.push([tkO(fmt(b * tnMax / 10) + (b === 9 ? ' đến ' + fmt(tnMax) : ' đến dưới ' + fmt((b + 1) * tnMax / 10)), 'L'), cnt(b * tnMax / 10, (b + 1) * tnMax / 10, b === 9)]);
      rows.push([''], [tkO('Phổ điểm từng mức 0,25 (chia như Bộ)', 'H'), tkO('Số bài', 'H')]);
      for (let b = 0; b < nMuc(tnMax); b++) { const [x, y] = muc25(b, tnMax); rows.push([tkO(tenMuc(b, tnMax), 'L'), tkO(ts.filter(v => (b ? v > x + 1e-9 : 1) && v <= y + 1e-9).length, 'N', `COUNTIFS(${T},"${b ? '>' : '>='}"&${x},${T},"<="&${y})`)]); } }
    // học sinh chưa có bài / vắng (để nhắc thi bù)
    const ex = H.includes('SBD'), who = r => [r[iL], r[0]].concat(ex ? [r[H.indexOf('SBD')]] : [], [r[iN]], ex ? [r[H.indexOf('Phòng')]] : []);
    const cb = body.filter(r => r[iG] === 'Chưa có bài'), vg = body.filter(r => r[iG] === 'Vắng'), wh = ['Lớp', 'STT'].concat(ex ? ['SBD'] : [], ['Họ và tên'], ex ? ['Phòng'] : []);
    if (cb.length) rows.push([''], [tkO('Học sinh chưa có bài (' + cb.length + ')', 't')], wh, ...cb.map(who));
    if (vg.length) rows.push([''], [tkO('Học sinh vắng (' + vg.length + ')', 't')], wh, ...vg.map(who));
    return sh;
  }
  // trang Cần xem lại: bài còn cảnh báo, kèm tên ảnh và cột "Đã xem" để thầy cô đánh dấu
  function reviewSheet() {
    const rows = [['Lớp', 'STT', 'SBD', 'Họ và tên', 'Mã đề', 'Điểm', 'Vấn đề', 'Ảnh', 'Đã xem']];
    R.map(r => ({ r, s: score(r), f: flags(r) })).filter(x => x.f.length).sort((a, b) => cmpVi(a.r.cls, b.r.cls) || (a.s.e.stt ?? 1e9) - (b.s.e.stt ?? 1e9)).forEach(x => {
      const st = x.s.e.stt != null ? stuOf(x.r.cls, x.s.e.stt) : null;
      rows.push([st && st.lop || x.r.cls, x.s.e.stt ?? '', st && st.sbd || x.r.read.sbd || '', st ? st.ten : '(chưa rõ)', x.s.e.ma != null ? pad3(x.s.e.ma) : '', x.s.diem, x.f.map(f => f[1]).join('; '), fileName(x.r) + '.jpg', { v: '', s: 'y' }]);
    });
    if (rows.length === 1) rows.push(['', '', '', 'Không còn bài nào cần xem lại']);
    return { name: 'Can xem lai', rows, hd: 1, fc: 4 };
  }
  // trang từng lớp của Excel cả đợt: đề có tự luận thì thêm cột Điểm tự luận + Tổng, tự lấy từ trang Tong hop theo SBD (hoặc Lớp + STT).
  // Chỉ nhập ở một nơi để hai trang không lệch nhau; dò theo SBD nên sắp xếp lại trang Tong hop vẫn đúng.
  function themTuLuan(sh, HT, vung) {
    const H = sh.rows[0].map(String), iT = H.indexOf('Điểm'), iG = H.indexOf('Ghi chú'), tim = t => HT.findIndex(h => h.startsWith(t)), iTL = tim('Điểm tự luận');
    if (iT < 0 || iTL < 0) return sh;
    const khoa = (H.includes('SBD') && HT.includes('SBD') ? ['SBD'] : ['Lớp', 'STT']).map(k => `${vung(HT.indexOf(k))},$${colL(H.indexOf(k))}{r}`).join(',');
    sh.rows = sh.rows.map((r, i) => { const a = r.slice(), co = i && typeof r[iT] === 'number'; if (!i) a[iT] = HT[tim('Điểm TN')];
      a.splice(iT + 1, 0, i ? co ? { f: `IFERROR(AVERAGEIFS(${vung(iTL)},${khoa}),"")`, v: '' } : '' : HT[iTL], i ? co ? { f: 'IF([Điểm tự luận]{r}="","",ROUND([Điểm TN]{r}+[Điểm tự luận]{r},2))', v: '' } : '' : HT[tim('Tổng')]); return a; });
    return sh;
  }
  // Excel cả đợt: Tổng hợp (điểm từng phần, tự luận, tổng) + Thống kê + Cần xem lại + mỗi lớp 1 trang (từng câu, tô màu) + Đáp án + Phân tích câu
  async function dotSach(d) {
    const sheets = withDot(d, () => {
      if (!R.length) return null;
      const lops = [...new Set(lopsOf(d).filter(c => S.classes[c] && R.some(r => r.cls === c)).concat(R.map(r => r.cls)))].sort(cmpVi);
      const tops = lops.map(c => clsData(c, { q: false })), tnMax = Math.max(0, ...tops.map(t => t.tnMax)), tl = tops.some(t => t.tl);
      const tong = [tops[0].rows[0]].concat(...tops.map(t => t.rows.slice(1))), ex = tops.some(t => t.sheets);
      const sn = s => s.replace(/[\[\]:*?\/\\]/g, '-').slice(0, 31), used = new Set(['Tong hop', 'Thong ke', 'Can xem lai', 'Nhat ky sua', 'Dap an', 'Phan tich cau', 'Phan tich', 'So sanh lop', 'So lieu']);
      const uniq = nm => { let n = sn(nm), k = 2; while (used.has(n)) n = sn(nm).slice(0, 28) + ' ' + k++; used.add(n); return n; };
      const det = [].concat(...lops.map(c => { const x = clsData(c, { tl: false }); return x.sheets ? x.sheets.map((s, i) => Object.assign({}, s, { name: uniq(i ? s.name : 'Chi tiet ' + c) })) : [{ name: uniq('Lop ' + c), lop: c, sc: x.sc, rows: x.rows, hd: 1, fc: 2 }]; }));
      // thống kê: thêm sau khi trang Thong ke đã lấy vùng dữ liệu (chỉ gồm các dòng học sinh)
      const st = statSheet(tong, tnMax, tl, 'Tong hop'), HT = tong[0].map(String), iTo = HT.findIndex(h => h.startsWith('Tổng')), rT = i => `'Tong hop'!$${colL(i)}$2:$${colL(i)}$${tong.length}`, TG = iTo >= 0 ? { L: rT(HT.indexOf('Lớp')), T: rT(iTo) } : null;
      if (TG) det.forEach(s => themTuLuan(s, HT, rT));
      det.forEach(s => themTK(s, tnMax, s.lop ? TG : TG && lops.length === 1 ? Object.assign({ all: 1 }, TG) : null)); const tg = themSoLop({ name: 'Tong hop', rows: tong, hd: 1, fc: ex ? 3 : 2 }, tnMax);
      // phân tích trình bày như trên app: trang chung ở đầu, trang "PT …" ngay sau trang điểm của lớp đó, từng mã đề ở cuối
      const bai = R.filter(r => r.tpl === S.tpl).map(r => ({ r, s: score(r) })).filter(x => x.s.hasKey), pt = bai.length ? trangPhanTich(phanTich(bai)) : { dau: [], lop: new Map(), ma: [], so: [] };
      return [tg, st, ...pt.dau, reviewSheet()].concat(suaSheet(lops), det.flatMap(s => s.lop && pt.lop.has(s.lop) ? [s, pt.lop.get(s.lop)] : [s]), [keySheet(tnMax), { name: 'Phan tich cau', rows: qRows(), hd: 1, fc: 2 }], pt.ma, pt.so);
    });
    return sheets && { blob: await xlsxNen(sheets), name: `Diem_${fnSafe(d.nam)}_${fnSafe(d.ten)}.xlsx` };
  }
  // Mỗi lớp 1 file Excel riêng để gửi giáo viên từng lớp (không có điểm lớp khác): điểm + thống kê, phân tích riêng lớp đó, đáp án.
  // Kì thi chung chia theo lớp thật của học sinh.
  async function lopBooks(d) {
    const L = withDot(d, () => {
      const out = [], cs = [...new Set(R.map(r => r.cls))].sort(cmpVi);
      cs.forEach(c => { const x = clsData(c); (x.sheets ? x.sheets.slice(1) : [{ name: ('Lop ' + c).replace(/[\[\]:*?\/\\]/g, '-').slice(0, 31), lop: c, sc: x.sc, rows: x.rows, hd: 1, fc: 2 }]).forEach(s => { if (s.sc.length) out.push({ c, s, ten: s.lop, tnMax: x.tnMax }); }); });
      const trong = new Set(out.flatMap(o => o.s.sc.map(x => x.r.id))); return { ds: out, sot: R.filter(r => !trong.has(r.id)).length };
    });
    const nhieu = new Set(L.ds.map(o => o.ten)).size < L.ds.length, ten = o => nhieu && o.c !== o.ten ? o.c + ' ' + o.ten : o.ten, files = [], da = new Set();
    if (L.ds.length < 2 && !L.sot) return { files, sot: 0 }; // đợt chỉ có một lớp: file cả đợt đã là file của lớp đó
    for (const o of L.ds) {
      const sheets = withDot(d, () => { const bai = o.s.sc.filter(x => x.r.tpl === S.tpl && x.s.hasKey), pt = bai.length ? trangPhanTich(phanTich(bai)) : { dau: [], ma: [], so: [] };
        const tk = statSheet(o.s.rows, o.tnMax, o.s.rows[0].some(h => String(h).startsWith('Tổng')), o.s.name), nk = suaSheet([o.c]).map(s => Object.assign(s, { rows: s.rows.filter((r, i) => !i || r[0] === o.ten) })).filter(s => s.rows.length > 1);
        return [themTK(Object.assign({}, o.s, { rows: o.s.rows.slice() }), o.tnMax), tk, ...pt.dau, ...nk, keySheet(o.tnMax), ...pt.ma, ...pt.so]; });
      let n = `Diem_${fnSafe(ten(o))}_${fnSafe(d.ten)}`, k = 2; while (da.has(n.toLowerCase())) n = `Diem_${fnSafe(ten(o))}_${k++}_${fnSafe(d.ten)}`; da.add(n.toLowerCase());
      files.push({ name: n + '.xlsx', blob: await xlsxNen(sheets) });
    }
    return { files, sot: L.sot };
  }
  // Nút Excel: bấm một lần được cả file chung của đợt lẫn mỗi lớp 1 file (thư mục Tung lop), gói trong 1 file .zip. Đợt một lớp thì tải thẳng 1 file Excel.
  async function dotBook(d) {
    toast('Đang làm file Excel…'); await new Promise(r => setTimeout(r, 30));
    const ca = await dotSach(d); if (!ca) return toast('Đợt này chưa có bài nào', 1);
    const { files, sot } = await lopBooks(d); const zs = []; for (const f of [ca, ...files.map(f => ({ name: 'Tung lop/' + f.name, blob: f.blob }))]) zs.push({ name: f.name, data: new Uint8Array(await f.blob.arrayBuffer()) });
    files.length ? download(zip(zs), ca.name.replace(/xlsx$/, 'zip')) : download(ca.blob, ca.name);
    if (sot) toast(`Còn ${sot} bài trùng hoặc chưa rõ học sinh: chỉ có trong file cả đợt, không có trong file lớp nào. Nên xử lý ở Rà soát lỗi rồi tải lại.`, 1);
  }
  // Ảnh bài đã chấm: cả đợt (mỗi lớp 1 thư mục trong file .zip) hoặc 1 lớp
  async function dotImgs(d, onlyCls) {
    const recs = (d.R || []).filter(r => !onlyCls || r.cls === onlyCls); if (!recs.length) return toast('Chưa có bài nào', 1);
    let rieng = false; // điện thoại, 1 lớp: hỏi gửi 1 file .zip (Zalo, máy tính) hay lưu từng ảnh vào thư viện Ảnh
    if (onlyCls && isPhone()) { const c = await ask(`<h3>Ảnh bài đã chấm lớp ${esc(onlyCls)} (${recs.length} bài)</h3><p class="help">Gửi qua Zalo hoặc sang máy tính thì chọn <b>1 file .zip</b> (gọn, giữ đủ ảnh). Muốn xem ngay trong thư viện Ảnh của điện thoại thì lưu từng ảnh.</p>`, ['📦 Gửi 1 file .zip (Zalo, máy tính)', '🖼 Lưu từng ảnh vào thư viện Ảnh', 'Huỷ']); if (c < 0 || c === 2) return; rieng = c === 1; }
    toast('Đang gói ảnh…'); const files = [], cv = document.createElement('canvas'), dir = c => String(c).replace(/[\\/:*?"<>|]+/g, '-');
    // thư mục: mỗi lớp trong app 1 thư mục; danh sách kì thi chung (có cột Lớp) thì chia tiếp theo lớp thật của học sinh (10A1, 10A2…)
    const many = !onlyCls && new Set(recs.map(r => r.cls)).size > 1;
    for (const r of recs) {
      const b = await idbGet(r.id), img = b ? await blobToImg(b) : null; if (!img) continue;
      const [nm, lp] = withDot(d, () => { drawResult(cv, img, r); const st = isExam(r.cls) ? stuOf(r.cls, score(r).e.stt) : null;
        return [fileName(r), isExam(r.cls) ? (st && st.lop ? dir(st.lop) : 'Chua ro hoc sinh') : null]; }); URL.revokeObjectURL(img.src);
      const fd = (many || (!onlyCls && !lp) ? dir(r.cls) + '/' : '') + (lp ? lp + '/' : '');
      files.push({ name: fd + nm + '.jpg', data: new Uint8Array(await (await canvasToBlob(cv, .85)).arrayBuffer()) });
    }
    if (!files.length) return toast('Không còn ảnh nào (ảnh đã xoá, chỉ giữ điểm)', 1);
    if (rieng) { const fs = files.map(f => new File([f.data], f.name.split('/').pop(), { type: 'image/jpeg' })); if (await shareFiles(fs, 'Ảnh bài chấm ' + onlyCls)) return; }
    download(zip(files), onlyCls ? `Anh_bai_cham_${fnSafe(onlyCls)}_${fnSafe(d.ten)}.zip` : `Anh_bai_cham_${fnSafe(d.ten)}.zip`);
  }
  $('#btnImgs').onclick = () => { const cls = $('#rsCls').value; if (!cls || cls === ALL) return toast('Chọn một lớp', 1); dotImgs(snapCur(), cls); };
  $('#btnImgsDot').onclick = () => dotImgs(snapCur());
  $('#btnXlsxDot').onclick = () => dotBook(snapCur());
  if (isPhone()) { $('#btnImgs small').textContent = 'gửi Zalo, lưu vào Ảnh'; $('#rvDl').textContent = 'Lưu ảnh'; }

  // ---------------- THIẾT LẬP ----------------
  function capOf(tp) { return { n1: tp.p1.length, n2: tp.p2.length, n3: tp.p3.length }; }
  function renderPts() {
    const tp = TPL.get(S.tpl), cap = capOf(tp), P = ptsOf(S.tpl);
    const sel = (k, v) => `<select data-pt="${k}">` + MUC.map(m => `<option value="${m}" ${Math.abs(m - v) < 1e-9 ? 'selected' : ''}>${fmt(m)}</option>`).join('') + '</select>';
    const num = (k, v, max) => `<input type="number" inputmode="numeric" min="0" max="${max}" data-pt="${k}" value="${v ?? ''}" placeholder="theo đáp án">`;
    // 1) thang điểm + điểm trắc nghiệm / tự luận trước; 2) từng phần: số câu × điểm mỗi câu = tổng phần (tự tính); 3) đối chiếu tổng với điểm trắc nghiệm
    const th = P.thang || 10, tn = P.tn != null ? Math.min(P.tn, th) : th, tl = round2(th - tn), pn = partN(S.tpl);
    const dec = (k, v, t) => `<input type="number" inputmode="decimal" min="0" max="100" step="0.25" data-pt="${k}" value="${fmt(v).replace(',', '.')}"${t ? ` title="${t}"` : ''}>`;
    const sum = (n, d) => `<label>Tổng phần <small>máy tự tính</small><div class="ptSum">${n == null ? '<span class="muted">–</span>' : '<span><b>' + fmt(n * d) + '</b> điểm</span>'}</div></label>`;
    let h = `<div class="row ptTop"><label>Thang điểm <small>thường là 10</small>${dec('thang', th)}</label><label>Điểm trắc nghiệm <small>phần máy chấm</small>${dec('tn', tn)}</label><label>Điểm tự luận <small>thầy cô chấm tay</small>${dec('tl', tl)}</label></div>`;
    h += '<p class="help">Số câu từng phần: app dùng để kiểm tra đáp án nhập vào (mã nào thiếu/thừa câu sẽ báo đỏ) và tính tổng điểm. Để trống thì lấy theo đáp án.</p>';
    h += `<div class="row ptRow"><label>Phần I – số câu <small>Trắc nghiệm · tối đa ${cap.n1}</small>${num('c1', P.c1, cap.n1)}</label><label>Điểm mỗi câu <small>&nbsp;</small>${sel('d1', P.d1)}</label>${sum(pn[0], P.d1)}</div>`;
    if (cap.n2) h += `<div class="row ptRow"><label>Phần II – số câu <small>Đúng/Sai · tối đa ${cap.n2}</small>${num('c2', P.c2, cap.n2)}</label><label>Điểm mỗi câu <small>tối đa</small>${sel('d2', P.d2)}</label>${sum(pn[1], P.d2)}</div>` +
      `<label>Cách tính Đ/S <select data-pt="d2mode"><option value="bo" ${P.d2mode === 'bo' ? 'selected' : ''}>Theo Bộ: đúng 1 ý 10% · 2 ý 25% · 3 ý 50% · 4 ý 100%</option><option value="deu" ${P.d2mode === 'deu' ? 'selected' : ''}>Chia đều cho 4 ý</option></select></label>`;
    if (cap.n3) h += `<div class="row ptRow"><label>Phần III – số câu <small>Trả lời ngắn · tối đa ${cap.n3}</small>${num('c3', P.c3, cap.n3)}</label><label>Điểm mỗi câu <small>&nbsp;</small>${sel('d3', P.d3)}</label>${sum(pn[2], P.d3)}</div>`;
    // tổng các phần so với điểm trắc nghiệm: vượt thì không cho lưu đợt; thiếu thì nhắc
    const mx = renderPts.max = ptsMax(S.tpl);
    h += mx == null ? '<div class="banner" style="background:#fff7e6;border-color:#fcd9a0">Chưa đặt số câu và chưa có đáp án – app sẽ tính tổng khi có đáp án.</div>' :
      mx > tn + 1e-9 ? `<div class="banner bad">Tổng các phần <b>${fmt(mx)}</b> điểm, <b>vượt</b> điểm trắc nghiệm ${fmt(tn)} thêm ${fmt(mx - tn)} – giảm số câu hoặc điểm mỗi câu (chưa lưu đợt được).</div>` :
      mx < tn - 1e-9 ? `<div class="banner" style="background:#fff7e6;border-color:#fcd9a0">⚠ Tổng các phần <b>${fmt(mx)}</b> điểm, <b>còn thiếu ${fmt(tn - mx)}</b> so với điểm trắc nghiệm ${fmt(tn)} – kiểm tra lại số câu, điểm mỗi câu.</div>` :
      `<div class="banner">✓ Tổng các phần <b>${fmt(mx)}</b> = điểm trắc nghiệm ${fmt(tn)}${tl > 0 ? ` · tự luận ${fmt(tl)} · thang ${fmt(th)}` : ''}.</div>`;
    patchPts(h);
    // file tải về theo mẫu (tạo sẵn trong thư mục tai_ve/ bằng tai_ve.js + tai_ve.py)
    try { renderTplPrev(); } catch (err) { } // TPL_USE chưa khởi tạo lúc nạp đầu
    const leg = isLeg(tp); $('#tplFiles').style.display = leg ? 'none' : '';
    if (!leg) { $('#dlA4').href = 'tai_ve/phieu_' + tp.id + '_A4.pdf'; $('#dlPer').textContent = tp.per || 1;
      $('#dlDoc').href = 'tai_ve/mau_de_' + tp.id + '.docx'; $('#dlGuide').href = 'tai_ve/Huong_dan_chen_phieu_vao_cuoi_de.pdf';
      // phiếu Bộ: in nguyên tờ A4 (không chèn vào cuối đề)
      const of = !!tp.official; $('#dlDoc').style.display = of ? 'none' : ''; $('#btnTplPng').style.display = of ? 'none' : ''; $('#tplPngHelp').style.display = of ? 'none' : '';
      $('#dlA4').firstChild.textContent = of ? '🖨 Phiếu chuẩn của Bộ (PDF) – in nguyên tờ A4, đúng cỡ 100% ' : '🖨 Phiếu in A4 (PDF) – ';
      $('#dlA4').lastChild.textContent = of ? '' : ' phiếu/tờ, cắt phát cho học sinh'; $('#dlPer').style.display = of ? 'none' : '';
      $('#bo25Help').style.display = of ? '' : 'none'; }
  }
  // ---------------- ĐÁP ÁN: nhập trực tiếp (mỗi mã một dòng), tải file, tải file mẫu ----------------
  // Lưu trong máy: p2 dùng 'Đ'/'S'; hiển thị và nhập/xuất dùng D = Đúng, S = Sai (theo thói quen của thầy).
  const showP2 = s => String(s || '').replace(/Đ/g, 'D');
  function keysToText(tpl) {
    const tp = TPL.get(tpl), cap = capOf(tp), keys = keysOf(tpl);
    return Object.keys(keys).sort((a, b) => a - b).map(m => {
      const k = keys[m], f = [pad3(m), k.p1 || ''];
      if (cap.n2) f.push(((k.p2 || '').match(/.{1,4}/g) || []).map(showP2).join(' '));
      if (cap.n3) f.push((k.p3 || []).join(' '));
      return f.join('|');
    }).join('\n');
  }
  // Kiểm tra bộ đáp án: trả về danh sách dòng của bảng đối chiếu + lỗi/cảnh báo
  function checkKeys(keys, tp) {
    const cap = capOf(tp), ms = Object.keys(keys).sort((a, b) => a - b);
    const cnt = m => { const k = keys[m]; return [(k.p1 || '').length, Math.ceil((k.p2 || '').length / 4), (k.p3 || []).length]; };
    const mode = j => { const c = {}; ms.forEach(m => { const v = cnt(m)[j]; c[v] = (c[v] || 0) + 1; }); return +Object.keys(c).sort((a, b) => c[b] - c[a])[0]; };
    const md = [0, 1, 2].map(mode), P = ptsOf(S.tpl), want = [P.c1, cap.n2 ? P.c2 : 0, cap.n3 ? P.c3 : 0], set = P.c1 != null || P.c2 != null || P.c3 != null;
    const LB = ['TN', 'Đ/S', 'TL ngắn'];
    const rows = ms.map(m => {
      const k = keys[m], n = cnt(m), err = [], warn = [];
      if (n[0] > cap.n1) err.push(`TN ${n[0]} câu, phiếu chỉ có ${cap.n1}`);
      if (n[1] > cap.n2) err.push(cap.n2 ? `Đ/S ${n[1]} câu, phiếu chỉ có ${cap.n2}` : 'mẫu phiếu này không có phần Đ/S');
      if (n[2] > cap.n3) err.push(cap.n3 ? `TL ngắn ${n[2]} câu, phiếu chỉ có ${cap.n3}` : 'mẫu phiếu này không có phần trả lời ngắn');
      if ((k.p1 || '').includes('?')) err.push('TN thiếu đáp án câu ' + [...k.p1].map((c, i) => c === '?' ? i + 1 : 0).filter(Boolean).join(', '));
      if ((k.p2 || '').length % 4) err.push('Đ/S: câu cuối không đủ 4 ý');
      if ((k.p2 || '').includes('?')) err.push('Đ/S có ý chưa rõ đáp án (?)');
      if ((k.p3 || []).includes('?')) err.push('TL ngắn có câu chưa rõ đáp án (?)');
      const b3 = (k.p3 || []).filter(v => v !== '?' && (!/^-?\d+(,\d+)?$/.test(v) || v.length > 4)); if (b3.length) err.push('TL ngắn không ghi được trên phiếu (tối đa 4 ký tự): ' + b3.join(' '));
      if (set) n.forEach((v, j) => { const w = want[j] || 0; if (v < w) err.push(`${LB[j]} thiếu ${w - v} câu (đặt ${w})`); else if (v > w) err.push(`${LB[j]} thừa ${v - w} câu (đặt ${w})`); });
      else if (n.some((v, j) => v !== md[j])) warn.push('số câu khác các mã còn lại');
      const c = { A: 0, B: 0, C: 0, D: 0 }; [...(k.p1 || '')].forEach(x => c[x] !== undefined && c[x]++);
      return { m, n, c, err, warn };
    });
    return rows;
  }
  // Bảng kiểm tra đáp án: hàng = câu / ý, cột = mã đề, có cột điểm; cuối bảng: số câu, A/B/C/D, tổng điểm, lỗi
  function chkGrid(rows, tp, keys, ed) { // ed: bảng sửa trực tiếp (chạm ô để điền)
    const cap = capOf(tp), P = ptsOf(S.tpl), set = P.c1 != null || P.c2 != null || P.c3 != null;
    const ms = rows.map(r => r.m), want = [P.c1 || 0, cap.n2 ? P.c2 || 0 : 0, cap.n3 ? P.c3 || 0 : 0];
    const n = [0, 1, 2].map(j => Math.max(set ? want[j] : 0, ...rows.map(r => r.n[j])));
    const G = []; // {sec, lab, pt, cells:[{v, cls}]}
    const cell = (v, j, i, m, ix) => { const missing = v === '' || v === '?' || v == null; const extra = set && i >= want[j], k = m + '|' + (j + 1) + '|' + (ix == null ? i : ix);
      if (missing && extra) return { v: '', cls: '', k };
      return { v: missing ? '—' : v, cls: missing ? 'm' : extra ? 'x' : '', k }; };
    for (let i = 0; i < n[0]; i++) G.push({ sec: i ? '' : 'Phần I. Trắc nghiệm', lab: 'Câu ' + (i + 1), pt: fmt(P.d1), cells: ms.map(m => cell((keys[m].p1 || '')[i], 0, i, m)) });
    for (let i = 0; i < n[1]; i++) {
      const bo = P.d2mode !== 'deu';
      G.push({ sec: i ? '' : 'Phần II. Đúng/Sai' + (bo ? ' <small>(theo Bộ: đúng 1 ý ' + fmt(P.d2 * .1) + ' · 2 ý ' + fmt(P.d2 * .25) + ' · 3 ý ' + fmt(P.d2 * .5) + ' · 4 ý ' + fmt(P.d2) + ' điểm)</small>' : ' <small>(chia đều 4 ý)</small>'), lab: '<b>Câu ' + (i + 1) + '</b>', pt: fmt(P.d2), head: true, cells: ms.map(() => ({ v: '', cls: '' })) });
      for (let j = 0; j < 4; j++) G.push({ sec: '', lab: '&nbsp;&nbsp;ý ' + 'abcd'[j], pt: bo ? '' : fmt(P.d2 / 4), cells: ms.map(m => { const v = (keys[m].p2 || '')[i * 4 + j]; return cell(v ? showP2(v) : '', 1, i, m, i * 4 + j); }) });
    }
    for (let i = 0; i < n[2]; i++) G.push({ sec: i ? '' : 'Phần III. Trả lời ngắn', lab: 'Câu ' + (i + 1), pt: fmt(P.d3), cells: ms.map(m => cell((keys[m].p3 || [])[i], 2, i, m)) });
    const tot = r => { const k = keys[r.m]; return (k.p1 || '').replace(/\?/g, '').length * P.d1 + Math.floor((k.p2 || '').length / 4) * (cap.n2 ? P.d2 : 0) + (k.p3 || []).filter(Boolean).length * (cap.n3 ? P.d3 : 0); };
    const wantTot = want[0] * P.d1 + want[1] * P.d2 + want[2] * P.d3;
    const th = ms.map(m => ed ? `<th class="dm" data-dm="${m}" title="Đổi số / xoá mã đề">${pad3(m)} ▾</th>` : `<th>${pad3(m)}</th>`).join('');
    let h = `<div class="gridw"><table class="chk grid"><thead><tr><th class="st">Câu</th><th class="st2">Điểm</th>${th}</tr></thead><tbody>`;
    G.forEach(g => { if (g.sec) h += `<tr class="sec"><td colspan="${ms.length + 2}">${g.sec}</td></tr>`;
      h += `<tr${g.head ? ' class="qh"' : ''}><td class="st">${g.lab}</td><td class="st2">${g.pt}</td>` + g.cells.map(c => ed && c.k ? `<td class="ke ${c.cls}" data-k="${c.k}">${esc(c.v)}</td>` : `<td class="${c.cls}">${esc(c.v)}</td>`).join('') + '</tr>'; });
    h += `<tr class="sec"><td colspan="${ms.length + 2}">Tổng hợp</td></tr>`;
    h += `<tr><td class="st">Số câu TN</td><td class="st2">${set ? want[0] : ''}</td>` + rows.map(r => `<td class="${set && r.n[0] !== want[0] ? 'm' : ''}">${r.n[0]}</td>`).join('') + '</tr>';
    if (cap.n2) h += `<tr><td class="st">Số câu Đ/S</td><td class="st2">${set ? want[1] : ''}</td>` + rows.map(r => `<td class="${set && r.n[1] !== want[1] ? 'm' : ''}">${r.n[1]}</td>`).join('') + '</tr>';
    if (cap.n3) h += `<tr><td class="st">Số câu TL ngắn</td><td class="st2">${set ? want[2] : ''}</td>` + rows.map(r => `<td class="${set && r.n[2] !== want[2] ? 'm' : ''}">${r.n[2]}</td>`).join('') + '</tr>';
    ['A', 'B', 'C', 'D'].forEach(L => { h += `<tr><td class="st">Số câu ${L}</td><td class="st2"></td>` + rows.map(r => `<td>${r.c[L]}</td>`).join('') + '</tr>'; });
    h += `<tr class="tot"><td class="st">Tổng điểm</td><td class="st2">${set ? fmt(wantTot) : ''}</td>` + rows.map(r => `<td class="${set && Math.abs(tot(r) - wantTot) > 1e-9 ? 'm' : ''}">${fmt(tot(r))}</td>`).join('') + '</tr>';
    h += `<tr><td class="st">Kiểm tra</td><td class="st2"></td>` + rows.map(r => `<td class="${r.err.length ? 'm' : r.warn.length ? 'x' : 'ok'}">${r.err.length || r.warn.length ? '⚠' : '✔'}</td>`).join('') + '</tr>';
    h += '</tbody></table></div>';
    const errs = rows.filter(r => r.err.length || r.warn.length);
    if (!ed) h += errs.length ? '<div class="flag blk">' + errs.map(r => `<b>Mã ${pad3(r.m)}</b>: ${esc(r.err.concat(r.warn).join('; '))}`).join('<br>') + '</div>' : '<div class="okmsg">✔ Đáp án các mã khớp nhau' + (set ? ' và khớp số câu đã đặt' : '') + '</div>';
    return { html: h, grid: G, ms, rows, tot, want, set, wantTot };
  }
  function chkTable(rows, tp, keys) {
    if (!rows.length) return '<p class="help bad">Chưa có đáp án cho mẫu này.</p>';
    const cap = capOf(tp), P = ptsOf(S.tpl), set = P.c1 != null || P.c2 != null || P.c3 != null;
    const cap0 = set ? `<p class="help">Số câu đã đặt (phần điểm từng phần): TN ${P.c1 || 0}${cap.n2 ? ' · Đ/S ' + (P.c2 || 0) : ''}${cap.n3 ? ' · TL ngắn ' + (P.c3 || 0) : ''}. Ô <span class="m">đỏ</span>: thiếu/khác; ô <span class="x">cam</span>: thừa so với số câu đã đặt.</p>` : '<p class="help">Chưa đặt số câu từng phần – đang so các mã với nhau.</p>';
    return '<h3 style="margin-top:12px">Bảng kiểm tra đáp án</h3>' + cap0 + chkGrid(rows, tp, keys).html;
  }
  function keysGuide(tp) {
    const cap = capOf(tp), n1 = Math.min(cap.n1, 12), f = [];
    const tn = ['CCBBDBDDCABC', 'BBBCCDBABCBB'].map(x => (x + 'ADCBADCBADCBADCBADCBADCBADCB').slice(0, n1));
    const ds = ['SDSD DDSD', 'DDSS SDDD'], tl = ['2 31,4 10 40', '-1,5 9.3 12 0,25'];
    const line = i => [String(101 + i), tn[i]].concat(cap.n2 ? [ds[i]] : [], cap.n3 ? [tl[i]] : []).join('|');
    const head = ['Mã đề', 'Trắc nghiệm'].concat(cap.n2 ? ['Đúng/Sai'] : [], cap.n3 ? ['Trả lời ngắn'] : []).join(' | ');
    f.push(`Mỗi dòng: <b>${head}</b>, các phần ngăn cách bằng dấu <b>|</b>. Ví dụ đề có ${n1} câu trắc nghiệm${cap.n2 ? ', 2 câu Đúng/Sai' : ''}${cap.n3 ? ', 4 câu trả lời ngắn' : ''}:`);
    f.push(`<code>${line(0)}\n${line(1)}</code>`);
    const li = [`<b>101</b>: mã đề (3 chữ số).`, `<b>${tn[0]}</b>: đáp án trắc nghiệm câu 1, 2, 3… viết liền (câu 1 là ${tn[0][0]}, câu 2 là ${tn[0][1]}…).`];
    if (cap.n2) li.push('<b>SDSD DDSD</b>: Đúng/Sai, mỗi câu 4 chữ cho ý a, b, c, d – <b>D = Đúng, S = Sai</b>; các câu cách nhau dấu cách. Câu 1: a sai, b đúng, c sai, d đúng.');
    if (cap.n3) li.push('<b>2 31,4 10 40</b>: trả lời ngắn câu 1, 2, 3, 4 cách nhau dấu cách. Số thập phân dùng dấu phẩy hay dấu chấm đều được (31,4 = 31.4); số âm ghi dấu trừ (-1,5).');
    li.push('Đề ít câu hơn phiếu thì chỉ ghi số câu có trong đề. Câu chưa biết đáp án ghi dấu <b>?</b>. Gõ hay dán xong, bảng phía trên tự cập nhật – không cần bấm lưu.');
    return f.join('') + '<ul>' + li.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  }
  // Dòng tóm tắt tự kiểm tra: đủ hết hay mã nào thiếu gì
  function keysSummary(ck, tp) {
    const cap = capOf(tp), ms = ck.map(r => pad3(r.m)), nP = 1 + (cap.n2 ? 1 : 0) + (cap.n3 ? 1 : 0);
    if (!ck.length) return '<div class="flag">Chưa có đáp án. Tải file đáp án, chụp phiếu đáp án, dán dạng chữ (mục dưới bảng), hoặc bấm <b>＋ Mã đề</b> rồi chạm từng ô để điền.</div>';
    const bad = ck.filter(r => r.err.length || r.warn.length);
    if (!bad.length) return `<div class="okmsg">✓ ${ck.length} mã đề (${ms.join(', ')}) đủ đáp án ${nP > 1 ? 'cả ' + nP + ' phần' : ''}</div>`;
    const nE = ck.filter(r => r.err.length).length;
    return `<div class="flag ${nE ? 'blk' : ''}"><b>⚠ ${bad.length}/${ck.length} mã đề ${nE ? 'chưa đủ đáp án' : 'cần xem lại'}</b> – ô <span class="m">đỏ</span> là ô thiếu, chạm vào ô để điền.<br>` + bad.map(r => `<b>Mã ${pad3(r.m)}</b>: ${esc(r.err.concat(r.warn).join('; '))}`).join('<br>') + (nE ? '<br><small>Còn thiếu thì chưa chấm được mã đó.</small>' : '') + '</div>';
  }
  function renderKeys() {
    const tp = TPL.get(S.tpl), keys = keysOf(S.tpl), P = ptsOf(S.tpl), cap = capOf(tp), set = P.c1 != null || P.c2 != null || P.c3 != null;
    $('#keysGuide').innerHTML = keysGuide(tp);
    $('#keysTxt').placeholder = keysGuide.ph = '101|…\n102|…';
    if (document.activeElement !== $('#keysTxt')) $('#keysTxt').value = keysToText(S.tpl);
    const ck = checkKeys(keys, tp); renderKeys.err = ck.filter(r => r.err.length).length;
    $('#keysSum').innerHTML = keysSummary(ck, tp);
    const cap0 = ck.length ? (set ? `<p class="help">Chạm vào ô để điền/sửa đáp án; chạm số mã đề ở đầu cột để đổi số hoặc xoá. Số câu đã đặt: TN ${P.c1 || 0}${cap.n2 ? ' · Đ/S ' + (P.c2 || 0) : ''}${cap.n3 ? ' · TL ngắn ' + (P.c3 || 0) : ''}. Ô <span class="m">đỏ</span>: thiếu; ô <span class="x">cam</span>: thừa so với số câu đã đặt.</p>` : '<p class="help">Chạm vào ô để điền/sửa đáp án. Chưa đặt số câu từng phần – đang so các mã với nhau.</p>') : '';
    $('#keysChk').innerHTML = cap0 + (ck.length ? chkGrid(ck, tp, keys, true).html : '') +
      '<div class="row"><button class="big sec" id="btnKeyAdd">＋ Mã đề</button>' + (ck.length ? '<button class="big sec" id="btnKeysXlsx">⬇ Bảng kiểm tra (Excel)</button>' : '') + '</div>';
    if (KP.cur) markPick();
  }
  // ---------------- THIẾT LẬP: ĐỢT CHẤM · LỚP & DANH SÁCH (2.8) ----------------
  let SEG = 'dot', EDD = null, LV = '', XV = null; // EDD: đang tạo/sửa đợt; LV: lớp đang xem ở Lớp & danh sách; XV: lớp đang mở ở "Các lớp đã chấm"
  function setSeg(s) { SEG = s; $$('#setSeg button').forEach(b => b.classList.toggle('on', b.dataset.seg === s)); $('#segDot').style.display = s === 'dot' ? '' : 'none'; $('#segLop').style.display = s === 'lop' ? '' : 'none'; }
  $('#setSeg').addEventListener('click', e => { const b = e.target.closest('[data-seg]'); if (b) { setSeg(b.dataset.seg); renderSetup(); } });
  function goSet(s) { $('nav button[data-tab=tSet]').click(); setSeg(s); renderSetup(); window.scrollTo(0, 0); }
  function renderAll() { renderSetup(); renderResults(); renderAnalysis(); if ($('#tLs').classList.contains('show')) renderHistory(); }
  function dotOpts() {
    const ds = openDots(S.nam);
    return (blankCur() ? `<option value="">${ds.length ? '– chọn đợt –' : '(chưa có đợt – tạo ở Thiết lập)'}</option>` : '') +
      ds.map(d => `<option value="${d.id}" ${d.id === S.dotId ? 'selected' : ''}>${esc(d.ten)}${d.R.length ? ' · ' + d.R.length + ' bài' : ' · chưa chấm'}</option>`).join('');
  }
  $$('.dotSel, #chDot').forEach(s => s.addEventListener('change', e => { if (e.target.value) activate(e.target.value); }));
  function dotCard(d) {
    const pr = dotProblem(d), ls = lopsOf(d), nK = Object.keys((d.keysBy || {})[d.tpl] || {}).length;
    const tags = (pr ? `<span class="tg r">⚠ ${esc(pr)}</span>` : `<span class="tg g">✓ ${nK} mã đề</span>`) +
      (ls.length ? ls.map(c => { const n = d.R.filter(r => r.cls === c).length; return `<span class="tg b">${esc(c)}${n ? ' · ' + n + ' bài' : ''}</span>`; }).join('') : '<span class="tg">chưa chọn lớp</span>');
    return `<div class="card dc open${d.act ? ' act' : ''}"><h3>${esc(d.ten)}${d.act ? ' <span class="tagnow">Đang mở</span>' : ''}<br><small>${esc(shortTpl(d.tpl))} · tạo ${dayVN(d.created)}${d.R.length ? ' · ' + d.R.length + ' bài' : ''}</small></h3><div>${tags}</div>
      <div class="acts"><button class="go" data-dl="cham" data-id="${d.id}">▶ Chấm</button><button data-dl="edit" data-id="${d.id}">✎ Sửa</button><button data-dl="lop" data-id="${d.id}">👥 Lớp</button>${d.R.length ? `<button data-dl="done" data-id="${d.id}">✓ Chấm xong đợt</button>` : ''}<button class="del" data-dl="del" data-id="${d.id}">🗑 Xoá</button></div></div>`;
  }
  function renderDotList() {
    const ds = openDots(S.nam), dang = ds.filter(d => d.R.length), chua = ds.filter(d => !d.R.length), nd = doneDots(S.nam).length;
    $('#dotList').innerHTML = (dang.length ? '<div class="grp">Đang chấm</div>' + dang.map(dotCard).join('') : '') + (chua.length ? '<div class="grp">Chưa chấm</div>' + chua.map(dotCard).join('') : '') +
      (ds.length ? '' : `<div class="card"><p class="help">Năm học ${esc(S.nam)} chưa có đợt nào đang chấm. Bấm <b>＋ Tạo đợt chấm mới</b>: đặt tên, chọn mẫu phiếu, điểm, nhập đáp án; sau đó tick lớp ở <b>Lớp &amp; danh sách</b>.</p></div>`) +
      (nd ? `<p class="help">${nd} đợt đã chấm xong nằm ở <a href="#" data-go="tLs">Lịch sử</a>.</p>` : '');
  }
  $('#dotList').addEventListener('click', async e => {
    const b = e.target.closest('[data-dl]'); if (!b) return; const id = b.dataset.id, act = b.dataset.dl;
    const d = openDots().find(x => x.id === id); if (!d) return;
    if (act === 'cham') { await activate(id); $('nav button[data-tab=tCham]').click(); window.scrollTo(0, 0); return; }
    if (act === 'edit') return openEditor(id, false);
    if (act === 'lop') { await activate(id); setSeg('lop'); renderSetup(); window.scrollTo(0, 0); return; }
    if (act === 'done') {
      return askDone(d);
    }
    if (act === 'del') {
      const n = d.R.length, c = await ask(`<h3>Xoá đợt "${esc(d.ten)}"?</h3>` + (n ? `<p class="help bad">Đợt có <b>${n} bài</b> đã chấm. Bài xoá được giữ 30 ngày ở <b>Lịch sử › Thùng rác</b>, sau đó mất hẳn. Nên tải Excel trước, hoặc bấm ✓ Chấm xong đợt để cất vào Lịch sử.</p>` : '<p class="help">Đợt chưa có bài nào.</p>'),
        n ? ['⬇ Tải Excel trước', '🗑 Xoá đợt và ' + n + ' bài', 'Huỷ'] : ['🗑 Xoá đợt', 'Huỷ']);
      if (n && c === 0) return dotBook(d);
      if (n ? c !== 1 : c !== 0) return;
      await deleteDot(id); toast('Đã xoá đợt "' + d.ten + '"');
    }
  });
  // ---- tạo / sửa đợt: sửa trực tiếp trên đợt đang mở; Huỷ thì trả lại như trước ----
  let keysDirty = false;
  async function openEditor(id, isNew, pre) {
    const prev = S.dotId, prevBlank = blankCur();
    if (isNew) await newDot(pre); else if (id && id !== S.dotId) await activate(id);
    EDD = { isNew, prev: isNew && !prevBlank ? prev : null, snap: JSON.parse(JSON.stringify({ ten: S.ten, tpl: S.tpl, keysBy: S.keysBy, ptsBy: S.ptsBy })) };
    keysDirty = false; pending = null; showImport(); closePick(); $('#keysMsg').innerHTML = ''; $('#edMsg').innerHTML = ''; $('#stCopy').value = '';
    $('nav button[data-tab=tSet]').click(); setSeg('dot'); renderSetup(); window.scrollTo(0, 0);
    if (isNew) setTimeout(() => $('#stTen').focus(), 60);
  }
  $('#btnNewDot').onclick = () => openEditor(null, true);
  $('#stCopy').onchange = e => {
    const d = histCache.find(x => x.id === e.target.value); if (!d) return;
    S.tpl = d.tpl; S.keysBy = JSON.parse(JSON.stringify(d.keysBy || {})); S.ptsBy = JSON.parse(JSON.stringify(d.ptsBy || {}));
    saveCfg(); renderSetup(); toast('Đã chép mẫu phiếu, điểm và đáp án của "' + d.ten + '" – đề khác thì sửa lại đáp án');
  };
  $('#btnEdCancel').onclick = async () => {
    if (!EDD) return; const E = EDD; EDD = null; pending = null; showImport(); closePick(); keysDirty = false;
    if (E.isNew && !R.length) { S.ten = ''; S.keysBy = {}; if (E.prev) return activate(E.prev); }
    else if (!E.isNew) Object.assign(S, JSON.parse(JSON.stringify(E.snap)));
    saveCfg(); renderAll();
  };
  $('#btnEdSave').onclick = async () => {
    if (!EDD) return;
    if (keysDirty && !saveKeysText()) return;
    const ten = $('#stTen').value.trim(); S.ten = ten; saveCfg();
    if (!ten) { toast('Đặt tên đợt chấm, ví dụ "KT 15 phút lần 2"', 1); $('#stTen').focus(); return; }
    if (openDots(S.nam).concat(doneDots(S.nam)).some(d => d.id !== S.dotId && String(d.ten).trim().toLowerCase() === ten.toLowerCase())) { toast('Năm học ' + S.nam + ' đã có đợt tên "' + ten + '" – đặt tên khác', 1); $('#stTen').focus(); return; }
    const mx = ptsMax(S.tpl), P0 = ptsOf(S.tpl), th = P0.tn != null ? Math.min(P0.tn, P0.thang || 10) : (P0.thang || 10);
    if (mx != null && mx > th + 1e-9) { toast(`Tổng các phần ${fmt(mx)} vượt điểm trắc nghiệm ${fmt(th)} – sửa số câu hoặc điểm mỗi câu`, 1); $('#stPts').scrollIntoView({ block: 'center' }); return; }
    const goc = EDD.snap, doiCach = JSON.stringify([goc.tpl, goc.ptsBy, goc.keysBy]) !== JSON.stringify([S.tpl, S.ptsBy, S.keysBy]);
    if (mx != null && mx < th - 1e-9 && (EDD.isNew || doiCach)) { // đợt cũ không đổi gì thì không hỏi lại
      const tong = P0.thang || 10, tl = round2(tong - mx), c = await ask(`<h3>Tổng điểm chưa khớp</h3><p class="help">Các phần cộng lại được <b>${fmt(mx)}</b> điểm, mà điểm trắc nghiệm đang đặt là <b>${fmt(th)}</b>. Học sinh làm đúng hết cũng chỉ được ${fmt(mx)}.</p><p class="help">Đề có phần tự luận ${fmt(tl)} điểm thì chọn nút thứ hai.</p>`, ['Sửa tiếp', `Đặt trắc nghiệm ${fmt(mx)}, tự luận ${fmt(tl)}`, 'Vẫn lưu như đang đặt']);
      if (c === 1) { S.ptsBy[S.tpl] = Object.assign({}, S.ptsBy[S.tpl], { thang: tong, tn: round2(mx) }); saveCfg(); renderPts(); }
      else if (c !== 2) { $('#stPts').scrollIntoView({ block: 'center' }); return; }
    }
    { const ck = checkKeys(keysOf(S.tpl), TPL.get(S.tpl)).filter(r => r.err.length);
      if (ck.length) { const c = await ask(`<h3>Đáp án còn thiếu / lỗi</h3><p class="help">${ck.map(r => '<b>Mã ' + pad3(r.m) + '</b>: ' + esc(r.err.join('; '))).join('<br>')}</p><p class="help">Mã còn thiếu thì chưa chấm được.</p>`, ['Sửa tiếp', 'Vẫn lưu (chưa chấm được)']);
        if (c !== 1) { closePick(); $('#keysSum').scrollIntoView({ block: 'start' }); return; } } }
    const E = EDD;
    if (!E.isNew && R.length && E.snap.ten && E.snap.ten !== ten) {
      const c = await ask(`<h3>Đổi tên đợt đã có bài?</h3><p class="help">Đợt "${esc(E.snap.ten)}" đã có ${R.length} bài chấm.</p>`, ['Đổi tên thành "' + esc(ten) + '"', '＋ Tạo đợt mới tên "' + esc(ten) + '", giữ đợt cũ', 'Huỷ']);
      if (c === 1) { S.ten = E.snap.ten; saveCfg(); return openEditor(null, true, { ten, tpl: S.tpl, ptsBy: S.ptsBy, nam: S.nam }); }
      if (c !== 0) return;
    }
    let msg = ''; // bài đã chấm: tính lại theo đáp án/điểm mới, báo số em đổi điểm
    if (!E.isNew && R.length) {
      const old = Object.assign({}, E.snap, { id: '_snap', R, nam: S.nam, classes: S.classes, lops: S.lops, vang: S.vang, done: false }), before = withDot(old, () => R.map(r => score(r).diem));
      const lech = R.map((r, i) => round2(score(r).diem - before[i])), n = lech.filter(d => d).length, len = lech.filter(d => d > 0).length, lon = Math.max(0, ...lech.map(Math.abs));
      if (n) { // đổi đáp án, điểm mỗi câu hoặc cách tính Đ/S của đợt đã chấm → cho biết trước ảnh hưởng
        const c = await ask(`<h3>Điểm của ${n} bài đã chấm sẽ đổi</h3><p class="help">Đợt này đã có ${R.length} bài. Theo đáp án và cách tính điểm mới:</p><ul><li><b>${len}</b> bài tăng điểm, <b>${n - len}</b> bài giảm điểm</li><li>Đổi nhiều nhất <b>${fmt(lon)}</b> điểm</li></ul>`, [`Lưu và tính lại ${n} bài`, 'Quay lại xem', 'Bỏ thay đổi, giữ như cũ']);
        if (c === 2) { Object.assign(S, JSON.parse(JSON.stringify(E.snap))); keysDirty = false; pending = null; EDD = null; showImport(); closePick(); saveCfg(); renderAll(); return toast('Đã giữ đáp án và cách tính điểm như cũ'); }
        if (c !== 0) return;
      }
      if (n) msg = ` · đã chấm lại theo đáp án mới: ${n} em đổi điểm`;
    }
    EDD = null; pending = null; showImport(); closePick(); saveCfg();
    const pr = dotProblem(snapCur());
    setSeg('lop'); renderAll(); window.scrollTo(0, 0);
    toast('Đã lưu đợt "' + ten + '"' + msg + (pr ? ' – ' + pr + ', chưa chấm được' : '. Tick lớp cho đợt rồi bấm Bắt đầu chấm'), !!pr);
  };
  // ---- Lớp & danh sách: tick lớp cho đợt, xem/sửa/xoá lớp ----
  const hasBai = (c, openOnly) => R.some(r => r.cls === c) || histCache.some(d => d.nam === S.nam && (!openOnly || isOpenD(d)) && (d.R || []).some(r => r.cls === c));
  function renderLop() {
    $('#lpNam').textContent = S.nam;
    const cls = Object.keys(S.classes).sort(cmpVi), noDot = blankCur();
    $('#lopTbl').innerHTML = (noDot ? `<p class="help bad">Chưa có đợt đang chấm – tạo đợt ở mục <a href="#" data-gs="dot">Đợt chấm</a> rồi mới tick lớp.</p>` : '') +
      (cls.map(c => { const on = S.lops.includes(c), n = R.filter(r => r.cls === c).length;
        return `<div class="lr${on ? ' on' : ''}${LV === c ? ' mo' : ''}"><label class="sw"><input type="checkbox" data-lt="${esc(c)}" ${on ? 'checked' : ''} ${noDot || (on && n) ? 'disabled' : ''}> ${esc(c)}</label><span class="m">${students(c).length} ${isExam(c) ? 'thí sinh' : 'HS'}${n ? ' · ' + n + ' bài' : ''}</span><button data-lv="${esc(c)}">${LV === c ? '▲ Thu gọn' : 'Xem / sửa'}</button></div>`; }).join('') ||
      '<p class="help">Năm học này chưa có lớp nào. Thêm lớp ở khung bên dưới.</p>');
    $('#btnStartCham').style.display = !noDot && S.lops.length ? '' : 'none';
    if (!cls.length) $('#addBox').open = true;
    if (LV && !S.classes[LV]) LV = '';
    $('#stCls').innerHTML = cls.map(c => `<option ${c === LV ? 'selected' : ''}>${esc(c)}</option>`).join(''); $('#stCls').value = LV;
    $('#clsNow').style.display = LV ? '' : 'none'; $('#clsNowT').textContent = LV ? 'Lớp ' + LV : '';
  }
  $('#lopTbl').addEventListener('change', e => {
    const c = e.target.dataset.lt; if (c == null) return;
    if (e.target.checked) { if (!S.lops.includes(c)) S.lops.push(c); if (!S.lops.includes(S.cur)) S.cur = c; }
    else { if (R.some(r => r.cls === c)) { e.target.checked = true; return toast('Lớp ' + c + ' đã có bài trong đợt – không bỏ tick được', 1); } S.lops = S.lops.filter(x => x !== c); if (S.cur === c) S.cur = S.lops[0] || ''; }
    S.askedDone = 0; saveCfg(); renderAll();
  });
  $('#lopTbl').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (!b) return; LV = LV === b.dataset.lv ? '' : b.dataset.lv; ED = null; renderSetup(); if (LV) setTimeout(() => $('#clsNow').scrollIntoView({ block: 'start' }), 50); });
  $('#btnStartCham').onclick = () => { if (!S.lops.includes(S.cur)) S.cur = S.lops[0] || ''; saveCfg(); $('nav button[data-tab=tCham]').click(); window.scrollTo(0, 0); };
  function renderSetup() {
    $('#stNam').innerHTML = namOpts(S.nam); $('#chNam').innerHTML = namOpts(S.nam); $$('.namSel').forEach(s => s.innerHTML = namOpts(S.nam, 1));
    { const nd = openDots(S.nam).length ? 0 : doneDots(S.nam).length; $$('.namHint').forEach(h => { h.style.display = nd ? '' : 'none'; h.innerHTML = nd ? `Năm học ${esc(S.nam)} có ${nd} đợt đã chấm xong: xem điểm và xuất Excel, báo cáo ở <a href="#" data-go="tLs">Lịch sử</a>.` : ''; }); }
    setH($('#stTpl'), TPL.LIST.map(([id, nm]) => `<option value="${id}" ${id === S.tpl ? 'selected' : ''}>${esc(nm)}</option>`).join('')); $('#stTpl').value = S.tpl;
    if (document.activeElement !== $('#stTen')) $('#stTen').value = S.ten;
    $('#dotHome').style.display = EDD ? 'none' : ''; $('#dotEd').style.display = EDD ? '' : 'none';
    if (EDD) {
      $('#edTitle').textContent = EDD.isNew ? 'Tạo đợt chấm mới – năm học ' + S.nam : 'Sửa đợt "' + (EDD.snap.ten || S.ten) + '"';
      const src = histCache.slice().sort((a, b) => (b.created || 0) - (a.created || 0));
      $('#copyDotBox').style.display = EDD.isNew && src.length ? '' : 'none';
      if (EDD.isNew) { const v = $('#stCopy').value; $('#stCopy').innerHTML = '<option value="">– không chép –</option>' + src.map(d => `<option value="${d.id}" ${d.id === v ? 'selected' : ''}>${esc(d.nam)} · ${esc(d.ten)} (${esc(shortTpl(d.tpl))})</option>`).join(''); }
    } else renderDotList();
    renderPts(); renderKeys();
    $$('.dotSel').forEach(s => s.innerHTML = dotOpts()); $('#chDot').innerHTML = dotOpts();
    renderLop();
    // ---- tab Chấm bài: Năm học → Đợt → Lớp (chỉ các lớp đã tick cho đợt) ----
    const lops = S.lops.filter(c => S.classes[c]), blank = blankCur(), pr = blank ? '' : dotProblem(snapCur());
    if (S.cur && !lops.includes(S.cur)) S.cur = lops[0] || '';
    $('#chCls').innerHTML = lops.length ? lops.map(c => `<option ${c === S.cur ? 'selected' : ''}>${esc(c)}</option>`).join('') : '<option value="">(chưa chọn lớp cho đợt)</option>';
    $('#chHint').innerHTML = blank ? `Năm học ${esc(S.nam)} chưa có đợt đang chấm. <a href="#" data-gs="dot">Tạo đợt ở Thiết lập ›</a>` :
      !lops.length ? `Đợt này chưa chọn lớp. <a href="#" data-gs="lop">Tick lớp ở Thiết lập › Lớp &amp; danh sách ›</a>` : `Chấm thêm lớp khác: tick ở <a href="#" data-gs="lop">Thiết lập › Lớp &amp; danh sách</a>.`;
    $('#chBanner').className = 'banner' + (pr ? ' bad' : '');
    $('#chBanner').innerHTML = blank ? '' : pr ? `⚠ Đợt "${esc(S.ten)}": ${esc(pr)} – chưa chấm được. <a href="#" data-gs="edit">Sửa đợt ›</a>` : S.cur ? `Đang chấm: <b>${esc(S.ten)}</b> · lớp <b>${esc(S.cur)}</b> (${students(S.cur).length} ${isExam(S.cur) ? 'thí sinh' : 'HS'})` : '';
    const ks = Object.keys(keysOf(S.tpl)).sort((a, b) => a - b);
    $('#curTpl').innerHTML = blank ? '' : 'Mẫu phiếu: <b>' + esc(tplName(S.tpl)) + '</b> · ' + ks.length + ' mã đề' + (ks.length ? ': ' + ks.slice(0, 8).map(pad3).join(', ') + (ks.length > 8 ? '…' : '') : '') + ' · <a href="#" data-gs="edit">sửa đợt</a>';
    // dòng 1: đợt · lớp; dòng 2: năm học · mẫu phiếu (tách riêng để điện thoại không ngắt giữa chừng)
    const l1 = document.createElement('span'), l2 = document.createElement('span');
    l1.dataset.v = 'v' + ((window.APP_VER || {}).version || '') + ' · '; l1.textContent = blank ? 'Chưa chọn đợt chấm' : S.ten + (S.cur ? ' · Lớp ' + S.cur : ''); l2.textContent = S.nam + ' · ' + shortTpl(S.tpl);
    $('#curCls').replaceChildren(l1, l2);
    const st = students($('#stCls').value);
    const dupNames = st.map(x => x.ten.toLowerCase()).filter((n, i, a) => a.indexOf(n) !== i);
    renderClsView(); renderCopy();
    const exS = isExam($('#stCls').value);
    $('#stList').innerHTML = exS ? `📋 Kì thi chung: ${st.length} thí sinh · ${new Set(st.map(x => x.lop).filter(Boolean)).size} lớp · ${new Set(st.map(x => x.phong).filter(Boolean)).size} phòng – chấm bằng Mẫu 6, app tra SBD` : st.length ? `${st.length} học sinh` + (dupNames.length ? ` · <span class="bad">trùng tên: ${esc([...new Set(dupNames)].join(', '))} (phân biệt bằng STT)</span>` : '') : '';
    $('#maLopBox').style.display = $('#stCls').value && !exS ? '' : 'none'; { const v = maLopOf($('#stCls').value); $('#stMaLop').value = v == null ? '' : pad2(v); }
    // chấm theo túi phòng (kì thi chung)
    const exC = S.cur && isExam(S.cur), phs = exC ? [...new Set(students(S.cur).map(x => String(x.phong || '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true })) : [];
    $('#phongBox').style.display = phs.length ? '' : 'none';
    if (S.phongCham && !phs.includes(S.phongCham)) S.phongCham = '';
    $('#chPhong').innerHTML = '<option value="">Tất cả (không kiểm tra phòng)</option>' + phs.map(p => `<option ${p === S.phongCham ? 'selected' : ''}>${esc(p)}</option>`).join('');
    $('#optInk').value = S.ink || 'normal'; $('#optHold').value = String(S.hold || 200); $('#optAuto').checked = S.autoSave; $('#optSound').checked = S.sound;
    renderChDone();
  }
  // ---- Chấm bài › Các lớp đã chấm trong đợt: thu gọn từng lớp; Xem & sửa mở danh sách theo tên ----
  // mọi bài của lớp đều có dòng: em có 2 bài trở lên (trùng SBD/STT) hiện cả các bài cũ; mỗi bài chưa rõ học sinh một dòng riêng
  function stuRows(c) {
    const by = new Map(), lost = [];
    R.filter(r => r.cls === c).sort((a, b) => a.t - b.t).forEach(r => { const k = eff(r).stt; if (k == null || !stuOf(c, k)) return lost.push(r); (by.get(k) || by.set(k, []).get(k)).push(r); });
    const v = (S.vang && S.vang[c]) || [], one = (st, r, o) => Object.assign({ st, r, s: score(r), f: flags(r) }, o);
    const rows = [];
    students(c).forEach(st => { const L = by.get(st.stt) || [];
      if (!L.length) return rows.push({ st, r: null, s: null, f: [], vang: v.includes(st.stt) });
      rows.push(one(st, L[L.length - 1], { vang: v.includes(st.stt), nb: L.length }));
      L.slice(0, -1).reverse().forEach(r => rows.push(one(st, r, { dupOld: true }))); });
    lost.forEach(r => { const k = eff(r).stt, sb = r.read && r.read.sbd;
      rows.push(one({ stt: k, ten: k != null ? '(STT ' + k + ' không có trong danh sách)' : isExam(c) ? (sb ? '(SBD ' + sb + ' không có trong danh sách)' : '(chưa đọc được SBD)') : '(chưa đọc được STT)' }, r, { extra: true })); });
    return rows;
  }
  const edited = r => { const o = r && r.ov; if (!o) return false; return ['p1', 'p2', 'p3', 'p3s'].some(k => o[k] && Object.keys(o[k]).length) || o.stt !== undefined || (o.ma !== undefined && o.ma !== (r.read || {}).ma); };
  function needLook(x) { return lookK(x.f) < 99; } // một danh sách chung cho khung Rà soát lỗi, trang Kết quả và trang Can xem lai
  function rankF(x) { return needLook(x) ? lookK(x.f) : x.f.length ? 100 : 200; }
  function renderChDone() {
    const lops = S.lops.filter(c => R.some(r => r.cls === c));
    $('#chDoneBox').style.display = lops.length ? '' : 'none'; if (!lops.length) return;
    if (XV && !lops.includes(XV.cls)) XV = null;
    $('#chDone').innerHTML = lops.map(c => {
      const rows = stuRows(c), has = rows.filter(x => x.r), main = has.filter(x => !x.extra && !x.dupOld), ds = main.map(x => x.s.diem), nx = has.filter(needLook).length, chua = rows.filter(x => !x.r && !x.vang).length, open = XV && XV.cls === c;
      const nGan = has.filter(x => x.extra).length, nDup = has.filter(x => x.dupOld).length;
      const head = `<div class="ch"><b>${esc(c)}</b><span class="m">${main.length}/${students(c).length} em${has.length !== main.length ? ' · ' + has.length + ' bài' : ''}${ds.length ? ' · TB ' + fmt(ds.reduce((a, b) => a + b, 0) / ds.length) : ''}${nx ? ` · <span class="bad">⚠ ${nx} cần xem</span>` : ''}${nGan ? ` · <span class="bad">${nGan} bài chưa rõ học sinh</span>` : ''}${nDup ? ` · <span class="bad">${nDup} bài trùng</span>` : ''}</span><button data-xv="${esc(c)}">${open ? 'Thu gọn' : 'Xem &amp; sửa'}</button></div>`;
      if (!open) return `<div class="cl">${head}</div>`;
      const f = XV.f, pk = XV.pick, list = rows.filter(x => f === 'xem' ? x.r && (needLook(x) || x.extra || x.dupOld) : f === 'chua' ? !x.r && !x.vang : f === 'gan' ? x.extra : f === 'trung' ? x.r && (x.dupOld || x.nb > 1) : f === 'sua' ? x.r && edited(x.r) : true);
      const twice = sameFile(c);
      return `<div class="cl">${head}<div class="bd">${twice.length ? `<div class="banner bad">${twice.length} bài bị chấm 2 lần từ cùng một ảnh (chọn lại ảnh đã chấm). <button class="big del" data-xa="dfile">🗑 Xoá ${twice.length} bản chấm lần 2, giữ bài đã sửa/chấm trước</button></div>` : ''}${rsBox(c)}<button class="big sec" data-xa="all">↻ Chấm lại cả lớp</button>
        <div>${[['all', 'Tất cả', rows.length], ['xem', 'Cần xem lại', nx], ['gan', 'Chưa rõ học sinh', nGan], ['trung', 'Bài trùng', nDup], ['chua', 'Chưa có bài', chua], ['sua', '✎ Đã sửa tay', has.filter(x => edited(x.r)).length]].filter(([k, , n]) => n || ['all', 'xem', 'chua'].includes(k) || XV.f === k).map(([k, t, n]) => `<button class="chip ${f === k ? 'sel' : ''}" data-xf="${k}">${t}: <b>${n}</b></button>`).join('')}<button class="chip ${pk ? 'sel' : ''}" data-xa="pick">☑ Chọn nhiều em</button></div>
        ${pk ? `<div class="acts"><button class="go" data-xa="redo" ${pk.size ? '' : 'disabled'}>📷 Chấm lại ${pk.size} em</button><button class="del" data-xa="delm" ${pk.size ? '' : 'disabled'}>🗑 Xoá bài ${pk.size} em</button></div>` : ''}
        ${list.map(x => { const k = x.st.stt, sub = x.dupOld || x.extra; return `<div class="hr ${x.r && x.f.some(q => BLOCK.includes(q[0])) ? 'e' : x.r && needLook(x) ? 'w' : ''}">${pk && k != null && !sub ? `<input type="checkbox" data-xk="${k}" ${pk.has(k) ? 'checked' : ''}>` : ''}<span class="n">${x.dupOld ? '<span class="bad">↳ bài trùng (chụp/scan trước)</span>' : (x.extra ? '' : (k ?? '?') + '. ') + esc(x.st.ten) + (x.nb > 1 ? ` <span class="bad">· ${x.nb} bài</span>` : '')}${x.vang ? ' <span class="muted">· vắng</span>' : ''}${sub && x.r.src && x.r.src !== 'camera' ? ` <small class="muted">${esc(x.r.src)}</small>` : ''}</span>` +
          (x.r ? `<span class="d">${edited(x.r) ? '<small title="Đã sửa tay">✎ </small>' : ''}${fmt(x.s.diem)}</span><button data-xo="${x.r.id}">Xem</button>${k != null && !sub ? `<button data-xr="${k}">Chấm lại</button>` : ''}` : x.vang ? `<button data-xu="${k}">Bỏ vắng</button>` : `<button data-xr="${k}" title="Chụp bằng camera">📷 Chấm</button><button data-xi="${k}" title="Chọn ảnh scan của em này">📁 Ảnh</button><button data-xn="${k}">Vắng</button>`) + '</div>'; }).join('') || '<p class="help">Không có em nào.</p>'}</div></div>`;
    }).join('');
    fillCrops(); renderUp();
  }
  // ---- RÀ SOÁT LỖI THEO LOẠI: mỗi loại 1 mục kèm số bài, chạm để mở danh sách bài loại đó, sửa nhanh tại chỗ; loại xong thì tự ẩn ----
  const lookName = (k, ex) => ({ stt: 'Chưa rõ học sinh', dup: ex ? 'Trùng SBD' : 'Trùng STT', ma: 'Mã đề lỗi', maNham: 'Nghi tô nhầm mã đề', lop: 'Bài lớp khác', phong: 'Lẫn phòng', lech: 'Ảnh lệch, có thể đọc sót', multi: 'Tô nhiều ô', doubt: 'Tô mờ / vết tẩy', light: 'Tô nhạt (máy đã nhận)', trong: 'Bỏ trống câu (phần I, II)' })[k] || k;
  function lookGroups(c) { const has = stuRows(c).filter(x => x.r); return LOOK.map(([k]) => ({ k, L: has.filter(x => x.f.some(f => f[0] === k)).map(x => x.r) })).filter(g => g.L.length); }
  function rsBox(c) {
    const G = lookGroups(c), ex = isExam(c), FL = FAILS.filter(f => f.dot === S.dotId && f.cls === c);
    const gt = ghiBox(c);
    if (!G.length && !FL.length) { if (XV.rt !== 'ghi') XV.rt = null; return '<div class="rsBox ok">✔ Rà soát lỗi: không còn bài nào cần xem</div>' + (gt ? `<div class="rsBox nhe">${gt}</div>` : ''); }
    if (XV.rt && XV.rt !== 'ghi' && !G.some(g => g.k === XV.rt) && !(XV.rt === 'fail' && FL.length)) { const k = XV.rt; XV.rt = null; setTimeout(() => toast('✔ Xong mục ' + (k === 'fail' ? 'Ảnh chưa định vị được' : lookName(k, ex))), 0); }
    const tot = new Set([].concat(...G.map(g => g.L.map(r => r.id)))).size, opF = XV.rt === 'fail';
    // ảnh app không tự định vị được: mục đầu tiên – thầy cô chọn 4 góc để chấm
    const fl = FL.length ? `<button class="rsT red ${opF ? 'sel' : ''}" data-rt="fail"><span>Ảnh chưa định vị được</span><b>${FL.length} ảnh</b><i>${opF ? '▾' : '›'}</i></button>` + (opF ? `<div class="rsL"><p class="help">App không tự tìm được 4 góc phiếu. Bấm ✋ Chọn 4 góc, chạm 4 vạch đen ở góc phiếu (phiếu nằm ngang thì ⟳ Xoay trước) rồi Lưu.</p>${FL.map(failRow).join('')}</div>` : '') : '';
    return `<div class="rsBox"><div class="rsH">⚠ Rà soát lỗi – còn ${[tot ? `<b>${tot}</b> bài cần xem` : '', FL.length ? `<b>${FL.length}</b> ảnh chưa định vị được` : ''].filter(Boolean).join(', ')}. Chạm từng mục để sửa:</div>` + fl + G.map(g => { const op = XV.rt === g.k;
      return `<button class="rsT ${BLOCK.includes(g.k) ? 'red' : 'yel'} ${op ? 'sel' : ''}" data-rt="${g.k}"><span>${esc(lookName(g.k, ex))}</span><b>${g.L.length} bài</b><i>${op ? '▾' : '›'}</i></button>` + (op ? rsList(c, g) : ''); }).join('') + gt + '</div>';
  }
  // danh sách dài: hiện 30 mục đầu, bấm để xem tiếp (ảnh cắt nhiều quá làm máy yếu bị chậm)
  const cat = (L, f) => { const n = XV.n || 30; return L.slice(0, n).map(f).join('') + (L.length > n ? `<button class="big sec" data-xa="them">Xem thêm ${Math.min(30, L.length - n)} mục (còn ${L.length - n})</button>` : ''); };
  function rsList(c, g) {
    return `<div class="rsL"><button class="big go" data-xa="rsk" data-k="${g.k}">▶ Mở lần lượt ${g.L.length} bài (Lưu là sang bài tiếp)</button>` + (['light', 'trong'].includes(g.k) ? `<button class="big sec" data-xa="giuhet" data-k="${g.k}">✓ ${g.k === 'light' ? 'Máy đọc đúng, giữ nguyên' : 'Đúng là bỏ trống, giữ nguyên'} cả ${g.L.length} bài</button>` : '') + cat(g.L, r => rsItem(c, g.k, r)) + '</div>';
  }
  function rsItem(c, k, r) {
    const s = score(r), e = eff(r), nm = e.stt != null ? (nameOf(c, e.stt) || 'STT ' + e.stt) : 'Chưa rõ học sinh', f = flags(r).find(x => x[0] === k), ex = isExam(c);
    let fix = '';
    if (k === 'stt') fix = `<img class="rsC rsHd" data-crop="${r.id}|hd" alt="" title="Chạm để phóng to"><div class="dupF"><input data-rsf="${r.id}" inputmode="numeric" placeholder="Gõ ${ex ? 'SBD' : 'STT'} trên phiếu"><button data-rsok="${r.id}">Đổi</button></div>` + goiYHtml(r, x => `data-rsg="${r.id}|${x.stt}"`);
    if (k === 'dup') fix = goiYHtml(r, x => `data-rsg="${r.id}|${x.stt}"`);
    if (['multi', 'doubt', 'light', 'trong'].includes(k)) fix = cauLoi(s, k).map(({ id, lb, x }) => { const [p, i, j] = id.split(':');
      if (p === 'p3') return `<div class="rsQ tl"><img class="rsC" data-crop="${r.id}|t|${i}" alt="Ảnh ${lb}"><div class="rsTl"><b>${lb}</b>${coGhi(r) ? `<img class="rsC ghi" data-crop="${r.id}|g|${i}" alt="Số học sinh ghi">` : ''}<small>App đọc: <b>${esc(tlTxt(r.read.p3[i]))}</b></small><div class="dupF"><input data-rst="${r.id}|${i}" type="text" inputmode="decimal" autocomplete="off" value="${esc(x.state === 'ok' ? x.str : tlGuess(r, +i))}" placeholder="Số em đã tô"><button data-rstok="${r.id}|${i}">✔</button><button data-rstok="${r.id}|${i}|0">Trống</button></div></div></div>`;
      const q = p === 'p1' ? i : i + '.' + j;
      return `<div class="rsQ"><img class="rsC" data-crop="${r.id}|${p === 'p1' ? 'q' : 's'}|${q}" alt="Ảnh ${lb}"><div class="rsAB"><b>${lb}</b>${(p === 'p1' ? 'ABCD' : 'ĐS').split('').map((L, n) => `<button data-rsp="${r.id}|${q}|${n}" class="${x.pick === n || (x.pick2 || []).includes(n) ? 'on' : ''}">${L}</button>`).join('')}<button data-rsp="${r.id}|${q}|-1">Trống</button></div></div>`; }).join('');
    const keep = ['multi', 'doubt', 'lech', 'light', 'trong'].includes(k) ? `<button data-rskeep="${r.id}" data-k="${k}">Giữ nguyên như máy đọc</button>` : '';
    return `<div class="rsI"><div><b>${esc(nm)}</b> <small class="muted">${esc(srcName(r))} · mã ${e.ma != null ? pad3(e.ma) : '?'} · ${fmt(s.diem)} điểm</small>${f ? `<br><small class="bad">${esc(f[1].replace(/\s*\(.*?\)/, ''))}</small>` : ''}</div>${fix}<div class="dupB"><button data-xo="${r.id}">Mở bài</button>${keep}</div></div>`;
  }
  // ảnh cắt (vùng SBD + mã đề, hoặc 1 câu phần I) cho danh sách rà soát
  function cropRect(img, rec, a, maxW) {
    const tp = TPL.get(rec.tpl), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, kx = iw / tp.W, ky = ih / tp.H;
    const x0 = Math.max(0, a[0]), y0 = Math.max(0, a[1]), w = (Math.min(tp.W, a[2]) - x0) * kx, h = (Math.min(tp.H, a[3]) - y0) * ky, z = Math.min(1.5, maxW / w), c = document.createElement('canvas');
    c.width = Math.round(w * z); c.height = Math.round(h * z); c.getContext('2d').drawImage(img, x0 * kx, y0 * ky, w, h, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85);
  }
  async function fillCrops(o) {
    const L = [...document.querySelectorAll((o || '#chDone') + ' img[data-crop]')]; if (!L.length) return; const cache = new Map();
    for (const el of L) {
      const [id, kind, qi] = el.dataset.crop.split('|'), r = R.find(x => x.id === id); if (!r) continue;
      if (!cache.has(id)) { const b = await idbGet(id); cache.set(id, b ? await blobToImg(b) : null); }
      const img = cache.get(id); if (!img || !el.isConnected) continue; const tp = TPL.get(r.tpl);
      if (kind === 'id') el.src = cropId(img, r);
      else if (kind === 'hd') { const ys = tp.p1.flat().map(b => b.y), r0 = tp.p1[0][0].r; el.src = cropRect(img, r, [0, 0, tp.W, Math.min(...ys) - r0 * 6], 1600); }
      else if (kind === 't') el.src = cropRect(img, r, vungTl(tp, +qi), 420);
      else if (kind === 'g') el.src = cropRect(img, r, vungGhi(tp, +qi), 300);
      else if (kind === 's') { const [i, j] = qi.split('.').map(Number), bs = tp.p2[i][j], rr = bs[0].r, xs = bs.map(b => b.x), ys = bs.map(b => b.y);
        el.src = cropRect(img, r, [Math.min(...xs) - rr * 5, Math.min(...ys) - rr * 1.8, Math.max(...xs) + rr * 1.8, Math.max(...ys) + rr * 1.8], 260); }
      else { const bs = tp.p1[+qi]; if (!bs) continue; const rr = bs[0].r, xs = bs.map(b => b.x), ys = bs.map(b => b.y);
        el.src = cropRect(img, r, [Math.min(...xs) - rr * 4.5, Math.min(...ys) - rr * 1.8, Math.max(...xs) + rr * 1.8, Math.max(...ys) + rr * 1.8], 260); }
    }
    cache.forEach(i => i && URL.revokeObjectURL(i.src));
  }
  // vùng ảnh của một câu trả lời ngắn (cả cột ô tô) và của riêng hàng ô học sinh ghi số (chỉ phiếu Bộ có)
  const coGhi = r => !!TPL.get(r.tpl).official;
  function vungTl(tp, k) { const bs = tp.p3[k].flat(), xs = bs.map(b => b.x), ys = bs.map(b => b.y), q = bs[0].r; return [Math.min(...xs) - q * 4, Math.min(...ys) - q * (tp.official ? 7 : 2), Math.max(...xs) + q * 2, Math.max(...ys) + q * 2]; }
  function vungGhi(tp, k) { const q = tp.p3[k], r = q[0][0].r, y = q[0][0].y; return [q[0][0].x - r * 2, y - r * 6.2, q[q.length - 1][0].x + r * 2, y - r * 1.5]; }
  // ---- GỢI Ý HỌC SINH: số tô không có trong danh sách hoặc trùng em khác → các em CÒN THIẾU BÀI có số chỉ lệch một chữ số (hay đảo hai số cạnh nhau).
  // Chỉ gợi ý; thầy cô đối chiếu tên trên phiếu rồi bấm mới gán.
  function goiY(r) {
    const c = r.cls, ex = isExam(c), co = new Set(R.filter(o => o.cls === c && o.id !== r.id).map(o => eff(o).stt)), v = (S.vang && S.vang[c]) || [], thieu = students(c).filter(x => !co.has(x.stt) && !v.includes(x.stt));
    const so = ex ? onlyDg(r.read.sbd) : r.read.stt != null ? pad2(r.read.stt) : ''; if (!so) return thieu.length <= 3 ? { L: thieu, con: 1 } : { L: [] };
    const gan = t => { if (t.length !== so.length || t === so) return false; const d = [...t].map((x, i) => x !== so[i] ? i : -1).filter(i => i >= 0); return d.length === 1 || d.length === 2 && d[1] === d[0] + 1 && t[d[0]] === so[d[1]] && t[d[1]] === so[d[0]]; };
    const L = thieu.filter(x => gan(ex ? onlyDg(x.sbd) : pad2(x.stt))); return L.length && L.length <= 4 ? { L, so } : L.length || thieu.length > 3 ? { L: [] } : { L: thieu, con: 1 };
  }
  function goiYHtml(r, at) {
    const g = goiY(r); if (!g.L.length) return ''; const ex = isExam(r.cls);
    return `<div class="goiY"><small>${g.con ? 'Lớp chỉ còn thiếu bài của:' : `Phiếu tô ${esc(g.so)}. Em còn thiếu bài có ${ex ? 'SBD' : 'STT'} gần giống:`}</small>${g.L.map(x => `<button ${at(x)}>${esc(ex && x.sbd ? x.sbd : x.stt + '.')} ${esc(x.ten)}${x.lop ? ' · ' + esc(x.lop) : ''}</button>`).join('')}<small>Đối chiếu tên trên phiếu rồi bấm để gán.</small></div>`;
  }
  // ---- GHI ĐÚNG, TÔ SAI: câu trả lời ngắn tô sai đáp án, thầy cô xem số ghi tay rồi cho điểm hay không tuỳ thầy cô.
  // App chấm theo ô tô; nhóm này không bắt buộc, không tính vào "còn N bài cần xem". ov.gtBo[k] = giờ bỏ qua; ov.gtNhan[k] = [số chấp nhận, giờ]
  function nhanGhi(r, k) { const ov = r.ov || {}, n = ov.gtNhan && ov.gtNhan[k]; return n && ov.p3s && ov.p3s[k] === n[0] ? n : null; }
  function lech1(a, b) { // tô lệch đáp án một chữ số (sai, thừa, thiếu một ô) hoặc đảo hai ô cạnh nhau
    if (a === b) return true; const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return false;
    let i = 0; while (i < m && i < n && a[i] === b[i]) i++; if (m === n) return a.slice(i + 1) === b.slice(i + 1) || a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
    return m > n ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  function ghiCau(c) { // { gan: tô gần đúng, khac: tô sai khác, bo: số câu đã bỏ qua, nhan: số câu đã cộng }
    const o = { gan: [], khac: [], bo: [], nhan: [] };
    R.forEach(r => { if (r.cls !== c || !coGhi(r)) return; const s = score(r); if (!s.hasKey) return;
      s.i3.forEach((x, k) => { if (k >= s.n3) return; const n = nhanGhi(r, k); if (n) return o.nhan.push({ r, k, t: n[1] });
        if (x.correct || x.fixed || x.state === 'blank') return; const b = r.ov && r.ov.gtBo && r.ov.gtBo[k]; if (b) return o.bo.push({ r, k, t: b });
        const g = tlGuess(r, k), key = String(x.key); (key.length > 1 && lech1(g, key) ? o.gan : o.khac).push({ r, k, x, g, key }); }); });
    return o;
  }
  const dotCuoi = L => { const t = Math.max(0, ...L.map(x => x.t)); return L.filter(x => x.t === t); };
  const congGhi = ({ r, k, key }) => score(Object.assign({}, r, { ov: Object.assign({}, r.ov, { p3s: Object.assign({}, (r.ov || {}).p3s, { [k]: key }) }) })).diem;
  const tenBai = r => { const t = eff(r).stt; return t != null && nameOf(r.cls, t) || 'Chưa rõ học sinh'; };
  function ghiBox(c) {
    const g = ghiCau(c), n = g.gan.length + g.khac.length, op = XV.rt === 'ghi', bo = dotCuoi(g.bo), nh = dotCuoi(g.nhan); if (!n && !bo.length && !nh.length) return '';
    const L = g.gan.concat(XV.gk || !g.gan.length ? g.khac : []);
    return `<button class="rsT nhe ${op ? 'sel' : ''}" data-rt="ghi"><span>Ghi đúng, tô sai? <small>trả lời ngắn, xem thêm</small></span><b>${n} câu</b><i>${op ? '▾' : '›'}</i></button>` + (!op ? '' : `<div class="rsL"><p class="help">Câu trả lời ngắn <b>tô sai đáp án</b>. App chấm theo ô tô nên các câu này chưa có điểm. Em nào ghi đúng số mà tô nhầm ô thì thầy cô quyết định có cho điểm hay không. Không xem nhóm này vẫn xuất điểm bình thường.</p>` +
      (L.length ? `<div class="dupB"><button data-xa="ghinhan">✓ Chấp nhận hết…</button><button data-xa="ghibo">Bỏ qua hết nhóm này</button></div>` : '') +
      (nh.length ? `<div class="hoan">Đã cộng điểm ${nh.length} câu theo số ghi. <button data-xa="ghihoan" data-k="nhan">↶ Hoàn tác</button></div>` : '') + (bo.length ? `<div class="hoan">Đã bỏ qua ${bo.length} câu, điểm giữ nguyên. <button data-xa="ghihoan" data-k="bo">↶ Hoàn tác</button></div>` : '') +
      (g.gan.length ? `<p class="help"><b>Tô chỉ lệch đáp án một ô (${g.gan.length})</b>, dễ là tô nhầm nhất:</p>` : '') +
      cat(L, (y, i) => { const d0 = score(y.r).diem; return (i === g.gan.length && i ? `<p class="help"><b>Các câu tô sai khác (${g.khac.length})</b></p>` : '') + `<div class="rsI"><div><b>${esc(tenBai(y.r))}</b> <small class="muted">${esc(srcName(y.r))} · mã ${pad3(eff(y.r).ma)}</small></div><div class="rsQ tl"><img class="rsC" data-crop="${y.r.id}|t|${y.k}" alt="Ảnh ô tô"><div class="rsTl"><b>TL ngắn ${y.k + 1}</b><img class="rsC ghi" data-crop="${y.r.id}|g|${y.k}" alt="Số học sinh ghi"><small>Tô: <b>${esc(tlTxt(eff(y.r).p3[y.k]))}</b> · Đáp án: <b>${esc(y.key)}</b></small><small>Cho điểm thì ${fmt(d0)} → <b>${fmt(congGhi(y))}</b></small><div class="dupB"><button data-gnhan="${y.r.id}|${y.k}">✓ Cho điểm</button><button data-gbo="${y.r.id}|${y.k}">Giữ nguyên</button><button data-xo="${y.r.id}">Mở bài</button></div></div></div></div>`; }) +
      (g.gan.length && g.khac.length && !XV.gk ? `<button class="big sec" data-xa="ghikhac">Xem thêm ${g.khac.length} câu tô sai khác</button>` : '') + '</div>');
  }
  const ghiXong = m => { saveRes(); renderResults(); toast(m); };
  function ghiNhan(L) { const t = Date.now(); L.forEach(({ r, k, key }) => { const ov = r.ov = r.ov || {}; (ov.p3s = ov.p3s || {})[k] = key; (ov.gtNhan = ov.gtNhan || {})[k] = [key, t]; ghiSua(r, 'p3:' + k); }); ghiXong('Đã cộng điểm ' + L.length + ' câu theo số ghi'); }
  function ghiBo(L) { const t = Date.now(); L.forEach(({ r, k }) => { const ov = r.ov = r.ov || {}; (ov.gtBo = ov.gtBo || {})[k] = t; }); ghiXong('Đã bỏ qua ' + L.length + ' câu, điểm giữ nguyên'); }
  function ghiHoan(c, k) { const L = dotCuoi(ghiCau(c)[k]); L.forEach(({ r, k: q }) => { if (k === 'bo') delete r.ov.gtBo[q]; else { delete r.ov.p3s[q]; delete r.ov.gtNhan[q]; if (r.nk) delete r.nk['p3:' + q]; } }); ghiXong('Đã hoàn tác ' + L.length + ' câu'); }
  async function ghiNhanHet(c) { // bảng xem nhanh: tick từng câu rồi mới cộng. App chưa tự đọc chữ viết tay nên không tick sẵn câu nào
    const g = ghiCau(c), L = g.gan.concat(XV.gk || !g.gan.length ? g.khac : []), ch = new Set(); if (!L.length) return;
    const nut = () => { const b = $('#askBody [data-ask="0"]'); if (b) { b.textContent = ch.size ? `✓ Cộng điểm cho ${ch.size} câu` : 'Chưa tick câu nào'; b.disabled = !ch.size; } $$('#askBody [data-gt]').forEach(x => x.checked = ch.has(+x.dataset.gt)); };
    const p = ask(`<h3>Chấp nhận các câu ghi đúng, tô sai</h3><p class="help">Tick câu nào học sinh <b>ghi đúng đáp án</b>. App chưa tự đọc chữ viết tay nên không tick sẵn câu nào.</p><p><button data-gtall>Tick hết ${L.length} câu</button> <button data-gt0>Bỏ tick hết</button></p><div class="lst gtB">${L.map((y, i) => `<label class="gtR"><input type="checkbox" data-gt="${i}"><span class="n"><b>${esc(tenBai(y.r))}</b><small>Câu ${y.k + 1} · tô ${esc(tlTxt(eff(y.r).p3[y.k]))}</small></span><img data-crop="${y.r.id}|g|${y.k}" alt="Số ghi"><span class="d">Đáp án <b>${esc(y.key)}</b><small>Điểm ${fmt(score(y.r).diem)} → ${fmt(congGhi(y))}</small></span></label>`).join('')}</div>`, ['Chưa tick câu nào', 'Huỷ']);
    const bd = $('#askBody'); bd.onchange = e => { const i = e.target.dataset.gt; if (i == null) return; e.target.checked ? ch.add(+i) : ch.delete(+i); nut(); };
    bd.onclick = e => { if (e.target.closest('[data-gtall]')) { L.forEach((_, i) => ch.add(i)); nut(); } else if (e.target.closest('[data-gt0]')) { ch.clear(); nut(); } };
    nut(); fillCrops('#askBody'); const k = await p; bd.onchange = bd.onclick = null; if (k === 0 && ch.size) ghiNhan([...ch].map(i => L[i]));
  }
  function rsSetStt(r, q) {
    q = onlyDg(q); if (!q) return toast('Gõ số trên phiếu', 1);
    const ex = isExam(r.cls), L = students(r.cls), stu = ex ? L.find(x => onlyDg(x.sbd) === q) : L.find(x => x.stt === +q);
    if (!stu) return toast((ex ? 'SBD ' : 'STT ') + q + ' không có trong danh sách', 1);
    r.ov = r.ov || {}; r.ov.stt = stu.stt; ghiSua(r, 'stt'); persist(r); toast('Đã gán bài cho ' + stu.ten);
  }
  // ---- bài trùng SBD/STT: hiện đủ các bài cùng SBD ngay dưới tên, ảnh cắt vùng SBD + mã đề để so, sửa SBD tại chỗ ----
  function dupGroup(rec) { const st = eff(rec).stt; return st == null ? [] : R.filter(o => o.id !== rec.id && o.cls === rec.cls && eff(o).stt === st); }
  function idArea(tp) {
    const bs = [...(tp.sbd || tp.stt || []).flat(), ...(tp.ma || []).flat()]; if (!bs.length) return null;
    const p = bs[0].r * 2.4, xs = bs.map(b => b.x), ys = bs.map(b => b.y);
    return [Math.max(0, Math.min(...xs) - p), Math.max(0, Math.min(...ys) - p * 1.6), Math.min(tp.W, Math.max(...xs) + p), Math.min(tp.H, Math.max(...ys) + p)];
  }
  function cropId(img, rec) {
    const tp = TPL.get(rec.tpl), a = idArea(tp); if (!img || !a) return '';
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, kx = iw / tp.W, ky = ih / tp.H;
    const w = (a[2] - a[0]) * kx, h = (a[3] - a[1]) * ky, z = Math.min(1, 520 / w), c = document.createElement('canvas');
    c.width = Math.round(w * z); c.height = Math.round(h * z); c.getContext('2d').drawImage(img, a[0] * kx, a[1] * ky, w, h, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .85);
  }
  const ansKey = r => { const e = eff(r); return JSON.stringify([e.ma, e.p1.map(x => x.pick), e.p2.map(q => q.map(x => x.pick)), e.p3.map(x => x.str)]); };
  const srcName = r => r.src === 'camera' ? 'chụp camera ' + new Date(r.t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : r.src === 'key' ? 'phiếu đáp án' : 'ảnh ' + r.src;
  async function renderDup(rec) {
    const el = $('#rvDup'), g = dupGroup(rec), tok = el._tok = {};
    if (!g.length) { el.innerHTML = ''; return; }
    const ex = isExam(rec.cls), st = stuOf(rec.cls, eff(rec).stt), all = [rec, ...g], k0 = ansKey(rec);
    const imgs = await Promise.all(all.map(async r => r === rec ? cur.base : (async () => { const b = await idbGet(r.id); return b ? blobToImg(b) : null; })()));
    if (el._tok !== tok) return;
    const nm = ex ? 'SBD' : 'STT';
    el.innerHTML = `<div class="dupH">⚠ Trùng ${nm} ${esc(ex && st && st.sbd ? st.sbd : String(eff(rec).stt))} – ${esc(st ? st.ten : '')}: <b>${all.length} bài</b></div>
      <p class="help">So số tô trên phiếu với ${nm} app đọc. Bài nào đọc sai thì gõ ${nm} đúng ở bài đó – bài còn lại sẽ hết trùng.</p>` +
      all.map((r, i) => { const same = r !== rec && ansKey(r) === k0, s = score(r), u = cropId(imgs[i], r); if (imgs[i] && r !== rec) URL.revokeObjectURL(imgs[i].src);
        return `<div class="dupR ${r === rec ? 'me' : ''}">${u ? `<img src="${u}" alt="">` : '<div class="muted">(không còn ảnh)</div>'}<div class="dupI">
          <b>${r === rec ? 'Bài đang xem' : 'Bài ' + (i + 1)}</b> · ${esc(srcName(r))} · mã ${s.e.ma != null ? pad3(s.e.ma) : '?'} · <b>${fmt(s.diem)}</b> điểm
          ${same ? '<div class="bad">Giống hệt bài đang xem – có thể phiếu bị scan 2 lần</div>' : ''}
          <div class="dupF"><input data-dsf="${r.id}" inputmode="numeric" placeholder="Gõ ${nm} đúng trên phiếu"><button data-dsok="${r.id}">Đổi</button></div>${goiYHtml(r, x => `data-dsg="${r.id}|${x.stt}"`)}
          <div class="dupB">${r !== rec && !cur.isNew ? `<button data-dopen="${r.id}">Mở bài này</button>` : ''}${same ? `<button class="del" data-ddel="${r.id}">🗑 Xoá bản thừa</button>` : ''}</div></div></div>`; }).join('');
  }
  function ganStt(r, stt) { const ten = nameOf(r.cls, stt) || ''; r.ov = r.ov || {}; r.ov.stt = stt; ghiSua(r, 'stt'); if (cur && r === cur.rec) afterEdit(); else { persist(r); if (cur) renderReview(); } toast('Đã gán bài ' + srcName(r) + ' cho ' + ten); }
  function dupSet(id) {
    const r = cur && (cur.rec.id === id ? cur.rec : R.find(x => x.id === id)); if (!r) return;
    const inp = $(`#rvDup [data-dsf="${id}"]`), q = onlyDg(inp && inp.value); if (!q) { toast('Gõ số trên phiếu', 1); return inp && inp.focus(); }
    const ex = isExam(r.cls), L = students(r.cls), stu = ex ? L.find(x => onlyDg(x.sbd) === q) : L.find(x => x.stt === +q);
    if (!stu) { toast((ex ? 'SBD ' : 'STT ') + q + ' không có trong danh sách', 1); return; }
    r.ov = r.ov || {}; r.ov.stt = stu.stt; ghiSua(r, 'stt');
    if (r === cur.rec) afterEdit(); else { persist(r); renderReview(); }
    toast('Đã chuyển bài ' + srcName(r) + ' sang ' + stu.ten);
  }
  $('#rvDup').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !cur) return;
    if (b.dataset.dsok) return dupSet(b.dataset.dsok);
    if (b.dataset.dsg) { const [id, st] = b.dataset.dsg.split('|'), r = cur.rec.id === id ? cur.rec : R.find(x => x.id === id); return r && ganStt(r, +st); }
    if (b.dataset.dopen) { const r = R.find(x => x.id === b.dataset.dopen), nv = cur.nav, tit = cur.navTit; if (!r) return; closeReview(); return openRec(r, nv).then(() => { if (cur) { cur.navTit = tit; if (nv && !nv.includes(r.id)) cur.nav = null; renderNav(); } }); }
    if (b.dataset.ddel) { const r = R.find(x => x.id === b.dataset.ddel); if (!r || !confirm('Xoá bài ' + srcName(r) + ' (bản scan thừa)?')) return;
      await boRac([r], 'xoá bản thừa'); R = R.filter(x => x.id !== r.id); saveRes(); renderResults(); if (cur.nav) cur.nav = cur.nav.filter(x => x !== r.id); renderReview(); toast('Đã xoá bản thừa'); }
  });
  $('#rvDup').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.dsf) { e.preventDefault(); dupSet(e.target.dataset.dsf); } });
  async function openRec(rec, nav) {
    const blob = await idbGet(rec.id), img = blob ? await blobToImg(blob) : null;
    if (!img) { toast('Không còn ảnh của bài này', 1); return; }
    openReview(rec, img, false); if (nav && nav.length > 1) { cur.nav = nav; renderNav(); }
  }
  // câu đầu tiên cần thầy cô xem (khi lỗi đứng đầu của bài là lỗi ở câu, không phải SBD, mã đề, ảnh lệch)
  function cauCanSua(rec) {
    const f = flags(rec), k0 = (LOOK[lookK(f)] || [])[0]; if (!['multi', 'doubt', 'light', 'trong'].includes(k0)) return null;
    const c = cauLoi(score(rec), k0)[0]; return c ? c.id : null;
  }
  // các câu thuộc một loại lỗi: { id: 'p1:3' | 'p2:0:2' | 'p3:1', lb, x }
  function cauLoi(s, k) {
    const co = (x, p3) => !x.fixed && (k === 'light' ? !!x.light : k === 'trong' ? !p3 && x.state === 'blank' && x.key >= 0 : k === 'multi' ? x.state === 'multi' || x.state === 'invalid' : x.state === 'doubt'), out = [];
    s.i1.forEach((x, i) => { if (!s.ngoai(0, i) && co(x)) out.push({ id: 'p1:' + i, lb: 'Câu ' + (i + 1), x }); });
    s.i2.forEach((q, i) => { if (!s.ngoai(1, i)) q.items.forEach((x, j) => { if (co(x)) out.push({ id: 'p2:' + i + ':' + j, lb: 'Đ/S ' + (i + 1) + 'abcd'[j], x }); }); });
    s.i3.forEach((x, i) => { if (!s.ngoai(2, i) && co(x, 1)) out.push({ id: 'p3:' + i, lb: 'TL ngắn ' + (i + 1), x }); });
    return out;
  }
  // đi lần lượt các bài (danh sách đang lọc / các bài cần rà soát)
  function renderNav() {
    const el = $('#rvNav'), nv = cur && cur.nav, x = cur && !cur.isNew && !cur.rec.isKey ? '<button data-nav="x" class="x" title="Đóng, về danh sách">✕ Đóng</button>' : '';
    if (!nv) { el.innerHTML = x ? x + '<span></span>' : ''; el.style.display = x ? '' : 'none'; return; }
    const i = nv.indexOf(cur.rec.id); el.style.display = '';
    el.innerHTML = x + `<button data-nav="-1" ${i <= 0 ? 'disabled' : ''}>‹ Trước</button><span>${i + 1}/${nv.length}${cur.navTit ? ' · ' + esc(cur.navTit) : ''}</span><button data-nav="1" ${i >= nv.length - 1 ? 'disabled' : ''}>Tiếp ›</button>`;
  }
  $('#rvWhy').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { const f = $(`#rvFlags [data-act="${b.dataset.act}"]`); if (f) f.click(); return; } if (!e.target.closest('[data-why]')) return; e.preventDefault(); const f = $('#rvFlags'), n = $('#rvFind');
    { const c = !cur.rec.isKey && cauCanSua(cur.rec); if (c) { stopAuto(); cur.gsel = c; renderGrid(score(cur.rec)); $('#rvPick').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } } (n && n.closest('.rvFind').classList.contains('need') ? n.closest('.rvFind') : f).scrollIntoView({ behavior: 'smooth', block: 'center' }); f.classList.remove('blink'); void f.offsetWidth; f.classList.add('blink'); });
  $('#rvNav').addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (!b || !cur) return;
    if (b.dataset.nav === 'x') { closeReview(); renderAll(); return; } if (!cur.nav) return;
    const nv = cur.nav, tit = cur.navTit, i = nv.indexOf(cur.rec.id) + +b.dataset.nav, rec = R.find(x => x.id === nv[i]); if (!rec) return;
    closeReview(); openRec(rec, nv).then(() => { if (cur) { cur.navTit = tit; renderNav(); } }); });
  // rà soát lần lượt mọi bài cần xem của một lớp (sau khi chấm ảnh scan, hoặc bấm ▶ Rà soát)
  // thứ tự rà soát: bài chưa rõ học sinh / trùng (sửa SBD trước), rồi mã đề, rồi từng câu; bài trùng cùng SBD đứng cạnh nhau
  // bài chấm từ cùng một tệp ảnh (cùng tên) hơn 1 lần: giữ 1 bài mỗi ảnh (ưu tiên bài đã sửa tay, rồi bài chấm trước), trả về id các bản thừa
  function sameFile(c) {
    const by = new Map(); R.forEach(r => { if (r.cls !== c || !r.src || r.src === 'camera' || r.src === 'key') return; (by.get(r.src) || by.set(r.src, []).get(r.src)).push(r); });
    const out = []; by.forEach(L => { if (L.length < 2) return; L.sort((a, b) => (edited(b) ? 1 : 0) - (edited(a) ? 1 : 0) || a.t - b.t); L.slice(1).forEach(r => out.push(r.id)); }); return out;
  }
  function reviewQueue(c) {
    return stuRows(c).filter(x => x.r && (needLook(x) || x.extra || x.dupOld)).map((x, i) => ({ id: x.r.id, k: lookK(flags(x.r)), stt: eff(x.r).stt ?? 1e9, i }))
      .sort((a, b) => a.k - b.k || (a.k === 1 ? a.stt - b.stt : 0) || a.i - b.i).map(x => x.id);
  }
  // tóm tắt lý do: "2 trùng · 1 chưa rõ học sinh · 5 tô nhiều ô"
  function lookSum(ids) {
    const n = {}; ids.forEach(id => { const r = R.find(x => x.id === id); const k = r ? lookK(flags(r)) : 99; n[k] = (n[k] || 0) + 1; });
    return Object.keys(n).sort((a, b) => a - b).map(k => n[k] + ' ' + (LOOK[k] ? LOOK[k][1] : 'khác')).join(' · ');
  }
  function startReview(c) { const q = reviewQueue(c); if (!q.length) return toast('Không còn bài nào cần rà soát', 0);
    const rec = R.find(x => x.id === q[0]); openRec(rec, q).then(() => { if (cur) { cur.nav = q; cur.navTit = 'rà soát'; renderNav(); } }); }
  async function rsTl(t) { // sửa câu trả lời ngắn ngay trong khung rà soát
    const [id, q, o] = t.split('|'), k = +q, r = R.find(x => x.id === id), i = $(`#chDone [data-rst="${id}|${k}"]`); if (!r) return;
    const v = o === '0' ? '' : chuanTl(i && i.value); if (o !== '0' && !/^-?\d+(,\d+)?$/.test(v)) { toast('Chỉ gõ số, vd 600 hoặc -1,5', 1); return i && i.focus(); }
    const b = await idbGet(id), img = b ? await blobToImg(b) : null, ok = await hoiTl(r, k, v, img); if (img) URL.revokeObjectURL(img.src); if (!ok) { const j = $(`#chDone [data-rst="${id}|${k}"]`); return j && j.focus(); }
    r.ov = r.ov || {}; (r.ov.p3s = r.ov.p3s || {})[k] = v; ghiSua(r, 'p3:' + k); persist(r); toast('TL ngắn ' + (k + 1) + ': ' + (v || 'bỏ trống'));
  }
  $('#chDone').addEventListener('keydown', e => { const t = e.target.closest('[data-rst]'); if (t && e.key === 'Enter') { e.preventDefault(); rsTl(t.dataset.rst); return; } const i = e.target.closest('[data-rsf]'); if (!i || e.key !== 'Enter') return; e.preventDefault(); const r = R.find(x => x.id === i.dataset.rsf); if (r) rsSetStt(r, i.value); });
  $('#chDone').addEventListener('click', async e => {
    const zi = e.target.closest('img.rsHd, img.rsId'); if (zi && zi.src) { $('#helpBody').innerHTML = `<p class="help">Phần đầu phiếu – kéo ngang/dọc để xem, chụm 2 ngón để phóng to.</p><div style="overflow:auto"><img src="${zi.src}" style="width:180%;max-width:none;border:1px solid #ccc"></div>`; $('#helpModal').classList.add('show'); return; }
    const b = e.target.closest('button, input'); if (!b) return;
    if (b.dataset.xv != null) { XV = XV && XV.cls === b.dataset.xv ? null : { cls: b.dataset.xv, f: 'all', pick: null }; return renderChDone(); }
    if (!XV) return; const c = XV.cls;
    if (b.dataset.xf) { XV.f = b.dataset.xf; return renderChDone(); }
    if (b.dataset.xk != null) { const k = +b.dataset.xk; if (b.checked) XV.pick.add(k); else XV.pick.delete(k); return renderChDone(); }
    if (b.dataset.xo) { const rec = R.find(r => r.id === b.dataset.xo); const nav = [...$('#chDone').querySelectorAll('button[data-xo]')].map(x => x.dataset.xo); return rec && openRec(rec, nav); }
    if (b.dataset.xa === 'rs') return startReview(c);
    if (b.dataset.xr != null) return retake(c, [+b.dataset.xr]);
    if (b.dataset.xi != null) return pickFileFor(c, +b.dataset.xi);
    if (b.dataset.xn != null) { S.vang = S.vang || {}; (S.vang[c] = S.vang[c] || []).push(+b.dataset.xn); saveCfg(); renderAll(); maybeAskDone(); return; }
    if (b.dataset.xu != null) { S.vang[c] = (S.vang[c] || []).filter(x => x !== +b.dataset.xu); saveCfg(); return renderAll(); }
    if (b.dataset.rt) { XV.rt = XV.rt === b.dataset.rt ? null : b.dataset.rt; XV.n = 0; XV.gk = 0; return renderChDone(); }
    if (b.dataset.rsok) { const r = R.find(x => x.id === b.dataset.rsok), i = $(`#chDone [data-rsf="${b.dataset.rsok}"]`); return r && rsSetStt(r, i && i.value); }
    if (b.dataset.rsp) { const [id, qi, j] = b.dataset.rsp.split('|'), r = R.find(x => x.id === id); if (!r) return; r.ov = r.ov || {}; const [i, y] = qi.split('.');
      if (y == null) { (r.ov.p1 = r.ov.p1 || {})[+i] = +j; ghiSua(r, 'p1:' + i); } else { (r.ov.p2 = r.ov.p2 || {})[+i * 4 + +y] = +j; ghiSua(r, 'p2:' + i + ':' + y); }
      persist(r); return toast((y == null ? 'Câu ' + (+i + 1) : 'Đ/S ' + (+i + 1) + 'abcd'[+y]) + ': ' + (+j < 0 ? 'bỏ trống' : (y == null ? 'ABCD' : 'ĐS')[+j])); }
    if (b.dataset.rsg) { const [id, st] = b.dataset.rsg.split('|'), r = R.find(x => x.id === id); return r && ganStt(r, +st); }
    if (b.dataset.rstok) return rsTl(b.dataset.rstok);
    if (b.dataset.gnhan || b.dataset.gbo) { const [id, k] = (b.dataset.gnhan || b.dataset.gbo).split('|'), g = ghiCau(c), y = g.gan.concat(g.khac).find(x => x.r.id === id && x.k === +k); return y && (b.dataset.gnhan ? ghiNhan([y]) : ghiBo([y])); }
    if (b.dataset.rskeep) { const r = R.find(x => x.id === b.dataset.rskeep); if (!r) return; r.ov = r.ov || {}; if (['lech', 'light', 'trong'].includes(b.dataset.k)) r.ov[b.dataset.k + 'Ok'] = true; else { r.ov.multiOk = true; acceptDoubt(r); } persist(r); return; }
    const a = b.dataset.xa;
    if (a === 'them') { XV.n = (XV.n || 30) + 30; return renderChDone(); }
    if (a === 'giuhet') { const k = b.dataset.k, g = lookGroups(c).find(x => x.k === k); if (!g) return; g.L.forEach(r => { (r.ov = r.ov || {})[k + 'Ok'] = true; }); saveRes(); renderResults(); return toast('Đã giữ nguyên ' + g.L.length + ' bài như máy đọc'); }
    if (a === 'ghikhac') { XV.gk = 1; return renderChDone(); }
    if (a === 'ghinhan') return ghiNhanHet(c);
    if (a === 'ghibo') { const g = ghiCau(c); return ghiBo(g.gan.concat(g.khac)); }
    if (a === 'ghihoan') return ghiHoan(c, b.dataset.k);
    if (a === 'rsk') { const g = lookGroups(c).find(x => x.k === b.dataset.k); if (!g) return; const q = g.L.map(r => r.id); return openRec(g.L[0], q).then(() => { if (cur) { cur.nav = q; cur.navTit = 'rà soát'; renderNav(); } }); }
    if (a === 'dfile') { const ids = sameFile(c); if (!ids.length || !confirm(`Xoá ${ids.length} bài chấm 2 lần từ cùng một ảnh? Mỗi ảnh giữ lại 1 bài (bài đã sửa tay, nếu không thì bài chấm trước).`)) return;
      await boRac(R.filter(r => ids.includes(r.id)), 'xoá bài chấm 2 lần'); R = R.filter(r => !ids.includes(r.id)); saveRes(); renderAll(); return toast('Đã xoá ' + ids.length + ' bài chấm 2 lần'); }
    if (a === 'pick') { XV.pick = XV.pick ? null : new Set(); return renderChDone(); }
    if (a === 'redo') return retake(c, [...XV.pick]);
    if (a === 'delm') {
      const ks = XV.pick, recs = R.filter(r => r.cls === c && ks.has(eff(r).stt)); if (!recs.length) return toast('Các em đã chọn chưa có bài', 1);
      if (!confirm(`Xoá ${recs.length} bài của ${ks.size} em lớp ${c}? Lấy lại được trong 30 ngày ở Lịch sử › Thùng rác.`)) return;
      await boRac(recs, 'xoá bài đã chọn'); R = R.filter(r => !recs.includes(r)); XV.pick = new Set(); saveRes(); renderAll(); return toast('Đã xoá ' + recs.length + ' bài');
    }
    if (a === 'all') return redoClass(c);
  });
  // chấm lại một số em: camera đếm số em còn lại, phiếu của em đó thay bài cũ không cần hỏi
  // chọn 1 ảnh scan cho đúng em (chưa có bài): đọc tự động, không được thì chọn 4 góc; bài gán cho em đó
  function pickFileFor(cls, stt) {
    if (!ready()) return; const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return; S.cur = cls; saveCfg();
      const img = await blobToImg(file); if (!img) return toast('Không mở được ảnh', 1);
      const k = Math.min(1, 2600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
      let res = readImage(c, c.width, c.height, S.tpl);
      if (!res.ok) { const pts = await pickCorners(c, res.reason); if (!pts) return; const fr = pickCorners.frame;
        res = readImage(fr, fr.width, fr.height, S.tpl, pts); if (!res.ok) { const r2 = readImage(fr, fr.width, fr.height, S.tpl, pickCorners.raw); if (r2.ok) res = r2; } }
      if (!res.ok) return toast('Vẫn không đọc được: ' + res.reason, 1);
      const rec = makeRec(res.read, cls, file.name, S.tpl); if (rec.read.stt !== stt) { rec.ov.stt = stt; ghiSua(rec, 'stt'); }
      openReview(rec, res.base, true); const fm = FAILS.find(f => f.cls === cls && f.name === file.name); if (fm) cur.failId = fm.id; // Lưu bài thì mới xoá ảnh lỗi
    };
    inp.click();
  }
  function retake(cls, stts) {
    stts = stts.filter(x => x != null && !isNaN(x)); if (!stts.length) return;
    S.cur = cls; saveCfg();
    if (!$('#tCham').classList.contains('show')) $('nav button[data-tab=tCham]').click();
    renderAll(); if (!ready()) return;
    cam.target = { cls, left: new Set(stts), n: stts.length };
    toast(stts.length === 1 ? `Chấm lại: ${nameOf(cls, stts[0]) || 'STT ' + stts[0]} – đưa phiếu vào khung` : `Chấm lại ${stts.length} em lớp ${cls}: đưa lần lượt phiếu của các em vào khung`);
    if (cam.on) { cam.rearm(); cam.paintTarget(); } else cam.start();
  }
  async function redoClass(c) {
    const recs = R.filter(r => r.cls === c), n = recs.length;
    const ch = await ask(`<h3>Chấm lại cả lớp ${esc(c)}?</h3><p class="help">Lớp có ${n} bài trong đợt "${esc(S.ten)}".</p><ul class="help"><li><b>Chụp lại cả lớp</b>: bài cũ giữ đến khi chụp lại phiếu của em đó (phiếu mới thay bài cũ).</li><li><b>Chuyển bài</b>: chấm nhầm lớp hoặc nhầm đợt – chuyển ${n} bài sang lớp/đợt đúng.</li><li><b>Xoá bài cả lớp</b>: xoá hết rồi chụp lại từ đầu.</li></ul>`,
      ['📷 Chụp lại cả lớp', '↪ Chuyển bài sang lớp/đợt khác', '🗑 Xoá bài cả lớp, chụp lại', 'Huỷ']);
    if (ch === 0) return retake(c, students(c).map(x => x.stt));
    if (ch === 1) return moveClass(c);
    if (ch === 2) {
      if (!confirm(`Xoá ${n} bài của lớp ${c} (cả ảnh)? Lấy lại được trong 30 ngày ở Lịch sử › Thùng rác.`)) return;
      await boRac(recs, 'xoá bài cả lớp'); R = R.filter(r => r.cls !== c); S.askedDone = 0; saveRes(); saveCfg(); renderAll(); toast('Đã xoá bài lớp ' + c);
      return retake(c, students(c).map(x => x.stt));
    }
  }
  async function moveClass(c) {
    const recs = R.filter(r => r.cls === c); if (!recs.length) return;
    const ds = openDots(S.nam).filter(d => d.tpl === S.tpl);
    const ch = await ask(`<h3>Chuyển ${recs.length} bài của lớp ${esc(c)}</h3><label>Sang lớp <select id="mvCls">${Object.keys(S.classes).sort(cmpVi).map(x => `<option ${x === c ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label>Thuộc đợt <select id="mvDot">${ds.map(d => `<option value="${d.id}" ${d.id === S.dotId ? 'selected' : ''}>${esc(d.ten)}</option>`).join('')}</select></label><p class="help">Chỉ chuyển được sang đợt cùng mẫu phiếu (${esc(shortTpl(S.tpl))}).</p>`, ['↪ Chuyển', 'Huỷ']);
    if (ch !== 0) return; const tc = $('#mvCls').value, td = $('#mvDot').value;
    if (tc === c && td === S.dotId) return;
    if (td === S.dotId) {
      const clash = R.filter(r => r.cls === tc).length;
      if (clash && !confirm(`Lớp ${tc} trong đợt này đã có ${clash} bài. Vẫn chuyển? Em nào trùng sẽ báo "Trùng STT" để thầy cô chọn bài giữ lại.`)) return;
      recs.forEach(r => r.cls = tc); if (!S.lops.includes(tc)) S.lops.push(tc); S.cur = tc; saveRes(); saveCfg(); renderAll(); return toast(`Đã chuyển ${recs.length} bài sang lớp ${tc}`);
    }
    await loadDots(); const d = histCache.find(x => x.id === td); if (!d) return;
    recs.forEach(r => r.cls = tc); d.R = (d.R || []).concat(recs); d.lops = lopsOf(d); if (!d.lops.includes(tc)) d.lops.push(tc); await histPut(d);
    R = R.filter(r => !recs.includes(r)); saveRes(); await loadDots(); renderAll(); toast(`Đã chuyển ${recs.length} bài sang lớp ${tc}, đợt "${d.ten}"`);
  }
  $('#stMaLop').onchange = e => {
    const c = $('#stCls').value, v = e.target.value.trim(); if (!c) return;
    if (v === '') { delete maLopMap()[c]; saveCfg(); renderResults(); return toast('Đã bỏ mã lớp của ' + c); }
    const n = +v; if (!Number.isInteger(n) || n < 1 || n > 99) { toast('Mã lớp là số từ 01 đến 99', 1); e.target.value = ''; return; }
    const o = clsOfMaLop(n); if (o && o !== c) { if (!confirm(`Mã ${pad2(n)} đang gán cho lớp ${o}. Chuyển sang lớp ${c}?`)) { renderSetup(); return; } delete maLopMap()[o]; }
    maLopMap()[c] = n; e.target.value = pad2(n); saveCfg(); renderResults(); toast(`Đã gán mã lớp ${pad2(n)} = ${c}`);
  };
  $('#chPhong').onchange = e => { S.phongCham = e.target.value; saveCfg(); renderResults(); };
  // đổi mẫu phiếu: đợt đã có bài theo mẫu cũ thì phải tạo đợt mới hoặc xoá các bài đó (ảnh lưu đã nắn theo mẫu cũ, không đọc lại sang mẫu mới được)
  $('#stTpl').onchange = async e => {
    const nt = e.target.value, old = R.filter(r => r.tpl !== nt);
    if (old.length) {
      e.target.value = S.tpl;
      const c = await ask(`<h3>Đổi mẫu phiếu?</h3><p class="help">Đợt "${esc(S.ten || 'đang mở')}" đã có <b>${old.length} bài</b> chấm theo ${esc(tplName(S.tpl))}. App chỉ lưu ảnh phiếu đã nắn theo mẫu cũ nên không đọc lại sang mẫu mới được.</p>`,
        ['＋ Tạo đợt mới dùng ' + esc(shortTpl(nt)), '🗑 Xoá ' + old.length + ' bài, đổi mẫu', 'Huỷ']);
      if (c === 0) { EDD = null; return openEditor(null, true, { tpl: nt, ptsBy: S.ptsBy, nam: S.nam }); }
      if (c !== 1 || !confirm(`Xoá ${old.length} bài (cả ảnh) của đợt "${S.ten}"?`)) return;
      await boRac(old, 'đổi mẫu phiếu'); R = R.filter(r => r.tpl === nt); saveRes();
    }
    S.tpl = nt; saveCfg(); renderSetup(); renderResults();
  };
  $('#stTen').onchange = e => { S.ten = e.target.value.trim(); saveCfg(); renderSetup(); };
  $('#stPts').addEventListener('change', e => {
    const s = e.target.closest('[data-pt]'); if (!s) return;
    const P = S.ptsBy[S.tpl] = Object.assign({}, S.ptsBy[S.tpl] || {});
    const k = s.dataset.pt;
    if (/^c\d$/.test(k)) { const v = parseInt(s.value, 10), mx = +s.max; P[k] = isNaN(v) ? null : Math.max(0, Math.min(mx, v)); }
    else if (k === 'thang') { const v = parseFloat(String(s.value).replace(',', '.')), tl0 = (P.thang || 10) - (P.tn != null ? P.tn : (P.thang || 10)); P.thang = v > 0 ? v : 10; P.tn = Math.max(0, round2(P.thang - tl0)); }
    else if (k === 'tn' || k === 'tl') { const v = parseFloat(String(s.value).replace(',', '.')), th = P.thang || 10; if (isNaN(v) || v < 0) { renderPts(); return; } P.tn = round2(Math.min(th, k === 'tn' ? v : th - v)); }
    else P[k] = k === 'd2mode' ? s.value : parseFloat(s.value);
    saveCfg(); renderPts(); renderKeys(); renderResults();
  });
  // ---- đọc đáp án ----
  const cellStr = v => v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v).trim();
  // Dạng dọc theo file mẫu của thầy: Mã đề | Câu | Đáp án. Phần tự nhận theo đáp án:
  // 1 chữ A–D → trắc nghiệm; 4 chữ D/S → Đúng/Sai (hoặc câu "1a" + 1 chữ D/S); số → trả lời ngắn.
  function parseLong(rows) {
    const out = {}, bad = [];
    rows.forEach((r, ri) => {
      const ma = cellStr(r[0]), cau = cellStr(r[1]).toLowerCase(), v0 = cellStr(r[2]);
      if (!/^\d{1,3}$/.test(ma)) return;            // dòng tiêu đề / trống
      if (!v0) return;
      const m = +ma, k = out[m] = out[m] || { p1: [], p2: [], p3: [] }, v = v0.toUpperCase().replace(/\s+/g, '');
      const ca = cau.match(/^(\d+)([a-d])?$/); if (!ca) { bad.push(`dòng ${ri + 1}: câu "${cau}"`); return; }
      const q = +ca[1] - 1;
      if (ca[2] && /^[DĐSTF01]$/.test(v)) k.p2[q * 4 + 'abcd'.indexOf(ca[2])] = normP2(v);
      else if (/^[ABCD]$/.test(v)) k.p1[q] = v;
      else if (/^[DĐS]{4}$/.test(v)) [...normP2(v)].forEach((c, j) => k.p2[q * 4 + j] = c);
      else if (/^[−–-]?\d+([.,]\d+)?$/.test(v)) k.p3[q] = normP3(v)[0];
      else bad.push(`mã ${ma} câu ${cau}: "${v0}"`);
    });
    const keys = {};
    for (const m in out) { const k = out[m];
      keys[m] = { p1: Array.from(k.p1, x => x || '?').join(''), p2: Array.from(k.p2, x => x || '?').join(''), p3: Array.from(k.p3, x => x || '?') }; }
    return { keys, bad };
  }
  // Mỗi mã một dòng: 101|ABCD…|DSSD SSDS …|-1,5 9.3 …  (cũng nhận bảng Excel dán vào: dạng dọc 3 cột hoặc dạng ngang cũ)
  function parseKeys(txt, tp) {
    const cap = capOf(tp), out = {}, bad = [];
    const lines = txt.split(/\r?\n/).filter(l => l.trim());
    if (lines.some(l => l.includes('\t'))) {
      const rows = lines.map(l => l.split('\t').map(x => x.trim()));
      if (rows.filter(r => /^\d{1,3}$/.test(r[0])).every(r => r.filter(Boolean).length <= 3)) return parseLong(rows);
      return parseWide(rows, cap);
    }
    lines.forEach((l, i) => {
      const m = l.match(/^\s*(?:mã\s*(?:đề)?\s*)?(\d{1,3})\s*[:.\-|)]?\s*(.*)$/i); if (!m) { bad.push('dòng ' + (i + 1) + ': không thấy mã đề'); return; }
      const parts = m[2].split('|');
      let p1 = parts[0] || '';
      const pairs = [...p1.toUpperCase().matchAll(/(\d{1,2})\s*[.:)\-]?\s*([ABCD])/g)];
      if (pairs.length >= 5) { const arr = []; pairs.forEach(p => arr[+p[1] - 1] = p[2]); p1 = Array.from(arr, x => x || '?').join(''); }
      else { if (/[^ABCD?\s,;.]/i.test(p1)) bad.push(`mã ${m[1]}: phần TN có ký tự lạ "${p1.replace(/[ABCD?\s,;.]/gi, '')}"`); p1 = normP1(p1); }
      let p2 = '', p3 = [];
      if (parts.length >= 3) { p2 = normP2(parts[1]); p3 = normP3(parts[2]); }
      else if (parts.length === 2) { if (cap.n2) p2 = normP2(parts[1]); else p3 = normP3(parts[1]); }
      out[+m[1]] = { p1, p2, p3 };
    });
    return { keys: out, bad };
  }
  function parseWide(rows, cap) { // bảng ngang: hàng tên phần, hàng số câu (1…n, 1a…4d, 1…m), từ hàng sau: mã đề + đáp án
    const isCode = s => /^\s*\d{1,3}\s*$/.test(s), out = {};
    let sec = [], lab = [];
    rows.forEach(r => {
      if (isCode(r[0]) && r.slice(1).some(Boolean)) return;
      if (r.slice(1).filter(Boolean).length && r.slice(1).filter(Boolean).every(x => /^\d+[a-dA-D]?$/.test(x))) lab = r;
      else if (r.some(x => /trắc|đúng|ngắn|phần/i.test(x))) { let c0 = ''; sec = r.map(x => (c0 = x ? x.toLowerCase() : c0)); }
    });
    const part = [], idx = []; let cur = 'p1', prev = 0;
    for (let c = 1; c < Math.max(lab.length, sec.length, ...rows.map(r => r.length)); c++) {
      const L = (lab[c] || '').toLowerCase(), S2 = sec[c] || '', m2 = L.match(/^(\d+)([a-d])$/);
      if (m2) { cur = 'p2'; part[c] = 'p2'; idx[c] = (+m2[1] - 1) * 4 + 'abcd'.indexOf(m2[2]); continue; }
      if (/^\d+$/.test(L)) { const n = +L; if (cur === 'p2' || (cur === 'p1' && n <= prev)) cur = 'p3'; prev = n; part[c] = cur; idx[c] = n - 1; continue; }
      part[c] = /sai/.test(S2) ? 'p2' : /ngắn/.test(S2) ? 'p3' : 'p1'; idx[c] = null;
    }
    rows.filter(r => isCode(r[0]) && r.slice(1).some(Boolean)).forEach(r => {
      const k = { p1: [], p2: [], p3: [] }, nx = { p1: 0, p2: 0, p3: 0 };
      for (let c = 1; c < r.length; c++) {
        const v = r[c]; if (!v) continue;
        const P = part[c] || 'p1', i = idx[c] != null ? idx[c] : nx[P]; nx[P] = i + 1;
        k[P][i] = P === 'p1' ? normP1(v).charAt(0) : P === 'p2' ? normP2(v).charAt(0) : (normP3(v)[0] || '');
      }
      out[+r[0]] = { p1: Array.from(k.p1, x => x || '?').join(''), p2: Array.from(k.p2, x => x || '').join(''), p3: Array.from(k.p3, x => x || '?') };
    });
    return { keys: out, bad: [] };
  }
  // Chưa đặt số câu từng phần → lấy theo số câu phổ biến nhất trong đáp án vừa nhập
  function autoCounts(keys) {
    const P0 = ptsOf(S.tpl); if (P0.c1 != null || P0.c2 != null || P0.c3 != null) return '';
    const cap = capOf(TPL.get(S.tpl)), ms = Object.keys(keys); if (!ms.length) return '';
    const mode = f => { const c = {}; ms.forEach(m => { const v = f(keys[m]); c[v] = (c[v] || 0) + 1; }); return +Object.keys(c).sort((a, b) => c[b] - c[a])[0]; };
    const P = S.ptsBy[S.tpl] = Object.assign({}, S.ptsBy[S.tpl] || {});
    P.c1 = Math.min(cap.n1, mode(k => (k.p1 || '').length));
    if (cap.n2) P.c2 = Math.min(cap.n2, mode(k => Math.ceil((k.p2 || '').length / 4)));
    if (cap.n3) P.c3 = Math.min(cap.n3, mode(k => (k.p3 || []).length));
    saveCfg();
    return ` Đã đặt số câu theo đáp án: TN ${P.c1}${cap.n2 ? ', Đ/S ' + P.c2 : ''}${cap.n3 ? ', TL ngắn ' + P.c3 : ''} – thầy xem ở phần điểm từng phần.`;
  }
  // Mẫu phiếu nhỏ nhất chứa được bộ đáp án
  function suggestTpl(keys) {
    const need = [0, 0, 0]; for (const m in keys) { const k = keys[m]; need[0] = Math.max(need[0], (k.p1 || '').length); need[1] = Math.max(need[1], Math.ceil((k.p2 || '').length / 4)); need[2] = Math.max(need[2], (k.p3 || []).length); }
    const fit = TPL.LIST.map(x => x[0]).filter(id => id !== LEG).map(id => ({ id, c: capOf(TPL.get(id)) }))
      .filter(x => x.c.n1 >= need[0] && x.c.n2 >= need[1] && x.c.n3 >= need[2]);
    fit.sort((a, b) => (a.c.n1 + a.c.n2 * 4 + a.c.n3) - (b.c.n1 + b.c.n2 * 4 + b.c.n3));
    return fit.length ? fit[0].id : null;
  }
  // ---- nhập dạng chữ: gõ/dán xong là tự áp dụng (không còn nút Lưu đáp án) ----
  let txtT = 0;
  $('#keysTxt').addEventListener('input', () => { keysDirty = true; clearTimeout(txtT); txtT = setTimeout(() => { if ($('#keysTxt').value.trim()) saveKeysText(true); }, 900); });
  $('#keysTxt').addEventListener('change', () => { clearTimeout(txtT); if (keysDirty) saveKeysText(); });
  // điểm các bài đã chấm trước khi đổi đáp án → sau khi đổi báo số em đổi điểm (app chấm lại ngay theo đáp án mới)
  const diemNow = () => R.map(r => score(r).diem), doiDiem = b => { const n = R.filter((r, i) => Math.abs(score(r).diem - b[i]) > 1e-9).length; return n ? ` Đã chấm lại ${R.length} bài theo đáp án mới: ${n} em đổi điểm.` : R.length ? ` ${R.length} bài đã chấm không đổi điểm.` : ''; };
  function saveKeysText(live) { // live: đang gõ (chưa tự đặt số câu, chưa báo đổi điểm)
    const txt = $('#keysTxt').value, tp = TPL.get(S.tpl), b0 = diemNow();
    if (!txt.trim()) { if (Object.keys(keysOf(S.tpl)).length && !confirm('Ô đáp án dạng chữ trống – xoá hết đáp án của mẫu này?')) { keysDirty = false; renderKeys(); return false; } S.keysBy[S.tpl] = {}; keysDirty = false; saveCfg(); renderSetup(); renderResults(); return true; }
    const { keys, bad } = parseKeys(txt, tp);
    if (!Object.keys(keys).length) { $('#keysMsg').innerHTML = '<span class="bad">Không nhận ra mã đề nào. Mỗi dòng bắt đầu bằng mã đề, ví dụ 101|ABCD…</span>'; return false; }
    S.keysBy[S.tpl] = keys; keysDirty = false; const ac = live ? '' : autoCounts(keys); saveCfg(); renderSetup(); renderResults();
    const dd = live ? '' : doiDiem(b0);
    $('#keysMsg').innerHTML = `<b style="color:#12a34a">✔ Đã cập nhật ${Object.keys(keys).length} mã đề từ ô dạng chữ.</b>` + (bad.length ? ` <span class="bad">Bỏ qua: ${esc(bad.join('; '))}</span>` : '') + esc(ac) + esc(dd);
    return true;
  }
  // ---- sửa trực tiếp trên bảng: chạm ô → chọn A–D / Đúng–Sai / gõ số ----
  function keyCellGet(m, p, ix) { const k = keysOf(S.tpl)[m] || {}; return p === 3 ? (k.p3 || [])[ix] : (p === 1 ? k.p1 || '' : k.p2 || '')[ix]; }
  function keyCellSet(m, p, ix, v) { // v rỗng = xoá ô; giữ chỗ bằng '?' để không lệch câu sau
    const keys = keysOf(S.tpl), k = keys[m] = keys[m] || { p1: '', p2: '', p3: [] }, b0 = diemNow();
    const put = (arr, fill) => { while (arr.length <= ix) arr.push(fill); arr[ix] = v || fill; while (arr.length && arr[arr.length - 1] === fill) arr.pop(); return arr; };
    if (p === 1) k.p1 = put([...(k.p1 || '')], '?').join('');
    else if (p === 2) { const a = put([...(k.p2 || '')], '?'); while (a.length % 4) a.push('?'); k.p2 = a.join(''); }
    else k.p3 = put([...(k.p3 || [])], '?');
    saveCfg(); renderKeys(); renderResults(); const dd = doiDiem(b0); if (dd && R.length) $('#keysMsg').innerHTML = esc(dd.trim());
  }
  const kCells = () => $$('#keysChk td.ke');
  function markPick() { $$('#keysChk td.sel').forEach(t => t.classList.remove('sel')); const c = KP.cur; if (!c) return; const td = $(`#keysChk td[data-k="${c.m}|${c.p}|${c.ix}"]`); if (td) td.classList.add('sel'); }
  function cellLabel(c) { return c.p === 1 ? 'Phần I · Câu ' + (c.ix + 1) : c.p === 2 ? 'Phần II · Câu ' + (Math.floor(c.ix / 4) + 1) + ' ý ' + 'abcd'[c.ix % 4] : 'Phần III · Câu ' + (c.ix + 1); }
  function openPick(c) {
    KP.cur = c; markPick(); const v = keyCellGet(c.m, c.p, c.ix) || '', box = $('#kPick');
    const td = $(`#keysChk td[data-k="${c.m}|${c.p}|${c.ix}"]`); if (td) td.scrollIntoView({ block: 'center', inline: 'nearest' });
    let body = '';
    if (c.p === 1) body = '<div class="kb">' + 'ABCD'.split('').map(L => `<button data-kv="${L}" class="${v === L ? 'on' : 'sec'}">${L}</button>`).join('') + '<button data-kv="" class="sec" style="font-size:15px">Xoá</button></div>';
    else if (c.p === 2) body = `<div class="kb"><button data-kv="Đ" class="${v === 'Đ' ? 'on' : 'sec'}">Đúng (D)</button><button data-kv="S" class="${v === 'S' ? 'on' : 'sec'}">Sai (S)</button><button data-kv="" class="sec" style="font-size:15px">Xoá</button></div>`;
    else body = `<div class="kb"><input id="kpIn" inputmode="decimal" autocomplete="off" maxlength="6" value="${esc(v === '?' ? '' : v)}" placeholder="vd 31,4 hoặc -1,5"><button data-kv="ok">OK</button><button data-kv="" class="sec" style="font-size:15px">Xoá</button></div><div class="kerr" id="kpErr"></div>`;
    box.innerHTML = `<div class="kh"><span>Mã ${pad3(c.m)} · ${cellLabel(c)}</span><button class="sec" data-kv="x" style="margin:0;min-height:36px">✕</button></div>` + body +
      '<div class="kn"><button class="sec" data-kv="prev">▲ Ô trên</button><button class="sec" data-kv="next">Ô dưới ▼</button></div>';
    box.classList.add('show');
    if (c.p === 3) setTimeout(() => { const i = $('#kpIn'); if (i) { i.focus(); i.select(); } }, 30);
  }
  function closePick() { KP.cur = null; $('#kPick').classList.remove('show'); markPick(); }
  function movePick(d) { // ô trên/dưới cùng cột mã đề
    const c = KP.cur; if (!c) return; const col = kCells().filter(t => t.dataset.k.split('|')[0] === String(c.m)).map(t => t.dataset.k);
    const i = col.indexOf(`${c.m}|${c.p}|${c.ix}`), n = col[i + d]; if (!n) return closePick();
    const [m, p, ix] = n.split('|'); openPick({ m, p: +p, ix: +ix });
  }
  function pickVal(v) {
    const c = KP.cur; if (!c) return;
    if (c.p === 3 && v !== '') {
      const raw = ($('#kpIn').value || '').trim().replace('.', ',').replace(/[−–]/g, '-');
      if (raw === '') v = '';
      else if (!/^-?\d+(,\d+)?$/.test(raw) || raw.length > 4) { $('#kpErr').textContent = 'Phiếu chỉ ghi được số tối đa 4 ký tự (kể cả dấu trừ, dấu phẩy), vd 31,4 · -1,5 · 2024.'; return; }
      else v = raw;
    }
    keyCellSet(c.m, c.p, c.ix, v); movePick(1);
  }
  $('#kPick').addEventListener('click', e => {
    const b = e.target.closest('[data-kv]'); if (!b) return; const v = b.dataset.kv;
    if (v === 'x') return closePick(); if (v === 'prev') return movePick(-1); if (v === 'next') return movePick(1);
    pickVal(v);
  });
  $('#kPick').addEventListener('keydown', e => { if (e.target.id === 'kpIn' && e.key === 'Enter') { e.preventDefault(); pickVal('ok'); } });
  document.addEventListener('keydown', e => { // máy tính: gõ A–D, D/S, mũi tên, Delete, Esc
    const c = KP.cur; if (!c || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.id === 'kpIn' && e.key !== 'Escape') return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.id !== 'kpIn') return;
    const k = e.key.toUpperCase();
    if (e.key === 'Escape') closePick(); else if (e.key === 'ArrowDown') movePick(1); else if (e.key === 'ArrowUp') movePick(-1);
    else if (e.key === 'Delete' || e.key === 'Backspace') pickVal('');
    else if (c.p === 1 && /^[ABCD]$/.test(k)) pickVal(k); else if (c.p === 2 && /^[DĐS]$/.test(k)) pickVal(k === 'S' ? 'S' : 'Đ'); else return;
    e.preventDefault();
  });
  function addMa() {
    const keys = keysOf(S.tpl), P = ptsOf(S.tpl), set = P.c1 != null || P.c2 != null || P.c3 != null;
    if (!set && !Object.keys(keys).length) { toast('Đặt số câu từng phần (mục Điểm từng phần ở trên) trước, rồi bấm ＋ Mã đề', 1); $('#stPts').scrollIntoView({ block: 'center' }); return; }
    const t = prompt('Số mã đề mới (1–3 chữ số):', ''); if (t == null) return; const m = String(+t.trim());
    if (!/^\d{1,3}$/.test(t.trim())) return toast('Mã đề là số có 1–3 chữ số', 1);
    if (keys[m]) return toast('Đã có mã ' + pad3(m), 1);
    keys[m] = { p1: '', p2: '', p3: [] }; saveCfg(); renderKeys(); renderResults();
    const first = kCells().find(td => td.dataset.k.split('|')[0] === m); if (first) { const [mm, p, ix] = first.dataset.k.split('|'); openPick({ m: mm, p: +p, ix: +ix }); }
  }
  async function editMa(m) {
    const keys = keysOf(S.tpl), used = R.filter(r => !r.isKey && eff(r).ma === +m).length;
    const c = await ask(`<h3>Mã đề ${pad3(m)}</h3>` + (used ? `<p class="help">${used} bài đã chấm theo mã này.</p>` : ''), ['Đổi số mã đề', '🗑 Xoá mã ' + pad3(m), 'Đóng']);
    if (c === 0) {
      const t = prompt('Số mã mới cho mã ' + pad3(m) + ':', pad3(m)); if (t == null) return; const n = String(+t.trim());
      if (!/^\d{1,3}$/.test(t.trim())) return toast('Mã đề là số có 1–3 chữ số', 1); if (n === String(m)) return; if (keys[n]) return toast('Đã có mã ' + pad3(n), 1);
      const b0 = diemNow(); keys[n] = keys[m]; Reflect.deleteProperty(keys, m); closePick(); saveCfg(); renderKeys(); renderResults(); toast('Đã đổi mã ' + pad3(m) + ' → ' + pad3(n) + doiDiem(b0));
    } else if (c === 1) {
      if (used && !confirm(used + ' bài đã chấm theo mã ' + pad3(m) + ' sẽ không có đáp án để chấm. Vẫn xoá?')) return;
      const b0 = diemNow(); Reflect.deleteProperty(keys, m); saveCfg(); closePick(); renderKeys(); renderResults(); toast('Đã xoá mã ' + pad3(m) + doiDiem(b0));
    }
  }
  // ---- tải file đáp án ----
  async function unzipEntries(buf) { // đọc file .xlsx (zip) bằng DecompressionStream có sẵn trong trình duyệt
    const u = new Uint8Array(buf), dv = new DataView(buf); let e = u.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('không phải file Excel .xlsx');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    const dec = new TextDecoder();
    for (let i = 0; i < n; i++) {
      const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      files[name] = { meth, csz, off };
    }
    return async name => {
      const f = files[name]; if (!f) return null;
      const lo = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), raw = u.subarray(lo, lo + f.csz);
      if (f.meth === 0) return dec.decode(raw);
      const ds = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return dec.decode(await new Response(ds).arrayBuffer());
    };
  }
  async function readXlsx(buf) { // trang tính đầu tiên → mảng hàng
    const get = await unzipEntries(buf), P = new DOMParser();
    const xml = s => P.parseFromString(s, 'application/xml');
    const ss = await get('xl/sharedStrings.xml'), strs = ss ? Array.from(xml(ss).getElementsByTagName('si'), si => Array.from(si.getElementsByTagName('t'), t => t.textContent).join('')) : [];
    let sheet = 'xl/worksheets/sheet1.xml';
    try { const wb = xml(await get('xl/workbook.xml')), rid = wb.getElementsByTagName('sheet')[0].getAttribute('r:id'), rels = xml(await get('xl/_rels/workbook.xml.rels'));
      const t = Array.from(rels.getElementsByTagName('Relationship')).find(r => r.getAttribute('Id') === rid).getAttribute('Target'); sheet = t.startsWith('/') ? t.slice(1) : 'xl/' + t; } catch (e) { }
    const doc = xml(await get(sheet)), rows = [];
    const ci = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
    for (const row of doc.getElementsByTagName('row')) {
      const r = [];
      for (const c of row.getElementsByTagName('c')) {
        const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], k = ci(c.getAttribute('r'));
        r[k] = t === 's' ? strs[+v.textContent] : t === 'inlineStr' ? Array.from(c.getElementsByTagName('t'), x => x.textContent).join('') : v ? (t === 'str' || t === 'b' ? v.textContent : +v.textContent) : '';
      }
      rows.push(r);
    }
    return rows;
  }
  function readCsv(txt) {
    const first = txt.split(/\r?\n/)[0], d = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
    return txt.split(/\r?\n/).filter(l => l.trim()).map(l => { const out = []; let cur = '', q = false;
      for (const ch of l) { if (ch === '"') q = !q; else if (ch === d && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); });
  }
  let pending = null;
  $('#btnLoadKeys').onclick = () => $('#keyFile').click();
  $('#keyFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    $('#keyImport').innerHTML = '';
    let res;
    try {
      const rows = /\.xlsx$/i.test(f.name) ? await readXlsx(await f.arrayBuffer()) : readCsv(await f.text());
      res = rows.filter(r => /^\d{1,3}$/.test(cellStr(r[0]))).every(r => r.filter(x => x !== '' && x != null).length <= 3) ? parseLong(rows) : parseWide(rows.map(r => Array.from(r, cellStr)), capOf(TPL.get(S.tpl)));
      if (!Object.keys(res.keys).length) throw new Error('không thấy mã đề nào (cột A: mã đề, cột B: câu, cột C: đáp án)');
    } catch (er) { $('#keyImport').innerHTML = `<p class="help bad">Không đọc được file ${esc(f.name)}: ${esc(er.message || er)}</p>`; return; }
    await importKeys(res.keys, res.bad, f.name);
  };
  // Nhập file vào bảng: mã mới thêm vào, mã trùng thay bằng file; chỉ hỏi khi đợt còn mã không có trong file
  async function importKeys(fk, bad, name) {
    const b0 = diemNow(), ms = Object.keys(fk).sort((a, b) => a - b);
    let tpl = S.tpl; const cap = capOf(TPL.get(tpl)), need = [0, 0, 0];
    ms.forEach(m => { const k = fk[m]; need[0] = Math.max(need[0], (k.p1 || '').length); need[1] = Math.max(need[1], Math.ceil((k.p2 || '').length / 4)); need[2] = Math.max(need[2], (k.p3 || []).length); });
    if (need[0] > cap.n1 || need[1] > cap.n2 || need[2] > cap.n3) {
      const sug = suggestTpl(fk);
      if (sug && sug !== tpl && !R.some(r => r.tpl !== sug)) {
        const c = await ask(`<h3>Đáp án không vừa mẫu phiếu đang chọn</h3><p class="help">File ${esc(name)} có TN ${need[0]} câu${need[1] ? ', Đ/S ' + need[1] + ' câu' : ''}${need[2] ? ', TL ngắn ' + need[2] + ' câu' : ''}; ${esc(tplName(tpl))} không đủ chỗ. Mẫu phù hợp: <b>${esc(tplName(sug))}</b>.</p>`, ['Chuyển sang mẫu này và nhập', 'Vẫn nhập vào mẫu đang chọn', 'Huỷ']);
        if (c === 0) tpl = S.tpl = sug; else if (c !== 1) return;
      }
    }
    const cur = keysOf(tpl), old = Object.keys(cur).filter(m => !(m in fk));
    let drop = false;
    if (old.length) {
      const c = await ask(`<h3>Nhập file ${esc(name)}</h3><p class="help">File có ${ms.length} mã đề (${ms.map(pad3).join(', ')}). Đợt đang có thêm mã <b>${old.map(pad3).join(', ')}</b> không có trong file (có thể chép từ đợt cũ hoặc nhập trước đó).</p>`, ['Gộp: giữ cả mã ' + old.map(pad3).join(', '), 'Chỉ dùng mã trong file', 'Huỷ']);
      if (c === 1) drop = true; else if (c !== 0) return;
    }
    let nAdd = 0, nRep = 0;
    ms.forEach(m => { if (m in cur) nRep++; else nAdd++; cur[m] = fk[m]; });
    if (drop) old.forEach(m => Reflect.deleteProperty(cur, m));
    const ac = autoCounts(cur); keysDirty = false; saveCfg(); renderSetup(); renderResults();
    const dd = doiDiem(b0), tot = Object.keys(cur).length;
    const parts = [nAdd ? 'thêm ' + nAdd + ' mã' : '', nRep ? 'thay ' + nRep + ' mã' : '', drop ? 'bỏ ' + old.length + ' mã cũ' : ''].filter(Boolean).join(', ');
    $('#keysMsg').innerHTML = `<b style="color:#12a34a">✔ Đã nhập file ${esc(name)}: ${parts} (tổng ${tot} mã đề).</b>` + (bad.length ? ` <span class="bad">Bỏ qua: ${esc(bad.join('; '))}</span>` : '') + esc(ac) + esc(dd);
    toast('Đã nhập đáp án: ' + parts + dd);
  }
  function showImport() { $('#keyImport').innerHTML = ''; }
  $('#keysChk').addEventListener('click', e => {
    const td = e.target.closest('td.ke'); if (td) { const [m, p, ix] = td.dataset.k.split('|'); return openPick({ m, p: +p, ix: +ix }); }
    const th = e.target.closest('th[data-dm]'); if (th) return editMa(th.dataset.dm);
    if (e.target.id === 'btnKeyAdd') return addMa();
    if (e.target.id !== 'btnKeysXlsx') return;
    const tp = TPL.get(S.tpl), keys = keysOf(S.tpl), g = chkGrid(checkKeys(keys, tp), tp, keys), txt = h => String(h).replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
    const rows = [['Bảng kiểm tra đáp án – ' + tplName(S.tpl) + ' – ' + S.ten], ['Phần', 'Câu', 'Điểm'].concat(g.ms.map(pad3))];
    let sec = '';
    g.grid.forEach(r => { if (r.sec) sec = r.sec; const pn = parseFloat(txt(r.pt).replace(',', '.')); rows.push([txt(sec), txt(r.lab), isNaN(pn) ? '' : pn].concat(r.cells.map(c => c.v === '—' ? '' : c.v))); });
    rows.push(['Tổng điểm', '', g.set ? g.wantTot : ''].concat(g.rows.map(r => round2(g.tot(r)))));
    rows.push(['Kiểm tra', '', ''].concat(g.rows.map(r => r.err.concat(r.warn).join('; ') || 'OK')));
    download(xlsx(null, [{ name: 'Kiem tra dap an', rows }]), 'Kiem_tra_dap_an_' + S.tpl + '.xlsx');
  });
  // ---- tải file mẫu (đúng khung: Ma de | Cau | Dap an) ----
  $('#btnTplKeys').onclick = () => {
    const tp = TPL.get(S.tpl), cap = capOf(tp), rows = [['Ma de', 'Cau', 'Dap an']];
    const ex3 = ['2', '31,4', '-1,5', '10', '0,25', '40', '9,42', '-12'], ex2 = ['DSDS', 'SDDS', 'DDSS', 'SSDD', 'DSSD', 'SDSD', 'DDDS', 'SSSD'];
    for (let i = 0; i < cap.n1; i++) rows.push([101, i + 1, 'ABCD'[(i * 7 + 2) % 4]]);
    for (let i = 0; i < cap.n2; i++) rows.push([101, i + 1, ex2[i % 8]]);
    for (let i = 0; i < cap.n3; i++) rows.push([101, i + 1, ex3[i % 8]]);
    const guide = [['HƯỚNG DẪN ĐIỀN FILE ĐÁP ÁN'], ['Mẫu phiếu: ' + tplName(S.tpl)], [''],
      ['Mỗi dòng một câu: cột A mã đề (3 chữ số), cột B số thứ tự câu, cột C đáp án.'],
      ['Trắc nghiệm: một chữ A, B, C hoặc D. Câu đánh số 1, 2, 3…'],
      ...(cap.n2 ? [['Đúng/Sai: 4 chữ liền cho 4 ý a, b, c, d – D = Đúng, S = Sai (ví dụ DSSD). Câu đánh số lại từ 1.']] : []),
      ...(cap.n3 ? [['Trả lời ngắn: ghi số, dấu thập phân là dấu phẩy (ví dụ 31,4 hoặc -1,5), tối đa 4 ký tự kể cả dấu. Câu đánh số lại từ 1.']] : []),
      ['Ô đáp án nên để kiểu Văn bản (Text) để Excel không tự đổi 31,4 thành số khác.'],
      ['Nhiều mã đề: chép tiếp các dòng với mã đề khác (102, 103…).'],
      ['Số câu ít hơn sức chứa của phiếu thì chỉ cần ghi các câu có trong đề.'],
      [`Phiếu này chứa tối đa: ${cap.n1} câu trắc nghiệm` + (cap.n2 ? `, ${cap.n2} câu Đúng/Sai` : '') + (cap.n3 ? `, ${cap.n3} câu trả lời ngắn` : '') + '.']];
    download(xlsx(null, [{ name: 'Dap an', rows }, { name: 'Huong dan', rows: guide }]), 'Mau_nhap_dap_an_' + S.tpl + '.xlsx');
  };
  // ---- thêm lớp: xem trước số HS, hỏi ghi đè, lưu xong gập lại ----
  const CLS_MSG = 'File Excel có cột STT và Họ và tên (cột Họ đệm + Tên riêng cũng được). Đọc xong app điền sẵn vào ô bên dưới để thầy cô xem lại rồi bấm Lưu lớp.';
  function addPreview() {
    const name = $('#newCls').value.trim(), list = parseList($('#newList').value), seen = {}, dup = [];
    list.forEach(x => { if (seen[x.stt]) dup.push(x.stt); seen[x.stt] = 1; });
    $('#btnAddCls').textContent = list.length ? `Lưu lớp ${name || '…'} (${list.length} HS)` : 'Lưu lớp';
    const ex = list.some(x => x.sbd), sb = {}, dupB = []; if (ex) list.forEach(x => { if (sb[x.sbd]) dupB.push(x.sbd); sb[x.sbd] = 1; });
    const exInfo = ex ? `<p class="help">📋 <b>Danh sách kì thi chung</b>: ${list.length} thí sinh · ${new Set(list.map(x => x.lop).filter(Boolean)).size} lớp · ${new Set(list.map(x => x.phong).filter(Boolean)).size} phòng. Khi chấm (Mẫu 6), app đọc SBD trên phiếu để biết học sinh, lớp và phòng.${dupB.length ? ` <span class="bad">SBD trùng: ${[...new Set(dupB)].slice(0, 5).join(', ')}</span>` : ''}</p>` : '';
    $('#addPrev').innerHTML = exInfo + (dup.length ? `<p class="help bad">STT bị trùng: ${[...new Set(dup)].join(', ')} – sửa lại trước khi lưu.</p>` : (name && S.classes[name] ? `<p class="help bad">Đã có lớp ${esc(name)} (${S.classes[name].length} HS) – lưu sẽ hỏi ghi đè.</p>` : ''));
    return { name, list, dup };
  }
  $('#newCls').addEventListener('input', addPreview); $('#newList').addEventListener('input', addPreview);
  $('#btnAddCls').onclick = () => {
    const { name, list, dup } = addPreview();
    if (!name) { toast('Nhập tên lớp', 1); $('#newCls').focus(); return; }
    if (!list.length) return toast('Dán danh sách học sinh (mỗi dòng: STT  Họ tên) hoặc tải file', 1);
    if (dup.length) return toast('STT bị trùng – sửa lại trước khi lưu', 1);
    if (S.classes[name] && !confirm(`Đã có lớp ${name} (${S.classes[name].length} HS). Ghi đè bằng danh sách mới (${list.length} HS)?`)) return;
    S.classes[name] = list; const tick = !blankCur() && !S.lops.includes(name); if (tick) S.lops.push(name); if (!blankCur()) S.cur = name;
    LV = name; saveCfg(); $('#newCls').value = ''; $('#newList').value = ''; $('#clsMsg').textContent = CLS_MSG; addPreview();
    $('#addBox').open = false; ED = null;
    renderSetup(); renderResults(); toast('Đã lưu lớp ' + name + ' – ' + list.length + ' HS' + (tick ? ', đã tick cho đợt "' + S.ten + '"' : '') + '. Danh sách hiện bên trên để kiểm tra.');
  };

  // ---- xem và sửa danh sách lớp (kiểu Excel: chèn dòng trên/dưới, xoá, sửa STT, tên HS, tên lớp) ----
  let ED = null;
  function renderClsView() {
    const c = $('#stCls').value, st = students(c);
    $('#btnEditCls').style.display = c ? '' : 'none';
    $('#clsView').innerHTML = !ED && st.length ? '<div class="lst"><table>' + (st.some(x => x.sbd) ? '<tr><th>STT</th><th>SBD</th><th>Họ và tên</th><th>Lớp</th><th>Phòng</th></tr>' + st.map(x => `<tr><td>${x.stt}</td><td>${esc(x.sbd)}</td><td>${esc(x.ten)}</td><td>${esc(x.lop || '')}</td><td>${esc(x.phong || '')}</td></tr>`).join('') : st.map(x => `<tr><td>${x.stt}</td><td>${esc(x.ten)}</td></tr>`).join('')) + '</table></div>' : '';
    renderEd();
  }
  const renum = () => ED.rows.forEach((r, k) => r.stt = k + 1);
  function renderEd() {
    if (!ED) { $('#clsEdit').innerHTML = ''; return; }
    const cnt = {}; ED.rows.forEach(r => cnt[r.stt] = (cnt[r.stt] || 0) + 1);
    $('#clsEdit').innerHTML = `<div class="card" style="background:#f8fafc;margin-top:8px"><h3>Sửa lớp ${esc(ED.cls)}</h3>
      <label>Tên lớp <input id="edName" value="${esc(ED.name)}"></label>
      ${ED.lock ? '<p class="help" style="background:#fff7e6;border-radius:8px;padding:6px 8px">Lớp đã có bài chấm nên <b>không đánh lại STT</b>: em bị xoá để trống STT đó, em thêm mới nhận STT tiếp theo – bài đã chấm vẫn đúng tên.</p>' : `<label class="sw"><input type="checkbox" id="edAuto" ${ED.auto ? 'checked' : ''}> Tự đánh lại STT khi chèn hoặc xoá dòng</label>`}
      <p class="help">Chạm ô để sửa. <b>＋↑ / ＋↓</b>: chèn học sinh vào dòng trên / dưới · <b>✕</b>: xoá. STT là số báo danh học sinh tô trên phiếu; ô STT đổi so với trước có viền vàng.</p>
      <div class="edh"><span>STT</span><span>Họ và tên</span></div>
      <div class="lst">${ED.rows.map((r, i) => `<div class="ed${r.old == null ? ' new' : ''}${r.old != null && r.old !== r.stt ? ' chg' : ''}" data-i="${i}"><input class="es" type="number" inputmode="numeric" min="1" max="999" value="${r.stt}" data-f="stt"${cnt[r.stt] > 1 ? ' style="border-color:#e11d2e"' : ''}${ED.lock && r.old != null ? ' readonly' : ''}><input class="en" value="${esc(r.ten)}" data-f="ten" placeholder="Họ và tên"><button data-e="up" title="Chèn dòng trên">＋↑</button><button data-e="dn" title="Chèn dòng dưới">＋↓</button><button class="x" data-e="del" title="Xoá học sinh">✕</button></div>`).join('') || '<p class="help" style="padding:8px">Danh sách trống.</p>'}</div>
      <div class="help">${ED.rows.length} học sinh</div>
      <div class="row">${ED.lock ? '' : '<button class="big sec" data-e="renum">Đánh lại STT 1, 2, 3…</button>'}<button class="big sec" data-e="add">➕ Thêm học sinh</button></div>
      <div class="row"><button class="big" data-e="save">✔ Lưu thay đổi</button><button class="big sec" data-e="cancel" style="flex:0 0 90px">Huỷ</button></div>
      <button class="big sec" data-e="delcls" style="color:#b91c1c">🗑 Xoá lớp này</button></div>`;
  }
  $('#btnEditCls').onclick = () => {
    const c = $('#stCls').value; if (!c) return;
    if (ED) { ED = null; return renderClsView(); }
    const lock = hasBai(c); ED = { cls: c, name: c, auto: !lock, lock, rows: students(c).map(x => ({ stt: x.stt, ten: x.ten, old: x.stt, x: x.sbd ? { sbd: x.sbd, lop: x.lop, phong: x.phong } : null })) };
    renderClsView(); $('#clsEdit').scrollIntoView({ block: 'start' });
  };
  $('#clsEdit').addEventListener('input', e => {
    if (e.target.id === 'edName') { ED.name = e.target.value; return; }
    const row = e.target.closest('.ed'); if (!row) return; const r = ED.rows[+row.dataset.i];
    if (e.target.dataset.f === 'ten') r.ten = e.target.value;
    if (e.target.dataset.f === 'stt') { r.stt = e.target.value === '' ? null : +e.target.value; row.classList.toggle('chg', r.old != null && r.old !== r.stt); }
  });
  $('#clsEdit').addEventListener('change', e => { if (e.target.id === 'edAuto') ED.auto = e.target.checked; if (e.target.dataset.f === 'stt') renderEd(); });
  $('#clsEdit').addEventListener('click', e => {
    const b = e.target.closest('[data-e]'); if (!b) return;
    const act = b.dataset.e, row = b.closest('.ed'), i = row ? +row.dataset.i : -1;
    let focus = -1;
    if (act === 'up' || act === 'dn') {
      const at = act === 'up' ? i : i + 1, nb = act === 'up' ? ED.rows[i] : ED.rows[i];
      ED.rows.splice(at, 0, { stt: ED.auto ? 0 : ED.lock ? ED.rows.reduce((m, r) => Math.max(m, r.stt || 0), 0) + 1 : (nb.stt || 0) + (act === 'up' ? 0 : 1), ten: '', old: null }); if (ED.auto) renum(); focus = at;
    }
    if (act === 'add') { ED.rows.push({ stt: ED.rows.reduce((m, r) => Math.max(m, r.stt || 0), 0) + 1, ten: '', old: null }); focus = ED.rows.length - 1; }
    if (act === 'del') { const r = ED.rows[i]; if (r.ten.trim() && !confirm(`Xoá học sinh ${r.stt}. ${r.ten}?`)) return; ED.rows.splice(i, 1); if (ED.auto) renum(); }
    if (act === 'renum' && !ED.lock) renum();
    if (act === 'cancel') { ED = null; return renderClsView(); }
    if (act === 'delcls') {
      const c = ED.cls, nOpen = R.filter(r => r.cls === c).length + histCache.filter(d => isOpenD(d) && d.nam === S.nam).reduce((a, d) => a + d.R.filter(r => r.cls === c).length, 0);
      if (nOpen) return toast(`Lớp ${c} còn ${nOpen} bài trong đợt chưa chấm xong – bấm Chấm xong đợt (hoặc xoá bài) rồi mới xoá lớp`, 1);
      const nDone = histCache.filter(d => d.nam === S.nam).reduce((a, d) => a + d.R.filter(r => r.cls === c).length, 0);
      if (!confirm(`Xoá lớp ${c} (${students(c).length} HS) khỏi năm học ${S.nam}?` + (nDone ? ` ${nDone} bài của lớp trong các đợt ở Lịch sử vẫn giữ nguyên (kèm tên học sinh).` : ''))) return;
      delete S.classes[c]; S.lops = S.lops.filter(x => x !== c); if (S.cur === c) S.cur = S.lops[0] || ''; delete maLopMap()[c]; LV = ''; ED = null; saveCfg(); renderAll();
      eachHist(d => { if (!isOpenD(d) || d.nam !== S.nam || !lopsOf(d).includes(c)) return false; d.lops = lopsOf(d).filter(x => x !== c); return true; });
      return toast('Đã xoá lớp ' + c);
    }
    if (act === 'save') return saveEd();
    renderEd();
    if (focus >= 0) { const el = $$('#clsEdit .ed')[focus]; el.scrollIntoView({ block: 'nearest' }); el.querySelector('.en').focus(); }
  });
  function saveEd() {
    const name = (ED.name || '').trim(), rows = ED.rows.filter(r => r.ten.trim());
    if (!name) return toast('Nhập tên lớp', 1);
    if (name !== ED.cls && S.classes[name]) return toast('Đã có lớp tên ' + name, 1);
    const bad = rows.filter(r => !Number.isInteger(r.stt) || r.stt < 1 || r.stt > 999); if (bad.length) return toast('STT không hợp lệ ở học sinh: ' + bad.map(r => r.ten).join(', '), 1);
    const seen = {}, dup = []; rows.forEach(r => { if (seen[r.stt]) dup.push(r.stt); seen[r.stt] = 1; }); if (dup.length) return toast('STT bị trùng: ' + [...new Set(dup)].join(', '), 1);
    // bài đã chấm của lớp: STT cũ → STT mới để tên khớp; học sinh bị xoá → bài còn lại nhưng không có tên
    const mp = new Map(); rows.forEach(r => { if (r.old != null && r.old !== r.stt) mp.set(r.old, r.stt); });
    const keep = new Set(rows.filter(r => r.old != null).map(r => r.old)), gone = new Set(students(ED.cls).map(x => x.stt).filter(x => !keep.has(x)));
    const recs = R.filter(r => r.cls === ED.cls), nMove = recs.filter(r => mp.has(eff(r).stt)).length, nGone = recs.filter(r => gone.has(eff(r).stt)).length;
    if ((nMove || nGone) && !confirm((nMove ? `Đợt đang chấm có ${nMove} bài của học sinh bị đổi STT: app sẽ cập nhật STT của các bài này theo danh sách mới để tên vẫn khớp. ` : '') + (nGone ? `${nGone} bài thuộc học sinh bị xoá sẽ hiện "không có trong danh sách". ` : '') + 'Lưu thay đổi?')) return;
    recs.forEach(r => { const s0 = eff(r).stt; if (mp.has(s0)) { r.ov = r.ov || {}; r.ov.stt = mp.get(s0); } });
    S.vang = S.vang || {}; if (S.vang[ED.cls]) S.vang[ED.cls] = S.vang[ED.cls].filter(x => !gone.has(x)).map(x => mp.has(x) ? mp.get(x) : x);
    const list = rows.map(r => Object.assign({ stt: r.stt, ten: r.ten.trim().replace(/\s+/g, ' ') }, r.x || {})).sort((a, b) => a.stt - b.stt);
    if (name !== ED.cls) { // đổi tên lớp: cập nhật bài, lớp tick, mã lớp của đợt đang mở và các đợt chưa chấm xong
      const oc = ED.cls; delete S.classes[oc]; recs.forEach(r => r.cls = name); if (S.vang[oc]) { S.vang[name] = S.vang[oc]; delete S.vang[oc]; }
      S.lops = S.lops.map(x => x === oc ? name : x); const ml = maLopMap(); if (ml[oc] != null) { ml[name] = ml[oc]; delete ml[oc]; }
      eachHist(d => { if (!isOpenD(d) || d.nam !== S.nam) return false; let ch = false; d.R.forEach(r => { if (r.cls === oc) { r.cls = name; ch = true; } });
        if (lopsOf(d).includes(oc)) { d.lops = lopsOf(d).map(x => x === oc ? name : x); ch = true; } if (d.vang && d.vang[oc]) { d.vang[name] = d.vang[oc]; delete d.vang[oc]; ch = true; } return ch; });
      LV = name;
    }
    S.classes[name] = list; if (S.cur === ED.cls || (!S.cur && S.lops.includes(name))) S.cur = name;
    ED = null; saveCfg(); saveRes(); renderSetup(); renderResults();
    toast(`Đã lưu lớp ${name} – ${list.length} HS` + (nMove ? ` · cập nhật STT ${nMove} bài đã chấm` : ''));
  }

  // ---- chép lớp từ năm học khác ----
  function renderCopy() {
    const src = []; for (const y in S.lopBy) if (y !== S.nam) for (const c in S.lopBy[y]) src.push([y, c, S.lopBy[y][c].length]);
    src.sort((a, b) => b[0].localeCompare(a[0]) || a[1].localeCompare(b[1]));
    $('#copyBox').innerHTML = src.length ? `<div class="sub" style="border:1px dashed var(--tl);border-radius:10px;padding:8px 10px;margin:8px 0"><b>📋 Chép lớp từ năm học khác</b>
      <p class="help">Dùng lại danh sách cũ cho lớp mới, rồi bấm ✏ Sửa lớp để thêm/bớt vài em.</p>
      <select id="cpSrc">${src.map(([y, c, n]) => `<option value="${esc(y)}|${esc(c)}">${esc(y)} · ${esc(c)} (${n} HS)</option>`).join('')}</select>
      <div class="row" style="margin-top:6px"><input id="cpName" placeholder="Tên lớp năm nay, VD: 11A2"><button class="big sec" id="cpGo" style="flex:0 0 100px">📋 Chép</button></div></div>` : '';
  }
  $('#copyBox').addEventListener('click', e => {
    if (e.target.id !== 'cpGo') return;
    const [y, c] = $('#cpSrc').value.split('|'), name = $('#cpName').value.trim() || c;
    if (S.classes[name] && !confirm(`Năm ${S.nam} đã có lớp ${name}. Ghi đè?`)) return;
    S.classes[name] = JSON.parse(JSON.stringify(S.lopBy[y][c])); if (!blankCur() && !S.lops.includes(name)) S.lops.push(name); if (!blankCur()) S.cur = name; LV = name; saveCfg();
    $('#addBox').open = false; ED = null; renderSetup(); renderResults();
    ED = { cls: name, name, auto: true, rows: students(name).map(x => ({ stt: x.stt, ten: x.ten, old: x.stt })) }; renderSetup();
    toast(`Đã chép ${c} (${y}) thành lớp ${name}. Sửa thêm/bớt học sinh bên dưới rồi bấm Lưu thay đổi.`);
  });

  $('#optAuto').onchange = e => { S.autoSave = e.target.checked; saveCfg(); };
  $('#optSound').onchange = e => { S.sound = e.target.checked; saveCfg(); };
  $('#btnBackup').onclick = () => download(new Blob([JSON.stringify({ S, R })], { type: 'application/json' }), 'sao_luu_cham_trac_nghiem.json');
  $('#restoreIn').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let d; try { d = JSON.parse(await f.text()); } catch (er) { return toast('File không hợp lệ', 1); }
    if (d && d.kind === 'nam') return restoreYear(d);
    if (!d || !d.S) return toast('File không hợp lệ', 1);
    if (!blankCur() && !confirm('Mở đợt trong file sao lưu? Đợt đang mở "' + S.ten + '" vẫn giữ trong danh sách Đợt chấm.')) return;
    await archiveCur();
    const keepLop = S.lopBy, oldCur = S.dotId;
    S = Object.assign(JSON.parse(JSON.stringify(DEF)), d.S); R = d.R || [];
    if (!d.S.lopBy && d.S.classes) { S.lopBy = {}; S.lopBy[S.nam || namNow()] = d.S.classes; }
    migrate();
    for (const y in keepLop) { if (!S.lopBy[y]) S.lopBy[y] = keepLop[y]; else for (const c in keepLop[y]) if (!S.lopBy[y][c]) S.lopBy[y][c] = keepLop[y][c]; }
    S.classes = S.lopBy[S.nam]; if (S.cur && !S.classes[S.cur]) S.cur = Object.keys(S.classes)[0] || '';
    if (S.dotId === oldCur) S.dotId = newId();
    await histDel(S.dotId);
    saveCfg(); saveRes(); await loadDots(); renderAll(); toast('Đã khôi phục (ảnh bài làm không nằm trong file sao lưu)');
  };
  $('#btnReset').onclick = async () => { if (!confirm('Xoá kết quả đã chấm của đợt "' + S.ten + '" (giữ đáp án, danh sách lớp và các đợt trong Lịch sử)? Lấy lại được trong 30 ngày ở Lịch sử › Thùng rác.')) return; await boRac(R, 'xoá kết quả cả đợt'); R = []; S.vang = {}; saveRes(); saveCfg(); renderResults(); toast('Đã xoá kết quả'); };

  // ---------------- NĂM HỌC, NHIỀU ĐỢT CHẤM SONG SONG, LỊCH SỬ (2.8) ----------------
  // Đợt đang mở nằm trong S/R. Các đợt khác nằm ở IndexedDB 'hist': done === false là đợt chưa chấm xong
  // (Thiết lập › Đợt chấm), còn lại – kể cả các đợt bản cũ đã cất – là đợt đã xong (tab Lịch sử).
  let histCache = [];
  const loadDots = () => histAll().then(a => { histCache = (a || []).filter(d => d && d.id && d.id !== S.dotId && Array.isArray(d.R)); return histCache; });
  const isOpenD = d => d.done === false;
  const lopsOf = d => Array.isArray(d.lops) ? d.lops : [...new Set((d.R || []).map(r => r.cls).filter(Boolean))];
  const blankCur = () => !S.ten && !R.length && !Object.values(S.keysBy || {}).some(k => k && Object.keys(k).length);
  const cmpVi = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });
  const snapCur = () => ({ id: S.dotId, nam: S.nam, ten: S.ten || ('Đợt ' + new Date(S.dotCreated).toLocaleDateString('vi-VN')), tpl: S.tpl, keysBy: S.keysBy, ptsBy: S.ptsBy, vang: S.vang || {}, cur: S.cur, classes: S.classes, lops: S.lops || [], askedDone: S.askedDone || 0, R, created: S.dotCreated, saved: Date.now(), done: false });
  function openDots(nam) {
    const a = histCache.filter(d => isOpenD(d) && (!nam || d.nam === nam));
    if (!blankCur() && (!nam || S.nam === nam)) a.push(Object.assign(snapCur(), { act: true }));
    return a.sort((x, y) => (y.created || 0) - (x.created || 0));
  }
  const doneDots = nam => histCache.filter(d => !isOpenD(d) && (!nam || d.nam === nam)).sort((a, b) => (b.saved || b.created || 0) - (a.saved || a.created || 0));
  const latestOpen = nam => histCache.filter(d => isOpenD(d) && d.nam === nam).sort((a, b) => (b.saved || 0) - (a.saved || 0))[0];
  function useNam(nam) { // đổi năm học đang làm việc; danh sách lớp đi theo năm học
    if (!nam || nam === S.nam) return;
    S.lopBy[S.nam] = S.classes; S.lopBy[nam] = S.lopBy[nam] || {}; S.nam = nam; S.classes = S.lopBy[nam];
  }
  function loadIntoS(d) {
    useNam(d.nam || S.nam);
    // lớp của đợt đã bị xoá khỏi danh sách năm: lấy lại từ bản lưu kèm đợt để còn tên học sinh
    lopsOf(d).concat((d.R || []).map(r => r.cls)).forEach(c => { if (c && !S.classes[c] && d.classes && d.classes[c]) S.classes[c] = d.classes[c]; });
    Object.assign(S, { ten: d.ten || '', tpl: d.tpl || S.tpl, keysBy: d.keysBy || {}, ptsBy: d.ptsBy || {}, vang: d.vang || {}, dotId: d.id, dotCreated: d.created || Date.now(), lops: lopsOf(d).slice(), askedDone: d.askedDone || 0 });
    R = d.R || []; R.forEach(r => { if (!r.tpl) r.tpl = LEG; });
    if (!S.lops.includes(S.cur)) S.cur = S.lops.find(c => S.classes[c]) || '';
  }
  function blankInto(nam) { useNam(nam || S.nam); Object.assign(S, { ten: '', keysBy: {}, vang: {}, dotId: newId(), dotCreated: Date.now(), lops: [], askedDone: 0 }); R = []; S.cur = ''; }
  async function stash(done) { if (blankCur()) return; await histPut(Object.assign(snapCur(), { done: !!done })); }
  const archiveCur = () => stash(false);
  // ghi ngay sau khi đổi, không chờ gì ở giữa
  async function commitSwitch() { ED = null; XV = null; saveCfg(); saveRes(); await loadDots(); renderAll(); }
  // ---- đổi đợt: mỗi lúc chỉ một việc, kể cả giữa các cửa sổ; đợt đang mở cất xong mới mở đợt khác; mở xong không xoá bản cất ----
  let hangDoi = Promise.resolve();
  function motViec(fn) {
    const chay = () => { if (!navigator.locks) return fn(); // cửa sổ khác giữ khoá quá lâu (máy cho ngủ) thì không chờ nữa
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 3000); let vao = 0;
      return navigator.locks.request('omr_dot', { signal: ac.signal }, () => { vao = 1; clearTimeout(t); return fn(); }).catch(e => { clearTimeout(t); if (vao) throw e; return fn(); }); };
    const p = hangDoi.then(chay); hangDoi = p.catch(() => { }); return p;
  }
  // cất đợt đang mở; trong lúc cất mà có bài mới thì cất lại. Không cất được thì không cho đổi đợt.
  async function catDot(done) {
    syncFromStore();
    for (let i = 0; i < 20; i++) {
      if (blankCur()) return true;
      const k = JSON.stringify([S.dotId, S.ten, S.tpl, S.keysBy, S.ptsBy, S.vang, S.lops, R]); if (!await histPut(Object.assign(snapCur(), { done: !!done }))) { toast('Chưa cất được đợt đang mở (bộ nhớ đầy?) – chưa đổi đợt. Hãy tải Excel và sao lưu.', 1); return false; }
      if (k === JSON.stringify([S.dotId, S.ten, S.tpl, S.keysBy, S.ptsBy, S.vang, S.lops, R])) return true;
    }
    return true;
  }
  const layDot = id => idb('hist', 'readonly', st => st.get(id));
  // R không đúng đợt (trang tắt giữa lúc ghi, bộ nhớ đầy): lấy lại bài của đợt từ bản cất
  async function soatCap() {
    const rd = localStorage.getItem('omr_res_dot'); if (!rd || rd === S.dotId || capDu()) return; const id = S.dotId, [y, x] = await Promise.all([layDot(id), layDot(rd)]); if (S.dotId !== id || capDu()) return;
    if (y && x && R.length) { const X = new Set((x.R || []).map(r => r.id)); if (R.every(r => X.has(r.id))) { R = y.R || []; baseRes = localStorage.getItem('omr_res'); } }
    saveRes(); renderAll();
  }
  const activate = id => motViec(() => moDot(id));
  async function moDot(id) { // mở một đợt chưa xong để chấm/sửa; đợt đang mở cất lại vào danh sách
    if (!id || id === S.dotId) return;
    await loadDots(); const d = histCache.find(x => x.id === id); if (!d) return toast('Không tìm thấy đợt này', 1);
    if (cam.on) cam.stop();
    if (!await catDot(false)) return; const m = await layDot(id); if (id === S.dotId) return; loadIntoS(m || d); await commitSwitch();
  }
  const newDot = pre => motViec(() => taoDot(pre));
  async function taoDot(pre) {
    if (cam.on) cam.stop();
    if (!await catDot(false)) return; blankInto(pre && pre.nam);
    if (pre) Object.assign(S, { ten: pre.ten || '', tpl: pre.tpl || S.tpl, keysBy: pre.keysBy ? JSON.parse(JSON.stringify(pre.keysBy)) : {}, ptsBy: pre.ptsBy ? JSON.parse(JSON.stringify(pre.ptsBy)) : S.ptsBy });
    await commitSwitch();
  }
  async function afterRemoveCur() { // đợt đang mở vừa chấm xong/bị xoá: mở đợt chưa xong gần nhất cùng năm, không có thì để trống
    await loadDots(); const nx = latestOpen(S.nam);
    if (nx) loadIntoS(nx); else blankInto(S.nam);
    await commitSwitch();
  }
  async function ensureActive() { if (!blankCur()) return; await loadDots(); const d = latestOpen(S.nam); if (d) await moDot(d.id); }
  // tóm tắt đợt trước khi chấm xong: số bài, em chưa có bài, vắng, bài còn cần rà soát, ảnh chưa định vị
  function doneSummary(d) {
    return withDot(d, () => {
      let chua = 0, vang = 0; const ls = lopsOf(d);
      ls.forEach(c => { const st = students(c), got = new Set(R.filter(r => r.cls === c).map(r => eff(r).stt)), v = (S.vang && S.vang[c]) || [];
        st.forEach(x => { if (v.includes(x.stt)) vang++; else if (!got.has(x.stt)) chua++; }); });
      const look = R.filter(r => lookK(flags(r)) < 99).length, fail = FAILS.filter(f => f.dot === d.id).length;
      return { n: R.length, ls, chua, vang, look, fail };
    });
  }
  async function askDone(d) {
    const x = doneSummary(d), li = (t, bad) => `<li${bad ? ' class="bad"' : ''}>${t}</li>`;
    const c = await ask(`<h3>Chấm xong đợt "${esc(d.ten)}"?</h3><ul class="help">` +
      li(`<b>${x.n}</b> bài · lớp ${x.ls.map(esc).join(', ') || '(chưa chọn)'}`) +
      li(x.chua ? `Còn <b>${x.chua}</b> em chưa có bài` : 'Mọi học sinh đã có bài', x.chua) + (x.vang ? li(`<b>${x.vang}</b> em vắng`) : '') +
      li(x.look ? `Còn <b>${x.look}</b> bài trong Rà soát lỗi` : 'Rà soát lỗi: không còn bài nào', x.look) +
      (x.fail ? li(`Còn <b>${x.fail}</b> ảnh chưa định vị được`, 1) : '') +
      `</ul><p class="help">Đợt chuyển vào <b>Lịch sử</b>: vẫn xem, xuất Excel, tải ảnh. Cần chấm tiếp hay sửa thì vào Lịch sử bấm Mở lại.</p>`, ['✓ Chấm xong đợt', 'Chưa, chấm tiếp']);
    if (c !== 0) return;
    if (d.id === S.dotId && cam.on) cam.stop();
    const t = d.ten; await finishDot(d.id); toast('Đợt "' + t + '" đã vào Lịch sử');
  }
  $('#btnDotDone').onclick = () => { const d = openDots().find(x => x.id === S.dotId); if (d) askDone(d); };
  const finishDot = id => motViec(() => xongDot(id));
  async function xongDot(id) {
    if (id === S.dotId) { if (!await catDot(true)) return; return afterRemoveCur(); }
    const d = histCache.find(x => x.id === id); if (!d) return; d.done = true; d.saved = Date.now(); await histPut(d); await loadDots(); renderAll();
  }
  const deleteDot = id => motViec(() => xoaDot(id));
  async function xoaDot(id) {
    if (id === S.dotId) { await boRac(R, 'xoá cả đợt', { ca: true }); R = []; S.ten = ''; S.keysBy = {}; await histDel(id); return afterRemoveCur(); }
    const d = histCache.find(x => x.id === id); if (!d) return; await boRac(d.R || [], 'xoá cả đợt', { d, ca: true }); await histDel(id); await loadDots(); renderAll();
  }
  async function reopenDot(id) { const d = histCache.find(x => x.id === id); if (!d) return; d.done = false; await histPut(d); await activate(id); }
  async function switchNam(nam) {
    if (!nam || nam === S.nam) return;
    await loadDots(); const d = latestOpen(nam); if (d) return activate(d.id);
    if (cam.on) cam.stop();
    await motViec(async () => { if (!await catDot(false)) return; blankInto(nam); await commitSwitch(); });
  }
  async function eachHist(fn) { await loadDots(); for (const d of histCache) if (fn(d)) await histPut(d); await loadDots(); }
  function namList() {
    const set = new Set([S.nam, namNow(), ...Object.keys(S.lopBy).filter(y => Object.keys(S.lopBy[y] || {}).length), ...histCache.map(d => d.nam)]);
    return [...set].filter(Boolean).sort().reverse();
  }
  const namOpts = (sel, coSan) => namList().map(n => `<option ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('') + (coSan ? '' : '<option value="__new">＋ Năm học khác…</option>');
  async function pickNam(sel) {
    const v = sel.value; if (v !== '__new') return switchNam(v);
    const y = +namNow().slice(0, 4), s = prompt(`Nhập năm học, ví dụ ${y + 1}–${y + 2}:`); sel.value = S.nam;
    const m = String(s || '').match(/^\s*(\d{4})\s*[-–\/]\s*(\d{4})\s*$/);
    if (!m) { if (s) toast('Năm học ghi dạng ' + (y + 1) + '–' + (y + 2), 1); return; }
    if (+m[2] !== +m[1] + 1) return toast('Năm sau phải hơn năm trước đúng 1, ví dụ ' + (y + 1) + '–' + (y + 2), 1);
    const nam = m[1] + '–' + m[2]; S.lopBy[nam] = S.lopBy[nam] || {}; await switchNam(nam); toast('Đang làm việc với năm học ' + nam);
  }
  $('#stNam').onchange = e => pickNam(e.target);
  $('#chNam').onchange = e => pickNam(e.target);
  $$('.namSel').forEach(s => s.onchange = () => switchNam(s.value)); // Kết quả, Phân tích: chỉ chọn năm đã có, không tạo năm mới
  // Sang năm học mới (từ 1/8): lần đầu mở app hỏi có chép danh sách lớp năm trước không
  async function askNewYear() {
    const nn = namNow(); if (S.namAsked === nn || S.nam > nn || (S.lopBy[nn] && Object.keys(S.lopBy[nn]).length)) return;
    const prev = Object.keys(S.lopBy).filter(y => y < nn && Object.keys(S.lopBy[y] || {}).length).sort().pop(); if (!prev) return;
    const c = await ask(`<h3>Đã sang năm học ${esc(nn)}</h3><p class="help">Năm ${esc(prev)} có ${Object.keys(S.lopBy[prev]).length} lớp. Chép danh sách các lớp này sang năm học mới? Đổi tên lớp, thêm bớt học sinh sau ở Thiết lập › Lớp &amp; danh sách. Dữ liệu năm ${esc(prev)} vẫn giữ nguyên, xem lại bằng ô Năm học.</p>`, ['📋 Chép lớp năm trước sang', 'Năm mới tạo lớp mới', 'Để sau']);
    if (c !== 0 && c !== 1) return;
    S.namAsked = nn; S.lopBy[nn] = c === 0 ? JSON.parse(JSON.stringify(S.lopBy[prev])) : {};
    if (c === 0) { S.maLopBy = S.maLopBy || {}; S.maLopBy[nn] = Object.assign({}, S.maLopBy[prev] || {}); }
    saveCfg(); await switchNam(nn); toast(c === 0 ? 'Đã chép ' + Object.keys(S.lopBy[nn]).length + ' lớp sang năm học ' + nn : 'Năm học ' + nn + ': thêm lớp ở Thiết lập › Lớp & danh sách');
  }
  const dayVN = t => new Date(t).toLocaleDateString('vi-VN');
  // tổng điểm tối đa theo số câu đã đặt (hoặc theo đáp án) của một mẫu
  // số câu từng phần: số đã đặt, không thì theo đáp án mã đầu tiên
  // vẽ khung điểm: cùng cấu trúc thì chỉ cập nhật giá trị, ô tổng phần, dòng báo – không thay ô nhập (chạm sang ô khác không bị mất)
  function patchPts(h) {
    const el = $('#stPts'), t = document.createElement('div'); t.innerHTML = h;
    const ks = x => [...x.querySelectorAll('[data-pt]')].map(n => n.dataset.pt).join() + '|' + x.children.length;
    if (el._h === h) return;
    if (!el._h || ks(el) !== ks(t)) { el.innerHTML = h; el._h = h; return; }
    t.querySelectorAll('[data-pt]').forEach(n => {
      const o = el.querySelector(`[data-pt="${n.dataset.pt}"]`);
      if (o.tagName === 'SELECT') { if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML; o.value = n.value; }
      else if (o !== document.activeElement) { o.value = n.value; o.placeholder = n.placeholder; }
    });
    const tn = t.querySelectorAll('.ptSum, .banner, small'), on = el.querySelectorAll('.ptSum, .banner, small');
    on.forEach((o, i) => { if (tn[i] && o.outerHTML !== tn[i].outerHTML) o.outerHTML = tn[i].outerHTML; });
    el._h = h;
  }
  function partN(tpl) {
    const cap = capOf(TPL.get(tpl)), P = ptsOf(tpl), k0 = Object.values(keysOf(tpl))[0] || null;
    const fk = [k0 ? (k0.p1 || '').length : null, k0 ? Math.floor((k0.p2 || '').length / 4) : null, k0 ? (k0.p3 || []).length : null];
    return [P.c1 ?? fk[0], cap.n2 ? P.c2 ?? fk[1] : 0, cap.n3 ? P.c3 ?? fk[2] : 0];
  }
  function ptsMax(tpl) {
    const tp = TPL.get(tpl), cap = capOf(tp), P = ptsOf(tpl);
    if (P.c1 != null || P.c2 != null || P.c3 != null) return (P.c1 || 0) * P.d1 + (cap.n2 ? (P.c2 || 0) * P.d2 : 0) + (cap.n3 ? (P.c3 || 0) * P.d3 : 0);
    const k0 = Object.values(keysOf(tpl))[0]; if (!k0) return null;
    return grade({ p1: tp.p1.map(() => ({ state: 'blank', pick: -1 })), p2: tp.p2.map(() => [0, 1, 2, 3].map(() => ({ state: 'blank', pick: -1 }))), p3: tp.p3.map(() => ({ state: 'blank', str: '' })) }, k0, P).max;
  }
  // đợt chưa chấm được vì sao (đáp án thiếu/lỗi) – rỗng là chấm được
  function dotProblem(d) {
    return withDot(d, () => {
      const keys = keysOf(S.tpl), n = Object.keys(keys).length; if (!n) return 'chưa có đáp án';
      const e = checkKeys(keys, TPL.get(S.tpl)).filter(r => r.err.length).length;
      return e ? e + ' mã đề có lỗi đáp án (thiếu/thừa câu, ký tự sai)' : '';
    });
  }
  // lớp đã đủ bài (mọi học sinh có bài hoặc vắng) → hỏi chấm xong đợt
  function lopFull(c) { const st = students(c); if (!st.length) return false; const done = new Set(R.filter(r => r.cls === c).map(r => eff(r).stt)), v = (S.vang && S.vang[c]) || []; return st.every(x => done.has(x.stt) || v.includes(x.stt)); }
  async function maybeAskDone() {
    if (S.askedDone || !S.lops.length || !S.lops.every(lopFull)) return;
    S.askedDone = 1; saveCfg();
    const c = await ask(`<h3>Đã đủ bài các lớp</h3><p class="help">Đợt <b>${esc(S.ten)}</b>: lớp ${S.lops.map(esc).join(', ')} đã có bài của mọi học sinh (trừ em vắng). Bấm <b>Chấm xong đợt</b> để chuyển đợt vào Lịch sử – vẫn xem, xuất Excel và mở lại được. Còn chấm thêm lớp thì bấm Để sau.</p>`, ['✓ Chấm xong đợt', 'Để sau']);
    if (c === 0) { if (cam.on) cam.stop(); const t = S.ten; await finishDot(S.dotId); toast('Đợt "' + t + '" đã vào Lịch sử'); }
  }
  // hộp hỏi nhiều lựa chọn (thay confirm): trả về số thứ tự nút, -1 nếu đóng
  function ask(html, btns) {
    return new Promise(res => {
      const m = $('#askModal'); $('#askBody').innerHTML = html + '<div class="askb">' + btns.map((b, i) => `<button class="big ${i ? 'sec' : ''} ${/^🗑/.test(b) ? 'danger' : ''}" data-ask="${i}">${b}</button>`).join('') + '</div>';
      m.classList.add('show');
      m.onclick = e => { const b = e.target.closest('[data-ask]'); if (!b && e.target !== m) return; m.classList.remove('show'); m.onclick = null; res(b ? +b.dataset.ask : -1); };
    });
  }
  // nhắc khi ảnh bài làm chiếm nhiều dung lượng – không bao giờ tự xoá, GV quyết định (chỉ ảnh các đợt đã chấm xong)
  const MEM_LIMIT = 300 * 1048576;
  async function checkStorage(limit) {
    const H = (await histAll()).filter(d => !isOpenD(d) && d.id !== S.dotId), sizes = await imgSizes();
    let tot = 0, old = 0, nOld = 0; sizes.forEach(z => tot += z);
    H.forEach(d => { let has = 0; (d.R || []).forEach(r => { const z = sizes.get(r.id); if (z) { old += z; has = 1; } }); nOld += has; });
    const show = tot > (limit || MEM_LIMIT) && old > 0 && Date.now() > (S.memSnooze || 0);
    $('#memBanner').style.display = show ? '' : 'none';
    if (show) $('#memTxt').innerHTML = `<b>🗂 Ảnh bài làm đang chiếm ${MB(tot)}</b> trên máy, trong đó ${MB(old)} là ảnh của ${nOld} đợt đã chấm xong trong <a href="#" data-go="tLs">Lịch sử</a>. Xoá ảnh các đợt này cho máy nhẹ hơn? Điểm vẫn giữ nguyên, chỉ không xem lại ảnh được.`;
    return { tot, old, show };
  }
  $('#memBanner').addEventListener('click', async e => {
    const b = e.target.closest('[data-mem]'); if (!b) return;
    if (b.dataset.mem === 'later') { S.memSnooze = Date.now() + 30 * 864e5; saveCfg(); $('#memBanner').style.display = 'none'; toast('30 ngày nữa app sẽ nhắc lại'); return; }
    if (!confirm('Xoá ảnh bài làm của mọi đợt đã chấm xong (trong Lịch sử)? Điểm vẫn giữ. Ảnh của các đợt đang chấm không bị xoá.')) return;
    const H = (await histAll()).filter(d => !isOpenD(d) && d.id !== S.dotId); await imgDel(H.flatMap(d => (d.R || []).map(r => r.id))); $('#memBanner').style.display = 'none'; toast('Đã xoá ảnh các đợt cũ, giữ điểm');
    if ($('#tLs').classList.contains('show')) renderHistory();
  });
  setTimeout(() => checkStorage(), 1500);
  $('#chCls').onchange = e => { if (!e.target.value) return; S.cur = e.target.value; XV = null; saveCfg(); renderSetup(); renderResults(); };
  document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); $(`nav button[data-tab=${a.dataset.go}]`).click(); window.scrollTo(0, 0); });
  document.addEventListener('click', e => { const a = e.target.closest('[data-gs]'); if (!a) return; e.preventDefault(); if (a.dataset.gs === 'edit') openEditor(S.dotId, false); else goSet(a.dataset.gs); });

  const MB = b => (b / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' MB';
  function withDot(d, fn) { // tính điểm một đợt khác bằng đáp án, điểm, danh sách học sinh của chính đợt đó
    if (!d || d.id === S.dotId) return fn();
    const o = { keysBy: S.keysBy, ptsBy: S.ptsBy, tpl: S.tpl, vang: S.vang, classes: S.classes, lops: S.lops, ten: S.ten }, oR = R, yr = d.nam === S.nam ? S.classes : (S.lopBy[d.nam] || {});
    Object.assign(S, { keysBy: d.keysBy || {}, ptsBy: d.ptsBy || {}, tpl: d.tpl || S.tpl, vang: d.vang || {}, lops: lopsOf(d), ten: d.ten ?? S.ten,
      classes: isOpenD(d) ? Object.assign({}, d.classes || {}, yr) : Object.assign({}, yr, d.classes || {}) }); R = d.R || [];
    try { return fn(); } finally { Object.assign(S, o); R = oR; }
  }
  function dotStats(d) {
    return withDot(d, () => {
      const by = {};
      R.forEach(r => { const s = score(r), c = by[r.cls] = by[r.cls] || { n: 0, sum: 0, k: 0 }; c.n++; if (s.hasKey) { c.sum += s.diem; c.k++; } });
      return Object.keys(by).sort(cmpVi).map(c => [c, by[c].n, by[c].k ? by[c].sum / by[c].k : null, students(c).length]);
    });
  }
  // ---- Lịch sử: các đợt đã chấm xong ----
  let LSV = '';
  async function renderHistory() {
    await loadDots();
    const nams = namList().filter(n => n === S.nam || histCache.some(d => d.nam === n));
    const sel = $('#lsNam').value && nams.includes($('#lsNam').value) ? $('#lsNam').value : S.nam;
    $('#lsNam').innerHTML = nams.map(n => `<option ${n === sel ? 'selected' : ''}>${n}</option>`).join('');
    const dots = doneDots(sel), dv = dots.some(d => d.id === $('#lsDot').value) ? $('#lsDot').value : '';
    $('#lsDot').innerHTML = `<option value="">Tất cả đợt (${dots.length})</option>` + dots.map(d => `<option value="${d.id}" ${d.id === dv ? 'selected' : ''}>${esc(d.ten)}</option>`).join('');
    const sizes = await imgSizes(), imgOf = d => d.R.reduce((a, r) => { const z = sizes.get(r.id); return z ? [a[0] + 1, a[1] + z] : a; }, [0, 0]);
    let tot = 0; sizes.forEach(z => tot += z);
    let est = ''; try { const e = navigator.storage && navigator.storage.estimate && await navigator.storage.estimate(); if (e && e.usage) est = ` · app đang dùng tổng cộng khoảng ${MB(e.usage)}`; } catch (e) { }
    $('#lsMem').innerHTML = `Ảnh bài làm đang lưu: <b>${sizes.size}</b> ảnh, <b>${MB(tot)}</b>${est}. Muốn máy nhẹ hơn thì xoá ảnh các đợt cũ (vẫn giữ điểm). App không tự xoá ảnh, trừ bài đã nằm trong Thùng rác quá 30 ngày; khi ảnh vượt 300 MB app sẽ nhắc để thầy cô quyết định.`;
    const day = t => t ? dayVN(t) : '';
    let h = '';
    if (dv) {
      const d = dots.find(x => x.id === dv), st = dotStats(d), [ni, nb] = imgOf(d);
      h += `<div class="card dc"><h3>${esc(d.ten)}<br><small>${esc(tplName(d.tpl))} · tạo ${day(d.created)} · chấm xong ${day(d.saved)}</small></h3>
        <div class="help">${d.R.length} bài · ${st.length} lớp · ảnh: ${ni ? ni + ' ảnh, ' + MB(nb) : 'không còn ảnh'}</div>
        <table class="chk"><thead><tr><th>Lớp</th><th>Bài</th><th>Điểm TB</th><th></th></tr></thead><tbody>${st.map(([c, n, tb, ns]) => `<tr><td><b>${esc(c)}</b></td><td>${n}${ns ? '/' + ns : ''}</td><td>${tb != null ? fmt(tb) : '–'}</td><td><button data-ls="lop" data-c="${esc(c)}" data-id="${d.id}">${LSV === c ? 'Thu gọn' : 'Xem'}</button></td></tr>` + (LSV === c ? `<tr><td colspan="4">${lsClass(d, c)}</td></tr>` : '')).join('')}</tbody></table>
        <div class="acts"><button data-ls="xlsx" data-id="${d.id}">⬇ Excel</button><button data-ls="pdf" data-id="${d.id}">⬇ PDF</button><button data-ls="html" data-id="${d.id}">⬇ HTML</button><button data-ls="imgs" data-id="${d.id}" ${ni ? '' : 'disabled'}>⬇ Ảnh cả đợt</button><button class="go" data-ls="open" data-id="${d.id}">📂 Mở lại</button><button data-ls="noimg" data-id="${d.id}" ${ni ? '' : 'disabled'}>🖼 Xoá ảnh, giữ điểm</button><button class="del" data-ls="del" data-id="${d.id}">🗑 Xoá đợt</button></div>
        <p class="help">Mở lại: đợt trở về Thiết lập › Đợt chấm (Đang chấm) để chấm thêm, chấm lại hoặc sửa đáp án.</p></div>`;
    } else {
      if (!dots.length) h += `<div class="card"><p class="help">Năm học ${esc(sel)} chưa có đợt nào chấm xong.</p></div>`;
      dots.forEach(d => {
        const st = dotStats(d), [ni, nb] = imgOf(d);
        h += `<div class="card dc"><h3>${esc(d.ten)}<br><small>${esc(tplName(d.tpl))} · tạo ${day(d.created)} · chấm xong ${day(d.saved)}</small></h3>
          <div class="help">${d.R.length} bài · ảnh: ${ni ? ni + ' ảnh, ' + MB(nb) : 'không còn ảnh'}</div>
          <div class="lsl">${st.map(([c, n, tb]) => `<span><b>${esc(c)}</b>: ${n} bài${tb != null ? ' · TB ' + fmt(tb) : ''}</span>`).join('') || '<span>chưa có bài</span>'}</div>
          <div class="acts"><button class="go" data-ls="see" data-id="${d.id}">Xem từng lớp</button><button data-ls="xlsx" data-id="${d.id}">⬇ Excel</button><button data-ls="pdf" data-id="${d.id}">⬇ PDF</button><button data-ls="html" data-id="${d.id}">⬇ HTML</button><button data-ls="open" data-id="${d.id}">📂 Mở lại</button><button class="del" data-ls="del" data-id="${d.id}">🗑 Xoá</button></div></div>`;
      });
      if (dots.length) h += `<button class="big sec" data-ls="noimgAll">🖼 Xoá ảnh mọi đợt đã xong của năm ${esc(sel)} (giữ điểm)</button>`;
    }
    h += `<button class="big sec" data-ls="bak">💾 Sao lưu cả năm học ${esc(sel)}</button><p class="help">File sao lưu năm học gồm danh sách lớp, đáp án, điểm của mọi đợt trong năm (không kèm ảnh). Khôi phục ở Thiết lập → ⚙ Tuỳ chọn, cài app, sao lưu; đợt đã có trên máy không bị ghi đè.</p>`;
    $('#lsOut').innerHTML = h + await racHtml();
  }
  function lsClass(d, c) { // danh sách học sinh + điểm của 1 lớp trong đợt đã xong
    return withDot(d, () => {
      return stuRows(c).map(x => `<div class="hr"><span class="n">${x.dupOld ? '<span class="bad">↳ bài trùng</span>' : (x.extra ? '' : x.st.stt + '. ') + esc(x.st.ten)}</span><span class="d">${x.r ? fmt(x.s.diem) : '<span class="muted">' + (x.vang ? 'vắng' : '–') + '</span>'}</span></div>`).join('');
    });
  }
  $('#lsNam').onchange = () => { $('#lsDot').value = ''; LSV = ''; renderHistory(); };
  $('#lsDot').onchange = () => { LSV = ''; renderHistory(); };
  $('#lsOut').addEventListener('click', async e => {
    const b = e.target.closest('[data-ls]'); if (!b) return;
    const act = b.dataset.ls, d = histCache.find(x => x.id === b.dataset.id), sel = $('#lsNam').value;
    if (act === 'see') { $('#lsDot').value = d.id; LSV = ''; return renderHistory(); }
    if (act === 'lop') { LSV = LSV === b.dataset.c ? '' : b.dataset.c; return renderHistory(); }
    if (act === 'xlsx') return dotBook(d);
    if (act === 'html' || act === 'pdf') {
      const h = withDot(d, () => { const b = R.filter(r => r.tpl === S.tpl).map(r => ({ r, s: score(r) })).filter(x => x.s.hasKey); return b.length ? baoCaoHtml(phanTich(b)) : ''; });
      if (h && act === 'pdf') return inBaoCao(h, `Bao_cao_${fnSafe(d.nam)}_${fnSafe(d.ten)}`);
      return h ? download(new Blob([h], { type: 'text/html' }), `Bao_cao_${fnSafe(d.nam)}_${fnSafe(d.ten)}.html`) : toast('Đợt này chưa có bài nào chấm được', 1);
    }
    if (act === 'imgs') return dotImgs(d);
    if (act === 'open') {
      if (!confirm(`Mở lại đợt "${d.ten}" (${d.nam})? Đợt trở về mục Đang chấm để chấm thêm, chấm lại hoặc sửa đáp án.`)) return;
      await reopenDot(d.id); toast('Đã mở lại đợt "' + d.ten + '"'); $('nav button[data-tab=tCham]').click(); window.scrollTo(0, 0); return;
    }
    if (act === 'noimg' || act === 'noimgAll') {
      const ds = act === 'noimg' ? [d] : doneDots(sel);
      if (!confirm(`Xoá ảnh bài làm của ${ds.length > 1 ? ds.length + ' đợt đã xong năm ' + sel : 'đợt "' + d.ten + '"'}? Điểm vẫn giữ, nhưng không xem lại ảnh được nữa.`)) return;
      await imgDel(ds.flatMap(x => x.R.map(r => r.id))); toast('Đã xoá ảnh, giữ điểm'); return renderHistory();
    }
    if (act === 'del') {
      if (!confirm(`Xoá đợt "${d.ten}" (${d.R.length} bài, cả điểm và ảnh)? Lấy lại được trong 30 ngày ở Thùng rác, cuối trang này.`)) return;
      await deleteDot(d.id); $('#lsDot').value = ''; toast('Đã xoá đợt'); return renderHistory();
    }
    if (act === 'bak') {
      const dots = histCache.filter(x => x.nam === sel).concat(S.nam === sel && !blankCur() ? [snapCur()] : []);
      download(new Blob([JSON.stringify({ kind: 'nam', nam: sel, lop: S.nam === sel ? S.classes : (S.lopBy[sel] || {}), dots, at: Date.now() })], { type: 'application/json' }), 'sao_luu_nam_hoc_' + sel.replace(/[^\d]+/g, '_') + '.json');
    }
  });
  async function restoreYear(d) {
    const have = new Set((await histAll()).map(x => x.id)); let n = 0;
    for (const x of d.dots || []) { if (x.id === S.dotId || have.has(x.id) || !Array.isArray(x.R) || !x.R.length) continue; await histPut(x); n++; }
    const L = S.lopBy[d.nam] = S.lopBy[d.nam] || {}; for (const c in d.lop || {}) if (!L[c]) L[c] = d.lop[c];
    if (d.nam === S.nam) S.classes = L;
    saveCfg(); await loadDots(); renderAll(); toast(`Đã khôi phục năm học ${d.nam}: thêm ${n} đợt`);
    $('nav button[data-tab=tLs]').click();
  }

  // ---- danh sách lớp từ file Excel ----
  function parseClsRows(rows) {
    const low = r => r.map(x => String(x || '').trim().toLowerCase());
    let hi = -1, cS = -1, cHo = -1, cTen = -1;
    for (let i = 0; i < Math.min(rows.length, 15) && hi < 0; i++) {
      const l = low(rows[i]), ho = l.findIndex(x => /^h[oọ](\s|$)/.test(x)); if (ho < 0) continue;
      hi = i; cHo = ho; cTen = l.findIndex((x, j) => j > ho && /^t[eê]n( riêng)?$/.test(x)); cS = l.findIndex(x => /^(stt|tt|số\s*tt|số thứ tự)$/.test(x));
    }
    const out = [];
    rows.slice(hi + 1).forEach(r0 => {
      const r = Array.from(r0, x => String(x == null ? '' : x).trim());
      let stt = null, ten = '';
      if (hi >= 0) { ten = (r[cHo] || '') + (cTen > 0 && r[cTen] ? ' ' + r[cTen] : ''); if (cS >= 0 && /^\d{1,3}$/.test(r[cS])) stt = +r[cS]; }
      else { const k = r.findIndex(x => /^\d{1,3}$/.test(x)); const t = r.findIndex((x, j) => j > k && /\p{L}{2}/u.test(x)); if (t < 0) return; ten = r[t]; if (k >= 0 && k < t) stt = +r[k]; }
      ten = ten.replace(/\s+/g, ' ').trim();
      if (!/\p{L}/u.test(ten) || /^h[oọ]\s.*t[eê]n/i.test(ten)) return;
      out.push({ stt: stt ?? out.length + 1, ten });
    });
    return out;
  }
  // danh sách chung có cột "Các môn" (phòng 01–04 thi Lí-Hoá-Sinh, phòng 05–12 thi môn khác…): hỏi đợt này chấm môn nào để chỉ giữ thí sinh các phòng đó
  async function pickMon(list) {
    const G = [...new Set(list.map(x => x.mon).filter(Boolean))]; if (G.length < 2) return list;
    const nOf = g => list.filter(x => x.mon === g).length;
    const ph = g => { const p = [...new Set(list.filter(x => x.mon === g).map(x => x.phong).filter(Boolean))].sort(cmpVi); return p.length ? ' – phòng ' + (p.length > 3 ? p[0] + ' đến ' + p[p.length - 1] : p.join(', ')) : ''; };
    const c = await ask(`<h3>Danh sách có nhiều nhóm môn</h3><p class="help">File có cột <b>Các môn</b>, mỗi phòng thi một nhóm môn. Đợt chấm này là môn nào? App chỉ giữ thí sinh các phòng thi môn đó, để mục "Chưa có bài" đếm đúng.</p>`,
      G.map(g => esc(g) + ' · ' + nOf(g) + ' em' + esc(ph(g))).concat(['Lấy cả ' + list.length + ' thí sinh', 'Huỷ']));
    if (c < 0 || c === G.length + 1) return null;
    if (c === G.length) return list;
    const out = list.filter(x => x.mon === G[c]); out.forEach((x, k) => x.stt = k + 1); return out;
  }
  $('#btnLoadCls').onclick = () => $('#clsFile').click();
  $('#clsFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const rows = /\.xlsx$/i.test(f.name) ? await readXlsx(await f.arrayBuffer()) : readCsv(await f.text());
      let exl = parseExamRows(rows); const list0 = exl.length ? exl : parseClsRows(rows); if (!list0.length) throw new Error('không thấy học sinh nào');
      exl = await pickMon(exl); if (exl === null) return; const list = exl.length ? exl : list0;
      $('#newList').value = exl.length ? examToText(exl) : list.map(x => x.stt + '\t' + x.ten).join('\n');
      const m = f.name.match(/(^|[^\d])(1[0-2]|[6-9])\s*([A-Za-z]\d{0,2})/);
      if (!$('#newCls').value.trim() && m) $('#newCls').value = (m[2] + m[3]).toUpperCase();
      $('#clsMsg').innerHTML = exl.length ? `Đã đọc <b>${exl.length}</b> thí sinh (danh sách kì thi chung có SBD, lớp, phòng) từ file ${esc(f.name)}. Đặt tên như <b>Khối 10 – Cuối kì 1</b> rồi bấm <b>Lưu</b>.` : `Đã đọc <b>${list.length}</b> học sinh từ file ${esc(f.name)}. Thầy cô kiểm tra tên lớp và danh sách bên dưới rồi bấm <b>Lưu lớp</b>.`; addPreview();
      $('#newCls').focus();
    } catch (er) { $('#clsMsg').innerHTML = `<span class="bad">Không đọc được file ${esc(f.name)}: ${esc(er.message || er)}</span>`; }
  };
  $('#btnTplCls').onclick = async () => {
    const c = await ask('<h3>Tải file mẫu danh sách</h3><p class="help"><b>Danh sách lớp</b>: chấm theo lớp (5 mẫu phiếu trên lớp), học sinh tô STT.<br><b>Danh sách kì thi</b>: kì thi chung cả khối (phiếu Bộ), học sinh tô SBD; app tra SBD ra tên, lớp, phòng thi.</p>', ['📄 Danh sách lớp (STT, Họ và tên)', '📋 Danh sách kì thi (STT, SBD, Họ và tên, Lớp, Phòng thi)', 'Huỷ']);
    if (c === 0) download(xlsx(null, [{ name: 'Danh sach', rows: [['STT', 'Họ và tên'], [1, 'Nguyễn Văn An'], [2, 'Trần Thị Bình'], [3, 'Lê Hoàng Cường']], hd: 1 },
      { name: 'Huong dan', rows: [['Mỗi dòng một học sinh: cột A số thứ tự (đúng số HS tô trên phiếu), cột B họ và tên.'], ['Đặt tên file theo lớp (vd 10A2.xlsx) để app tự điền tên lớp.'], ['File danh sách của trường có cột Họ đệm và Tên riêng cũng đọc được.']] }]), 'Mau_danh_sach_lop.xlsx');
    if (c === 1) download(xlsx(null, [{ name: 'Danh sach thi', rows: [['STT', 'SBD', 'Họ và tên', 'Lớp', 'Phòng thi'], [1, '100001', 'Nguyễn Văn An', '10A1', '01'], [2, '100002', 'Trần Thị Bình', '10A2', '01'], [3, '100025', 'Lê Hoàng Cường', '10A1', '02']], hd: 1 },
      { name: 'Huong dan', rows: [['Mỗi dòng một thí sinh, dòng 1 giữ nguyên tiêu đề 5 cột: STT, SBD, Họ và tên, Lớp, Phòng thi.'], ['SBD: đúng số học sinh tô trên phiếu. Nên để cột SBD kiểu Văn bản (Text) để không mất số 0 ở đầu.'], ['STT: số thứ tự trong cả danh sách (đánh lại theo từng phòng cũng được, app tự đánh số liên tục).'], ['Lớp: ghi như 10A1, 10A2… để Excel kết quả chia trang theo lớp. Phòng thi: 01, 02…'], ['Chỉ ghi thí sinh thi môn của đợt chấm. Nếu dùng file của trường có thêm cột "Các môn" thì app hỏi chấm môn nào và tự lọc phòng thi môn đó.'], ['Cột Họ đệm + Tên riêng (tách 2 cột) cũng đọc được.']] }]), 'Mau_danh_sach_ki_thi.xlsx');
  };

  // ---------------- PHÂN TÍCH (kiểu Microsoft Forms) ----------------
  const COLS = ['#0f766e', '#2563eb', '#d97706', '#9333ea', '#dc2626', '#0891b2', '#65a30d', '#db2777'];
  function ptData() {
    const clsSel = $('#ptCls').value || S.cur, maSel = +$('#ptMa').value;
    // danh sách kì thi chung: lớp thật lấy theo cột Lớp của học sinh ("L:danh sách|lớp" = chỉ xem một lớp)
    const mot = /^L:(.*)\|([^|]*)$/.exec(clsSel), ds = clsSel === ALL ? [...new Set(R.filter(r => r.tpl === S.tpl).map(r => r.cls))] : [mot ? mot[1] : clsSel];
    const recs = R.filter(r => r.tpl === S.tpl && ds.includes(r.cls)).map(r => { const s = score(r), ex = isExam(r.cls), st = ex && s.e.stt != null ? stuOf(r.cls, s.e.stt) : null; return { r, s, lop: ex ? st && st.lop || '' : r.cls }; }).filter(x => x.s.hasKey && (!mot || x.lop === mot[2]));
    const co = [...new Set(recs.map(x => x.lop).filter(Boolean))].sort(cmpVi), clsList = mot ? [mot[2]] : co.length ? co : ds;
    return { clsSel, ten: mot ? mot[2] : clsSel === ALL ? '' : clsSel, maSel, clsList, recs, byMa: recs.filter(x => x.s.e.ma === maSel) };
  }
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  let THANG = 10; const N10 = v => v / THANG * 10; // quy điểm về thang 10 để chia mức (đề có tự luận: phần trắc nghiệm < 10 điểm)
  const stat = arr => { if (!arr.length) return null; const n = arr.length, m = arr.reduce((a, b) => a + b, 0) / n;
    return { n, tb: m, max: Math.max(...arr), min: Math.min(...arr), g5: arr.filter(v => N10(v) >= 5 - 1e-9).length, g8: arr.filter(v => N10(v) >= 8 - 1e-9).length }; };
  const XL0 = [['Giỏi', 8, 99], ['Khá', 6.5, 8], ['TB', 5, 6.5], ['Yếu', 3.5, 5], ['Kém', -1, 3.5]];
  const XL = () => XL0.map(([l, a, b]) => [l + (a < 0 ? ' (< ' + fmt(b * THANG / 10) : b > 10 ? ' (≥ ' + fmt(a * THANG / 10) : ' (' + fmt(a * THANG / 10) + ' – ' + fmt(b * THANG / 10)) + ')', v => N10(v) >= a - 1e-9 && N10(v) < b - 1e-9]);
  const binOf = v => Math.max(0, Math.min(9, Math.floor(N10(v) + 1e-9))), binLab = b => fmt(b * THANG / 10) + '–' + fmt((b + 1) * THANG / 10);
  // Mức 0,25 chia đúng như phổ điểm thi tốt nghiệp của Bộ (2025, 2026): [0; 0,25], (0,25; 0,5], … (9,75; 10] – cột nào cũng gồm điểm cuối mức
  // phổ điểm theo từng mức 0,25 (mặc định) hoặc 10 khoảng; lựa chọn lưu trên máy
  const phoMode = () => { try { return localStorage.getItem('omr_pho') === 'k10' ? 'k10' : 'm25'; } catch (e) { return 'm25'; } };
  const nMuc = max => Math.max(1, Math.ceil(max / .25 - 1e-9)), muc25 = (b, max) => [b * .25, Math.min(max, (b + 1) * .25)], tenMuc = (b, max) => { const [x, y] = muc25(b, max); return `${b ? '(' : '['}${fmt(x)}; ${fmt(y)}]`; };
  const lv25 = v => Math.max(0, Math.min(nMuc(THANG) - 1, Math.ceil(v / .25 - 1e-9) - 1));
  const phoBins25 = () => ({ bins: Array.from({ length: nMuc(THANG) }, (_, k) => k), of: lv25,
    lab: b => (b + 1) % 4 ? '' : fmt((b + 1) / 4), tip: b => { const [x, y] = muc25(b, THANG); return b ? `Trên ${fmt(x)} đến ${fmt(y)}` : `Từ 0 đến ${fmt(y)}`; } });
  const phoBins10 = () => ({ bins: Array.from({ length: 10 }, (_, k) => k), of: binOf,
    lab: b => `${fmt(b * THANG / 10)}<small>đến ${b === 9 ? fmt(THANG) : fmt((b + 1) * THANG / 10)}</small>`,
    tip: b => 'Từ ' + fmt(b * THANG / 10) + (b === 9 ? ' đến ' + fmt(THANG) : ' đến dưới ' + fmt((b + 1) * THANG / 10)) });
  // Thống kê từng câu của một mã đề
  function questions(list, cls, ma) {
    const K = keysOf(S.tpl)[ma ?? $('#ptMa').value]; if (!K || !list.length) return [];
    const n1 = (K.p1 || '').length, nq = Math.floor((K.p2 || '').length / 4), n3 = (K.p3 || []).length, out = [], P = ptsOf(S.tpl);
    const perCls = f => cls.length > 1 ? cls.map(c => { const l = list.filter(x => (x.lop ?? x.r.cls) === c); return { c, n: l.length, p: l.length ? l.reduce((a, x) => a + f(x), 0) / l.length : null }; }) : null;
    for (let i = 0; i < n1; i++) {
      const c = { A: 0, B: 0, C: 0, D: 0, blank: 0, multi: 0, doubt: 0 }; let ok = 0;
      list.forEach(x => { const it = x.s.i1[i]; if (it.state === 'ok') c[LET[it.pick]]++; else c[it.state] = (c[it.state] || 0) + 1; if (it.correct) ok++; });
      out.push({ part: 1, i, key: K.p1[i], c, ok, n: list.length, rate: ok / list.length, cls: perCls(x => x.s.i1[i].correct ? 1 : 0) });
    }
    for (let i = 0; i < nq; i++) {
      const items = [0, 1, 2, 3].map(j => { const r = { ok: 0, bad: 0, blank: 0 }; list.forEach(x => { const it = x.s.i2[i].items[j]; if (it.correct) r.ok++; else if (it.state === 'blank') r.blank++; else r.bad++; }); return r; });
      const dist = [0, 0, 0, 0, 0]; list.forEach(x => dist[x.s.i2[i].right]++);
      const pts = x => (P.d2mode === 'deu' ? x.s.i2[i].right / 4 : BO[x.s.i2[i].right]);
      out.push({ part: 2, i, key: showP2(K.p2.slice(i * 4, i * 4 + 4)), items, dist, n: list.length, rate: list.reduce((a, x) => a + pts(x), 0) / list.length, cls: perCls(pts) });
    }
    for (let i = 0; i < n3; i++) {
      let ok = 0, blank = 0; const wrong = {};
      list.forEach(x => { const it = x.s.i3[i]; if (it.correct) ok++; else if (it.state === 'blank') blank++; else { const v = it.state === 'ok' ? it.str : '(tô sai dạng)'; wrong[v] = (wrong[v] || 0) + 1; } });
      out.push({ part: 3, i, key: K.p3[i], ok, blank, bad: list.length - ok - blank, wrong: Object.entries(wrong).sort((a, b) => b[1] - a[1]), n: list.length, rate: ok / list.length, cls: perCls(x => x.s.i3[i].correct ? 1 : 0) });
    }
    return out;
  }
  const bar = (label, n, tot, cls) => `<div class="pb ${cls || ''}"><span class="pl">${label}</span><span class="pt"><i style="width:${pct(n, tot)}%"></i></span><span class="pn">${n} · ${pct(n, tot)}%</span></div>`;
  const qName = q => q.part === 1 ? 'Câu ' + (q.i + 1) : q.part === 2 ? 'Đ/S câu ' + (q.i + 1) : 'TL ngắn câu ' + (q.i + 1);
  function card(q) {
    const r = Math.round(q.rate * 100), hard = r < 40 ? 'hard' : '';
    let h = `<div class="qc ${hard}"><div class="qt"><b>${qName(q)}</b> · đáp án <b>${esc(q.key)}</b><span class="qr">${r}% ${q.part === 2 ? 'điểm' : 'đúng'}</span></div>`;
    if (q.part === 1) {
      const wrong = 'ABCD'.split('').filter(L => L !== q.key).sort((a, b) => q.c[b] - q.c[a])[0];
      h += 'ABCD'.split('').map(L => bar(L, q.c[L], q.n, L === q.key ? 'ok' : (L === wrong && q.c[L] > 0 ? 'nhieu' : ''))).join('');
      h += bar('Bỏ trống', q.c.blank, q.n, 'bt'); if (q.c.multi) h += bar('Tô nhiều ô', q.c.multi, q.n, 'bt'); if (q.c.doubt) h += bar('Chưa rõ', q.c.doubt, q.n, 'bt');
    } else if (q.part === 2) {
      h += q.items.map((it, j) => `<div class="pb"><span class="pl">ý ${'abcd'[j]} (${q.key[j]})</span><span class="pt st"><i class="g" style="width:${pct(it.ok, q.n)}%"></i><i class="r" style="width:${pct(it.bad, q.n)}%"></i><i class="b" style="width:${pct(it.blank, q.n)}%"></i></span><span class="pn">${pct(it.ok, q.n)}% đúng</span></div>`).join('');
      h += `<div class="help">Số HS đúng 0/1/2/3/4 ý: <b>${q.dist.join(' / ')}</b> · <span class="lg g"></span>đúng <span class="lg r"></span>sai <span class="lg b"></span>bỏ trống</div>`;
    } else {
      h += bar('Đúng', q.ok, q.n, 'ok') + bar('Sai', q.bad, q.n, 'nhieu') + bar('Bỏ trống', q.blank, q.n, 'bt');
      if (q.wrong.length) h += '<div class="help">Đáp số sai hay gặp: ' + q.wrong.slice(0, 4).map(([v, n]) => `<b>${esc(v)}</b>: ${n} HS`).join(' · ') + '</div>';
    }
    if (q.cls) h += '<div class="qcls">' + q.cls.map((x, k) => x.p == null ? '' : `<span><i style="background:${COLS[k % COLS.length]}"></i>${esc(x.c)}: <b>${Math.round(x.p * 100)}%</b></span>`).join('') + '</div>';
    return h + '</div>';
  }
  function renderAnalysis() {
    if (!$('#tPt').classList.contains('show')) return;
    const cls = [...new Set(R.filter(r => r.tpl === S.tpl).map(r => r.cls))].sort();
    const keys = Object.keys(keysOf(S.tpl)).sort((a, b) => a - b);
    const cv = $('#ptCls').value, mv = $('#ptMa').value;
    $('#ptCls').innerHTML = cls.map(c => { const L = isExam(c) ? [...new Set(R.filter(r => r.cls === c && r.tpl === S.tpl).map(r => (stuOf(c, eff(r).stt) || {}).lop).filter(Boolean))].sort(cmpVi) : [];
      return L.length > 1 ? `<option value="${esc(c)}">${esc(c)} – cả khối, so sánh ${L.length} lớp</option>` + L.map(l => `<option value="L:${esc(c)}|${esc(l)}">Lớp ${esc(l)}</option>`).join('') : `<option value="${esc(c)}">${esc(c)}</option>`; }).join('') + (cls.length > 1 ? `<option value="${ALL}">Tất cả các lớp</option>` : '');
    if (cv && [...$('#ptCls').options].some(o => o.value === cv)) $('#ptCls').value = cv; else if (cls.includes(S.cur)) $('#ptCls').value = S.cur;
    const D0 = ptData(); const cnt = m => D0.recs.filter(x => x.s.e.ma === +m).length;
    $('#ptMa').innerHTML = keys.map(m => `<option value="${m}">${pad3(m)} (${cnt(m)} bài)</option>`).join('');
    if (mv && keys.includes(mv)) $('#ptMa').value = mv; else { const best = keys.slice().sort((a, b) => cnt(b) - cnt(a))[0]; if (best) $('#ptMa').value = best; }
    const D = ptData();
    if (!D.recs.length) { $('#ptOut').innerHTML = '<p class="help">Chưa có bài đã chấm của ' + esc(tplName(S.tpl)) + ' (mẫu phiếu đang chọn).</p>'; return; }
    const all = D.clsList.length > 1;
    THANG = Math.max(...D.recs.map(x => x.s.max)) || 10; const st = stat(D.recs.map(x => x.s.diem));
    let h = (THANG < 10 - 1e-9 ? `<p class="help">Phần trắc nghiệm tối đa <b>${fmt(THANG)}</b> điểm: phổ điểm, xếp loại và các mốc 5/8 điểm được quy theo tỉ lệ (vd ≥ 5 nghĩa là ≥ ${fmt(THANG / 2)} điểm).</p>` : '') + `<div class="card"><h3>Tổng quan ${all ? '– ' + D.clsList.length + ' lớp' : '– lớp ' + esc(D.ten || D.clsList[0])}</h3>
      <div class="kpi"><div><b>${st.n}</b>bài</div><div><b>${fmt(st.tb)}</b>điểm TB</div><div><b>${fmt(st.max)}</b>cao nhất</div><div><b>${fmt(st.min)}</b>thấp nhất</div><div><b>${pct(st.g5, st.n)}%</b>đạt ≥ ${fmt(THANG / 2)}</div></div>`;
    // phổ điểm: 2 kiểu xem, thầy cô chọn (máy nhớ lựa chọn)
    const groups = all ? D.clsList.map(c => D.recs.filter(x => x.lop === c)) : [D.recs];
    const m25 = phoMode() === 'm25', P = m25 ? phoBins25() : phoBins10();
    const mx = Math.max(1, ...groups.flatMap(g => P.bins.map(b => pct(g.filter(x => P.of(x.s.diem) === b).length, g.length))));
    const cw = m25 ? (all ? Math.max(12, groups.length * 3 + 3) : 11) : 0;
    h += '<h4>Phổ điểm' + (all ? ' (% học sinh mỗi lớp)' : '') + '</h4><div class="phoSw">' + [['m25', 'Từng mức 0,25'], ['k10', '10 khoảng']].map(([k, l]) => `<button data-pho="${k}" class="${(m25 ? 'm25' : 'k10') === k ? 'on' : ''}">${l}</button>`).join('') + '</div>' +
      `<div class="phoW"><div class="pho${m25 ? ' m25' : ''}"${m25 ? ` style="min-width:${P.bins.length * (cw + 2)}px"` : ''}>` + P.bins.map(b => {
        const n0 = D.recs.filter(x => P.of(x.s.diem) === b).length;
        return `<div class="pc" data-ph="${esc(P.tip(b))}: ${n0} bài${all && n0 ? ' (' + groups.map((g, k) => D.clsList[k] + ' ' + g.filter(x => P.of(x.s.diem) === b).length).filter(t => !/ 0$/.test(t)).join(', ') + ')' : ''}"><div class="pbars">` +
        groups.map((g, k) => { const n = g.filter(x => P.of(x.s.diem) === b).length, p = pct(n, g.length); return `<i style="height:${p / mx * 100}%;background:${all ? COLS[k % COLS.length] : 'var(--pri)'}"><em>${all ? '' : n || ''}</em></i>`; }).join('') +
        `</div><span>${P.lab(b)}</span></div>`; }).join('') + '</div></div>' +
      (m25 ? '<p class="help">Mỗi cột là một mức 0,25 điểm, chia như phổ điểm của Bộ: gồm bài trên mức trước đến hết mức đó, ví dụ cột số 4 là trên 3,75 đến 4. Số trên cột là số bài. Chạm vào cột để xem số bài' + (all ? ' từng lớp' : '') + '. Phổ dài thì vuốt ngang để xem.</p>'
        : `<p class="help">Mỗi cột là một khoảng điểm, ví dụ cột ${fmt(THANG * .2)} đến ${fmt(THANG * .3)} gồm các bài từ ${fmt(THANG * .2)} đến dưới ${fmt(THANG * .3)};`+' cột cuối gồm cả điểm tối đa. Chạm vào cột để xem số bài.</p>');
    if (all) h += '<div class="qcls">' + D.clsList.map((c, k) => `<span><i style="background:${COLS[k % COLS.length]}"></i>${esc(c)}</span>`).join('') + '</div>';
    h += '<h4>Xếp loại</h4>' + XL().map(([l, f]) => bar(l, D.recs.filter(x => f(x.s.diem)).length, st.n)).join('');
    h += '</div>';
    // so sánh lớp
    if (all) {
      const rows = D.clsList.map(c => ({ c, s: stat(D.recs.filter(x => x.lop === c).map(x => x.s.diem)) })).filter(x => x.s);
      const best = Math.max(...rows.map(x => x.s.tb)), worst = Math.min(...rows.map(x => x.s.tb));
      h += `<div class="card"><h3>So sánh giữa các lớp</h3><div class="gridw"><table class="chk grid"><thead><tr><th class="st">Lớp</th><th>Số bài</th><th>Điểm TB</th><th>Cao</th><th>Thấp</th><th>≥ ${fmt(THANG / 2)}</th><th>≥ ${fmt(THANG * .8)}</th></tr></thead><tbody>` +
        rows.map(x => `<tr><td class="st"><b>${esc(x.c)}</b></td><td>${x.s.n}</td><td class="${x.s.tb === best && rows.length > 1 ? 'ok' : x.s.tb === worst && rows.length > 1 ? 'm' : ''}"><b>${fmt(x.s.tb)}</b></td><td>${fmt(x.s.max)}</td><td>${fmt(x.s.min)}</td><td>${pct(x.s.g5, x.s.n)}%</td><td>${pct(x.s.g8, x.s.n)}%</td></tr>`).join('') +
        `<tr class="tot"><td class="st">Chung</td><td>${st.n}</td><td>${fmt(st.tb)}</td><td>${fmt(st.max)}</td><td>${fmt(st.min)}</td><td>${pct(st.g5, st.n)}%</td><td>${pct(st.g8, st.n)}%</td></tr></tbody></table></div></div>`;
    }
    // từng câu
    let qs = questions(D.byMa, D.clsList);
    if ($('#ptSort').value === 'kho') qs = qs.slice().sort((a, b) => a.rate - b.rate);
    h += `<div class="card"><h3>Từng câu – mã ${pad3(D.maSel)} (${D.byMa.length} bài)</h3>` +
      (D.byMa.length ? '<p class="help">Thanh <span class="lg g"></span>xanh: đáp án đúng · <span class="lg o"></span>cam: phương án sai được chọn nhiều nhất (nhiễu mạnh) · câu dưới 40% viền đỏ.' + (all ? ' Dòng cuối mỗi thẻ: tỉ lệ đúng từng lớp.' : '') + '</p>' + qs.map(card).join('') : '<p class="help">Chưa có bài nào làm mã này.</p>') + '</div>';
    $('#ptOut').innerHTML = h;
  }
  ['#ptCls', '#ptMa', '#ptSort'].forEach(id => $(id).addEventListener('change', renderAnalysis));
  $('#ptOut').addEventListener('click', e => {
    const b = e.target.closest('[data-pho]'); if (b) { try { localStorage.setItem('omr_pho', b.dataset.pho); } catch (x) {} renderAnalysis(); return; }
    const c = e.target.closest('[data-ph]'); if (c) toast(c.dataset.ph);
  });
  // ---- Excel phân tích trình bày như trên app: thanh ngang là 50 ô hẹp tô màu (mỗi ô 2%), nên mở bằng Excel, điện thoại hay Google Trang tính đều thấy như nhau ----
  // Cột: A lề · B nhãn · C..AZ thanh · BA số bài · BB phần trăm (hai cột cuối là số thật)
  const PV = { n: 50, px: [14, 132, ...Array(50).fill(12), 48, 62], g: '12A34A', o: 'F59E0B', r: 'E11D2E', b: 'CBD5E1', xl: '94A3B8', nen: 'EEF2F1', chu: '475569', dam: '0F766E' };
  function trangPT(name) {
    const C = PV.n + 4, L = C - 1, sh = { name, rows: [], mg: [], hts: {}, charts: [], brk: [], lk: [], px: PV.px }, rows = sh.rows, ong = (r, c1, c2) => sh.mg.push(`${colL(c1)}${r}:${colL(c2)}${r}`);
    // khung thẻ: q = { nen, vien }; tren/duoi: dòng đầu, dòng cuối của thẻ
    const vien = (k, i, q, tren, duoi) => { if (!q) return k; const v = ['thin', q.vien]; if (i === 1) k.bl = v; if (i === L) k.br = v; if (tren) k.bt = v; if (duoi) k.bb = v; if (q.nen && !k.bg) k.bg = q.nen; return k; };
    const dong = (ht, q, o, tren, duoi) => { const r = [''], n = rows.length + 1; for (let i = 1; i <= L; i++) { const c = o[i] || {}; r.push(Object.assign({}, c, { k: vien(Object.assign({}, c.k), i, q, tren, duoi) })); } rows.push(q ? r : r.map((c, i) => i && o[i] ? c : '')); sh.hts[n] = ht; return n; };
    const chu = (ht, q, rt, k, tren, duoi) => { const n = dong(ht, q, { 1: { rt, k: Object.assign({ wrap: 1, ind: q ? 1 : 0 }, k) } }, tren, duoi); ong(n, 1, L); return n; };
    // đoạn chữ dài: chừa đủ số dòng (khoảng 125 chữ một dòng)
    const dai = (q, rt, tren, duoi) => chu(3 + 15 * Math.ceil(rt.reduce((a, t) => a + t[0].length, 0) / 118), q, rt.map(([t, k]) => [t, Object.assign({ sz: 10, c: PV.chu }, k)]), null, tren, duoi);
    // một thanh: doan = [[số, màu]…] nối tiếp nhau; phải: số bài + % hoặc phai = ô ghi riêng
    const thanh = (q, nhan, kn, doan, tot, phai, duoi) => {
      const o = { 1: { v: nhan, k: Object.assign({ ind: q ? 1 : 0, sz: 10.5 }, kn) } }, ho = ['thick', q && q.nen || 'FFFFFF']; let cong = 0, tu = 0;
      const mau = Array(PV.n).fill(PV.nen); doan.forEach(([n, m]) => { cong += n; let den = tot ? Math.round(cong / tot * PV.n) : 0; if (n && den === tu && tu < PV.n) den = tu + 1; for (; tu < den; tu++) mau[tu] = m; });
      mau.forEach((m, i) => o[i + 2] = { k: { bg: m, bt: ho, bb: ho } });
      const kp = { sz: 10, c: PV.chu };
      if (phai) o[L - 1] = { v: phai.v, k: Object.assign({ h: 'right', ind: 1, nf: phai.nf }, kp) };
      else { o[L - 1] = { v: doan[0][0], k: Object.assign({ h: 'right', nf: '0" ·"' }, kp) }; o[L] = { v: pct(doan[0][0], tot) / 100, k: Object.assign({ nf: '0%' }, kp) }; }
      const n = dong(19.5, q, o); if (phai) ong(n, L - 1, L); return n;
    };
    const cach = (ht, q, tren, duoi) => dong(ht, q, {}, tren, duoi);
    const h4 = t => { cach(8); chu(20, null, [[t, { b: 1, sz: 12 }]]); };
    // bảng kẻ khung: cot = [[cột đầu, cột cuối]…]; o = [{ v, k }]
    const hang = (cot, o, ht) => { const r = {}, v = ['thin', 'C9D3D0']; cot.forEach(([p, q], i) => { const k = Object.assign({ h: i ? 'center' : 'left', bt: v, bb: v, bl: v, br: v, sz: 10.5 }, o[i] && o[i].k); for (let c = p; c <= q; c++) r[c] = { k: Object.assign({}, k) }; r[p].v = o[i] ? o[i].v : ''; }); const n = dong(ht || 19.5, null, r); cot.forEach(([p, q]) => { if (q > p) ong(n, p, q); }); return n; };
    return { sh, rows, C, L, ong, dong, chu, dai, thanh, cach, h4, hang };
  }
  const DU = 5; // ít bài hơn số này thì phần trăm từng câu chưa đủ để kết luận
  const mauPc = p => p < .395 ? 'FBC9CC' : p < .595 ? 'FDE7C2' : p < .795 ? 'DDF0E0' : 'A9DDB8';
  const chuMau = [['Màu ô:  '], ['■', { c: 'F0848B' }], [' dưới 40%  '], ['■', { c: 'F7C46C' }], [' 40–59%  '], ['■', { c: 'A5D6AE' }], [' 60–79%  '], ['■', { c: '5DBB78' }], [' từ 80%.']];
  // % điểm đạt được của từng phần (I, II, III) – không phụ thuộc mã đề nên so được giữa các lớp
  function phanPc(recs) {
    return [['n1', 'd1', 'Phần I (chọn A/B/C/D)'], ['nq', 'd2', 'Phần II (đúng/sai)'], ['n3', 'd3', 'Phần III (trả lời ngắn)']].map(([n, d, ten]) => { const P = ptsOf(S.tpl), l = recs.filter(x => x.s[n] > 0), mx = l.reduce((a, x) => a + x.s[n] * P[d], 0); return mx > 0 ? { ten, p: l.reduce((a, x) => a + x.s[d], 0) / mx } : null; });
  }
  // Trả lời ngắn: các mã đảo câu nhưng cùng một bộ đáp số (không trùng nhau) thì nhận ra được câu gốc theo đáp số → gộp nhiều mã lại, đủ bài để kết luận
  function gopTLN(list) {
    const keys = keysOf(S.tpl), nh = new Map();
    list.forEach(x => { const k = (keys[x.s.e.ma].p3 || []).map(String), id = [...k].sort().join('|'); if (!k.length || new Set(k).size < k.length) return; (nh.get(id) || nh.set(id, []).get(id)).push([x, k]); });
    return [...nh.values()].filter(g => new Set(g.map(([x]) => x.s.e.ma)).size > 1).flatMap(g => { const mas = [...new Set(g.map(([x]) => x.s.e.ma))].sort((a, b) => a - b);
      return [...g[0][1]].sort(cmpVi).map(ds => { const w = {}; let ok = 0; g.forEach(([x, k]) => { const it = x.s.i3[k.indexOf(ds)]; if (it.correct) ok++; else if (it.state !== 'blank') { const v = it.state === 'ok' ? it.str : '(tô sai dạng)'; w[v] = (w[v] || 0) + 1; } }); return { ds, mas, n: g.length, ok, rate: ok / g.length, wrong: Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3) }; }); });
  }
  const tenMas = m => m.length > 3 ? `${m.length} mã, ${pad3(m[0])}–${pad3(m[m.length - 1])}` : m.map(pad3).join(', ');
  // câu cần dạy lại (dưới 40%), khó nhất trước: trả lời ngắn gộp theo đáp số; phần I, II tính riêng từng mã có từ DU bài
  function cauKho(recs, ma) {
    const g = gopTLN(recs).filter(x => x.n >= DU), daGop = new Set(g.flatMap(x => x.mas));
    const a = g.filter(x => Math.round(x.rate * 100) < 40).map(x => ({ ten: 'TLN đáp số ' + x.ds, rate: x.rate, n: x.n, dv: 'đúng', ghi: `${x.ok}/${x.n} em đúng (${tenMas(x.mas)})` + (x.wrong.length ? '. Sai hay gặp: ' + x.wrong.map(([v, n]) => `${v} (${n} em)`).join(', ') : '') }));
    const b = ma.filter(m => m.list.length >= DU).flatMap(m => m.qs.filter(q => Math.round(q.rate * 100) < 40 && !(q.part === 3 && daGop.has(m.ma))).map(q => ({ ten: `Mã ${pad3(m.ma)} · ${['Câu', 'Đ/S', 'TLN'][q.part - 1]} ${q.i + 1}`, rate: q.rate, n: q.n, dv: q.part === 2 ? 'điểm' : 'đúng' })));
    const f = l => l.sort((x, y) => x.rate - y.rate || y.n - x.n); return { gop: f(a), rieng: f(b), du: g.length > 0 || ma.some(m => m.list.length >= DU) };
  }
  // bảng câu × (lớp hoặc mã đề): cot = [{ ten, n, qs }]
  function bangCau(T, dau, cot) {
    const w = Math.min(8, Math.floor(PV.n / cot.length)), C = [[1, 1], ...cot.map((_, i) => [2 + i * w, 1 + (i + 1) * w])], hd = { b: 1, bg: 'F1F7F5', wrap: 1, sz: 10 };
    T.hang(C, [{ v: dau, k: hd }, ...cot.map(c => ({ v: `${c.ten}\n${c.n} bài`, k: hd }))], 32);
    cot[0].qs.forEach((q, i) => T.hang(C, [{ v: ['Câu', 'Đ/S câu', 'TL ngắn câu'][q.part - 1] + ' ' + (q.i + 1) }, ...cot.map(c => { const p = c.qs[i] ? c.qs[i].rate : null; return p == null ? null : { v: Math.round(p * 100) / 100, k: { nf: '0%', bg: mauPc(p) } }; })], 17));
  }
  // trang So sanh lop: xếp hạng, thanh điểm trung bình, cơ cấu xếp loại, từng phần, câu × lớp
  function trangSoLop(lops, D, st, ma) {
    const T = trangPT('So sanh lop'), { sh } = T, ds = lops.map(l => ({ l, recs: D.recs.filter(x => x.lop === l.ten) })).map(x => Object.assign(x, { s: stat(x.recs.map(y => y.s.diem)) })).sort((a, b) => b.s.tb - a.s.tb), m = ds.map(x => round2(x.s.tb)), tb0 = round2(st.tb);
    T.chu(24, null, [['So sánh các lớp – ' + S.ten, { b: 1, sz: 15 }]]);
    T.dai(null, [[`Xếp theo điểm trung bình từ cao xuống thấp (tối đa ${fmt(THANG)} điểm). `], ['■', { c: PV.g }], [` từ trung bình chung (${fmt(tb0)}) trở lên  ·  `], ['■', { c: PV.o }], [' dưới trung bình chung. Bấm tên lớp để mở trang của lớp đó.']]);
    T.h4('Bảng so sánh');
    const C = [[1, 1], [2, 6], [7, 12], [13, 19], [20, 25], [26, 31], [32, 37], [38, 44], [45, 48], [49, 51]], hd = { b: 1, bg: 'F1F7F5', wrap: 1, sz: 10 }, H = ['Lớp', 'Số bài', 'Điểm TB', 'So với chung', 'Đạt ≥ ' + fmt(THANG / 2), 'Giỏi ≥ ' + fmt(THANG * .8), 'Số bài < ' + fmt(THANG / 2), 'Trung vị', 'Cao', 'Thấp'];
    const so = (s, recs) => [{ v: s.n }, { v: round2(s.tb), k: { b: 1 } }, { v: round2(round2(s.tb) - tb0), k: { nf: '+0.00;-0.00;0' } }, { v: pct(s.g5, s.n) / 100, k: { nf: '0%' } }, { v: pct(s.g8, s.n) / 100, k: { nf: '0%' } }, { v: s.n - s.g5 }, { v: trungVi(recs.map(x => x.s.diem)) }, { v: s.max }, { v: s.min }];
    T.hang(C, H.map(v => ({ v, k: hd })), 32);
    ds.forEach((x, i) => { const o = so(x.s, x.recs), t = m[i]; o[1].k.bg = t >= tb0 ? 'C6EFCE' : 'FFD8A8'; Object.assign(o[2].k, { b: 1, c: t >= tb0 ? '15803D' : 'C2410C' }); const n = T.hang(C, [{ v: `${i + 1}. ${x.l.ten}`, k: { b: 1, c: PV.dam } }, ...o]); sh.lk.push(['B' + n, x.l.sheet]); });
    T.hang(C, [{ v: 'Chung' }, ...so(st, D.recs)].map(o => ({ v: o.v, k: Object.assign({}, o.k, { b: 1, bg: 'F1F7F5' }) })));
    T.h4('Điểm trung bình từng lớp'); ds.forEach((x, i) => T.thanh(null, x.l.ten, null, [[m[i], m[i] >= tb0 ? PV.g : PV.o]], THANG, { v: m[i], nf: '0.00' }));
    const X = XL(), MX = ['15803D', '7CC893', 'FCD34D', 'FB923C', 'DC2626'];
    T.h4('Cơ cấu xếp loại từng lớp'); T.dai(null, X.flatMap(([l], i) => [['■', { c: MX[i] }], [` ${l}   `]]).concat([['Cột phải: tỉ lệ đạt.']]));
    ds.forEach(x => T.thanh(null, x.l.ten, null, X.map(([, f], i) => [x.recs.filter(y => f(y.s.diem)).length, MX[i]]), x.s.n, { v: pct(x.s.g5, x.s.n) / 100, nf: '0%" đạt"' }));
    // từng phần
    const P0 = phanPc(D.recs), co = [0, 1, 2].filter(i => P0[i]);
    if (co.length > 1) { T.h4('Từng phần của đề: % điểm đạt được'); T.dai(null, chuMau); const c3 = [[1, 1], ...co.map((_, i) => [2 + i * 16, 17 + i * 16])], o = p => ({ v: p ? Math.round(p.p * 100) / 100 : '', k: p ? { nf: '0%', bg: mauPc(p.p) } : {} });
      T.hang(c3, [{ v: 'Lớp', k: hd }, ...co.map(i => ({ v: P0[i].ten, k: hd }))]); ds.forEach(x => { const p = phanPc(x.recs); T.hang(c3, [{ v: x.l.ten }, ...co.map(i => o(p[i]))]); }); T.hang(c3, [{ v: 'Chung', k: { b: 1 } }, ...co.map(i => { const a = o(P0[i]); a.k.b = 1; return a; })]); }
    { const g = gopTLN(D.recs), by = lops.map(l => ({ l, g: gopTLN(D.recs.filter(x => x.lop === l.ten)) }));
      if (g.length) { T.h4('Trả lời ngắn theo lớp (% đúng, gộp các mã có cùng bộ đáp số)'); if (co.length < 2) T.dai(null, chuMau);
        for (let i = 0; i < lops.length; i += 12) { const L12 = by.slice(i, i + 12), w = Math.min(8, Math.floor(PV.n / (L12.length + 1))), c = [[1, 1], ...Array.from({ length: L12.length + 1 }, (_, k) => [2 + k * w, 1 + (k + 1) * w])];
          T.hang(c, [{ v: 'Đáp số', k: hd }, { v: 'Chung', k: hd }, ...L12.map(b => ({ v: b.l.ten, k: hd }))]); let truoc = null;
          g.forEach(x => { if (x.mas[0] !== truoc) { truoc = x.mas[0]; T.dai(null, [[`Mã đề: ${tenMas(x.mas)}`, { b: 1 }]]); }
            T.hang(c, [{ v: x.ds }, { v: Math.round(x.rate * 100) / 100, k: { nf: '0%', b: 1, bg: mauPc(x.rate) } }, ...L12.map(b => { const y = b.g.find(z => z.ds === x.ds && z.mas.every(m => x.mas.includes(m))); return y && y.n >= DU ? { v: Math.round(y.rate * 100) / 100, k: { nf: '0%', bg: mauPc(y.rate) } } : { v: '–' }; })]); }); }
      } }
    // câu × lớp: chỉ so trong cùng mã đề (các mã đảo câu)
    const bang = ma.map(q => ({ q, cot: lops.map(l => ({ ten: l.ten, list: q.list.filter(x => x.lop === l.ten) })).filter(c => c.list.length >= DU).map(c => ({ ten: c.ten, n: c.list.length, qs: questions(c.list, [], q.ma) })) })).filter(b => b.cot.length > 1);
    T.h4('Từng câu theo lớp (% đúng; câu Đ/S: % điểm)');
    if (!bang.length) T.dai(null, [[`Các mã đề đảo câu nên chỉ so được trong cùng một mã. Đợt này chưa có mã đề nào được từ hai lớp trở lên làm với ít nhất ${DU} bài mỗi lớp, nên chưa lập bảng này: phần trăm tính trên vài bài dễ gây hiểu nhầm. Thầy cô xem bảng từng phần ở trên.`]]);
    else { T.dai(null, [[`Mỗi bảng là một mã đề vì các mã đảo câu; chỉ tính lớp có từ ${DU} bài làm mã đó.  `], ...chuMau]);
      bang.forEach(b => { sh.brk.push(T.rows.length); T.cach(8); T.chu(18, null, [['Mã ' + pad3(b.q.ma), { b: 1 }]]); for (let i = 0; i < b.cot.length; i += 12) bangCau(T, 'Câu', b.cot.slice(i, i + 12)); }); }
    return sh;
  }
  // trang từng câu của một mã đề: mỗi câu một thẻ, viền đỏ nền hồng khi dưới 40%
  function trangMa(ma, list, qs, nLop) {
    const T = trangPT('Ma ' + pad3(ma)), { sh, L } = T, bt = PV.b;
    T.chu(24, null, [[`Từng câu – mã ${pad3(ma)} (${list.length} bài)`, { b: 1, sz: 15 }]]);
    T.dai(null, [['Thanh  '], ['■', { c: PV.g }], [' xanh: đáp án đúng  ·  '], ['■', { c: PV.o }], [' cam: phương án sai được chọn nhiều nhất (nhiễu mạnh)  ·  câu dưới 40% viền đỏ.' + (nLop > 1 ? ` Dòng cuối mỗi thẻ: tỉ lệ đúng từng lớp (lớp có từ ${DU} bài làm mã này).` : '')]]);
    sh.fr = 2; let cao = 0; const caoTu = a => { let t = 0; for (let i = a; i <= T.rows.length; i++) t += sh.hts[i]; return t; };
    qs.forEach(q => {
      T.cach(8); const dau = T.rows.length, r = Math.round(q.rate * 100), hard = r < 40, Q = hard ? { nen: 'FFFAFA', vien: PV.r } : { vien: 'C9D3D0' };
      const n = T.dong(22, Q, { 1: { rt: [[qName(q), { b: 1 }], [' · đáp án '], [String(q.key), { b: 1 }]], k: { ind: 1 } }, [L - 1]: { v: r / 100, k: { h: 'right', ind: 1, b: 1, sz: 12, c: hard ? PV.r : PV.dam, nf: q.part === 2 ? '0%" điểm"' : '0%" đúng"' } } }, 1); T.ong(n, L - 1, L);
      const xanh = { b: 1, c: PV.g };
      if (q.part === 1) {
        const sai = 'ABCD'.split('').filter(l => l !== q.key).sort((a, b) => q.c[b] - q.c[a])[0];
        'ABCD'.split('').forEach(l => T.thanh(Q, l, l === q.key ? xanh : null, [[q.c[l], l === q.key ? PV.g : l === sai ? PV.o : PV.xl]], q.n));
        T.thanh(Q, 'Bỏ trống', null, [[q.c.blank, bt]], q.n); if (q.c.multi) T.thanh(Q, 'Tô nhiều ô', null, [[q.c.multi, bt]], q.n); if (q.c.doubt) T.thanh(Q, 'Chưa rõ', null, [[q.c.doubt, bt]], q.n);
      } else if (q.part === 2) {
        q.items.forEach((it, j) => T.thanh(Q, `ý ${'abcd'[j]} (${q.key[j]})`, null, [[it.ok, PV.g], [it.bad, PV.r], [it.blank, bt]], q.n, { v: pct(it.ok, q.n) / 100, nf: '0%" đúng"' }));
        T.dai(Q, [['Số HS đúng 0/1/2/3/4 ý: '], [q.dist.join(' / '), { b: 1 }], ['  ·  '], ['■', { c: PV.g }], [' đúng  '], ['■', { c: PV.r }], [' sai  '], ['■', { c: bt }], [' bỏ trống']]);
      } else {
        T.thanh(Q, 'Đúng', xanh, [[q.ok, PV.g]], q.n); T.thanh(Q, 'Sai', null, [[q.bad, PV.o]], q.n); T.thanh(Q, 'Bỏ trống', null, [[q.blank, bt]], q.n);
        if (q.wrong.length) T.dai(Q, [['Đáp số sai hay gặp: ']].concat(q.wrong.slice(0, 4).flatMap(([v, n], i) => [[(i ? '  ·  ' : '') + v, { b: 1 }], [`: ${n} HS`]])));
      }
      if (q.cls && q.cls.some(x => x.n >= DU)) T.dai(Q, q.cls.flatMap((x, k) => x.n < DU ? [] : [['■ ', { c: COLS[k % COLS.length].slice(1).toUpperCase() }], [x.c + ': '], [Math.round(x.p * 100) + '%    ', { b: 1 }]]));
      T.cach(5, Q, 0, 1);
      const h = caoTu(dau); if (cao + h > 860) { sh.brk.push(dau); cao = 0; } cao += h; // in A4: không cắt đôi thẻ
    });
    return sh;
  }
  // trung vị, độ lệch chuẩn, điểm nhiều em đạt nhất, số bài dưới trung bình / rất thấp / tối đa; mốc quy theo thang của đợt
  function chiSo(D, st) {
    const v = D.recs.map(x => round2(x.s.diem)), n = v.length, dem = {}; v.forEach(d => dem[d] = (dem[d] || 0) + 1);
    const mx = Math.max(...Object.values(dem)), nh = Object.keys(dem).map(Number).filter(d => dem[d] === mx).sort((a, b) => a - b), sl = f => { const k = v.filter(f).length; return `${k} bài (${fmt(Math.round(k / n * 1000) / 10)}%)`; };
    // cùng các chỉ số trong bảng kèm phổ điểm của Bộ (trừ MAD)
    return [['Trung vị', trungVi(v)], ['Độ lệch chuẩn', round2(Math.sqrt(v.reduce((a, d) => a + (d - st.tb) ** 2, 0) / n))], ['Điểm nhiều em đạt nhất', nh.slice(0, 3).map(fmt).join('; ') + (nh.length > 3 ? '…' : '') + ` (${mx} bài)`],
      [`Dưới trung bình (< ${fmt(THANG / 2)})`, sl(d => N10(d) < 5 - 1e-9)], [`Từ ${fmt(THANG * .7)} trở lên${THANG < 10 - 1e-9 ? ' (thang 10: 7)' : ''}`, sl(d => N10(d) >= 7 - 1e-9)], ['Điểm 0', sl(d => d < 1e-9)], [`Từ ${fmt(THANG / 10)} trở xuống${THANG < 10 - 1e-9 ? ' (thang 10: 1)' : ''}`, sl(d => N10(d) <= 1 + 1e-9)], [`Đạt điểm tối đa (${fmt(THANG)})`, sl(d => d >= THANG - 1e-9)]];
  }
  // trang đầu: tổng quan, phổ điểm (đồ thị thật, số liệu ở trang So lieu), xếp loại, so sánh lớp
  // lop: trang riêng của một lớp ({ ten, sheet }), chung = số liệu cả đợt để đối chiếu; dan = [[tên hiện, tên trang]…] danh sách trang để bấm mở
  function trangTongQuan(D, st, pho, ma, lop, chung, dan) {
    const T = trangPT(lop ? lop.sheet : 'Phan tich'), { sh, rows, L, h4 } = T, muc7 = THANG < 10 - 1e-9;
    T.chu(24, null, [[(lop ? `Lớp ${lop.ten} – ` : 'Phân tích – ') + S.ten, { b: 1, sz: 15 }]]); T.dai(null, [[lop ? `Hạng ${lop.hang}/${lop.tong} theo điểm trung bình. Trung bình chung ${fmt(round2(chung.st.tb))}, lớp ${st.tb >= chung.st.tb ? 'cao hơn' : 'thấp hơn'} ${fmt(Math.abs(round2(round2(st.tb) - round2(chung.st.tb))))} điểm.` : `${tplName(S.tpl)} · ${D.ghi}`]]);
    if (muc7) T.dai(null, [['Phần trắc nghiệm tối đa '], [fmt(THANG), { b: 1 }], [` điểm: xếp loại và các mốc 5/8 điểm được quy theo tỉ lệ (vd ≥ 5 nghĩa là ≥ ${fmt(THANG / 2)} điểm).`]]);
    // 5 ô số liệu chính
    T.cach(8); const o = [[1, 7], [9, 19], [21, 31], [33, 43], [45, L]], kp = [[st.n, 'bài', '0'], [round2(st.tb), 'điểm TB', 'General'], [st.max, 'cao nhất', 'General'], [st.min, 'thấp nhất', 'General'], [pct(st.g5, st.n) / 100, 'đạt ≥ ' + fmt(THANG / 2), '0%']], hai = [{}, {}];
    o.forEach(([a, b], i) => { for (let c = a; c <= b; c++) { hai[0][c] = { k: { bg: 'F1F7F5' } }; hai[1][c] = { k: { bg: 'F1F7F5' } }; } hai[0][a] = { v: kp[i][0], k: { bg: 'F1F7F5', b: 1, sz: 18, c: '0F3F3A', h: 'center', nf: kp[i][2] } }; hai[1][a] = { v: kp[i][1], k: { bg: 'F1F7F5', sz: 10, c: PV.chu, h: 'center', v: 'top' } }; });
    [30, 18].forEach((ht, j) => { const n = T.dong(ht, null, hai[j]); o.forEach(([a, b]) => T.ong(n, a, b)); });
    // các chỉ số thường có trong báo cáo phổ điểm
    { const v = ['thin', 'DDE5E3'], n = chiSo(D, st); T.cach(8); const e = Math.ceil(n.length / 2);
      for (let i = 0; i < e; i++) { const r = {}, y = rows.length + 1; [[n[i], 1, 17, 18, 25], [n[i + e], 28, 43, 44, L]].forEach(([x, a, b, c, d]) => { for (let k = a; k <= d; k++) r[k] = { k: { bb: v } }; if (!x) return; r[a] = { v: x[0], k: { bb: v, sz: 10.5, c: PV.chu } }; r[c] = { v: x[1], k: { bb: v, b: 1, h: 'right' } }; }); T.dong(19, null, r); T.ong(y, 1, 17); T.ong(y, 18, 25); T.ong(y, 28, 43); T.ong(y, 44, L); } }
    // phổ điểm
    h4('Phổ điểm (số trên cột là số bài)');
    pho.slice(0, 1).forEach(c => { const y = rows.length, h = 330; for (let i = 0; i < Math.ceil(h / 20) + 1; i++) T.cach(15); sh.charts.push(Object.assign({ kind: 'dem', so: 1, y, x: 14, w: PV.px.reduce((a, b) => a + b, -14), h }, c)); });
    T.dai(null, [['Mức điểm chia như phổ điểm thi tốt nghiệp của Bộ: (4,25; 4,5] là trên 4,25 đến 4,5 điểm.']]);
    h4('Xếp loại'); const dau = rows.length - 2; if (rows.length > 48) sh.brk.push(dau);
    XL().forEach(([l, f]) => T.thanh(null, l, null, [[D.recs.filter(x => f(x.s.diem)).length, PV.xl]], st.n));
    { const p = phanPc(D.recs), p0 = lop && phanPc(chung.recs); if (p.filter(Boolean).length > 1) { h4('Từng phần của đề: % điểm đạt được' + (lop ? ' (thanh nhạt: trung bình chung)' : ''));
      p.forEach((x, i) => { if (!x) return; T.thanh(null, x.ten.replace(/ \(.*/, ''), null, [[x.p, PV.dam]], 1, { v: Math.round(x.p * 100) / 100, nf: '0%' }); if (p0) T.thanh(null, '', null, [[p0[i].p, 'A7CFC9']], 1, { v: Math.round(p0[i].p * 100) / 100, nf: '0%" chung"' }); }); } }
    { const K = cauKho(D.recs, ma), top = K.rieng.slice(0, 12), ve = x => T.thanh(null, x.ten, null, [[x.rate, PV.r]], 1, { v: Math.round(x.rate * 100) / 100, nf: `0%" ${x.dv}"` });
      T.cach(8); sh.brk.push(rows.length); T.chu(20, null, [['Câu cần dạy lại (dưới 40%, khó nhất trước)', { b: 1, sz: 12 }]]);
      if (!K.du) T.dai(null, [[`Chưa có mã đề nào được từ ${DU} bài${lop ? ' trong lớp này' : ''} nên chưa đủ để kết luận từng câu.`]]);
      else if (!K.gop.length && !K.rieng.length) T.dai(null, [['Không có câu nào dưới 40%.']]);
      if (K.gop.length) { T.dai(null, [['Trả lời ngắn', { b: 1, c: '1E293B' }], [': gộp các mã đề có cùng bộ đáp số.']]); K.gop.forEach(x => { ve(x); T.dai(null, [[x.ghi]]); }); }
      if (top.length) { T.dai(null, [['Từng mã đề', { b: 1, c: '1E293B' }], [`: chỉ tính mã có từ ${DU} bài${lop ? ' của lớp' : ''}; câu Đ/S tính theo % điểm đạt được.` + (K.rieng.length > top.length ? ` Có ${K.rieng.length} câu, dưới đây là ${top.length} câu thấp nhất.` : '')]]); top.forEach(ve); } }
    if (lop) { const c = ma.filter(m => m.list.length >= DU).map(m => ({ ten: 'Mã ' + pad3(m.ma), n: m.list.length, qs: m.qs }));
      if (c.length) { T.cach(8); sh.brk.push(rows.length); T.chu(20, null, [['Từng câu của lớp theo mã đề (% đúng; câu Đ/S: % điểm)', { b: 1, sz: 12 }]]); T.dai(null, chuMau); for (let i = 0; i < c.length; i += 10) { if (i) T.cach(8); bangCau(T, 'Câu', c.slice(i, i + 10)); } } }
    if (dan) { h4('Các trang trong file (bấm để mở)'); for (let i = 0; i < dan.length; i += 4) { const o = {}, n = rows.length + 1, V = [[1, 8], [9, 22], [23, 37], [38, L]]; dan.slice(i, i + 4).forEach(([t, to], j) => { o[V[j][0]] = { v: t, k: { c: '0F766E', sz: 10.5 } }; sh.lk.push([colL(V[j][0]) + n, to]); }); T.dong(18, null, o); dan.slice(i, i + 4).forEach((_, j) => T.ong(n, V[j][0], V[j][1])); } }
    return sh;
  }
  // Tính số một lần cho cả Excel phân tích, Excel cả đợt và báo cáo HTML (ba nơi không lệch nhau). recs: [{ r, s }] bài có đáp án
  function phanTich(recs) {
    const D = { recs }, dem = (f, g) => (g || D.recs).filter(f).length;
    // lớp thật: danh sách kì thi chung thì theo cột Lớp của học sinh; bài chưa rõ lớp chỉ tính vào phần chung
    D.recs = D.recs.map(x => { const st = isExam(x.r.cls) ? stuOf(x.r.cls, x.s.e.stt) : null; return Object.assign(x, { lop: isExam(x.r.cls) ? st && st.lop || '' : x.r.cls }); });
    const co = [...new Set(D.recs.map(x => x.lop).filter(Boolean))].sort(cmpVi), chuaRo = dem(x => !x.lop), dung = new Set(), lops = co.length > 1 ? co.map(ten => { const g = ('PT ' + ten).replace(/[\[\]:*?\/\\']/g, '-').slice(0, 28); let n = g, k = 2; while (dung.has(n.toLowerCase())) n = g + ' ' + k++; dung.add(n.toLowerCase()); return { ten, sheet: n }; }) : [];
    D.ghi = (lops.length ? `${lops.length} lớp: ${co.join(', ')}` : 'Lớp ' + (co.length ? co : [...new Set(recs.map(x => x.r.cls))]).join(', ')) + (chuaRo && lops.length ? ` · ${chuaRo} bài chưa rõ lớp chỉ tính ở trang này` : '');
    THANG = Math.max(...D.recs.map(x => x.s.max)) || 10; const st = stat(D.recs.map(x => x.s.diem));
    lops.forEach(l => { l.recs = D.recs.filter(x => x.lop === l.ten); l.st = stat(l.recs.map(x => x.s.diem)); l.pho = []; }); lops.forEach(l => { l.hang = 1 + lops.filter(k => round2(k.st.tb) > round2(l.st.tb)).length; l.tong = lops.length; });
    const theoMa = (recs, cls, sx) => Object.keys(keysOf(S.tpl)).map(Number).sort((a, b) => a - b).map(m => { const list = recs.filter(x => x.s.e.ma === m); let qs = questions(list, cls, m); if (sx && $('#ptSort').value === 'kho') qs = qs.slice().sort((a, b) => a.rate - b.rate); return { ma: m, list, qs }; }).filter(m => m.list.length), ma = theoMa(D.recs, co, 1);
    lops.forEach(l => l.ma = theoMa(l.recs, []));
    return { D, st, lops, ma, co };
  }
  // các trang Excel của phần phân tích: dau (tổng quan, so sánh lớp) · lop (mỗi lớp một trang "PT …") · ma (mỗi mã đề một trang) · so (bảng số liệu)
  function trangPhanTich({ D, st, lops, ma, co }, coBangCau) {
    const dem = (f, g) => (g || D.recs).filter(f).length;
    const lopH = lops.map(l => l.ten), lopV = f => lops.map(l => dem(f, l.recs));
    // bảng số (trang So lieu); hai bảng phổ điểm cũng là số liệu của đồ thị ở trang Phan tich
    const t = [['Phân tích – ' + S.ten], ['Mẫu phiếu', tplName(S.tpl)], ['Lớp', D.ghi], [''],
      ['Số bài', st.n], ['Điểm TB', round2(st.tb)], ['Cao nhất', st.max], ['Thấp nhất', st.min], ['Điểm tối đa (phần trắc nghiệm)', THANG], ['Đạt ≥ ' + fmt(THANG / 2), st.g5], ['Đạt ≥ ' + fmt(THANG * .8), st.g8], ...chiSo(D, st), ['']], pho = [];
    const bang = (tit, n, lab, of, o) => { t.push([tit, 'Số HS'].concat(lopH)); const h = t.length, B = Array.from({ length: n }, (_, b) => b); B.forEach(b => t.push([lab(b), dem(x => of(x.s.diem) === b)].concat(lopV(x => of(x.s.diem) === b)))); const e = t.length, ref = (c, a, z) => `'So lieu'!$${c}$${a}` + (z ? `:$${c}$${z}` : '');
      const ve = (c, nm) => Object.assign({ title: tit, cat: { f: ref('A', h + 1, e), v: B.map(lab), num: o.num }, ser: [{ nf: ref(colL(c), h), n: nm, f: ref(colL(c), h + 1, e), v: t.slice(h).map(r => r[c]), c: '0F766E' }] }, o.skip ? { skip: o.skip, doc: o.doc } : null);
      pho.push(ve(1, 'Số HS')); lops.forEach((l, i) => l.pho.push(ve(i + 2, l.ten))); t.push(['']); };
    bang('Phổ điểm từng mức 0,25', nMuc(THANG), b => tenMuc(b, THANG), lv25, { skip: 1, doc: 1 }); bang('Phổ điểm 10 khoảng', 10, binLab, binOf, {});
    const ds = [...new Set(D.recs.map(x => round2(x.s.diem)))].sort((a, b) => a - b); t.push(['Từng điểm cụ thể', 'Số HS'].concat(lopH)); ds.forEach(v => { const f = x => Math.abs(round2(x.s.diem) - v) < 1e-9; t.push([v, dem(f)].concat(lopV(f))); });
    t.push([''], ['Xếp loại', 'Số HS'].concat(lopH)); XL().forEach(([l, f]) => t.push([l, dem(x => f(x.s.diem))].concat(lopV(x => f(x.s.diem)))));
    // từng câu: mọi mã đề có bài (trên app xem từng mã một), xếp theo lựa chọn "câu khó lên đầu" đang chọn
    const q = [['Mã đề', 'Số bài', 'Câu', 'Đáp án', '% đúng (Đ/S: % điểm)', 'A', 'B', 'C', 'D', 'Đúng', 'Sai', 'Bỏ trống', 'Tô nhiều ô', 'Đáp số sai hay gặp'].concat(lopH.map(c => '% ' + c))];
    ma.forEach(m => m.qs.forEach(x => {
      const dau = [pad3(m.ma), x.n], base = dau.concat([qName(x), x.key, Math.round(x.rate * 100)]), pc = x.cls ? x.cls.map(y => y.p == null ? '' : Math.round(y.p * 100)) : [];
      if (x.part === 1) q.push(base.concat([x.c.A, x.c.B, x.c.C, x.c.D, x.ok, x.n - x.ok - x.c.blank, x.c.blank, x.c.multi, ''], pc));
      else if (x.part === 2) { q.push(base.concat(['', '', '', '', '', '', '', '', 'Số HS đúng 0/1/2/3/4 ý: ' + x.dist.join('/')], pc)); x.items.forEach((it, j) => q.push(dau.concat(['  ý ' + 'abcd'[j], x.key[j], pct(it.ok, x.n), '', '', '', '', it.ok, it.bad, it.blank, '', '']))); }
      else q.push(base.concat(['', '', '', '', x.ok, x.bad, x.blank, '', x.wrong.slice(0, 4).map(([v, n]) => v + ': ' + n).join('; ')], pc));
    }));
    const dan = (lops.length ? [['So sánh các lớp', 'So sanh lop']] : []).concat(lops.map(l => [`Lớp ${l.ten} (${l.st.n} bài)`, l.sheet]), ma.map(m => [`Mã ${pad3(m.ma)} (${m.list.length} bài)`, 'Ma ' + pad3(m.ma)]), [['Bảng số liệu', 'So lieu'], ...(coBangCau ? [['Bảng số từng câu', 'So lieu tung cau']] : [])]);
    return { dau: [trangTongQuan(D, st, pho, ma, null, null, dan)].concat(lops.length ? [trangSoLop(lops, D, st, ma)] : []), lop: new Map(lops.map(l => [l.ten, trangTongQuan({ recs: l.recs }, l.st, l.pho, l.ma, l, { st, recs: D.recs })])),
      ma: ma.map(m => trangMa(m.ma, m.list, m.qs, co.length)), so: [{ name: 'So lieu', rows: t }].concat(coBangCau ? [{ name: 'So lieu tung cau', rows: q, hd: 1, fc: 4 }] : []) };
  }
  // ---- Báo cáo HTML: một file tự chứa, chọn lớp / mã đề ngay trên trang, in hoặc lưu PDF; chỉ có thống kê, không có tên hay điểm từng học sinh ----
  function baoCaoHtml({ D, st, lops, ma, co }) {
    const pc = p => Math.round(p * 100) + '%', o = p => `<td style="background:#${mauPc(p)}">${pc(p)}</td>`, th = a => '<tr>' + a.map(t => `<th>${esc(t)}</th>`).join('') + '</tr>', X = XL(), MX = ['#15803d', '#7cc893', '#fcd34d', '#fb923c', '#dc2626'];
    const thanh = (l, doan, phai) => `<div class="pb"><span class="pl">${l}</span><span class="pt">${doan.map(([w, c]) => `<i style="width:${Math.round(w * 1000) / 10}%;background:${c}"></i>`).join('')}</span><span class="pn">${phai}</span></div>`;
    const kpi = s => '<div class="kpi">' + [[s.n, 'bài'], [fmt(round2(s.tb)), 'điểm TB'], [fmt(s.max), 'cao nhất'], [fmt(s.min), 'thấp nhất'], [pct(s.g5, s.n) + '%', 'đạt ≥ ' + fmt(THANG / 2)]].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('') + '</div>';
    const pho = (recs, P) => { const n = P.bins.map(b => recs.filter(x => P.of(x.s.diem) === b).length), mx = Math.max(1, ...n); return `<div class="pho">${n.map((k, i) => `<div class="pc" title="${esc(P.tip(P.bins[i]))}: ${k} bài"><em>${k || ''}</em><i style="height:${k / mx * 170}px"></i><span>${tenMuc(P.bins[i], THANG)}</span></div>`).join('')}</div>`; };
    const mauO = '<p class="help"><i class="lg" style="background:#fbc9cc"></i>dưới 40% <i class="lg" style="background:#fde7c2"></i>40–59% <i class="lg" style="background:#ddf0e0"></i>60–79% <i class="lg" style="background:#a9ddb8"></i>từ 80%</p>', P0 = phanPc(D.recs);
    const the = (t, h) => `<div class="card"><h3>${t}</h3>${h}</div>`;
    const kho = (recs, m) => { const K = cauKho(recs, m), top = K.rieng.slice(0, 12), ve = x => thanh(esc(x.ten), [[x.rate, '#e11d2e']], `${pc(x.rate)} ${x.dv}`) + (x.ghi ? `<p class="help">${esc(x.ghi)}</p>` : '');
      return the('Câu cần dạy lại <small>dưới 40%, khó nhất trước</small>', !K.du ? `<p class="help">Chưa có mã đề nào được từ ${DU} bài nên chưa đủ để kết luận từng câu.</p>` : !K.gop.length && !K.rieng.length ? '<p class="help">Không có câu nào dưới 40%.</p>' :
        (K.gop.length ? '<h4>Trả lời ngắn <small>gộp các mã đề có cùng bộ đáp số</small></h4>' + K.gop.map(ve).join('') : '') + (top.length ? `<h4>Từng mã đề <small>mã có từ ${DU} bài; Đ/S tính theo % điểm${K.rieng.length > top.length ? `; ${top.length} câu thấp nhất trong ${K.rieng.length} câu` : ''}</small></h4>` + top.map(ve).join('') : '')); };
    const tq = (recs, s, m, dau, l) => { const p = phanPc(recs);
      return the(dau, kpi(s) + '<div class="cs">' + chiSo({ recs }, s).map(([a, b]) => `<div><span>${esc(a)}</span><b>${typeof b === 'number' ? fmt(b) : esc(b)}</b></div>`).join('') + '</div>') + the('Phổ điểm', pho(recs, phoBins25()) + '<p class="help">Mức điểm chia như phổ điểm thi tốt nghiệp của Bộ: (4,25; 4,5] là trên 4,25 đến 4,5 điểm. Số trên cột là số bài.</p>') +
        the('Xếp loại', X.map(([t, f]) => { const k = recs.filter(x => f(x.s.diem)).length; return thanh(esc(t), [[k / s.n, '#94a3b8']], `${k} · ${pct(k, s.n)}%`); }).join('')) +
        (p.filter(Boolean).length > 1 ? the('Từng phần của đề <small>% điểm đạt được</small>', p.map((x, i) => x ? thanh(x.ten.replace(/ \(.*/, ''), [[x.p, '#0f766e']], pc(x.p) + (l ? `<small> (chung ${pc(P0[i].p)})</small>` : '')) : '').join('')) : '') + kho(recs, m); };
    const bang = (dau, cot) => `<div class="gw"><table>${th([dau, ...cot.map(c => `${c.ten} (${c.n} bài)`)])}${cot[0].qs.map((q, i) => `<tr><td>${['Câu', 'Đ/S câu', 'TL ngắn câu'][q.part - 1]} ${q.i + 1}</td>${cot.map(c => o(c.qs[i].rate)).join('')}</tr>`).join('')}</table></div>`;
    const V = [['chung', 'Chung cả đợt', tq(D.recs, st, ma, 'Tổng quan', 0)]];
    if (lops.length) { const ds = [...lops].sort((a, b) => b.st.tb - a.st.tb), tb0 = round2(st.tb), hang = (t, s, recs, k) => { const m = round2(s.tb), d = round2(m - tb0); return `<tr${k ? ' class="tot"' : ''}><td>${k ? `<b>${esc(t)}</b>` : `<a data-t="l${lops.findIndex(l => l.ten === t)}">${esc(t)}</a>`}</td><td>${s.n}</td><td${k ? '' : ` style="background:${m >= tb0 ? '#c6efce' : '#ffd8a8'}"`}><b>${fmt(m)}</b></td><td>${k ? '' : (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d))}</td><td>${pct(s.g5, s.n)}%</td><td>${pct(s.g8, s.n)}%</td><td>${s.n - s.g5}</td><td>${fmt(trungVi(recs.map(x => x.s.diem)))}</td><td>${fmt(s.max)}</td><td>${fmt(s.min)}</td></tr>`; };
      const ph = [0, 1, 2].filter(i => P0[i]), g = gopTLN(D.recs), by = lops.map(l => gopTLN(l.recs)); let tr = null;
      const cl = ma.map(q => ({ q, cot: lops.map(l => ({ ten: l.ten, m: l.ma.find(x => x.ma === q.ma) })).filter(c => c.m && c.m.list.length >= DU).map(c => ({ ten: c.ten, n: c.m.list.length, qs: c.m.qs })) })).filter(b => b.cot.length > 1);
      V.push(['so', 'So sánh các lớp', the('So sánh các lớp <small>xếp theo điểm trung bình; xanh: từ trung bình chung trở lên, cam: thấp hơn; bấm tên lớp để xem riêng</small>', `<div class="gw"><table>${th(['Lớp', 'Số bài', 'Điểm TB', 'So với chung', 'Đạt ≥ ' + fmt(THANG / 2), 'Giỏi ≥ ' + fmt(THANG * .8), 'Số bài < ' + fmt(THANG / 2), 'Trung vị', 'Cao', 'Thấp'])}${ds.map(l => hang(l.ten, l.st, l.recs)).join('')}${hang('Chung', st, D.recs, 1)}</table></div>` + ds.map(l => thanh(esc(l.ten), [[l.st.tb / THANG, round2(l.st.tb) >= tb0 ? '#12a34a' : '#f59e0b']], fmt(round2(l.st.tb)))).join('')) +
        the('Cơ cấu xếp loại', '<p class="help">' + X.map(([t], i) => `<i class="lg" style="background:${MX[i]}"></i>${esc(t)}`).join(' ') + '</p>' + ds.map(l => thanh(esc(l.ten), X.map(([, f], i) => [l.recs.filter(x => f(x.s.diem)).length / l.st.n, MX[i]]), pct(l.st.g5, l.st.n) + '% đạt')).join('')) +
        (ph.length > 1 ? the('Từng phần của đề <small>% điểm đạt được</small>', mauO + `<div class="gw"><table>${th(['Lớp', ...ph.map(i => P0[i].ten)])}${ds.map(l => { const p = phanPc(l.recs); return `<tr><td>${esc(l.ten)}</td>${ph.map(i => p[i] ? o(p[i].p) : '<td></td>').join('')}</tr>`; }).join('')}<tr class="tot"><td>Chung</td>${ph.map(i => o(P0[i].p)).join('')}</tr></table></div>`) : '') +
        (g.length ? the('Trả lời ngắn theo lớp <small>% đúng, gộp các mã có cùng bộ đáp số</small>', mauO + `<div class="gw"><table>${th(['Đáp số', 'Chung', ...lops.map(l => l.ten)])}${g.map(x => (x.mas[0] !== tr ? (tr = x.mas[0], `<tr><td colspan="${lops.length + 2}" class="help">Mã đề: ${tenMas(x.mas)}</td></tr>`) : '') + `<tr><td>${esc(x.ds)}</td>${o(x.rate)}${by.map(b => { const y = b.find(z => z.ds === x.ds && z.mas.every(m => x.mas.includes(m))); return y && y.n >= DU ? o(y.rate) : '<td>–</td>'; }).join('')}</tr>`).join('')}</table></div>`) : '') +
        cl.map(b => the('Từng câu theo lớp – mã ' + pad3(b.q.ma), mauO + bang('Câu', b.cot))).join('')]); }
    lops.forEach((l, i) => { const c = l.ma.filter(m => m.list.length >= DU).map(m => ({ ten: 'Mã ' + pad3(m.ma), n: m.list.length, qs: m.qs })); V.push(['l' + i, 'Lớp ' + l.ten, tq(l.recs, l.st, l.ma, `Lớp ${esc(l.ten)} <small>hạng ${l.hang}/${l.tong} theo điểm trung bình (chung ${fmt(round2(st.tb))})</small>`, l) + (c.length ? the('Từng câu của lớp theo mã đề', mauO + bang('Câu', c)) : '')]); });
    // nhiều lớp thì gom vào thẻ "Từng lớp", bấm mới hiện hàng tên lớp (chia theo khối nếu đợt có nhiều khối)
    const gom = lops.length > 6, khoiOf = t => (String(t).match(/^\D*(\d{1,2})/) || [])[1] || '', khoi = [...new Set(lops.map(l => khoiOf(l.ten)))];
    const M = ma.map(m => [m.ma, `<div class="card"><h3>Từng câu – mã ${pad3(m.ma)} (${m.list.length} bài)</h3><p class="help"><i class="lg g"></i>xanh: đáp án đúng · <i class="lg o"></i>cam: phương án sai được chọn nhiều nhất (nhiễu mạnh) · câu dưới 40% viền đỏ.</p>${m.qs.map(q => card(Object.assign({}, q, { cls: q.cls && q.cls.some(x => x.n >= DU) ? q.cls.map(x => x.n >= DU ? x : Object.assign({}, x, { p: null })) : null }))).join('')}</div>`]);
    const css = `*{box-sizing:border-box}body{margin:0;background:#f4f6f5;color:#1e293b;font:15px/1.45 "Segoe UI",Roboto,Arial,sans-serif}header{background:#0f766e;color:#fff;padding:16px 20px}header h1{margin:0;font-size:21px}header p{margin:3px 0 0;opacity:.9;font-size:14px}.tt{position:fixed;top:0;left:0;right:0;height:32px;z-index:3;background:#0f766e;color:#fff;padding:0 20px;display:flex;gap:8px;align-items:center;font-size:14px;white-space:nowrap}.tt span{overflow:hidden;text-overflow:ellipsis}.tt b{flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis}.bar{position:sticky;top:32px;z-index:2;background:#fff;border-bottom:1px solid #dde5e3;padding:8px 20px;display:flex;gap:12px;align-items:center}nav{display:flex;flex-wrap:wrap;gap:6px;flex:1}button,select{font:inherit;font-size:14px;padding:7px 13px;border:1px solid #b8c7c3;border-radius:8px;background:#fff;color:#0f3f3a;cursor:pointer}nav button.on,#cl button.on{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:700}.in{white-space:nowrap}.bar{flex-wrap:wrap}#cl{flex:0 0 100%;min-width:0;display:flex;flex-wrap:wrap;gap:6px 26px;border-top:1px solid #eef2f1;padding-top:8px}#cl div{display:flex;flex-wrap:wrap;gap:5px;align-items:center;min-width:0;max-width:100%}#cl b{font-size:13px;color:#475569;margin-right:3px;white-space:nowrap}#cl button{padding:4px 10px;font-size:13px;min-width:54px}td a{color:#0f766e;font-weight:700;text-decoration:underline;cursor:pointer}.chon{margin:0 0 12px}main{max-width:980px;margin:0 auto;padding:14px}.card{background:#fff;border:1px solid #dde5e3;border-radius:12px;padding:14px 16px;margin:0 0 14px}h3{margin:0 0 10px;font-size:18px}h4{margin:14px 0 4px;font-size:15px}small{font-weight:400;color:#64748b;font-size:13px}.help{color:#475569;font-size:13px;margin:4px 0 8px}.kpi{display:flex;flex-wrap:wrap;gap:8px}.kpi div{flex:1 1 110px;background:#f1f7f5;border-radius:8px;padding:8px;text-align:center;font-size:13px;color:#475569}.kpi b{display:block;font-size:25px;color:#0f3f3a}.cs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:0 28px;margin-top:10px}.cs div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #eef2f1;padding:5px 0;font-size:14px}.cs span{color:#475569}.pho{display:flex;gap:3px;align-items:flex-end;border-bottom:0;margin-bottom:8px}.pc{flex:1;min-width:0;text-align:center;font-size:11px;color:#475569}.pc i{display:block;background:#0f766e;border-radius:3px 3px 0 0}.pc em{font-style:normal;font-weight:700;color:#334155}.pc span{display:block;border-top:1px solid #cbd5e1;padding-top:2px;white-space:nowrap}.pc small{display:block;font-size:10px}.pc span{writing-mode:vertical-rl;transform:rotate(180deg);width:100%;height:74px;display:flex;align-items:center;justify-content:flex-end;border-top:0;border-bottom:1px solid #cbd5e1;padding:0 0 5px}.pb{display:flex;align-items:center;gap:8px;margin:4px 0;font-size:14px}.pb .pl{flex:0 0 132px}.pb .pt{flex:1;height:17px;background:#eef2f1;border-radius:4px;overflow:hidden;display:flex}.pb .pt i{display:block;height:100%;background:#94a3b8}.pb .pn{flex:0 0 118px;text-align:right;color:#475569;font-size:13px}.pb.ok .pt i{background:#12a34a}.pb.ok .pl{font-weight:700;color:#12a34a}.pb.nhieu .pt i{background:#f59e0b}.pb.bt .pt i,.pt.st i.b,.lg.b{background:#cbd5e1}.pt.st i.g,.lg.g{background:#12a34a}.pt.st i.r,.lg.r{background:#e11d2e}.lg.o{background:#f59e0b}.lg{display:inline-block;width:11px;height:11px;border-radius:2px;margin:0 4px 0 8px;vertical-align:-1px}.qc{border:1px solid #dde5e3;border-radius:10px;padding:9px 12px;margin:9px 0}.qc.hard{border-color:#e98a93;background:#fffafa}.qt{display:flex;align-items:baseline;gap:4px;margin-bottom:4px}.qr{margin-left:auto;font-weight:800;color:#0f766e}.hard .qr{color:#e11d2e}.qcls{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;margin-top:4px}.qcls i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px}.gw{overflow-x:auto;margin-bottom:10px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #dde5e3;padding:5px 7px;text-align:center}th{background:#f1f7f5;font-size:13px}td:first-child,th:first-child{text-align:left}.tot td{font-weight:700}[hidden]{display:none!important}@media(max-width:560px){.pb .pl{flex-basis:92px}.pb .pn{flex-basis:76px}.pho{gap:1px}.pc em{font-size:9px}.pc span{font-size:9px}main{padding:8px}.bar{padding:8px;position:static}nav{flex:0 0 100%;flex-wrap:nowrap;overflow-x:auto}nav button{white-space:nowrap}nav.g,#cl div{flex-wrap:wrap}#cl button{flex:none}}@media print{body.het main{zoom:.9}body.het .card{break-inside:avoid}body.het section[hidden]{display:block!important}body.het:not(.du) section[data-v=cau]{display:none!important}body.het.du [data-m][hidden]{display:block!important}body.het section+section,body.het.du [data-m]+[data-m]{break-before:page}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:A4;margin:10mm}body{background:#fff}.bar,.chon,.tt{display:none}main{padding:0;max-width:none}.card{border:0;padding:6px 0}.qc,.pb,.pho,tr{break-inside:avoid}h3,h4{break-after:avoid}}`;
    const gt = `<!--\n  BÁO CÁO PHÂN TÍCH ĐIỂM\n  ${esc(S.ten.slice(0, 60)).replace(/-{2,}/g, '–')}\n\n  Đây là trang báo cáo do app Chấm trắc nghiệm tạo ra.\n  Cách xem: tải về máy, bấm đúp để mở bằng Chrome hoặc Edge.\n  Không cần mạng, không cài gì vào máy, không có tên học sinh.\n\n\n\n\n-->\n`;
    return gt + `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Phân tích – ${esc(S.ten)}</title><style>${css}</style></head><body><header><h1>Phân tích – ${esc(S.ten)}</h1><p>${esc(D.ghi)}</p><p>${esc(tplName(S.tpl))}${THANG < 10 - 1e-9 ? ` · phần trắc nghiệm tối đa ${fmt(THANG)} điểm, xếp loại quy theo tỉ lệ thang 10` : ''}</p></header>` +
      `<div class="tt" hidden><b>${esc(V[0][1])}</b><span>· ${esc(S.ten)}</span></div><div class="bar"><nav${gom ? ' class="g"' : ''}>${V.filter(([k]) => !gom || k[0] !== 'l').map(([k, t], i) => `<button data-t="${k}"${i ? '' : ' class="on"'}>${esc(t)}</button>`).join('')}${gom ? `<button data-t="lop" title="Bấm để mở, bấm lần nữa để thu gọn danh sách lớp">Từng lớp (${lops.length}) <span id="mt">▾</span></button>` : ''}<button data-t="cau">Từng câu</button></nav><button class="in" onclick="print()">In / lưu PDF</button>${gom ? `<div id="cl" hidden>${khoi.map(k => `<div>${khoi.length > 1 ? `<b>${k ? 'Khối ' + k : 'Khác'}</b>` : ''}${lops.map((l, i) => khoiOf(l.ten) === k ? `<button data-t="l${i}">${esc(l.ten)}</button>` : '').join('')}</div>`).join('')}</div>` : ''}</div>` +
      `<main>${V.map(([k, n, h], i) => `<section data-v="${k}" data-n="${esc(n)}"${i ? ' hidden' : ''}>${h}</section>`).join('')}<section data-v="cau" data-n="Từng câu" hidden><p class="chon"><label>Mã đề <select id="m">${M.map(([m], i) => `<option value="${m}">${pad3(m)} (${ma[i].list.length} bài)</option>`).join('')}</select></label></p>${M.map(([m, h], i) => `<div data-m="${m}"${i ? ' hidden' : ''}>${h}</div>`).join('')}</section></main>` +
      `<script>(function(){var B=[].slice.call(document.querySelectorAll('[data-t]')),L=document.getElementById('cl'),cu='l0',dang='',T=document.querySelector('.tt'),H=document.querySelector('header');function cuon(){T.hidden=H.getBoundingClientRect().bottom>32}addEventListener('scroll',cuon);addEventListener('resize',cuon);function hien(a,x){document.querySelectorAll('['+a+']').forEach(function(s){s.hidden=s.getAttribute(a)!==String(x)})}function thu(k){if(!L)return;L.hidden=k;document.getElementById('mt').textContent=k?'▾':'▴'}function mo(t){if(t==='lop'){if(dang.charAt(0)==='l')return thu(!L.hidden);t=cu}dang=t;var lop=/^l\\d/.test(t);if(lop)cu=t;B.forEach(function(c){var d=c.getAttribute('data-t');if(c.tagName==='BUTTON')c.className=d===t||(L&&lop&&d==='lop')?'on':''});thu(!lop);hien('data-v',t);T.firstChild.textContent=document.querySelector('[data-v="'+t+'"]').getAttribute('data-n');scrollTo(0,0)}B.forEach(function(b){b.onclick=function(){mo(b.getAttribute('data-t'))}});document.getElementById('m').onchange=function(){hien('data-m',this.value)}})()</` + `script></body></html>`;
  }
  const tenPT = D => `Phan_tich_${fnSafe(D.clsSel === ALL ? 'tat_ca_lop' : D.ten)}_${fnSafe(S.ten)}`;
  $('#btnPtXlsx').onclick = async () => {
    const D = ptData(); if (!D.recs.length) return toast('Chưa có bài để phân tích', 1);
    const T = trangPhanTich(phanTich(D.recs), 1); download(await xlsxNen([...T.dau, ...T.lop.values(), ...T.ma, ...T.so]), tenPT(D) + '.xlsx');
  };
  // Báo cáo PDF: đưa cả báo cáo vào khung ẩn rồi mở hộp in của máy, thầy cô chọn "Lưu dưới dạng PDF"
  async function inBaoCao(html, ten) {
    const c = await ask('<h3>Báo cáo PDF</h3><p class="help">File PDF gửi qua Zalo xem được ngay. Bước tiếp theo, ở hộp in của máy, chọn máy in là <b>Lưu dưới dạng PDF</b> (Save as PDF) rồi bấm Lưu.</p>', ['📄 Bản gọn: chung, so sánh, từng lớp', '📄 Bản đầy đủ: thêm từng câu mỗi mã đề', 'Huỷ']); if (c !== 0 && c !== 1) return;
    const cu = $('#khungIn'); if (cu) cu.remove();
    const f = document.createElement('iframe'), t0 = document.title; f.id = 'khungIn'; f.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;height:1123px;border:0';
    f.onload = () => { const w = f.contentWindow; w.document.body.className = c ? 'het du' : 'het'; w.document.title = document.title = ten; w.onafterprint = () => { document.title = t0; }; w.focus(); w.print(); setTimeout(() => { document.title = t0; }, 60000); };
    f.srcdoc = html; document.body.appendChild(f);
  }
  $('#btnPtPdf').onclick = () => {
    const D = ptData(); if (!D.recs.length) return toast('Chưa có bài để phân tích', 1);
    inBaoCao(baoCaoHtml(phanTich(D.recs)), tenPT(D));
  };
  $('#btnPtHtml').onclick = () => {
    const D = ptData(); if (!D.recs.length) return toast('Chưa có bài để phân tích', 1);
    download(new Blob([baoCaoHtml(phanTich(D.recs))], { type: 'text/html' }), tenPT(D) + '.html');
  };

  // ---------------- TAB ----------------
  const tabY = {}, chuaDau = () => { document.documentElement.style.scrollPaddingTop = ($('#top').offsetHeight + 8) + 'px'; }; chuaDau(); addEventListener('resize', chuaDau);
  $$('nav button').forEach(b => b.onclick = () => {
    const t0 = $('.tab.show'), cu = t0 && t0.id; if (cu) tabY[cu] = window.scrollY;
    $$('nav button').forEach(x => x.classList.toggle('act', x === b));
    $$('.tab').forEach(t => t.classList.toggle('show', t.id === b.dataset.tab));
    if (b.dataset.tab !== 'tCham' && cam.on) cam.stop();
    renderSetup(); renderResults(); renderAnalysis();
    if (b.dataset.tab === 'tLs') renderHistory();
    chuaDau(); if (cu !== b.dataset.tab) window.scrollTo(0, tabY[b.dataset.tab] || 0);
  });
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }
  // ---------------- CÀI VÀO MÀN HÌNH CHÍNH (PWA) + CHIA SẺ ----------------
  const APP_URL = 'https://dulichphuquy.github.io/chamtracnghiem/';
  const UA = navigator.userAgent, isIOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = /Zalo|FBAN|FBAV|Messenger|Instagram|Line\//i.test(UA), iosNotSafari = isIOS && /CriOS|FxiOS|EdgiOS|GSA/i.test(UA);
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; if (LUU.get('inst_xong')) ghi('inst_xong', ''); showInstBanner(); /* trình duyệt còn mời cài = máy chưa cài (hoặc đã gỡ) */ });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; ghi('inst_xong', '1'); showInstBanner(); showModal(doneMsg('Android')); });
  const doneMsg = os => `<div class="bigok">✅</div><h3 style="text-align:center">Đã cài vào màn hình chính</h3>
    <p class="done">Biểu tượng “Chấm TN” đã có trên màn hình chính.</p>
    <ol><li>Thoát ${os === 'iOS' ? 'Safari' : 'trình duyệt'} (vuốt lên hoặc bấm nút Home).</li><li>Mở biểu tượng <b>Chấm TN</b> <img src="icons/icon-192.png" alt="" style="width:26px;height:26px;border-radius:6px;vertical-align:middle"> trên màn hình chính.</li><li>Từ nay dùng app từ biểu tượng này – chạy được cả khi không có mạng.</li></ol>
    <button class="big" data-im="close">Đã hiểu</button>`;
  function instGuide() {
    if (standalone()) return '<div class="bigok">✅</div><p class="done">Thầy đang mở app từ màn hình chính rồi.</p><button class="big" data-im="close">Đóng</button>';
    if (inApp) return '<h3>Mở bằng trình duyệt trước</h3><p>Trong Zalo/Facebook không cài app được:</p><ol><li>Bấm nút <span class="ico">⋯</span> hoặc <span class="ico">⋮</span> ở góc trên.</li><li>Chọn <b>Mở bằng trình duyệt</b> (' + (isIOS ? 'Safari' : 'Chrome') + ').</li><li>Trong trình duyệt, bấm lại nút <b>Cài đặt</b>.</li></ol><button class="big sec" data-im="copy">Chép link app</button>';
    if (isIOS) return (iosNotSafari ? '<p class="bad"><b>Trên iPhone chỉ Safari thêm được vào màn hình chính.</b> Thầy bấm “Chép link app”, mở Safari, dán link rồi làm theo các bước dưới.</p><button class="big sec" data-im="copy">Chép link app</button>' : '') +
      '<h3>Thêm vào màn hình chính (iPhone)</h3><p class="help">Apple không cho trang web tự cài, thầy bấm 3 lần như sau:</p><ol>' +
      '<li>Bấm nút <b>Chia sẻ</b> <span class="ico">⬆︎</span> của Safari ở <b>thanh dưới cùng</b> (mũi tên vàng chỉ xuống). Nếu không thấy, bấm <span class="ico">⋯</span> rồi chọn <b>Chia sẻ</b>.</li>' +
      '<li>Kéo xuống, chọn <b>Thêm vào MH chính</b> <span class="ico">⊞</span>.</li><li>Bấm <b>Thêm</b> ở góc trên bên phải.</li></ol>' +
      '<button class="big" data-im="iosdone">✔ Tôi đã thêm xong</button>';
    return '<h3>Cài app (Android)</h3><ol><li>Bấm nút <span class="ico">⋮</span> ở góc trên bên phải Chrome.</li><li>Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.</li><li>Bấm <b>Cài đặt</b>.</li></ol><button class="big" data-im="iosdone">✔ Tôi đã cài xong</button>';
  }
  function showModal(html, ios) { $('#imBody').innerHTML = html; $('#instModal').classList.add('show'); $('#instModal').classList.toggle('ios', !!ios); }
  $('#instModal').addEventListener('click', async e => {
    const b = e.target.closest('[data-im]'); if (!b) { if (e.target.id === 'instModal') $('#instModal').classList.remove('show'); return; }
    if (b.dataset.im === 'close') $('#instModal').classList.remove('show');
    if (b.dataset.im === 'iosdone') { ghi('inst_xong', '1'); showInstBanner(); showModal(doneMsg(isIOS ? 'iOS' : 'Android')); }
    if (b.dataset.im === 'copy') { try { await navigator.clipboard.writeText(APP_URL); toast('Đã chép link app'); } catch (er) { prompt('Chép link app:', APP_URL); } }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-inst]'); if (!b) return;
    if (deferredPrompt) { // Android Chrome: hộp cài đặt của hệ thống; cài xong sự kiện appinstalled hiện thông báo
      deferredPrompt.prompt(); const r = await deferredPrompt.userChoice.catch(() => ({})); deferredPrompt = null;
      if (r.outcome === 'accepted') { ghi('inst_xong', '1'); showInstBanner(); showModal(doneMsg('Android')); }
      return;
    }
    showModal(instGuide(), isIOS && !inApp && !iosNotSafari && !standalone());
  });
  $('#btnShare').onclick = async () => {
    const data = { title: 'Chấm trắc nghiệm', text: 'App chấm phiếu trắc nghiệm bằng camera điện thoại, không cần mạng:', url: APP_URL };
    try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(APP_URL); toast('Đã chép link app – dán vào Zalo để gửi'); } catch (e) { prompt('Chép link app:', APP_URL); }
  };
  $('#instHelp').innerHTML = standalone() ? '<p class="okmsg">✔ Đang dùng app từ màn hình chính.</p>' : '';
  if (standalone()) { try { if (!localStorage.getItem('inst_ok')) { localStorage.setItem('inst_ok', 1); setTimeout(() => toast('✔ Đã mở app từ màn hình chính – lần sau mở bằng biểu tượng Chấm TN'), 800); } } catch (e) { } }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });

  /*GIAODIEN*/

  renderSetup(); renderResults();
  // đồng bộ khi cửa sổ/tab khác của app vừa lưu: đọc lại để không giữ bản cũ trong bộ nhớ
  let hutCap = 0, tCap = 0;
  function syncFromStore() {
    if (!capDu() && hutCap < 6) { hutCap++; clearTimeout(tCap); tCap = setTimeout(syncFromStore, 60); return; } // cửa sổ khác đang ghi dở: đọc lại sau
    if (capDu()) hutCap = 0;
    const c = localStorage.getItem('omr_cfg'), r = localStorage.getItem('omr_res'); let ch = false;
    if (c && c !== baseCfg) { S = Object.assign(JSON.parse(JSON.stringify(DEF)), parse(c) || {}); delete S.classes; S.classes = undefined; migrate(); baseCfg = c; ch = true; }
    if (r && r !== baseRes) { R = parse(r) || []; migrate(); baseRes = r; ch = true; }
    if (ch) { ED = null; XV = null; loadDots().then(renderAll); }
  }
  window.addEventListener('storage', e => { if (e.key === 'omr_cfg' || e.key === 'omr_res' || e.key === null) syncFromStore(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncFromStore(); });
  window.addEventListener('focus', syncFromStore);
  // mở app: nạp danh sách đợt; chưa có đợt nào thì mở Thiết lập; sang năm học mới thì hỏi chép lớp
  loadDots().then(async () => { await ensureActive(); renderAll(); if (blankCur() && !openDots(S.nam).length) goSet('dot'); askNewYear(); });
/*THUNGRAC*/
/*SYNC*/
  /*HELP*/
  window.__app = { rac: { all: racAll, don: racDon, luu: () => { saveCfg(); saveRes(); }, xoaDot: id => deleteDot(id), anh: idbPut, coAnh: k => idbGet(k).then(Boolean), xoa: async ids => { const bo = R.filter(r => ids.includes(r.id)); await boRac(bo, 'xoá bài đã chọn'); R = R.filter(r => !bo.includes(r)); saveRes(); }, gia: async n => { for (const e of await racAll()) { e.t -= n * 864e5; await idb('kv', 'readwrite', st => st.put(e, e.id)); } } }, openReview, startReview: c => startReview(c), activate, newDot, finishDot, openEditor, goSet, loadDots, openDots: n => openDots(n), doneDots: n => doneDots(n), blankCur, saveKeysText, ask, cam: () => cam, checkStorage, renderHistory, parseClsRows, histAll, renderAnalysis, questions, S: () => S, R: () => R, score, flags, readImage, makeRec, parseKeys, keysToText, parseLong, readXlsx, drawResult };
})();
