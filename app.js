/* Giao diện app chấm phiếu 20 câu */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const LET = 'ABCD', T = OMR.T;

  // ---------------- DỮ LIỆU ----------------
  const DEF = {
    ten: 'Kiểm tra Vật lí 10 – Bài 10, 12, 13', perQ: 0.5,
    keys: { 101: 'CAAACBACDDDBBADBBCDC', 102: 'ADDDABDDCBBCACCCBBAA', 103: 'ADBBCCCABBADCDAACBDD', 104: 'BACCDDCDBBBDCAABACAD' },
    classes: {}, cur: '', stopOnWarn: true, autoSave: true, sound: true
  };
  let S = load('omr_cfg', DEF);
  let R = load('omr_res', []); // kết quả
  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ? Object.assign(JSON.parse(JSON.stringify(d)), v) : JSON.parse(JSON.stringify(d)); } catch (e) { return JSON.parse(JSON.stringify(d)); } }
  function saveCfg() { try { localStorage.setItem('omr_cfg', JSON.stringify(S)); } catch (e) { } }
  function saveRes() { try { localStorage.setItem('omr_res', JSON.stringify(R)); } catch (e) { toast('Bộ nhớ trình duyệt đầy – hãy xuất Excel và sao lưu', 1); } }
  if (Array.isArray(S)) S = JSON.parse(JSON.stringify(DEF));
  if (!Array.isArray(R)) R = [];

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
  const fmt = x => (Math.round(x * 100) / 100).toString().replace('.', ',');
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

  // ---------------- CHẤM MỘT BÀI ----------------
  function effective(rec) {
    // áp dụng sửa tay
    const ov = rec.ov || {};
    const stt = ov.stt !== undefined ? ov.stt : rec.read.stt;
    const ma = ov.ma !== undefined ? ov.ma : rec.read.ma;
    const ans = rec.read.ans.map((a, i) => ov.q && ov.q[i] !== undefined ? { pick: ov.q[i], state: ov.q[i] >= 0 ? 'ok' : 'blank', fixed: true } : a);
    return { stt, ma, ans };
  }
  function score(rec) {
    const e = effective(rec);
    const key = S.keys[e.ma];
    let right = 0;
    const items = e.ans.map((a, i) => {
      const k = key ? LET.indexOf(key[i]) : -1;
      const c = a.state === 'ok' && a.pick === k; if (c) right++;
      return { pick: a.pick, state: a.state, key: k, correct: c, fixed: a.fixed };
    });
    // gợi ý tô nhầm mã đề
    let maGoiY = null;
    if (!(rec.ov && rec.ov.maOk)) {
      let best = null;
      for (const m in S.keys) {
        let c = 0; e.ans.forEach((a, i) => { if (a.state === 'ok' && a.pick === LET.indexOf(S.keys[m][i])) c++; });
        if (!best || c > best.c) best = { m: +m, c };
      }
      if (best && best.m !== e.ma && best.c >= 12 && best.c >= right + 5) maGoiY = best.m;
    }
    return { e, items, right, diem: Math.round(right * S.perQ * 100) / 100, hasKey: !!key, maGoiY };
  }
  function flags(rec) {
    const s = score(rec), f = [];
    const e = s.e;
    if (e.stt == null) f.push(['stt', 'Không đọc được STT']);
    else if (!nameOf(rec.cls, e.stt)) f.push(['stt', 'STT ' + e.stt + ' không có trong danh sách lớp']);
    else if (R.some(o => o.id !== rec.id && o.cls === rec.cls && effective(o).stt === e.stt)) f.push(['dup', 'Trùng STT ' + e.stt + ' với bài khác']);
    if (e.ma == null || !s.hasKey) f.push(['ma', 'Không đọc được mã đề']);
    if (s.maGoiY) f.push(['maNham', 'Có thể tô nhầm mã đề (khớp mã ' + s.maGoiY + ' tốt hơn)']);
    const dq = s.items.map((x, i) => x.state === 'doubt' ? i + 1 : 0).filter(Boolean);
    if (dq.length) f.push(['doubt', 'Câu nghi ngờ (tô mờ/tẩy): ' + dq.join(', ')]);
    const mq = s.items.map((x, i) => x.state === 'multi' ? i + 1 : 0).filter(Boolean);
    if (mq.length && !(rec.ov && rec.ov.multiOk)) f.push(['multi', 'Tô nhiều ô: câu ' + mq.join(', ')]);
    return f;
  }
  const BLOCK = ['stt', 'dup', 'ma', 'maNham', 'doubt'];

  // ---------------- VẼ ẢNH KẾT QUẢ ----------------
  const SC = 0.5; // ảnh nắn lưu ở 1/2 mẫu
  function drawResult(canvas, baseImg, rec) {
    const W = Math.round(T.W * SC), H = Math.round(T.H * SC);
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.drawImage(baseImg, 0, 0, W, H);
    const s = score(rec);
    const P = p => [p[0] * SC, p[1] * SC], r = T.R * SC * 1.35;
    const circle = (p, col, lw) => { const [x, y] = P(p); c.beginPath(); c.arc(x, y, r, 0, 7); c.strokeStyle = col; c.lineWidth = lw || 3; c.stroke(); };
    s.items.forEach((it, i) => {
      const col = T.q[i];
      if (it.state === 'doubt') {
        const [x0, y0] = P(col[0]), [, y3] = P(col[3]);
        c.fillStyle = 'rgba(255,200,0,.28)'; c.fillRect(x0 - r - 2, y0 - r - 2, 2 * r + 4, y3 - y0 + 2 * r + 4);
        c.strokeStyle = '#e6a700'; c.lineWidth = 3; c.strokeRect(x0 - r - 2, y0 - r - 2, 2 * r + 4, y3 - y0 + 2 * r + 4);
        if (it.key >= 0) circle(col[it.key], '#e6a700', 2);
        return;
      }
      if (it.key < 0) return;
      if (it.correct) circle(col[it.key], '#12a34a', 3.5);
      else if (it.state === 'ok') circle(col[it.key], '#e11d2e', 3.5);
      else { // bỏ trống / tô nhiều ô: gạch ngang câu + khoanh đỏ đáp án đúng
        const [x0, y0] = P(col[0]), [, y3] = P(col[3]);
        c.beginPath(); c.moveTo(x0 - r * 1.1, y0 - r * 0.6); c.lineTo(x0 + r * 1.1, y3 + r * 0.6); c.strokeStyle = '#e11d2e'; c.lineWidth = 3; c.stroke();
        circle(col[it.key], '#e11d2e', 3.5);
      }
    });
    // STT, mã đề
    const e = s.e;
    if (e.stt != null) {
      const t = Math.floor(e.stt / 10), u = e.stt % 10;
      if (t > 0) circle(T.stt[0][t], '#2563eb', 2.5);
      circle(T.stt[1][u], '#2563eb', 2.5);
    }
    if (e.ma != null) circle(T.ma[T.maCodes.indexOf(e.ma)], '#2563eb', 2.5);
    c.font = 'bold 30px sans-serif'; c.fillStyle = '#e11d2e'; c.textAlign = 'right';
    c.fillText(fmt(s.diem) + ' điểm (' + s.right + '/20)', W - 50, 34);
  }
  function grayToImage(g) { // {w,h,data rgba}
    const cv = document.createElement('canvas'); cv.width = g.w; cv.height = g.h;
    cv.getContext('2d').putImageData(new ImageData(g.data, g.w, g.h), 0, 0); return cv;
  }
  function canvasToBlob(cv, q) { return new Promise(r => cv.toBlob(b => r(b), 'image/jpeg', q || .82)); }
  function blobToImg(b) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = URL.createObjectURL(b); }); }

  // ---------------- XỬ LÝ ẢNH -> BẢN GHI ----------------
  function readImage(source, w, h) {
    const cv = readImage.cv || (readImage.cv = document.createElement('canvas'));
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h);
    const img = OMR.toGray(id.data, w, h);
    const r = OMR.process(img);
    if (!r.ok) return { ok: false, reason: r.reason };
    const warped = OMR.warp(img, r.H, SC);
    return { ok: true, r, base: grayToImage(warped) };
  }
  function makeRec(r, cls, src) {
    return {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cls, src, t: Date.now(), ov: {},
      read: { stt: r.stt, ma: r.ma, ans: r.ans.map(a => ({ pick: a.pick, state: a.state, rs: a.rs.map(v => Math.round(v * 100) / 100) })) }
    };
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
    $('#rvScore').innerHTML = '<b>' + fmt(s.diem) + '</b><small> điểm · ' + s.right + '/20 · mã ' + (s.e.ma ?? '?') + '</small>';
    const opts = students(rec.cls).map(x => `<option value="${x.stt}" ${x.stt === s.e.stt ? 'selected' : ''}>${x.stt}. ${esc(x.ten)}</option>`).join('');
    $('#rvStt').innerHTML = '<option value="">– chọn học sinh –</option>' + opts;
    $('#rvMa').innerHTML = '<option value="">–</option>' + Object.keys(S.keys).map(m => `<option ${+m === s.e.ma ? 'selected' : ''}>${m}</option>`).join('');
    $('#rvFlags').innerHTML = f.length ? f.map(([k, t]) => `<div class="flag ${BLOCK.includes(k) ? 'blk' : ''}">⚠ ${esc(t)}${k === 'maNham' ? ` <button data-act="doiMa" data-ma="${s.maGoiY}">Đổi sang ${s.maGoiY}</button> <button data-act="giuMa">Giữ</button>` : ''}${k === 'multi' ? ' <button data-act="multiOk">Đã xem</button>' : ''}</div>`).join('') : '<div class="okmsg">✔ Không có lỗi</div>';
    $('#rvHint').style.display = f.some(x => x[0] === 'doubt') ? '' : 'none';
    $('#rvSkip').textContent = cur.isNew ? 'Bỏ qua' : 'Xoá bài';
    // tự lưu
    clearTimeout(cur.auto); $('#rvAuto').textContent = '';
    if (cur.isNew && cur.fromCam && S.autoSave && !f.some(x => BLOCK.includes(x[0]))) {
      let n = 2; const tick = () => { if (!cur || !cur.isNew) return; if (n <= 0) return doSave(); $('#rvAuto').textContent = 'Tự lưu sau ' + n + ' giây – chạm ảnh để sửa'; n--; cur.auto = setTimeout(tick, 1000); };
      tick();
    }
  }
  function stopAuto() { if (cur) { clearTimeout(cur.auto); $('#rvAuto').textContent = ''; } }
  $('#rvCanvas').addEventListener('click', ev => {
    if (!cur) return; stopAuto();
    const cv = $('#rvCanvas'), b = cv.getBoundingClientRect();
    const tx = (ev.clientX - b.left) / b.width * T.W, ty = (ev.clientY - b.top) / b.height * T.H;
    const near = (p) => Math.hypot(p[0] - tx, p[1] - ty) < T.R * 1.6;
    const rec = cur.rec; rec.ov = rec.ov || {};
    for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) if (near(T.q[i][j])) {
      rec.ov.q = rec.ov.q || {};
      const now = effective(rec).ans[i];
      rec.ov.q[i] = (now.state === 'ok' && now.pick === j) ? -1 : j;
      return afterEdit();
    }
    for (let k = 0; k < 2; k++) for (let d = 0; d < 10; d++) if (near(T.stt[k][d])) {
      const st = effective(rec).stt ?? 0; let t = Math.floor(st / 10), u = st % 10;
      if (k === 0) t = d; else u = d;
      rec.ov.stt = t * 10 + u || null; return afterEdit();
    }
    for (let m = 0; m < 4; m++) if (near(T.ma[m])) { rec.ov.ma = T.maCodes[m]; rec.ov.maOk = true; return afterEdit(); }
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
      const blob = await canvasToBlob(base, .8);
      await idbPut(rec.id, blob);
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
  const cam = {
    on: false, stream: null, stable: 0, last: null, armed: true, missing: 0, busy: false,
    async start() {
      if (!S.cur) { toast('Chọn lớp trước khi chấm (mục Thiết lập)', 1); return; }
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
        const m = OMR.findMarkers(img);
        this.drawOverlay(m ? m[0] : null, w, h);
        if (!m) { this.missing++; this.stable = 0; if (this.missing >= 2) this.armed = true; $('#camMsg').textContent = this.armed ? 'Đưa phiếu vào khung – thấy đủ 4 ô vuông đen' : 'Đổi tờ tiếp theo…'; }
        else {
          const p = m[0];
          const mv = this.last ? Math.max(...p.map((q, i) => Math.hypot(q[0] - this.last[i][0], q[1] - this.last[i][1]))) : 99;
          this.last = p; this.missing = 0;
          this.stable = mv < w * 0.015 ? this.stable + 1 : 0;
          $('#camMsg').textContent = !this.armed ? 'Đã chấm tờ này – đổi tờ tiếp theo' : this.stable >= 2 ? 'Đang chấm…' : 'Giữ yên…';
          if (this.armed && this.stable >= 2) { this.capture(); }
        }
      }
      setTimeout(() => this.loop(), 160);
    },
    drawOverlay(p, w, h) {
      const o = $('#overlay'), v = $('#video');
      o.width = w; o.height = h; const c = o.getContext('2d'); c.clearRect(0, 0, w, h);
      if (!p) return;
      c.strokeStyle = this.armed ? '#22c55e' : '#94a3b8'; c.lineWidth = 3; c.beginPath();
      p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke();
    },
    capture() {
      this.busy = true;
      const v = $('#video');
      setTimeout(() => {
        const res = readImage(v, v.videoWidth, v.videoHeight);
        this.busy = false;
        if (!res.ok) { this.stable = 0; return; }
        const rec = makeRec(res.r, S.cur, 'camera');
        const f = flags(rec);
        const block = f.some(x => BLOCK.includes(x[0]));
        beep(!block);
        if (block && !S.stopOnWarn) { // không dừng: lưu luôn kèm cảnh báo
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
    if (!S.cur) { toast('Chọn lớp trước (mục Thiết lập)', 1); e.target.value = ''; return; }
    const files = Array.from(e.target.files); e.target.value = '';
    let ok = 0, bad = [];
    for (let i = 0; i < files.length; i++) {
      $('#upMsg').textContent = `Đang chấm ${i + 1}/${files.length}…`;
      const img = await blobToImg(files[i]);
      if (!img) { bad.push(files[i].name); continue; }
      let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 2600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const res = readImage(img, w, h); URL.revokeObjectURL(img.src);
      if (!res.ok) { bad.push(files[i].name); continue; }
      const rec = makeRec(res.r, S.cur, files[i].name);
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
    // rà soát lỗi
    const types = [['stt', 'STT lỗi / không có trong danh sách'], ['dup', 'Trùng STT'], ['ma', 'Mã đề lỗi'], ['maNham', 'Nghi tô nhầm mã đề'], ['doubt', 'Câu nghi ngờ (tô mờ, tẩy)'], ['multi', 'Tô nhiều ô (cần xem)']];
    const cnt = {}; types.forEach(([k]) => cnt[k] = sc.filter(x => x.f.some(f => f[0] === k)).length);
    const done = new Set(sc.map(x => x.s.e.stt));
    const chua = students(cls).filter(x => !done.has(x.stt) && !(S.vang && S.vang[cls] && S.vang[cls].includes(x.stt)));
    const tong = types.reduce((a, [k]) => a + (BLOCK.includes(k) ? cnt[k] : 0), 0);
    $('#rsErr').innerHTML = types.map(([k, t]) => `<button class="chip ${cnt[k] ? (BLOCK.includes(k) ? 'red' : 'yel') : ''} ${filter === k ? 'sel' : ''}" data-f="${k}">${t}: <b>${cnt[k]}</b></button>`).join('') +
      `<button class="chip ${chua.length ? 'yel' : ''} ${filter === 'chua' ? 'sel' : ''}" data-f="chua">Chưa có bài: <b>${chua.length}</b></button>` +
      (filter ? '<button class="chip" data-f="">✕ Bỏ lọc</button>' : '') +
      `<div class="done ${tong ? '' : 'ok'}">${tong ? 'Còn ' + tong + ' lỗi phải xử lý trước khi hoàn tất' : '✔ Đã rà soát xong lỗi – có thể xuất điểm'}</div>`;
    // thống kê
    const ds = sc.map(x => x.s.diem);
    $('#rsSum').innerHTML = list.length ? `Đã chấm <b>${list.length}</b>/${students(cls).length || '?'} bài · TB <b>${fmt(ds.reduce((a, b) => a + b, 0) / ds.length)}</b> · cao nhất ${fmt(Math.max(...ds))} · thấp nhất ${fmt(Math.min(...ds))}` : 'Chưa có bài nào.';
    // bảng
    let rows;
    if (filter === 'chua') rows = chua.map(x => `<tr><td>${x.stt}</td><td>${esc(x.ten)}</td><td colspan="3" class="muted">chưa có bài</td><td><button data-vang="${x.stt}">Vắng</button></td></tr>`).join('');
    else rows = sc.filter(x => !filter || x.f.some(f => f[0] === filter)).sort((a, b) => (a.s.e.stt ?? 999) - (b.s.e.stt ?? 999))
      .map(x => `<tr data-id="${x.r.id}" class="${x.f.some(f => BLOCK.includes(f[0])) ? 'err' : x.f.length ? 'warn' : ''}"><td>${x.s.e.stt ?? '?'}</td><td>${esc(nameOf(cls, x.s.e.stt) || '—')}</td><td>${x.s.e.ma ?? '?'}</td><td>${x.s.right}</td><td><b>${fmt(x.s.diem)}</b></td><td>${x.f.length ? '⚠' : '✔'}</td></tr>`).join('');
    $('#rsTable tbody').innerHTML = rows || '<tr><td colspan="6" class="muted">Không có bài</td></tr>';
    // tỉ lệ đúng từng câu
    if (list.length) {
      const pc = Array.from({ length: 20 }, (_, i) => Math.round(sc.filter(x => x.s.items[i].correct).length / sc.length * 100));
      $('#rsQ').innerHTML = pc.map((p, i) => `<div class="qb"><span>${i + 1}</span><i style="height:${p}%;background:${p < 40 ? '#e11d2e' : p < 70 ? '#f59e0b' : '#12a34a'}"></i><em>${p}%</em></div>`).join('');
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
  $('#btnXlsx').onclick = () => {
    const cls = $('#rsCls').value; const list = R.filter(r => r.cls === cls);
    const head = ['STT', 'Họ và tên', 'Lớp', 'Mã đề', 'Số câu đúng', 'Điểm', 'Ghi chú'].concat(Array.from({ length: 20 }, (_, i) => 'C' + (i + 1)));
    const byStt = {}; list.forEach(r => { const s = score(r); byStt[s.e.stt] = { r, s }; });
    const rows = [head];
    students(cls).forEach(st => {
      const x = byStt[st.stt];
      if (!x) rows.push([st.stt, st.ten, cls, '', '', '', (S.vang && S.vang[cls] || []).includes(st.stt) ? 'Vắng' : 'Chưa có bài']);
      else rows.push([st.stt, st.ten, cls, x.s.e.ma ?? '', x.s.right, x.s.diem, flags(x.r).map(f => f[1]).join('; ')].concat(x.s.items.map(it => it.state === 'ok' ? LET[it.pick] : it.state === 'blank' ? '' : it.state === 'multi' ? '*' : '?')));
    });
    list.filter(r => !students(cls).some(st => st.stt === score(r).e.stt)).forEach(r => { const s = score(r); rows.push([s.e.stt ?? '', '(không có trong danh sách)', cls, s.e.ma ?? '', s.right, s.diem, flags(r).map(f => f[1]).join('; ')]); });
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
  function renderSetup() {
    $('#stTen').value = S.ten; $('#stPerQ').value = S.perQ;
    $('#stKeys').innerHTML = Object.keys(S.keys).map(m => {
      const k = S.keys[m]; const c = { A: 0, B: 0, C: 0, D: 0 }; k.split('').forEach(x => c[x] !== undefined && c[x]++);
      return `<label class="key">Mã ${m} <input data-ma="${m}" value="${k}" maxlength="40" autocapitalize="characters" spellcheck="false"><small class="${k.length === 20 ? '' : 'bad'}">${k.length}/20 câu · A:${c.A} B:${c.B} C:${c.C} D:${c.D}</small></label>`;
    }).join('');
    const cls = Object.keys(S.classes);
    $('#stCls').innerHTML = cls.map(c => `<option ${c === S.cur ? 'selected' : ''}>${esc(c)}</option>`).join('') || '<option value="">(chưa có lớp)</option>';
    $('#rsCls').innerHTML = cls.map(c => `<option ${c === S.cur ? 'selected' : ''}>${esc(c)}</option>`).join('');
    $('#curCls').textContent = S.cur ? 'Lớp đang chấm: ' + S.cur + ' (' + students(S.cur).length + ' HS)' : 'Chưa chọn lớp';
    const st = students($('#stCls').value);
    const dupNames = st.map(x => x.ten.toLowerCase()).filter((n, i, a) => a.indexOf(n) !== i);
    $('#stList').innerHTML = st.length ? `${st.length} học sinh` + (dupNames.length ? ` · <span class="bad">trùng tên: ${esc([...new Set(dupNames)].join(', '))} (phân biệt bằng STT)</span>` : '') : '';
    $('#optStop').checked = S.stopOnWarn; $('#optAuto').checked = S.autoSave; $('#optSound').checked = S.sound;
  }
  $('#stTen').onchange = e => { S.ten = e.target.value; saveCfg(); };
  $('#stPerQ').onchange = e => { S.perQ = parseFloat(String(e.target.value).replace(',', '.')) || 0.5; saveCfg(); renderResults(); };
  $('#stKeys').addEventListener('input', e => {
    const i = e.target.closest('input[data-ma]'); if (!i) return;
    const v = i.value.toUpperCase().replace(/[^ABCD]/g, ''); S.keys[i.dataset.ma] = v; saveCfg();
  });
  $('#stKeys').addEventListener('change', () => { renderSetup(); renderResults(); });
  $('#btnPasteKeys').onclick = () => {
    const t = prompt('Dán đáp án (mỗi mã đề một dòng, ví dụ:\n101: 1A 2B 3C ... hoặc 101 CAAACB...)'); if (!t) return;
    let n = 0;
    t.split(/\r?\n/).forEach(l => {
      const m = l.match(/(\d{3})\D*(.*)$/); if (!m) return;
      let rest = m[2].toUpperCase();
      const pairs = [...rest.matchAll(/(\d{1,2})\s*[.:)\-]?\s*([ABCD])/g)];
      let key = '';
      if (pairs.length >= 10) { const arr = []; pairs.forEach(p => arr[+p[1] - 1] = p[2]); key = Array.from({ length: 20 }, (_, i) => arr[i] || '').join(''); }
      else key = rest.replace(/[^ABCD]/g, '');
      if (key) { S.keys[m[1]] = key.slice(0, 20); n++; }
    });
    saveCfg(); renderSetup(); toast('Đã nhập đáp án ' + n + ' mã đề');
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
  $('#restoreIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); S = Object.assign(JSON.parse(JSON.stringify(DEF)), d.S); R = d.R || []; saveCfg(); saveRes(); renderSetup(); renderResults(); toast('Đã khôi phục (ảnh bài làm không nằm trong file sao lưu)'); } catch (er) { toast('File không hợp lệ', 1); } };
  $('#btnReset').onclick = async () => { if (!confirm('Xoá toàn bộ kết quả đã chấm (giữ đáp án và danh sách lớp)?')) return; R = []; S.vang = {}; saveRes(); saveCfg(); await idbClear(); renderResults(); toast('Đã xoá kết quả'); };

  // ---------------- TAB ----------------
  $$('nav button').forEach(b => b.onclick = () => {
    $$('nav button').forEach(x => x.classList.toggle('act', x === b));
    $$('.tab').forEach(t => t.classList.toggle('show', t.id === b.dataset.tab));
    if (b.dataset.tab !== 'tCham' && cam.on) cam.stop();
    renderSetup(); renderResults();
  });
  renderSetup(); renderResults();
  if (!Object.keys(S.classes).length) { $$('nav button')[2].click(); }
  window.__app = { S: () => S, R: () => R, score, flags };
})();
