/* Giao diện app chấm trắc nghiệm – nhiều mẫu phiếu (5 mẫu vòng 2 + phiếu 20 câu cũ) */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const LET = 'ABCD', DS = 'ĐS', LEG = 'tn20_cu';
  const round2 = x => Math.round(x * 100) / 100;
  const MUC = [0.2, 0.25, 0.5, 0.75, 1];                 // mức điểm mỗi câu
  const BO = [0, 0.1, 0.25, 0.5, 1];                      // Đ/S theo Bộ: đúng 0–4 ý (nhân điểm tối đa câu)
  const PTS0 = { tn20_cu: { d1: 0.5 }, tn20_4: { d1: 0.5 }, tn40_3: { d1: 0.25 }, p3_2: { d1: 0.25, d2: 1, d3: 0.25 },
    tnds_3: { d1: 0.25, d2: 1 }, tnl_2: { d1: 0.25, d3: 0.25 } };

  // ---------------- DỮ LIỆU ----------------
  const DEF = {
    ten: 'Kiểm tra Vật lí 10 – Bài 10, 12, 13', tpl: LEG,
    keysBy: { tn20_cu: { 101: { p1: 'CAAACBACDDDBBADBBCDC' }, 102: { p1: 'ADDDABDDCBBCACCCBBAA' }, 103: { p1: 'ADBBCCCABBADCDAACBDD' }, 104: { p1: 'BACCDDCDBBBDCAABACAD' } } },
    ptsBy: {}, classes: {}, cur: '', stopOnWarn: true, autoSave: true, sound: true
  };
  let S = load('omr_cfg', DEF);
  let R = load('omr_res', []);
  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ? (Array.isArray(d) ? v : Object.assign(JSON.parse(JSON.stringify(d)), v)) : JSON.parse(JSON.stringify(d)); } catch (e) { return JSON.parse(JSON.stringify(d)); } }
  function saveCfg() { try { localStorage.setItem('omr_cfg', JSON.stringify(S)); } catch (e) { } }
  function saveRes() { try { localStorage.setItem('omr_res', JSON.stringify(R)); } catch (e) { toast('Bộ nhớ trình duyệt đầy – hãy xuất Excel và sao lưu', 1); } }
  function migrate() {
    if (!S || Array.isArray(S) || typeof S !== 'object') S = JSON.parse(JSON.stringify(DEF));
    if (!Array.isArray(R)) R = [];
    // bản vòng 1: S.keys = {101:'CAAA…'}, S.perQ; bài: read.ans
    if (S.keys) { S.keysBy = S.keysBy || {}; S.keysBy[LEG] = {}; for (const m in S.keys) S.keysBy[LEG][+m] = { p1: S.keys[m] }; delete S.keys; }
    if (S.perQ !== undefined) { S.ptsBy = S.ptsBy || {}; S.ptsBy[LEG] = { d1: S.perQ }; delete S.perQ; }
    S.keysBy = S.keysBy || {}; S.ptsBy = S.ptsBy || {};
    if (!TPL.LIST.some(x => x[0] === S.tpl)) S.tpl = LEG;
    R.forEach(r => {
      if (!r.tpl) r.tpl = LEG;
      if (r.read && r.read.ans && !r.read.p1) { r.read.p1 = r.read.ans; r.read.p2 = []; r.read.p3 = []; delete r.read.ans; }
      if (r.ov && r.ov.q) { r.ov.p1 = r.ov.q; delete r.ov.q; }
    });
  }
  migrate(); saveCfg();

  const keysOf = tpl => S.keysBy[tpl] || (S.keysBy[tpl] = {});
  const ptsOf = tpl => Object.assign({ d1: 0.25, d2: 1, d2mode: 'bo', d3: 0.25 }, PTS0[tpl] || {}, S.ptsBy[tpl] || {});
  const tplName = id => (TPL.LIST.find(x => x[0] === id) || [id, id])[1];
  const isLeg = tp => tp.id === LEG;
  const pad3 = m => String(m).padStart(3, '0');

  // IndexedDB lưu ảnh
  let db = null;
  const dbReady = new Promise(res => {
    try {
      const rq = indexedDB.open('omr_img', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('img');
      rq.onsuccess = () => { db = rq.result; res(); };
      rq.onerror = () => res();
    } catch (e) { res(); }
  });
  function idbPut(k, v) { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').put(v, k); tx.oncomplete = r; tx.onerror = r; })); }
  function idbGet(k) { return dbReady.then(() => new Promise(r => { if (!db) return r(null); const q = db.transaction('img').objectStore('img').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); })); }
  function idbClear() { return dbReady.then(() => new Promise(r => { if (!db) return r(); const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').clear(); tx.oncomplete = r; })); }

  // ---------------- TIỆN ÍCH ----------------
  function toast(msg, warn) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (warn ? ' warn' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 2600); }
  let actx = null;
  function beep(ok) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = ok ? [[1046, 0, .12]] : [[440, 0, .14], [330, .18, .18]];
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
  function parseList(txt) {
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
  // chuẩn hoá đáp án nhập tay
  const normP1 = s => String(s || '').toUpperCase().replace(/[^ABCD]/g, '');
  const normP2 = s => String(s || '').replace(/[ĐđDdTt1]/g, 'Đ').replace(/[SsFf0]/g, 'S').replace(/[^ĐS]/g, '');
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
      return { pick: a.pick, state: a.state, key: k, correct: c, fixed: a.fixed };
    });
    const i2 = e.p2.map((q, i) => {
      let k4 = 0;
      const it = q.map((a, j) => { const k = i < nq ? DS.indexOf(K.p2[i * 4 + j]) : -1, c = k >= 0 && a.state === 'ok' && a.pick === k; if (c) k4++; return { pick: a.pick, state: a.state, key: k, correct: c, fixed: a.fixed }; });
      if (i < nq) { r2 += k4; s2 += (P.d2mode === 'deu' ? k4 / 4 : BO[k4]) * P.d2; }
      return { items: it, right: k4, has: i < nq };
    });
    const i3 = e.p3.map((a, i) => {
      const key = i < n3 ? K.p3[i] : null, c = key != null && a.state === 'ok' && numVal(a.str) !== null && Math.abs(numVal(a.str) - numVal(key)) < 1e-9; if (c) r3++;
      return { state: a.state, str: a.str, key, correct: c, fixed: a.fixed, cols: a.cols };
    });
    units = r1 + r2 + r3;
    const d1 = r1 * P.d1, d3 = r3 * P.d3;
    return { i1, i2, i3, n1, nq, n3, r1, r2, r3, d1: round2(d1), d2: round2(s2), d3: round2(d3), diem: round2(d1 + s2 + d3),
      max: round2(n1 * P.d1 + nq * P.d2 + n3 * P.d3), units };
  }
  function score(rec) {
    const e = eff(rec), keys = keysOf(rec.tpl), K = e.ma != null ? keys[e.ma] : null, P = ptsOf(rec.tpl);
    const g = grade(e, K, P);
    // gợi ý tô nhầm mã đề: chấm thử với mọi mã
    let maGoiY = null;
    if (!(rec.ov && rec.ov.maOk)) {
      let best = null;
      for (const m in keys) { const x = grade(e, keys[m], P); const tot = x.n1 + x.nq * 4 + x.n3; if (!best || x.units > best.c) best = { m: +m, c: x.units, tot }; }
      if (best && best.m !== e.ma && best.c >= Math.max(8, best.tot * 0.6) && best.c >= g.units + Math.max(4, best.tot * 0.2)) maGoiY = best.m;
    }
    const txt = [g.n1 ? 'I ' + g.r1 + '/' + g.n1 : '', g.nq ? 'II ' + fmt(g.d2) + 'đ' : '', g.n3 ? 'III ' + g.r3 + '/' + g.n3 : ''].filter(Boolean);
    return Object.assign(g, { e, hasKey: !!K, maGoiY, rightTxt: (g.nq || g.n3) ? txt.join(' · ') : g.r1 + '/' + g.n1 });
  }
  function flags(rec) {
    const s = score(rec), f = [], e = s.e;
    if (e.stt == null) f.push(['stt', 'Không đọc được STT']);
    else if (!nameOf(rec.cls, e.stt)) f.push(['stt', 'STT ' + e.stt + ' không có trong danh sách lớp']);
    else if (R.some(o => o.id !== rec.id && o.cls === rec.cls && eff(o).stt === e.stt)) f.push(['dup', 'Trùng STT ' + e.stt + ' với bài khác']);
    if (e.ma == null) f.push(['ma', 'Không đọc được mã đề']);
    else if (!s.hasKey) f.push(['ma', 'Mã đề ' + pad3(e.ma) + ' chưa có đáp án']);
    if (s.maGoiY) f.push(['maNham', 'Có thể tô nhầm mã đề (khớp mã ' + pad3(s.maGoiY) + ' tốt hơn)']);
    const dq = [], mq = [];
    s.i1.forEach((x, i) => { if (i >= s.n1 && s.hasKey) return; if (x.state === 'doubt') dq.push(i + 1); if (x.state === 'multi') mq.push(i + 1); });
    s.i2.forEach((q, i) => { if (!q.has && s.hasKey) return; q.items.forEach((x, j) => { const l = 'II.' + (i + 1) + 'abcd'[j]; if (x.state === 'doubt') dq.push(l); if (x.state === 'multi') mq.push(l); }); });
    s.i3.forEach((x, i) => { if (i >= s.n3 && s.hasKey) return; const l = 'III.' + (i + 1); if (x.state === 'doubt') dq.push(l); if (x.state === 'multi' || x.state === 'invalid') mq.push(l); });
    if (dq.length) f.push(['doubt', 'Câu nghi ngờ (tô mờ/tẩy): ' + dq.join(', ')]);
    if (mq.length && !(rec.ov && rec.ov.multiOk)) f.push(['multi', 'Tô nhiều ô / tô sai dạng: câu ' + mq.join(', ')]);
    return f;
  }
  const BLOCK = ['stt', 'dup', 'ma', 'maNham', 'doubt'];

  // ---------------- VẼ ẢNH KẾT QUẢ ----------------
  const scaleOf = tp => tp.unit === 'px' ? 0.5 : 6; // ảnh nắn lưu: phiếu cũ 1/2 px gốc; mẫu mới 6 px/mm
  function drawResult(canvas, baseImg, rec) {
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
    const mark = (bs, it) => { // một câu (một nhóm ô loại trừ nhau)
      if (it.state === 'doubt') { yellow(bs); if (it.key >= 0) circle(bs[it.key], '#e6a700', lw); return; }
      if (it.key < 0) return;
      if (it.correct) circle(bs[it.key], '#12a34a');
      else if (it.state === 'ok') circle(bs[it.key], '#e11d2e');
      else { strike(bs); circle(bs[it.key], '#e11d2e'); }
    };
    s.i1.forEach((it, i) => { if (!(s.hasKey && i >= s.n1)) mark(tp.p1[i], it); });
    s.i2.forEach((q, i) => { if (!(s.hasKey && !q.has)) q.items.forEach((it, j) => mark(tp.p2[i][j], it)); });
    s.i3.forEach((it, i) => {
      if (s.hasKey && i >= s.n3) return;
      const bs = [].concat(...tp.p3[i]);
      if (it.state === 'doubt') return yellow(bs);
      if (it.key == null) return;
      const [x, y, w, h] = boxOf(bs);
      c.strokeStyle = it.correct ? '#12a34a' : '#e11d2e'; c.lineWidth = lw * 1.3; c.strokeRect(x, y, w, h);
      if (!it.correct) { c.font = 'bold ' + Math.round(w / 3.2) + 'px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#e11d2e';
        c.fillText(it.key, x + w / 2, y + h * 0.42); }
    });
    // STT, mã đề: khoanh xanh dương ô đọc được
    const e = s.e;
    const digits = (cols, v) => { if (v == null) return; String(v).padStart(cols.length, '0').slice(-cols.length).split('').forEach((d, i) => { if (v >= Math.pow(10, cols.length - i - 1) || i === cols.length - 1) circle(cols[i][+d], '#2563eb', lw); }); };
    digits(tp.stt, e.stt);
    if (isLeg(tp)) { const i = tp.fixedCodes.indexOf(e.ma); if (i >= 0) circle(tp.ma[i], '#2563eb', lw); }
    else if (e.ma != null) String(e.ma).padStart(3, '0').split('').forEach((d, i) => circle(tp.ma[i][+d], '#2563eb', lw));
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
  function readImage(source, w, h, tplId) {
    const cv = readImage.cv || (readImage.cv = document.createElement('canvas'));
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    const img = OMR.toGray(ctx.getImageData(0, 0, w, h).data, w, h);
    const tp = TPL.get(tplId);
    if (isLeg(tp)) { // phiếu cũ: giữ nguyên bộ đọc vòng 1 (đã kiểm thử 189 ảnh)
      const r = OMR.process(img);
      if (!r.ok) return { ok: false, reason: r.reason };
      const read = { stt: r.stt, ma: r.ma, lop: null, p1: r.ans.map(a => ({ pick: a.pick, state: a.state })), p2: [], p3: [] };
      return { ok: true, read, base: grayToImage(OMR.warp(img, r.H, 0.5)) };
    }
    const r = OMR.processT(img, tp);
    if (!r.ok) return { ok: false, reason: r.reason };
    const pk = a => ({ pick: a.pick, state: a.state });
    const read = { stt: r.stt, ma: r.ma, lop: r.lop, p1: r.p1.map(pk), p2: r.p2.map(q => q.map(pk)),
      p3: r.p3.map(q => ({ state: q.state, str: q.str, cols: q.cols.map(pk) })) };
    return { ok: true, read, base: grayToImage(OMR.warpT(img, r.H, tp, scaleOf(tp))) };
  }
  function makeRec(read, cls, src, tplId) {
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cls, src, tpl: tplId, t: Date.now(), ov: {}, read };
  }

  // ---------------- MÀN HÌNH KẾT QUẢ MỘT BÀI (sửa) ----------------
  let cur = null; // {rec, base, isNew}
  function openReview(rec, base, isNew) {
    cur = { rec, base, isNew };
    $('#rv').classList.add('show');
    renderReview();
  }
  function renderReview() {
    const { rec, base } = cur;
    drawResult($('#rvCanvas'), base, rec);
    const s = score(rec), f = flags(rec);
    const nm = s.e.stt != null ? nameOf(rec.cls, s.e.stt) : null;
    $('#rvName').innerHTML = (nm ? esc(nm) : '<span class="bad">Chưa rõ học sinh</span>') + ' <small>STT ' + (s.e.stt ?? '?') + ' · ' + esc(rec.cls || '') + '</small>';
    $('#rvScore').innerHTML = '<b>' + fmt(s.diem) + '</b><small> điểm · ' + esc(s.rightTxt) + ' · mã ' + (s.e.ma != null ? pad3(s.e.ma) : '?') + '</small>';
    const opts = students(rec.cls).map(x => `<option value="${x.stt}" ${x.stt === s.e.stt ? 'selected' : ''}>${x.stt}. ${esc(x.ten)}</option>`).join('');
    $('#rvStt').innerHTML = '<option value="">– chọn học sinh –</option>' + opts;
    $('#rvMa').innerHTML = '<option value="">–</option>' + Object.keys(keysOf(rec.tpl)).map(m => `<option value="${m}" ${+m === s.e.ma ? 'selected' : ''}>${pad3(m)}</option>`).join('');
    $('#rvFlags').innerHTML = f.length ? f.map(([k, t]) => `<div class="flag ${BLOCK.includes(k) ? 'blk' : ''}">⚠ ${esc(t)}${k === 'maNham' ? ` <button data-act="doiMa" data-ma="${s.maGoiY}">Đổi sang ${pad3(s.maGoiY)}</button> <button data-act="giuMa">Giữ</button>` : ''}${k === 'multi' ? ' <button data-act="multiOk">Đã xem</button>' : ''}</div>`).join('') : '<div class="okmsg">✔ Không có lỗi</div>';
    $('#rvHint').style.display = f.some(x => x[0] === 'doubt' || x[0] === 'multi') ? '' : 'none';
    $('#rvSkip').textContent = cur.isNew ? 'Bỏ qua' : 'Xoá bài';
    clearTimeout(cur.auto); $('#rvAuto').textContent = '';
    if (cur.isNew && cur.fromCam && S.autoSave && !f.some(x => BLOCK.includes(x[0]))) {
      let n = 2; const tick = () => { if (!cur || !cur.isNew) return; if (n <= 0) return doSave(); $('#rvAuto').textContent = 'Tự lưu sau ' + n + ' giây – chạm ảnh để sửa'; n--; cur.auto = setTimeout(tick, 1000); };
      tick();
    }
  }
  function stopAuto() { if (cur) { clearTimeout(cur.auto); $('#rvAuto').textContent = ''; } }
  // danh sách mọi ô tròn của mẫu để chạm sửa
  const hitCache = {};
  function hits(tp) {
    if (hitCache[tp.id]) return hitCache[tp.id];
    const L = [];
    tp.stt.forEach((col, c) => col.forEach((b, d) => L.push({ b, k: 'stt', c, d })));
    if (isLeg(tp)) tp.ma.forEach((b, i) => L.push({ b, k: 'maL', i }));
    else tp.ma.forEach((col, c) => col.forEach((b, d) => L.push({ b, k: 'ma', c, d })));
    tp.p1.forEach((q, i) => q.forEach((b, j) => L.push({ b, k: 'p1', i, j })));
    tp.p2.forEach((q, i) => q.forEach((it, j) => it.forEach((b, v) => L.push({ b, k: 'p2', i, j, v }))));
    tp.p3.forEach((q, i) => q.forEach((col, c) => col.forEach((b, d) => L.push({ b, k: 'p3', i, c, d }))));
    return (hitCache[tp.id] = L);
  }
  const setDigit = (v, n, c, d) => { const s = String(v ?? 0).padStart(n, '0').slice(-n).split(''); s[c] = String(d); return parseInt(s.join(''), 10) || null; };
  $('#rvCanvas').addEventListener('click', ev => {
    if (!cur) return; stopAuto();
    const rec = cur.rec, tp = TPL.get(rec.tpl), cv = $('#rvCanvas'), bb = cv.getBoundingClientRect();
    const tx = (ev.clientX - bb.left) / bb.width * tp.W, ty = (ev.clientY - bb.top) / bb.height * tp.H;
    let h = null, hd = 1e9;
    for (const x of hits(tp)) { const d = Math.hypot(x.b.x - tx, x.b.y - ty); if (d < x.b.r * 1.7 && d < hd) { hd = d; h = x; } }
    if (!h) return;
    const ov = rec.ov = rec.ov || {}, e = eff(rec);
    if (h.k === 'p1') { ov.p1 = ov.p1 || {}; const a = e.p1[h.i]; ov.p1[h.i] = a.state === 'ok' && a.pick === h.j ? -1 : h.j; }
    else if (h.k === 'p2') { ov.p2 = ov.p2 || {}; const a = e.p2[h.i][h.j]; ov.p2[h.i * 4 + h.j] = a.state === 'ok' && a.pick === h.v ? -1 : h.v; }
    else if (h.k === 'p3') { ov.p3 = ov.p3 || {}; const o = ov.p3[h.i] = ov.p3[h.i] || {}; const a = e.p3[h.i].cols[h.c]; o[h.c] = a.state === 'ok' && a.pick === h.d ? -1 : h.d; }
    else if (h.k === 'stt') ov.stt = setDigit(e.stt, tp.stt.length, h.c, h.d);
    else if (h.k === 'ma') { ov.ma = setDigit(e.ma, 3, h.c, h.d); ov.maOk = true; }
    else if (h.k === 'maL') { ov.ma = tp.fixedCodes[h.i]; ov.maOk = true; }
    afterEdit();
  });
  function afterEdit() { if (!cur.isNew) persist(cur.rec); renderReview(); }
  $('#rvStt').addEventListener('change', e => { stopAuto(); cur.rec.ov.stt = e.target.value ? +e.target.value : null; afterEdit(); });
  $('#rvMa').addEventListener('change', e => { stopAuto(); cur.rec.ov.ma = e.target.value ? +e.target.value : null; cur.rec.ov.maOk = true; afterEdit(); });
  $('#rvFlags').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; stopAuto();
    if (b.dataset.act === 'doiMa') { cur.rec.ov.ma = +b.dataset.ma; cur.rec.ov.maOk = true; }
    if (b.dataset.act === 'giuMa') cur.rec.ov.maOk = true;
    if (b.dataset.act === 'multiOk') cur.rec.ov.multiOk = true;
    afterEdit();
  });
  function persist(rec) {
    const i = R.findIndex(x => x.id === rec.id); if (i >= 0) R[i] = rec; else R.push(rec);
    saveRes(); renderResults();
  }
  async function doSave() {
    if (!cur) return;
    const { rec, base, isNew } = cur; stopAuto();
    if (isNew) {
      await idbPut(rec.id, await canvasToBlob(base, .8));
      persist(rec);
      const s = score(rec); toast('Đã lưu: ' + (nameOf(rec.cls, s.e.stt) || 'STT ' + s.e.stt) + ' – ' + fmt(s.diem) + ' điểm');
    }
    closeReview();
  }
  function closeReview() { stopAuto(); $('#rv').classList.remove('show'); const wasCam = cur && cur.fromCam; cur = null; if (wasCam) cam.armedAfterSave(); }
  $('#rvSave').onclick = doSave;
  $('#rvSkip').onclick = () => { if (cur && !cur.isNew && confirm('Xoá bài này khỏi kết quả?')) { R = R.filter(x => x.id !== cur.rec.id); saveRes(); renderResults(); } closeReview(); };
  $('#rvDl').onclick = () => { const a = document.createElement('a'); a.download = fileName(cur.rec) + '.jpg'; a.href = $('#rvCanvas').toDataURL('image/jpeg', .85); a.click(); };
  function fileName(rec) { const s = score(rec); const nm = nameOf(rec.cls, s.e.stt) || 'chua-ro'; return (rec.cls || '') + '_' + String(s.e.stt ?? 0).padStart(2, '0') + '_' + nm.replace(/\s+/g, '_'); }

  // ---------------- CAMERA ----------------
  function markerOpt(tp) {
    if (isLeg(tp)) return undefined;
    const c = tp.corner.pts, L = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), Sh = Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]);
    return { ratio: L / Sh, rel: tp.corner.size / L, maxAreaRatio: 2.2 };
  }
  function ready() {
    if (!S.cur) { toast('Chọn lớp trước khi chấm (mục Thiết lập)', 1); return false; }
    if (!Object.keys(keysOf(S.tpl)).length) { toast('Chưa có đáp án cho mẫu phiếu này (mục Thiết lập)', 1); return false; }
    return true;
  }
  const cam = {
    on: false, stream: null, stable: 0, last: null, armed: true, missing: 0, busy: false,
    async start() {
      if (!ready()) return;
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      } catch (e) { toast('Không mở được camera: ' + e.name + '. Hãy mở app qua địa chỉ https và cho phép camera.', 1); return; }
      const v = $('#video'); v.srcObject = this.stream; await v.play().catch(() => { });
      this.on = true; $('#camBox').classList.add('on'); $('#btnCam').textContent = '■ Tắt camera';
      try { this.wake = await navigator.wakeLock.request('screen'); } catch (e) { }
      const tr = this.stream.getVideoTracks()[0];
      try { const cap = tr.getCapabilities ? tr.getCapabilities() : {}; $('#btnTorch').style.display = cap.torch ? '' : 'none'; } catch (e) { }
      this.loop();
    },
    stop() {
      this.on = false; if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null;
      $('#camBox').classList.remove('on'); $('#btnCam').textContent = '📷 Bật camera chấm nhanh';
      try { this.wake && this.wake.release(); } catch (e) { }
    },
    armedAfterSave() { this.armed = false; this.missing = 0; this.stable = 0; },
    loop() {
      if (!this.on) return;
      const v = $('#video');
      if (!cur && !this.busy && v.videoWidth) {
        const w = 640, h = Math.round(v.videoHeight / v.videoWidth * 640);
        const cv = this.small || (this.small = document.createElement('canvas')); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(v, 0, 0, w, h);
        const img = OMR.toGray(ctx.getImageData(0, 0, w, h).data, w, h);
        const m = OMR.findMarkers(img, markerOpt(TPL.get(S.tpl)));
        this.drawOverlay(m ? m[0] : null, w, h);
        if (!m) { this.missing++; this.stable = 0; if (this.missing >= 2) this.armed = true; $('#camMsg').textContent = this.armed ? 'Đưa phiếu vào giữa khung – thấy đủ 4 ô vuông đen' : 'Đổi tờ tiếp theo…'; }
        else {
          const p = m[0];
          const mv = this.last ? Math.max(...p.map((q, i) => Math.hypot(q[0] - this.last[i][0], q[1] - this.last[i][1]))) : 99;
          this.last = p; this.missing = 0;
          this.stable = mv < w * 0.015 ? this.stable + 1 : 0;
          $('#camMsg').textContent = !this.armed ? 'Đã chấm tờ này – đổi tờ tiếp theo' : this.stable >= 2 ? 'Đang chấm…' : 'Giữ yên…';
          if (this.armed && this.stable >= 2) this.capture();
        }
      }
      setTimeout(() => this.loop(), 160);
    },
    drawOverlay(p, w, h) {
      const o = $('#overlay');
      o.width = w; o.height = h; const c = o.getContext('2d'); c.clearRect(0, 0, w, h);
      if (!p) return;
      c.strokeStyle = this.armed ? '#22c55e' : '#94a3b8'; c.lineWidth = 3; c.beginPath();
      p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke();
    },
    capture() {
      this.busy = true;
      const v = $('#video');
      setTimeout(() => {
        const res = readImage(v, v.videoWidth, v.videoHeight, S.tpl);
        this.busy = false;
        if (!res.ok) { this.stable = 0; $('#camMsg').textContent = res.reason; return; }
        const rec = makeRec(res.read, S.cur, 'camera', S.tpl);
        const f = flags(rec);
        const block = f.some(x => BLOCK.includes(x[0]));
        beep(!block);
        if (block && !S.stopOnWarn) {
          canvasToBlob(res.base, .8).then(b => idbPut(rec.id, b)).then(() => { persist(rec); toast('Đã lưu kèm cảnh báo – xem lại ở Rà soát lỗi', 1); });
          this.armedAfterSave(); return;
        }
        openReview(rec, res.base, true); cur.fromCam = true; renderReview();
      }, 30);
    }
  };
  $('#btnCam').onclick = () => cam.on ? cam.stop() : cam.start();
  $('#btnTorch').onclick = async () => { try { const tr = cam.stream.getVideoTracks()[0]; cam.torch = !cam.torch; await tr.applyConstraints({ advanced: [{ torch: cam.torch }] }); } catch (e) { toast('Máy không hỗ trợ đèn', 1); } };

  // ---------------- TẢI ẢNH SCAN ----------------
  $('#fileIn').addEventListener('change', async e => {
    if (!ready()) { e.target.value = ''; return; }
    const files = Array.from(e.target.files); e.target.value = '';
    let ok = 0; const bad = [];
    for (let i = 0; i < files.length; i++) {
      $('#upMsg').textContent = `Đang chấm ${i + 1}/${files.length}…`;
      const img = await blobToImg(files[i]);
      if (!img) { bad.push(files[i].name); continue; }
      let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 2600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const res = readImage(img, w, h, S.tpl); URL.revokeObjectURL(img.src);
      if (!res.ok) { bad.push(files[i].name + ' (' + res.reason + ')'); continue; }
      const rec = makeRec(res.read, S.cur, files[i].name, S.tpl);
      await idbPut(rec.id, await canvasToBlob(res.base, .8));
      R.push(rec); ok++;
      await new Promise(r => setTimeout(r, 0));
    }
    saveRes(); renderResults();
    $('#upMsg').innerHTML = `Đã chấm ${ok} ảnh.` + (bad.length ? ` <span class="bad">Không đọc được ${bad.length} ảnh: ${esc(bad.join(', '))}</span>` : '') + ' Xem mục <b>Kết quả</b> để rà soát lỗi.';
  });

  // ---------------- KẾT QUẢ ----------------
  let filter = '';
  function renderResults() {
    const cls = $('#rsCls').value || S.cur;
    const list = R.filter(r => r.cls === cls);
    const sc = list.map(r => ({ r, s: score(r), f: flags(r) }));
    const types = [['stt', 'STT lỗi / không có trong danh sách'], ['dup', 'Trùng STT'], ['ma', 'Mã đề lỗi'], ['maNham', 'Nghi tô nhầm mã đề'], ['doubt', 'Câu nghi ngờ (tô mờ, tẩy)'], ['multi', 'Tô nhiều ô (cần xem)']];
    const cnt = {}; types.forEach(([k]) => cnt[k] = sc.filter(x => x.f.some(f => f[0] === k)).length);
    const done = new Set(sc.map(x => x.s.e.stt));
    const chua = students(cls).filter(x => !done.has(x.stt) && !(S.vang && S.vang[cls] && S.vang[cls].includes(x.stt)));
    const tong = types.reduce((a, [k]) => a + (BLOCK.includes(k) ? cnt[k] : 0), 0);
    $('#rsErr').innerHTML = types.map(([k, t]) => `<button class="chip ${cnt[k] ? (BLOCK.includes(k) ? 'red' : 'yel') : ''} ${filter === k ? 'sel' : ''}" data-f="${k}">${t}: <b>${cnt[k]}</b></button>`).join('') +
      `<button class="chip ${chua.length ? 'yel' : ''} ${filter === 'chua' ? 'sel' : ''}" data-f="chua">Chưa có bài: <b>${chua.length}</b></button>` +
      (filter ? '<button class="chip" data-f="">✕ Bỏ lọc</button>' : '') +
      `<div class="done ${tong ? '' : 'ok'}">${tong ? 'Còn ' + tong + ' lỗi phải xử lý trước khi hoàn tất' : '✔ Đã rà soát xong lỗi – có thể xuất điểm'}</div>`;
    const ds = sc.map(x => x.s.diem);
    $('#rsSum').innerHTML = list.length ? `Đã chấm <b>${list.length}</b>/${students(cls).length || '?'} bài · TB <b>${fmt(ds.reduce((a, b) => a + b, 0) / ds.length)}</b> · cao nhất ${fmt(Math.max(...ds))} · thấp nhất ${fmt(Math.min(...ds))}` : 'Chưa có bài nào.';
    let rows;
    if (filter === 'chua') rows = chua.map(x => `<tr><td>${x.stt}</td><td>${esc(x.ten)}</td><td colspan="3" class="muted">chưa có bài</td><td><button data-vang="${x.stt}">Vắng</button></td></tr>`).join('');
    else rows = sc.filter(x => !filter || x.f.some(f => f[0] === filter)).sort((a, b) => (a.s.e.stt ?? 999) - (b.s.e.stt ?? 999))
      .map(x => `<tr data-id="${x.r.id}" class="${x.f.some(f => BLOCK.includes(f[0])) ? 'err' : x.f.length ? 'warn' : ''}"><td>${x.s.e.stt ?? '?'}</td><td>${esc(nameOf(cls, x.s.e.stt) || '—')}</td><td>${x.s.e.ma != null ? pad3(x.s.e.ma) : '?'}</td><td>${esc(x.s.rightTxt)}</td><td><b>${fmt(x.s.diem)}</b></td><td>${x.f.length ? '⚠' : '✔'}</td></tr>`).join('');
    $('#rsTable tbody').innerHTML = rows || '<tr><td colspan="6" class="muted">Không có bài</td></tr>';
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
  }
  $('#rsErr').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; renderResults(); });
  $('#rsTable').addEventListener('click', async e => {
    const v = e.target.closest('[data-vang]');
    if (v) { const cls = $('#rsCls').value; S.vang = S.vang || {}; (S.vang[cls] = S.vang[cls] || []).push(+v.dataset.vang); saveCfg(); renderResults(); return; }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const rec = R.find(x => x.id === tr.dataset.id); if (!rec) return;
    const blob = await idbGet(rec.id); const img = blob ? await blobToImg(blob) : null;
    if (!img) { toast('Không còn ảnh của bài này', 1); return; }
    openReview(rec, img, false);
  });
  $('#rsCls').addEventListener('change', renderResults);

  // ---------------- XUẤT EXCEL (xlsx tự viết) ----------------
  function crc32(u8) { let c, crc = -1; const tb = crc32.t || (crc32.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); for (let i = 0; i < u8.length; i++) crc = (crc >>> 8) ^ tb[(crc ^ u8[i]) & 255]; return (crc ^ -1) >>> 0; }
  function zip(files) { // [{name, data:Uint8Array}] – không nén
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    for (const f of files) {
      const nm = enc.encode(f.name), d = f.data, crc = crc32(d);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, d);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + d.length;
    }
    const cs = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)]);
  }
  function xlsx(rows) {
    const enc = new TextEncoder(), x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => typeof v === 'number' ? `<c r="${col(ci)}${ri + 1}"><v>${v}</v></c>` : `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t>${x(v)}</t></is></c>`).join('') + '</row>').join('') + '</sheetData></worksheet>';
    const F = (n, s) => ({ name: n, data: enc.encode(s) });
    return zip([
      F('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
      F('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      F('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Diem" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      F('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
      F('xl/worksheets/sheet1.xml', sheet)
    ]);
  }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  const cellP = it => it.state === 'ok' ? null : it.state === 'blank' ? '' : it.state === 'multi' ? '*' : '?';
  $('#btnXlsx').onclick = () => {
    const cls = $('#rsCls').value; const list = R.filter(r => r.cls === cls);
    const sc = list.map(r => ({ r, s: score(r) }));
    const n1 = Math.max(0, ...sc.map(x => x.s.n1)), nq = Math.max(0, ...sc.map(x => x.s.nq)), n3 = Math.max(0, ...sc.map(x => x.s.n3));
    const multi = nq || n3;
    const head = ['STT', 'Họ và tên', 'Lớp', 'Mã đề'].concat(multi ? ['Điểm phần I', 'Điểm Đ/S', 'Điểm TL ngắn'] : ['Số câu đúng'], ['Điểm', 'Ghi chú'],
      Array.from({ length: n1 }, (_, i) => 'C' + (i + 1)), [].concat(...Array.from({ length: nq }, (_, i) => 'abcd'.split('').map(l => 'Đ/S ' + (i + 1) + l))), Array.from({ length: n3 }, (_, i) => 'TL' + (i + 1)));
    const line = x => {
      const s = x.s, base = [pad3(s.e.ma ?? '')].concat(multi ? [s.d1, s.d2, s.d3] : [s.r1], [s.diem, flags(x.r).map(f => f[1]).join('; ')]);
      const a1 = Array.from({ length: n1 }, (_, i) => { const it = s.i1[i]; if (!it) return ''; const c = cellP(it); return c === null ? LET[it.pick] : c; });
      const a2 = [].concat(...Array.from({ length: nq }, (_, i) => [0, 1, 2, 3].map(j => { const it = s.i2[i] && s.i2[i].items[j]; if (!it) return ''; const c = cellP(it); return c === null ? DS[it.pick] : c; })));
      const a3 = Array.from({ length: n3 }, (_, i) => { const it = s.i3[i]; if (!it) return ''; return it.state === 'ok' ? it.str : it.state === 'blank' ? '' : '?'; });
      return base.concat(a1, a2, a3);
    };
    const byStt = {}; sc.forEach(x => { byStt[x.s.e.stt] = x; });
    const rows = [head];
    students(cls).forEach(st => {
      const x = byStt[st.stt];
      if (!x) rows.push([st.stt, st.ten, cls, '', ...(multi ? ['', '', ''] : ['']), '', (S.vang && S.vang[cls] || []).includes(st.stt) ? 'Vắng' : 'Chưa có bài']);
      else rows.push([st.stt, st.ten, cls].concat(line(x)));
    });
    sc.filter(x => !students(cls).some(st => st.stt === x.s.e.stt)).forEach(x => rows.push([x.s.e.stt ?? '', '(không có trong danh sách)', cls].concat(line(x))));
    download(xlsx(rows), `Diem_${cls}_${S.ten.replace(/[^\p{L}\d]+/gu, '_')}.xlsx`);
  };
  $('#btnImgs').onclick = async () => {
    const cls = $('#rsCls').value; const list = R.filter(r => r.cls === cls); if (!list.length) return;
    toast('Đang gói ảnh…'); const files = []; const cv = document.createElement('canvas');
    for (const r of list) {
      const b = await idbGet(r.id); const img = b ? await blobToImg(b) : null; if (!img) continue;
      drawResult(cv, img, r); const jb = await canvasToBlob(cv, .85);
      files.push({ name: fileName(r) + '.jpg', data: new Uint8Array(await jb.arrayBuffer()) });
    }
    download(zip(files), `Anh_bai_cham_${cls}.zip`);
  };

  // ---------------- THIẾT LẬP ----------------
  function capOf(tp) { return { n1: tp.p1.length, n2: tp.p2.length, n3: tp.p3.length }; }
  function renderPts() {
    const tp = TPL.get(S.tpl), cap = capOf(tp), P = ptsOf(S.tpl);
    const sel = (k, v) => `<select data-pt="${k}">` + MUC.map(m => `<option value="${m}" ${Math.abs(m - v) < 1e-9 ? 'selected' : ''}>${fmt(m)}</option>`).join('') + '</select>';
    let h = `<div class="row"><label>Phần I – điểm mỗi câu ${sel('d1', P.d1)}</label></div>`;
    if (cap.n2) h += `<div class="row"><label>Đúng/Sai – điểm tối đa mỗi câu ${sel('d2', P.d2)}</label><label>Cách tính Đ/S <select data-pt="d2mode"><option value="bo" ${P.d2mode === 'bo' ? 'selected' : ''}>Theo Bộ</option><option value="deu" ${P.d2mode === 'deu' ? 'selected' : ''}>Chia đều 4 ý</option></select></label></div><p class="help">Theo Bộ: đúng 1 ý 10% · 2 ý 25% · 3 ý 50% · 4 ý 100% điểm câu.</p>`;
    if (cap.n3) h += `<div class="row"><label>Trả lời ngắn – điểm mỗi câu ${sel('d3', P.d3)}</label></div>`;
    const k0 = Object.values(keysOf(S.tpl))[0];
    if (k0) { const g = grade({ p1: tp.p1.map(() => ({ state: 'blank', pick: -1 })), p2: tp.p2.map(() => [0, 1, 2, 3].map(() => ({ state: 'blank', pick: -1 }))), p3: tp.p3.map(() => ({ state: 'blank', str: '' })) }, k0, P);
      h += `<p class="help">Tổng điểm tối đa theo đáp án đã nhập: <b>${fmt(g.max)}</b></p>`; }
    $('#stPts').innerHTML = h;
  }
  function renderKeys() {
    const tp = TPL.get(S.tpl), cap = capOf(tp), keys = keysOf(S.tpl);
    $('#stKeys').innerHTML = Object.keys(keys).sort((a, b) => a - b).map(m => {
      const k = keys[m], p1 = k.p1 || '', p2 = k.p2 || '', p3 = k.p3 || [];
      const c = { A: 0, B: 0, C: 0, D: 0 }; p1.split('').forEach(x => c[x]++);
      let h = `<div class="keyblk" data-ma="${m}"><div class="row"><b>Mã đề ${pad3(m)}</b><button class="mini" data-del="${m}">Xoá mã</button></div>`;
      h += `<label class="key">Trắc nghiệm A–D <input data-p="p1" value="${p1}" autocapitalize="characters" spellcheck="false"><small class="${p1.length > cap.n1 ? 'bad' : ''}">${p1.length}/${cap.n1} câu · A:${c.A} B:${c.B} C:${c.C} D:${c.D}</small></label>`;
      if (cap.n2) { const grp = p2.match(/.{1,4}/g) || []; h += `<label class="key">Đúng/Sai (4 ý a–d mỗi câu, Đ hoặc S) <input data-p="p2" value="${grp.join(' ')}" spellcheck="false"><small class="${p2.length % 4 || p2.length > cap.n2 * 4 ? 'bad' : ''}">${Math.floor(p2.length / 4)}/${cap.n2} câu${p2.length % 4 ? ' · câu cuối thiếu ý' : ''}</small></label>`; }
      if (cap.n3) { const badv = p3.filter(v => !/^-?\d+(,\d+)?$/.test(v) || v.length > 4); h += `<label class="key">Trả lời ngắn (cách nhau bởi dấu cách hoặc ;) <input data-p="p3" value="${esc(p3.join('  '))}" spellcheck="false"><small class="${p3.length > cap.n3 || badv.length ? 'bad' : ''}">${p3.length}/${cap.n3} câu${badv.length ? ' · không ghi được trên phiếu: ' + esc(badv.join(' ')) : ''}</small></label>`; }
      return h + '</div>';
    }).join('') || '<p class="help bad">Chưa có đáp án cho mẫu này. Bấm “Thêm mã đề” hoặc “Dán đáp án”.</p>';
  }
  function renderSetup() {
    $('#stTpl').innerHTML = TPL.LIST.map(([id, nm]) => `<option value="${id}" ${id === S.tpl ? 'selected' : ''}>${esc(nm)}</option>`).join('');
    $('#stTen').value = S.ten;
    renderPts(); renderKeys();
    const cls = Object.keys(S.classes);
    $('#stCls').innerHTML = cls.map(c => `<option ${c === S.cur ? 'selected' : ''}>${esc(c)}</option>`).join('') || '<option value="">(chưa có lớp)</option>';
    $('#rsCls').innerHTML = cls.map(c => `<option ${c === S.cur ? 'selected' : ''}>${esc(c)}</option>`).join('');
    $('#curCls').textContent = (S.cur ? 'Lớp ' + S.cur + ' (' + students(S.cur).length + ' HS)' : 'Chưa chọn lớp') + ' · ' + tplName(S.tpl).split(/ [–(]/)[0];
    $('#curTpl').innerHTML = 'Mẫu phiếu đang chấm: <b>' + esc(tplName(S.tpl)) + '</b> · ' + Object.keys(keysOf(S.tpl)).length + ' mã đề · <a href="#" id="goSet">đổi</a>';
    const st = students($('#stCls').value);
    const dupNames = st.map(x => x.ten.toLowerCase()).filter((n, i, a) => a.indexOf(n) !== i);
    $('#stList').innerHTML = st.length ? `${st.length} học sinh` + (dupNames.length ? ` · <span class="bad">trùng tên: ${esc([...new Set(dupNames)].join(', '))} (phân biệt bằng STT)</span>` : '') : '';
    $('#optStop').checked = S.stopOnWarn; $('#optAuto').checked = S.autoSave; $('#optSound').checked = S.sound;
  }
  $('#curTpl').addEventListener('click', e => { if (e.target.id === 'goSet') { e.preventDefault(); $$('nav button')[2].click(); } });
  $('#stTpl').onchange = e => { S.tpl = e.target.value; saveCfg(); renderSetup(); renderResults(); };
  $('#stTen').onchange = e => { S.ten = e.target.value; saveCfg(); };
  $('#stPts').addEventListener('change', e => {
    const s = e.target.closest('[data-pt]'); if (!s) return;
    const P = S.ptsBy[S.tpl] = Object.assign({}, S.ptsBy[S.tpl] || {});
    P[s.dataset.pt] = s.dataset.pt === 'd2mode' ? s.value : parseFloat(s.value);
    saveCfg(); renderPts(); renderResults();
  });
  $('#stKeys').addEventListener('change', e => {
    const i = e.target.closest('input[data-p]'); if (!i) return;
    const m = i.closest('[data-ma]').dataset.ma, k = keysOf(S.tpl)[m], p = i.dataset.p;
    k[p] = p === 'p1' ? normP1(i.value) : p === 'p2' ? normP2(i.value) : normP3(i.value);
    saveCfg(); renderKeys(); renderPts(); renderResults();
  });
  $('#stKeys').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!confirm('Xoá đáp án mã ' + pad3(b.dataset.del) + '?')) return;
    delete keysOf(S.tpl)[b.dataset.del]; saveCfg(); renderSetup();
  });
  $('#btnAddKey').onclick = () => {
    const v = prompt('Nhập mã đề (3 chữ số, ví dụ 101):'); if (!v) return;
    const m = parseInt(v, 10); if (!(m >= 1 && m <= 999)) return toast('Mã đề phải từ 001 đến 999', 1);
    const keys = keysOf(S.tpl); if (!keys[m]) keys[m] = { p1: '', p2: '', p3: [] };
    saveCfg(); renderSetup();
  };
  // ---- Dán đáp án: bảng Excel (mẫu của thầy) hoặc từng dòng ----
  function parseKeys(txt, tp) {
    const cap = capOf(tp), out = {};
    const lines = txt.split(/\r?\n/).filter(l => l.trim());
    const isCode = s => /^\s*\d{1,3}\s*$/.test(s);
    if (lines.some(l => l.includes('\t'))) { // bảng dán từ Excel
      const rows = lines.map(l => l.split('\t').map(x => x.trim()));
      let sec = [], lab = [];
      rows.forEach(r => {
        if (isCode(r[0]) && r.slice(1).some(Boolean)) return;
        if (r.slice(1).filter(Boolean).length && r.slice(1).filter(Boolean).every(x => /^\d+[a-dA-D]?$/.test(x))) lab = r;
        else if (r.some(x => /trắc|đúng|ngắn|phần/i.test(x))) { let cur0 = ''; sec = r.map(x => (cur0 = x ? x.toLowerCase() : cur0)); }
      });
      // phần của từng cột: ưu tiên hàng số câu (1…n → 1a…4d → 1…m), không có thì theo hàng tên phần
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
        out[+r[0]] = { p1: Array.from(k.p1, x => x || '').join(''), p2: Array.from(k.p2, x => x || '').join(''), p3: Array.from(k.p3, x => x || '') };
      });
      return out;
    }
    lines.forEach(l => { // 101: ABCD... | ĐSĐS ... | 1,5 -2 ...
      const m = l.match(/^\s*(?:mã\s*(?:đề)?\s*)?(\d{1,3})\s*[:.\-|)]?\s*(.*)$/i); if (!m) return;
      const parts = m[2].split('|');
      let p1 = parts[0] || '';
      const pairs = [...p1.toUpperCase().matchAll(/(\d{1,2})\s*[.:)\-]?\s*([ABCD])/g)];
      if (pairs.length >= 5) { const arr = []; pairs.forEach(p => arr[+p[1] - 1] = p[2]); p1 = Array.from(arr, x => x || '').join(''); } else p1 = normP1(p1);
      let p2 = '', p3 = [];
      if (parts.length >= 3) { p2 = normP2(parts[1]); p3 = normP3(parts[2]); }
      else if (parts.length === 2) { if (cap.n2) p2 = normP2(parts[1]); else p3 = normP3(parts[1]); }
      out[+m[1]] = { p1: p1.slice(0, cap.n1), p2: p2.slice(0, cap.n2 * 4), p3: p3.slice(0, cap.n3) };
    });
    return out;
  }
  $('#btnPasteKeys').onclick = () => { $('#pasteBox').style.display = $('#pasteBox').style.display === 'none' ? '' : 'none'; };
  $('#btnPasteOk').onclick = () => {
    const t = $('#pasteTxt').value; if (!t.trim()) return;
    const ks = parseKeys(t, TPL.get(S.tpl)), n = Object.keys(ks).length;
    if (!n) return toast('Không nhận ra mã đề nào – xem ví dụ bên dưới ô dán', 1);
    Object.assign(keysOf(S.tpl), ks); saveCfg(); $('#pasteTxt').value = ''; $('#pasteBox').style.display = 'none';
    renderSetup(); renderResults(); toast('Đã nhập đáp án ' + n + ' mã đề – kiểm tra số câu từng mã');
  };
  $('#btnAddCls').onclick = () => {
    const name = $('#newCls').value.trim(); const txt = $('#newList').value;
    if (!name) return toast('Nhập tên lớp', 1);
    const list = parseList(txt); if (!list.length) return toast('Dán danh sách học sinh (mỗi dòng: STT  Họ tên)', 1);
    S.classes[name] = list; S.cur = name; saveCfg(); $('#newCls').value = ''; $('#newList').value = '';
    renderSetup(); renderResults(); toast('Đã lưu lớp ' + name + ' – ' + list.length + ' HS');
  };
  $('#stCls').onchange = e => { S.cur = e.target.value; saveCfg(); renderSetup(); renderResults(); };
  $('#btnDelCls').onclick = () => { const c = $('#stCls').value; if (!c || !confirm('Xoá danh sách lớp ' + c + '?')) return; delete S.classes[c]; S.cur = Object.keys(S.classes)[0] || ''; saveCfg(); renderSetup(); };
  $('#optStop').onchange = e => { S.stopOnWarn = e.target.checked; saveCfg(); };
  $('#optAuto').onchange = e => { S.autoSave = e.target.checked; saveCfg(); };
  $('#optSound').onchange = e => { S.sound = e.target.checked; saveCfg(); };
  $('#btnBackup').onclick = () => download(new Blob([JSON.stringify({ S, R })], { type: 'application/json' }), 'sao_luu_cham_trac_nghiem.json');
  $('#restoreIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); S = Object.assign(JSON.parse(JSON.stringify(DEF)), d.S); R = d.R || []; migrate(); saveCfg(); saveRes(); renderSetup(); renderResults(); toast('Đã khôi phục (ảnh bài làm không nằm trong file sao lưu)'); } catch (er) { toast('File không hợp lệ', 1); } };
  $('#btnReset').onclick = async () => { if (!confirm('Xoá toàn bộ kết quả đã chấm (giữ đáp án và danh sách lớp)?')) return; R = []; S.vang = {}; saveRes(); saveCfg(); await idbClear(); renderResults(); toast('Đã xoá kết quả'); };

  // ---------------- TAB ----------------
  $$('nav button').forEach(b => b.onclick = () => {
    $$('nav button').forEach(x => x.classList.toggle('act', x === b));
    $$('.tab').forEach(t => t.classList.toggle('show', t.id === b.dataset.tab));
    if (b.dataset.tab !== 'tCham' && cam.on) cam.stop();
    renderSetup(); renderResults();
  });
  // ---------------- THÔNG BÁO BẢN CẬP NHẬT ----------------
  // Mỗi lần mở app / quay lại app: đọc version.json trên GitHub Pages (không dùng bộ nhớ đệm), so với bản đang chạy.
  const VER = window.APP_VER || { version: '0' };
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  let updSkip = '';
  async function checkUpdate(manual) {
    if (location.protocol !== 'https:' && location.protocol !== 'http:') { if (manual) toast('Chỉ kiểm tra được khi mở app qua địa chỉ web', 1); return; }
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0;
      const v = await r.json();
      if (!newer(v.version, VER.version)) { if (manual) toast('Đang dùng bản mới nhất (' + VER.version + ')'); return; }
      if (!manual && updSkip === v.version) return;
      $('#updTitle').textContent = 'Có bản cập nhật mới ' + v.version + (v.date ? ' (' + v.date + ')' : '') + ':';
      $('#updNotes').innerHTML = (v.notes || []).map(n => '<li>' + esc(n) + '</li>').join('');
      $('#upd').classList.add('show'); $('#upd').dataset.v = v.version;
    } catch (e) { if (manual) toast('Không kiểm tra được – máy đang không có mạng?', 1); }
  }
  $('#updGo').onclick = () => { if (cam.on) cam.stop(); location.replace(location.pathname + '?v=' + encodeURIComponent($('#upd').dataset.v || Date.now())); };
  $('#updLater').onclick = () => { updSkip = $('#upd').dataset.v; $('#upd').classList.remove('show'); };
  $('#btnCheckUpd').onclick = () => checkUpdate(true);
  $('#verInfo').textContent = 'Phiên bản đang dùng: ' + VER.version + (VER.date ? ' (' + VER.date + ')' : '');
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  setTimeout(() => checkUpdate(), 1500);

  renderSetup(); renderResults();
  if (!Object.keys(S.classes).length) { $$('nav button')[2].click(); }
  window.__app = { S: () => S, R: () => R, score, flags, readImage, makeRec, parseKeys, drawResult };
})();
