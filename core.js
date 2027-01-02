/* Lõi nhận dạng phiếu trả lời 20 câu – không phụ thuộc thư viện.
   Ảnh vào: {w, h, g: Uint8Array (xám 0..255)} */
(function (root) {
  'use strict';

  // ---------------- MẪU PHIẾU (toạ độ theo ảnh gốc 2067 x 850) ----------------
  const T = (function () {
    const W = 2067, H = 850, R = 21;
    const corners = [[40, 40], [2027, 40], [2027, 810], [40, 810]]; // TL TR BR BL
    const stt = [0, 1].map(k => Array.from({ length: 10 }, (_, c) => [430 + 62 * c, 250 + 70 * k]));
    const ma = [101, 102, 103, 104].map((m, i) => [1145 + 116 * i, 260]);
    const cp = (1947 - 120 - 70) / 20;
    const q = Array.from({ length: 20 }, (_, i) => [0, 1, 2, 3].map(j => [190 + cp * (i + 0.5), 484 + 78 * j]));
    const title = [760, 18, 1307, 64];        // vùng chữ tiêu đề (để xác định chiều)
    const blankTitle = [760, 786, 1307, 832];  // vùng tương ứng ở đáy (trắng)
    return { W, H, R, corners, stt, ma, maCodes: [101, 102, 103, 104], q, title, blankTitle };
  })();

  // ---------------- TIỆN ÍCH ẢNH ----------------
  function toGray(rgba, w, h) {
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    return { w, h, g };
  }

  function downscale(img, maxW) {
    const s = Math.max(1, Math.ceil(img.w / maxW));
    if (s === 1) return { img, s: 1 };
    const w = Math.floor(img.w / s), h = Math.floor(img.h / s), g = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < s; dy++) { const row = (y * s + dy) * img.w + x * s; for (let dx = 0; dx < s; dx++) sum += img.g[row + dx]; }
      g[y * w + x] = sum / (s * s);
    }
    return { img: { w, h, g }, s };
  }

  // Ngưỡng thích nghi bằng ảnh tích phân: điểm tối hơn trung bình vùng lân cận
  function adaptiveBinary(img, win, C) {
    const { w, h, g } = img, W1 = w + 1;
    const ii = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) { row += g[y * w + x]; ii[(y + 1) * W1 + x + 1] = ii[y * W1 + x + 1] + row; }
    }
    const b = new Uint8Array(w * h), r = win >> 1;
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const sum = ii[y1 * W1 + x1] - ii[y0 * W1 + x1] - ii[y1 * W1 + x0] + ii[y0 * W1 + x0];
        const mean = sum / ((x1 - x0) * (y1 - y0));
        const v = g[y * w + x];
        b[y * w + x] = (v < mean - C && v < 150) ? 1 : 0;
      }
    }
    return b;
  }

  // Co ảnh nhị phân bằng ô k x k (dùng ảnh tích phân)
  function erode(b, w, h, k) {
    const W1 = w + 1, ii = new Int32Array(W1 * (h + 1)), r = k >> 1, out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += b[y * w + x]; ii[(y + 1) * W1 + x + 1] = ii[y * W1 + x + 1] + row; } }
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      const s = ii[(y + r + 1) * W1 + x + r + 1] - ii[(y - r) * W1 + x + r + 1] - ii[(y + r + 1) * W1 + x - r] + ii[(y - r) * W1 + x - r];
      out[y * w + x] = s === k * k ? 1 : 0;
    }
    return out;
  }

  // Thành phần liên thông (4 lân cận) – trả về các khối có thống kê
  function components(b, w, h, minArea, maxArea) {
    const lab = new Int32Array(w * h), out = [], stack = new Int32Array(w * h);
    let id = 0;
    for (let p = 0; p < w * h; p++) {
      if (!b[p] || lab[p]) continue;
      id++; let sp = 0; stack[sp++] = p; lab[p] = id;
      let area = 0, sx = 0, sy = 0, minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
      while (sp) {
        const q = stack[--sp], x = q % w, y = (q / w) | 0;
        area++; sx += x; sy += y;
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x > 0 && b[q - 1] && !lab[q - 1]) { lab[q - 1] = id; stack[sp++] = q - 1; }
        if (x < w - 1 && b[q + 1] && !lab[q + 1]) { lab[q + 1] = id; stack[sp++] = q + 1; }
        if (y > 0 && b[q - w] && !lab[q - w]) { lab[q - w] = id; stack[sp++] = q - w; }
        if (y < h - 1 && b[q + w] && !lab[q + w]) { lab[q + w] = id; stack[sp++] = q + w; }
      }
      if (area >= minArea && area <= maxArea) out.push({ area, cx: sx / area, cy: sy / area, bw: maxx - minx + 1, bh: maxy - miny + 1 });
    }
    return out;
  }

  // ---------------- HOMOGRAPHY ----------------
  function solve(A, bv) { // Gauss
    const n = bv.length, M = A.map((r, i) => r.concat([bv[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      if (Math.abs(M[c][c]) < 1e-12) return null;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function homography(src, dst) { // src -> dst, 4 điểm
    const A = [], bv = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); bv.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); bv.push(v);
    }
    const h = solve(A, bv); if (!h) return null;
    return h.concat([1]);
  }
  function apply(H, x, y) { const d = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; }

  // ---------------- TÌM 4 Ô ĐỊNH VỊ ----------------
  function orderClockwise(pts) {
    const cx = pts.reduce((s, p) => s + p.cx, 0) / 4, cy = pts.reduce((s, p) => s + p.cy, 0) / 4;
    return pts.slice().sort((a, b) => Math.atan2(a.cy - cy, a.cx - cx) - Math.atan2(b.cy - cy, b.cx - cx));
  }
  const dist = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
  const TARGET_RATIO = (2027 - 40) / (810 - 40); // ≈ 2,58

  function findMarkers(img, opt) {
    opt = opt || {};
    const TR = opt.ratio || TARGET_RATIO, REL = opt.rel || 0.0403;
    const { w, h } = img;
    const win = Math.max(15, (Math.min(w, h) / 8) | 1);
    const b0 = adaptiveBinary(img, win, 12);
    const b = erode(b0, w, h, 5);   // bỏ nét chữ mảnh, tách ô góc khỏi chữ dính sát
    const minA = Math.max(9, (w * h) * 0.00002), maxA = (w * h) * 0.01;
    const allc = components(b, w, h, minA, maxA);
    let comps = allc.filter(c => {
      const ar = c.bw / c.bh, fill = c.area / (c.bw * c.bh);
      return ar > 0.5 && ar < 2 && fill > 0.62;
    });
    if (opt.blobs) return comps; // chỉ đếm ô vuông đen (hướng dẫn ngắm)
    if (comps.length < 4) return null;
    comps.sort((a, b2) => b2.area - a.area);
    comps = comps.slice(0, 26);
    let best = null; const cands = [];
    const n = comps.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
      const set = [comps[i], comps[j], comps[k], comps[l]];
      const areas = set.map(s => s.area), amax = Math.max(...areas), amin = Math.min(...areas);
      if (amax / amin > (opt.maxAreaRatio || 3)) continue;
      const o = orderClockwise(set);
      const e = [dist(o[0], o[1]), dist(o[1], o[2]), dist(o[2], o[3]), dist(o[3], o[0])];
      const L = (e[0] + e[2]) / 2, S = (e[1] + e[3]) / 2;
      const long = Math.max(L, S), short = Math.min(L, S);
      const ratio = long / short;
      if (ratio < Math.max(1.05, TR * 0.68) || ratio > TR * 1.5) continue;
      if (Math.max(e[0], e[2]) / Math.min(e[0], e[2]) > 1.6 || Math.max(e[1], e[3]) / Math.min(e[1], e[3]) > 1.6) continue;
      const side = Math.sqrt((amax + amin) / 2) + 4; // + phần bị ăn mòn (erode 5 → mất ~2 px mỗi cạnh)
      const rel = side / long; // kỳ vọng ≈ 80/1987 ≈ 0,04
      if (rel < REL * 0.6 || rel > REL * 1.75) continue;
      // lồi
      let sgn = 0, convex = true;
      for (let t = 0; t < 4; t++) {
        const a = o[t], bb = o[(t + 1) % 4], c = o[(t + 2) % 4];
        const cr = (bb.cx - a.cx) * (c.cy - bb.cy) - (bb.cy - a.cy) * (c.cx - bb.cx);
        if (sgn === 0) sgn = Math.sign(cr); else if (Math.sign(cr) !== sgn) { convex = false; break; }
      }
      if (!convex) continue;
      const meanA = areas.reduce((x, y) => x + y, 0) / 4;
      const score = Math.abs(Math.log(ratio / TR)) + Math.log(amax / amin) + Math.abs(Math.log(rel / REL)) - Math.log(meanA) * 1.5;
      if (!best || score < best.score) best = { score, o, L, S };
      if (opt.multi) cands.push({ score, o, L, S });
    }
    if (!best) return null;
    if (opt.multi) { // nhiều bộ 4 góc (tờ chưa cắt: phiếu bên cạnh, bộ lẫn góc 2 phiếu) – để bước sau kiểm tra
      cands.sort((a, b2) => a.score - b2.score);
      return cands.slice(0, opt.multi).map(c => [0, 1, 2, 3].map(s0 => [0, 1, 2, 3].map(t => c.o[(s0 + t) % 4]).map(p => [p.cx, p.cy])));
    }
    // Bắt đầu từ cạnh dài: 2 khả năng (0° hoặc 180°)
    const o = best.o;
    const startLong = best.L >= best.S ? 0 : 1;
    const starts = opt.all4 ? [startLong, startLong + 1, startLong + 2, startLong + 3] : [startLong, startLong + 2];
    const cand = starts.map(s => [0, 1, 2, 3].map(t => o[(s + t) % 4]));
    return cand.map(c => c.map(p => [p.cx, p.cy]));
  }

  // ---------------- LẤY MẪU ĐỘ TỐI ----------------
  function sampleDisk(img, H, tx, ty, rT) {
    // trung bình độ sáng trong đĩa bán kính rT (đơn vị mẫu) quanh (tx,ty)
    let sum = 0, n = 0;
    const steps = 6;
    for (let a = -steps; a <= steps; a++) for (let bq = -steps; bq <= steps; bq++) {
      const dx = a / steps * rT, dy = bq / steps * rT;
      if (dx * dx + dy * dy > rT * rT) continue;
      const [x, y] = apply(H, tx + dx, ty + dy);
      const xi = Math.round(x), yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= img.w || yi >= img.h) continue;
      sum += img.g[yi * img.w + xi]; n++;
    }
    if (!n) return 0;
    const inner = sum / n;
    // nền giấy quanh ô (vành ngoài) – trung vị để bỏ nét kẻ, chữ
    const ring = [];
    for (let t = 0; t < 24; t++) {
      const ang = t / 24 * Math.PI * 2;
      for (const rr of [1.3, 1.45]) {
        const [x, y] = apply(H, tx + Math.cos(ang) * T.R * rr, ty + Math.sin(ang) * T.R * rr);
        const xi = Math.round(x), yi = Math.round(y);
        if (xi >= 0 && yi >= 0 && xi < img.w && yi < img.h) ring.push(img.g[yi * img.w + xi]);
      }
    }
    ring.sort((p, q) => p - q);
    const bg = ring.length ? ring[Math.floor(ring.length * 0.7)] : 255;
    return Math.max(0, (bg - inner) / Math.max(bg, 30)) * 255;  // độ tối so với nền tại chỗ
  }
  // độ "lổn nhổn" (độ lệch chuẩn) – chữ in có độ lệch lớn, bóng râm mịn thì nhỏ
  function regionDark(img, H, r) {
    let sum = 0, sq = 0, n = 0;
    for (let y = r[1]; y <= r[3]; y += 3) for (let x = r[0]; x <= r[2]; x += 3) {
      const [px, py] = apply(H, x, y); const xi = Math.round(px), yi = Math.round(py);
      if (xi < 0 || yi < 0 || xi >= img.w || yi >= img.h) continue;
      const v = img.g[yi * img.w + xi]; sum += v; sq += v * v; n++;
    }
    if (!n) return 0;
    const m = sum / n; return Math.sqrt(Math.max(0, sq / n - m * m)) / Math.max(m, 30) * 100;
  }

  // ---------------- ĐỌC PHIẾU ----------------
  // Trả về {ok, H, stt, sttState, ma, maState, ans:[{d:[4], pick:'A'|''|'*', state}], ...}
  function readSheet(img, markerSets) {
    // chọn chiều có chữ tiêu đề ở trên
    let best = null;
    for (const pts of markerSets) {
      const H = homography(T.corners, pts); if (!H) continue;
      const s = regionDark(img, H, T.title) - regionDark(img, H, T.blankTitle);
      if (!best || s > best.s) best = { H, s, pts };
    }
    if (!best) return { ok: false, reason: 'Không tính được phối cảnh' };
    const H = best.H, rIn = T.R * 0.62;
    const D = p => sampleDisk(img, H, p[0], p[1], rIn);
    const qd = T.q.map(row => row.map(D));
    const sd = T.stt.map(row => row.map(D));
    const md = T.ma.map(D);
    // mức trắng / mức tô của riêng tờ này
    const all = qd.flat().concat(sd.flat(), md).sort((a, b) => a - b);
    const blank = all[Math.floor(all.length * 0.35)];
    const top = all.slice(-12);
    let full = top.reduce((s, v) => s + v, 0) / top.length;
    if (full - blank < 35) full = blank + 120; // tờ gần như không tô
    const r = v => (v - blank) / (full - blank);
    function classify(ds) {
      const rs = ds.map(r);
      const filled = [], amb = [];
      rs.forEach((x, i) => { if (x >= INK.full) filled.push(i); else if (x >= INK.amb) amb.push(i); });
      let state, pick;
      const ghostOk = filled.length === 1 && amb.every(i => rs[i] < 0.4 && rs[filled[0]] - rs[i] > 0.4); // 1 ô tô rõ + vết tẩy mờ
      if (filled.length === 1 && (amb.length === 0 || ghostOk)) { state = 'ok'; pick = filled[0]; }
      else if (filled.length === 0 && amb.length === 0) { state = 'blank'; pick = -1; }
      else if (filled.length >= 2 && amb.length === 0) { state = 'multi'; pick = -2; }
      else { state = 'doubt'; pick = filled.length === 1 ? filled[0] : (amb.length === 1 && filled.length === 0 ? amb[0] : -1); }
      const lt = lightPick(rs, state); if (lt >= 0) return { rs, state: 'ok', pick: lt, light: true };
      return { rs, state, pick };
    }
    const ans = qd.map(classify);
    const tens = classify(sd[0]), units = classify(sd[1]);
    let stt = null, sttState = 'ok';
    if (units.state === 'ok' && (tens.state === 'ok' || tens.state === 'blank')) stt = (tens.state === 'ok' ? tens.pick * 10 : 0) + units.pick;
    else sttState = (units.state === 'blank' && tens.state === 'blank') ? 'blank' : 'doubt';
    if (stt === 0) { stt = null; sttState = 'doubt'; }
    const mc = classify(md);
    const ma = mc.state === 'ok' ? T.maCodes[mc.pick] : null;
    return { ok: true, H, pts: best.pts, orientScore: best.s, blank, full, ans, stt, sttState, sttRaw: [tens, units], ma, maState: mc.state, maRaw: mc };
  }

  function process(img) {
    const ds = downscale(img, 900);
    const m = findMarkers(ds.img);
    if (!m) return { ok: false, reason: 'Không tìm thấy đủ 4 ô vuông định vị' };
    const sets = m.map(set => set.map(([x, y]) => [x * ds.s + (ds.s - 1) / 2, y * ds.s + (ds.s - 1) / 2]));
    // tinh chỉnh tâm ô góc trên ảnh gốc
    const refined = sets.map(set => set.map(p => refineMarker(img, p, ds.s)));
    return readSheet(img, refined);
  }

  function refineMarker(img, p, s) {
    if (s === 1) return p;
    const r = Math.round(s * 14);
    const x0 = Math.max(0, Math.round(p[0] - r)), y0 = Math.max(0, Math.round(p[1] - r));
    const x1 = Math.min(img.w - 1, Math.round(p[0] + r)), y1 = Math.min(img.h - 1, Math.round(p[1] + r));
    let lo = 255, hi = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = img.g[y * img.w + x]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const th = (lo + hi) / 2;
    // khối tối liên thông chứa điểm gần p nhất
    const w = x1 - x0 + 1, h = y1 - y0 + 1, b = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = img.g[(y + y0) * img.w + x + x0] < th ? 1 : 0;
    const comps = components(b, w, h, 4, w * h);
    if (!comps.length) return p;
    let bestc = null;
    for (const c of comps) { const d = Math.hypot(c.cx + x0 - p[0], c.cy + y0 - p[1]) - Math.sqrt(c.area) * 0.2; if (!bestc || d < bestc.d) bestc = { d, c }; }
    return [bestc.c.cx + x0, bestc.c.cy + y0];
  }

  // ---------------- CHẤM ĐIỂM ----------------
  const LET = 'ABCD';
  function grade(read, key, perQ, overrides) {
    // overrides: {q: pickIndex | -1}
    const res = [];
    let right = 0;
    for (let i = 0; i < 20; i++) {
      let a = read.ans[i];
      let pick = a.pick, state = a.state;
      if (overrides && overrides[i] !== undefined) { pick = overrides[i]; state = pick >= 0 ? 'ok' : 'blank'; }
      const k = LET.indexOf(key[i]);
      const correct = state === 'ok' && pick === k;
      if (correct) right++;
      res.push({ pick, state, key: k, correct });
    }
    return { right, score: Math.round(right * perQ * 100) / 100, items: res };
  }
  function bestKey(read, keys) { // phát hiện tô nhầm mã đề
    const sc = {};
    for (const m in keys) { let c = 0; for (let i = 0; i < 20; i++) if (read.ans[i].state === 'ok' && read.ans[i].pick === LET.indexOf(keys[m][i])) c++; sc[m] = c; }
    return sc;
  }

  // Nắn ảnh phiếu về khung mẫu (để vẽ kết quả) – scale so với mẫu
  function warp(img, H, scale) {
    const w = Math.round(T.W * scale), h = Math.round(T.H * scale), out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [px, py] = apply(H, x / scale, y / scale);
      const xi = Math.round(px), yi = Math.round(py), o = (y * w + x) * 4;
      const v = (xi >= 0 && yi >= 0 && xi < img.w && yi < img.h) ? img.g[yi * img.w + xi] : 255;
      out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
    }
    return { w, h, data: out };
  }

  // ================= ĐỌC THEO MẪU TỔNG QUÁT =================
  // điểm lấy mẫu trong/quanh ô (toạ độ tương đối theo bán kính) – tính 1 lần
  const SB_IN = [], SB_RING = [];
  for (let a = -5; a <= 5; a++) for (let c = -5; c <= 5; c++) { const dx = a / 5 * 0.62, dy = c / 5 * 0.62; if (dx * dx + dy * dy <= 0.62 * 0.62 + 1e-12) SB_IN.push([dx, dy]); }
  for (let k = 0; k < 24; k++) { const an = k / 24 * Math.PI * 2; SB_RING.push([Math.cos(an), Math.sin(an)]); }
  function sampleB(img, H, b, R, nenMin) { // độ tối của 1 ô, có so với nền giấy quanh ô
    // ô nhỏ (vài mm) → phối cảnh quanh ô coi như affine: toạ độ ảnh = tâm + J·(dx, dy)
    const [cx, cy] = apply(H, b.x, b.y), [x1, y1] = apply(H, b.x + 1, b.y), [x2, y2] = apply(H, b.x, b.y + 1);
    const j0 = x1 - cx, j1 = x2 - cx, j2 = y1 - cy, j3 = y2 - cy, W = img.w, Hh = img.h, g = img.g, r = b.r;
    let sum = 0, n = 0;
    for (const [u, v] of SB_IN) { const dx = u * r, dy = v * r, xi = Math.round(cx + j0 * dx + j1 * dy), yi = Math.round(cy + j2 * dx + j3 * dy);
      if (xi < 0 || yi < 0 || xi >= W || yi >= Hh) continue; sum += g[yi * W + xi]; n++; }
    if (!n) return 0;
    const ring = [];
    for (const [c, sn] of SB_RING) for (const rr of R) { const dx = c * r * rr, dy = sn * r * rr, xi = Math.round(cx + j0 * dx + j1 * dy), yi = Math.round(cy + j2 * dx + j3 * dy);
      if (xi >= 0 && yi >= 0 && xi < W && yi < Hh) ring.push(g[yi * W + xi]); }
    ring.sort((p, q) => p - q); let bg = ring.length ? ring[Math.floor(ring.length * 0.75)] : 255;
    // nenMin: nền quanh ô tối hơn hẳn các ô cùng câu → xem vòng rộng hơn: giấy ở đó sáng thì học sinh tô lem ra ngoài viền (lấy nền ở vòng rộng); vẫn tối thì là bóng đổ, giữ nguyên
    if (nenMin) { const xa = []; for (const [c, sn] of SB_RING) for (const rr of [1.75, 1.95]) { const dx = c * r * rr, dy = sn * r * rr, xi = Math.round(cx + j0 * dx + j1 * dy), yi = Math.round(cy + j2 * dx + j3 * dy); if (xi >= 0 && yi >= 0 && xi < W && yi < Hh) xa.push(g[yi * W + xi]); }
      xa.sort((p, q) => p - q); const nx = xa.length ? xa[Math.floor(xa.length * 0.75)] : bg; if (bg < nx * 0.85) bg = nx; }
    sampleB.bg = bg;
    return Math.max(0, (bg - sum / n) / Math.max(bg, 30)) * 255;
  }
  function markScore(img, H, tp) { // ô đánh dấu chiều phải tối hơn nền xung quanh
    let s = 0;
    for (const p of tp.marks.pts) {
      const h = tp.marks.size * 0.3, d = (x, y) => { const [u, v] = apply(H, x, y); const xi = Math.round(u), yi = Math.round(v); return (xi < 0 || yi < 0 || xi >= img.w || yi >= img.h) ? 255 : img.g[yi * img.w + xi]; };
      let inn = 0, out = 0;
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { inn += d(p[0] + a * h, p[1] + c * h); out += d(p[0] + a * h * 3.4, p[1] + tp.marks.size * 1.4 + c * h * 0.5); }
      s += (out - inn) / 9;
    }
    return s / tp.marks.pts.length;
  }
  // Mức nhận ô tô theo lựa chọn của thầy cô: mặc định / nhạt (bút chì) / rất nhạt
  const INKS = { normal: { full: 0.55, amb: 0.25, light: 0.42, gap: 0.28, min: 0.32, noise: 0.2, er: 0.35, ro: 0.4 }, light: { full: 0.47, amb: 0.22, light: 0.34, gap: 0.24, min: 0.28, noise: 0.18, er: 0.32, ro: 0.34 }, vlight: { full: 0.4, amb: 0.18, light: 0.28, gap: 0.2, min: 0.24, noise: 0.15, er: 0.28, ro: 0.29 } };
  let INK = INKS.normal;
  function setInk(k) { INK = INKS[k] || INKS.normal; }
  // Ô tô nhạt (bút chì mỏng, ảnh tối): một ô đậm vượt hẳn mọi ô còn lại trong câu → nhận ô đó, đánh dấu "nhạt" để thầy cô liếc lại
  function lightPick(rs, state) {
    if (state !== 'doubt' || rs.length < 2) return -1;
    const o = rs.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    return o[0][0] >= INK.light && o[0][0] - o[1][0] >= INK.gap ? o[0][1] : -1;
  }
  // So các ô TRONG CÙNG CÂU (thầy An chốt 03/12/2026): lệch = 1 − ô đậm thứ hai / ô đậm nhất
  //  • ô đậm nhất chưa tới mức "có tô" → trống (hơi có vết → hỏi)
  //  • ô thứ hai gần như sạch, hoặc lệch ≥ 40% → nhận ô đậm (ô kia có vết → ghi "vết tẩy" để liếc lại)
  //  • lệch < 25% → tô 2 đáp án; lệch 25–40% → hỏi thầy cô
  const REL = { take: 0.40, multi: 0.25 };
  function classify(rs) {
    const o = rs.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]), a = o[0][0], b = o.length > 1 ? Math.max(0, o[1][0]) : 0;
    const R2 = v => Math.round(v * 100) / 100, out = (state, pick, x) => Object.assign({ rs: rs.map(R2), state, pick }, x || {});
    // vết mờ dưới mức "có tô": chỉ hỏi khi nổi hẳn so với các ô còn lại (bụi chì, bóng in → coi là trống)
    if (a < INK.min) return a >= INK.amb && a - b >= 0.15 ? out('doubt', o[0][1]) : out('blank', -1);
    const lt = a < INK.full ? { light: true } : null;
    // ro: tô nhạt nhưng vượt hẳn, các ô còn lại đều sạch → đọc chắc, không cần báo vàng (light vẫn giữ để camera đối chiếu các khung)
    if (b < INK.noise) return out('ok', o[0][1], lt && a >= INK.ro ? { light: true, ro: true } : lt);
    const d = 1 - b / a;
    if (d >= REL.take) return out('ok', o[0][1], Object.assign({ erased: b >= INK.er }, lt, b >= INK.er ? { light: true } : null)); // ô kia ≥ 35%: vết tẩy chưa sạch
    if (d < REL.multi) return out('multi', -2, { pick2: [o[0][1], o[1][1]] });
    return out('doubt', o[0][1], { pick2: [o[0][1], o[1][1]] });
  }
  function p3String(cols, colsTpl) {
    if (cols.some(c => c.state === 'doubt')) return { state: 'doubt', str: '' };
    if (cols.some(c => c.state === 'multi')) return { state: 'multi', str: '' };
    const syms = cols.map((c, j) => c.state === 'ok' ? colsTpl[j][c.pick].l : '');
    if (syms.every(x => !x)) return { state: 'blank', str: '' };
    const first = syms.findIndex(Boolean), last = syms.length - 1 - [...syms].reverse().findIndex(Boolean);
    for (let j = first; j <= last; j++) if (!syms[j]) return { state: 'invalid', str: syms.join('') };
    const str = syms.join('').replace('−', '-');
    return /^-?\d+(,\d+)?$/.test(str) ? { state: 'ok', str } : { state: 'invalid', str };
  }
  function tplGeom(tp) {
    const c = tp.corner.pts, L = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), S = Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]);
    return { ratio: L / S, rel: tp.corner.size / L };
  }
  // Ô tròn in sẵn có khớp với ảnh không: viền ô (bán kính r) phải tối hơn giấy ngay bên ngoài (1,45r).
  // Bộ góc lệch (vd lẫn góc của phiếu bên cạnh) làm các ô lệch chỗ → điểm khớp gần 0.
  // soft = true: ảnh nhỏ/mờ (camera điện thoại, phiếu in nhỏ cuối trang đề) – nét viền ô chỉ 1–2 px, nhoè ra nên
  // lấy chỗ tối nhất quanh bán kính (0,8–1,2 r) so với giấy ở 1,6 r. Chỉ dùng khi cách đo chuẩn không bộ nào đạt.
  function fitScore(img, H, tp, soft) {
    const RS = soft ? [0.8, 0.9, 1, 1.1, 1.2] : [1], RO = soft ? 1.6 : 1.45;
    const bs = [].concat(...tp.stt, ...(tp.legacy ? [] : tp.ma), ...tp.lop, ...tp.p1, ...tp.p2.flat(), ...tp.p3.flat()).filter(b => b && b.r);
    if (!bs.length) return 0;
    const step = Math.max(1, Math.floor(bs.length / 120));
    const px = (x, y) => { const [u, v] = apply(H, x, y); const xi = Math.round(u), yi = Math.round(v); return (xi < 0 || yi < 0 || xi >= img.w || yi >= img.h) ? -1 : img.g[yi * img.w + xi]; };
    let s = 0, n = 0;
    for (let i = 0; i < bs.length; i += step) { const b = bs[i];
      let ring = 0, out = 0, k = 0;
      for (let a = 0; a < 12; a++) { const an = a / 12 * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an);
        let p = 255; for (const rr of RS) { const v = px(b.x + c * b.r * rr, b.y + sn * b.r * rr); if (v < 0) { p = -1; break; } if (v < p) p = v; }
        const q = px(b.x + c * b.r * RO, b.y + sn * b.r * RO);
        if (p < 0 || q < 0) continue; ring += p; out += q; k++; }
      if (k < 6) { n++; continue; } // ô nằm ngoài ảnh: tính 0 điểm
      s += (out - ring) / k / Math.max(out / k, 30) * 100; n++; }
    return s / n;
  }
  // Căn lại từng nhóm ô (1 câu / 1 cột số) theo vòng tròn in sẵn: bù giấy cong, ảnh méo nhẹ.
  // Thử dịch nhóm trong ±0,5 bán kính, lấy vị trí vòng tròn in khớp nhất; không rõ hơn hẳn thì giữ nguyên.
  // Tăng tốc: mỗi nhóm ô tính sẵn toạ độ ảnh của các điểm trên vòng + ma trận đạo hàm (affine cục bộ) tại tâm ô,
  // khi dời nhóm (dx, dy mm – rất nhỏ) chỉ cần cộng, không phải nhân phối cảnh lại cho từng điểm.
  const RF = new WeakMap();
  function ringPre(H, bs) {
    let e = RF.get(bs); if (e && e.H === H) return e;
    const n = bs.length, base = new Float64Array(n * 64), J = new Float64Array(n * 4);
    bs.forEach((b, i) => {
      const [x0, y0] = apply(H, b.x, b.y), [x1, y1] = apply(H, b.x + 1, b.y), [x2, y2] = apply(H, b.x, b.y + 1);
      J[i * 4] = x1 - x0; J[i * 4 + 1] = x2 - x0; J[i * 4 + 2] = y1 - y0; J[i * 4 + 3] = y2 - y0;
      for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an);
        const [u, v] = apply(H, b.x + c * b.r, b.y + sn * b.r), [u2, v2] = apply(H, b.x + c * b.r * 1.45, b.y + sn * b.r * 1.45);
        const o = i * 64 + a * 4; base[o] = u; base[o + 1] = v; base[o + 2] = u2; base[o + 3] = v2; }
    });
    e = { H, base, J, n }; RF.set(bs, e); return e;
  }
  function ringFit(img, H, bs, dx, dy) {
    const { base, J, n } = ringPre(H, bs), W = img.w, Hh = img.h, g = img.g;
    let s = 0, k = 0;
    for (let i = 0; i < n; i++) {
      const ox = J[i * 4] * dx + J[i * 4 + 1] * dy, oy = J[i * 4 + 2] * dx + J[i * 4 + 3] * dy;
      for (let a = 0; a < 16; a++) { const o = i * 64 + a * 4;
        const xi = Math.round(base[o] + ox), yi = Math.round(base[o + 1] + oy), xo = Math.round(base[o + 2] + ox), yo = Math.round(base[o + 3] + oy);
        if (xi < 0 || yi < 0 || xi >= W || yi >= Hh || xo < 0 || yo < 0 || xo >= W || yo >= Hh) continue;
        s += g[yo * W + xo] - g[yi * W + xi]; k++; }
    }
    return k ? s / k : -1e9;
  }
  // Lệch chung của cả khối (phiếu Bộ khổ A4: giấy cong làm lệch dọc tới ~2 mm) – trả về khối đã dời
  function alignBlock(img, H, bs, nx, ny) {
    if (!bs.length) return { dx: 0, dy: 0 };
    const st = bs[0].r * 0.125, base = ringFit(img, H, bs, 0, 0);
    let best = { s: base, dx: 0, dy: 0 };
    for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) { if (!i && !j) continue; const sc = ringFit(img, H, bs, i * st, j * st); if (sc > best.s) best = { s: sc, dx: i * st, dy: j * st }; }
    return best.s < base + Math.max(3, Math.abs(base) * 0.08) ? { dx: 0, dy: 0, s: base } : best;
  }
  const shift = (bs, o) => o.dx || o.dy ? bs.map(b => Object.assign({}, b, { x: b.x + o.dx, y: b.y + o.dy })) : bs;
  function alignGroup(img, H, bs, nS) {
    if (!bs.length || !bs[0].r) return bs;
    nS = nS || 4; // số bước tìm mỗi phía (bước = r/8)
    const r = bs[0].r, st = r * 0.125, base = ringFit(img, H, bs, 0, 0);
    let best = { s: base, dx: 0, dy: 0 };
    // giấy cong lệch chủ yếu theo chiều dọc: chiều dọc tìm rộng hơn (nS bước)
    for (let i = -4; i <= 4; i++) for (let j = -nS; j <= nS; j++) { if (!i && !j) continue; const sc = ringFit(img, H, bs, i * st, j * st); if (sc > best.s) best = { s: sc, dx: i * st, dy: j * st }; }
    if (best.s < base + Math.max(4, Math.abs(base) * 0.15)) return bs;
    return bs.map(b => Object.assign({}, b, { x: b.x + best.dx, y: b.y + best.dy }));
  }

  // ---------------- PHIẾU CỦA BỘ: tìm phiếu bằng vạch đen ở mép ----------------
  function lsqHomography(src, dst) { // bình phương nhỏ nhất, ≥ 4 cặp điểm
    if (src.length === 4) return homography(src, dst);
    const N = Array.from({ length: 8 }, () => new Array(8).fill(0)), v = new Array(8).fill(0);
    const add = (row, b) => { for (let i = 0; i < 8; i++) { v[i] += row[i] * b; for (let j = 0; j < 8; j++) N[i][j] += row[i] * row[j]; } };
    src.forEach(([x, y], i) => { const [u, w] = dst[i]; add([x, y, 1, 0, 0, 0, -u * x, -u * y], u); add([0, 0, 0, x, y, 1, -w * x, -w * y], w); });
    const h = solve(N, v); return h ? h.concat([1]) : null;
  }
  function lsqSim(S) { // dời + xoay + tỉ lệ khớp nhất cho các cặp [điểm mẫu, điểm ảnh]
    const n = S.length, m = [0, 0, 0, 0]; S.forEach(([p, q]) => { m[0] += p[0] / n; m[1] += p[1] / n; m[2] += q[0] / n; m[3] += q[1] / n; });
    let a = 0, b = 0, d = 0; S.forEach(([p, q]) => { const x = p[0] - m[0], y = p[1] - m[1], u = q[0] - m[2], v = q[1] - m[3]; a += x * u + y * v; b += x * v - y * u; d += x * x + y * y; });
    if (!d) return null; a /= d; b /= d; return [a, -b, m[2] - a * m[0] + b * m[1], b, a, m[3] - b * m[0] - a * m[1], 0, 0, 1];
  }
  // khối tối gần p (ảnh gốc) – tâm vạch đen; rr: bán kính vùng tìm (px)
  function refineDash(img, p, rr) {
    const x0 = Math.max(0, Math.round(p[0] - rr)), y0 = Math.max(0, Math.round(p[1] - rr)), x1 = Math.min(img.w - 1, Math.round(p[0] + rr)), y1 = Math.min(img.h - 1, Math.round(p[1] + rr));
    if (x1 - x0 < 4 || y1 - y0 < 4) return null;
    let lo = 255, hi = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = img.g[y * img.w + x]; if (q < lo) lo = q; if (q > hi) hi = q; }
    if (hi - lo < 50) return null;
    const th = lo + (hi - lo) * 0.45, w = x1 - x0 + 1, h = y1 - y0 + 1, b = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = img.g[(y + y0) * img.w + x + x0] < th ? 1 : 0;
    let best = null;
    for (const c of components(b, w, h, 4, w * h * 0.5)) { const d = Math.hypot(c.cx + x0 - p[0], c.cy + y0 - p[1]); if (d < rr * 0.8 && (!best || c.area / (1 + d / rr * 4) > best.s)) best = { s: c.area / (1 + d / rr * 4), p: [c.cx + x0, c.cy + y0] }; }
    return best && best.p;
  }
  function dashScore(img, H, tp) { // vạch đen ở đúng chỗ: giữa vạch tối, trên/dưới vạch sáng
    const P = (x, y) => { const [u, v] = apply(H, x, y); const xi = Math.round(u), yi = Math.round(v); return (xi < 0 || yi < 0 || xi >= img.w || yi >= img.h) ? -1 : img.g[yi * img.w + xi]; };
    const { w, h } = tp.dash; let s = 0, n = 0;
    for (const [x, y] of tp.timing) {
      const a = [P(x - w * 0.3, y), P(x, y), P(x + w * 0.3, y)], o = [P(x, y - h * 1.6), P(x, y + h * 1.6)];
      if (a.some(q => q < 0) || o.some(q => q < 0)) { s -= 30; n++; continue; }
      s += Math.min(o[0], o[1]) - Math.max(...a); n++;
    }
    return s / n;
  }
  // đóng lỗ 3x3 (giãn rồi co): vạch đen in nhạt/lấm tấm (máy scan chấm điểm) bị thủng lỗ trắng → vẫn thành 1 khối đặc
  function close3(b, w, h) {
    const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; t[i] = b[i] | b[i - 1] | b[i + 1] | b[i - w] | b[i + w] | b[i - w - 1] | b[i - w + 1] | b[i + w - 1] | b[i + w + 1]; }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = t[i] & t[i - 1] & t[i + 1] & t[i - w] & t[i + w] & t[i - w - 1] & t[i - w + 1] & t[i + w - 1] & t[i + w + 1]; }
    return o;
  }
  function blur3(d) { // làm mờ 3x3: vạch in lấm tấm thành xám đều
    const { w, h, g } = d, o = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += g[Y * w + X]; n++; } }
      o[y * w + x] = s / n; }
    return { w, h, g: o };
  }
  function findDashSheet(img, tp, opt) {
    const r = findDashSheet1(img, tp, opt, false);
    return r || (opt && opt.blobs) ? r : findDashSheet1(img, tp, opt, true);
  }
  function findDashSheet1(img, tp, opt, closeHoles) {
    const ds = downscale(img, 1300), d = ds.img, w = d.w, h = d.h;
    let b = adaptiveBinary(closeHoles ? blur3(d) : d, Math.max(15, (Math.min(w, h) / 10) | 1), closeHoles ? 10 : 14); if (closeHoles) b = close3(b, w, h);
    const all = components(b, w, h, 5, w * h * 0.002);
    let cands = all.filter(c => { const L = Math.max(c.bw, c.bh), S = Math.min(c.bw, c.bh), fill = c.area / (c.bw * c.bh); return S >= 2 && L / S > 1.6 && L / S < 5 && fill > 0.55; });
    if (opt && opt.blobs === 'full') return cands.map(c => [c.cx * ds.s + (ds.s - 1) / 2, c.cy * ds.s + (ds.s - 1) / 2]);
    if (opt && opt.blobs) return cands;
    if (cands.length < 4) return null;
    // 4 vạch ngoài cùng theo 4 hướng chéo (mỗi hướng lấy 3 ứng viên) → thử mọi bộ và 4 chiều xoay, chấm điểm bằng cả 58 vạch
    const dirs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const ext = dirs.map(([a, c]) => cands.slice().sort((p, q) => (a * p.cx + c * p.cy) - (a * q.cx + c * q.cy)).slice(0, 6));
    // vạch góc in nhạt/lấm tấm có thể không thành khối: thêm điểm suy ra từ 3 góc kia (hình bình hành – ảnh scan gần như không méo phối cảnh)
    const ext0 = ext.map(e => e[0]);
    ext.forEach((e, k) => { const A = ext0[(k + 1) % 4], B = ext0[(k + 2) % 4], C = ext0[(k + 3) % 4]; e.push({ cx: A.cx + C.cx - B.cx, cy: A.cy + C.cy - B.cy, syn: true }); });
    // chấm nhanh bằng 14 vạch, giữ 6 bộ tốt nhất rồi chấm kỹ bằng cả 58 vạch
    const quick = { timing: tp.timing.filter((_, i) => i < 4 || i % 5 === 0), dash: tp.dash };
    const top = [];
    for (const p0 of ext[0]) for (const p1 of ext[1]) for (const p2 of ext[2]) for (const p3 of ext[3]) {
      if (new Set([p0, p1, p2, p3]).size < 4) continue;
      const quad = [p0, p1, p2, p3].map(c => [c.cx * ds.s + (ds.s - 1) / 2, c.cy * ds.s + (ds.s - 1) / 2]); // TL, TR, BR, BL trên ảnh
      for (let r = 0; r < 4; r++) {
        const pts = [0, 1, 2, 3].map(k => quad[(k + r) % 4]);
        const H = homography(tp.corner.pts, pts); if (!H) continue;
        const sc = dashScore(img, H, quick);
        if (top.length < 6 || sc > top[top.length - 1].sc) { top.push({ sc, H, pts }); top.sort((a, b) => b.sc - a.sc); if (top.length > 6) top.pop(); }
      }
    }
    let best = null;
    for (const t of top) { const sc = dashScore(img, t.H, tp); if (!best || sc > best.sc) best = Object.assign(t, { sc }); }
    // 4 vạch ngoài cùng thật sự (hạng 0) được ưu tiên nếu khớp khá: giấy cong làm hàng vạch dưới cong, bộ góc sai có thể khớp "đẹp" hơn
    const q0 = [0, 1, 2, 3].map(k => [ext[k][0].cx * ds.s + (ds.s - 1) / 2, ext[k][0].cy * ds.s + (ds.s - 1) / 2]);
    for (let r = 0; r < 4; r++) { const pts = [0, 1, 2, 3].map(k => q0[(k + r) % 4]), H = homography(tp.corner.pts, pts); if (!H) continue;
      const sc = dashScore(img, H, tp); if (best && sc >= 25 && sc >= best.sc * 0.6 && (!best.r0 || sc > best.sc)) best = { sc, H, pts, r0: true }; }
    if (!best || best.sc < 25) return null;
    best.alts = top.filter(t => t.sc >= 25 && t !== best).sort((a, b) => b.sc - a.sc);
    return best;
  }
  // 4 góc chạm tay → thử 4 chiều xoay
  // giữ đúng chiều kim đồng hồ như góc mẫu (chạm ngược chiều thì đảo lại) – không thử chiều lật gương: vạch mép phiếu gần đối xứng nên ảnh lật vẫn có thể "khớp"
  function cornerOrders(p) {
    const area = p.reduce((s, a, i) => { const b = p[(i + 1) % 4]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), q = area < 0 ? p.slice().reverse() : p;
    return [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(k => q[(k + r) % 4]));
  }
  // Vạch góc mất, rỗng hoặc bị cắt cụt (photo lệch lề): phiếu có kích thước cố định nên chỉ cần 2 vạch rõ, cách xa nhau, ở mép phải
  // là suy ra vị trí, độ nghiêng, tỉ lệ của cả tờ. Vạch đó là vạch góc hay vạch kế bên thì thử cả, chấm bằng toàn bộ vạch mép.
  // low = true: mép phải hỏng cả dãy thì làm y như vậy với hàng vạch dưới, chấm bằng hàng dưới và hai góc trái.
  const lowSide = tp => { const C = tp.corner.pts; return tp.timing.slice(4).filter(p => p[1] === C[3][1]).sort((a, b) => a[0] - b[0]); };
  function edgeSheet(img, tp, cl, low) {
    const bl = findDashSheet1(img, tp, { blobs: 'full' }, cl) || []; if (bl.length < 12) return [];
    const C = tp.corner.pts, side = tp.timing.slice(4), rt = low ? [C[3]].concat(lowSide(tp), [C[2]]) : [C[1]].concat(side.filter(p => p[0] === C[1][0]), [C[2]]);
    const quick = { timing: low ? [C[0], C[3]].concat(lowSide(tp)) : side.filter((_, i) => i % 4 === 0), dash: tp.dash }, e0 = low ? 3 : 1;
    const dirs = [[1, 1], [-1, 1], [-1, -1], [1, -1]], ext = dirs.map(([a, c]) => bl.slice().sort((p, q) => (a * p[0] + c * p[1]) - (a * q[0] + c * q[1])).slice(0, 12)), top = [], S = Math.min(img.w, img.h);
    for (let r = 0; r < 4; r++) for (const t of ext[(e0 + r) % 4]) for (const b of ext[(2 + r) % 4]) {
      const vx = b[0] - t[0], vy = b[1] - t[1]; if (Math.hypot(vx, vy) < S * 0.4) continue;
      for (const p of rt.slice(0, 4)) for (const q of rt.slice(-4)) { const L = low ? q[0] - p[0] : q[1] - p[1], dx = (low ? -vy : vx) / L, dy = (low ? vx : vy) / L, m = Math.hypot(dx, dy); // px trên ảnh ứng với 1 mm dọc
        if (m * tp.W > Math.max(img.w, img.h) * 1.15 || m * tp.W < S * 0.4) continue;
        const H = [dy, dx, t[0] - dy * p[0] - dx * p[1], -dx, dy, t[1] + dx * p[0] - dy * p[1], 0, 0, 1];
        const sc = dashScore(img, H, quick); if (sc >= 25) top.push({ sc, H }); } }
    const out = []; for (const t of top.sort((a, b) => b.sc - a.sc)) { // bỏ các bộ gần như trùng nhau
      const o = apply(t.H, C[0][0], C[0][1]); if (out.every(u => { const v = apply(u, C[0][0], C[0][1]); return Math.hypot(v[0] - o[0], v[1] - o[1]) > S * 0.015; })) out.push(t.H); if (out.length >= 3) break; }
    return out;
  }
  function edgeFinish(img, tp, H, low) {
    const side = low ? [tp.corner.pts[0], tp.corner.pts[3]].concat(lowSide(tp)) : tp.timing.slice(4), sc = { timing: side, dash: tp.dash }, pxmm = Math.hypot(...[0, 1].map(i => apply(H, 100, 150)[i] - apply(H, 101, 150)[i]));
    const blks = [tp.sbd.flat(), tp.ma.flat()]; for (let k = 0; k < tp.p1.length; k += 10) blks.push(tp.p1.slice(k, k + 10).flat());
    for (let k = 0; k < tp.p2.length; k += 2) blks.push(tp.p2.slice(k, k + 2).flat(2)); tp.p3.forEach(q => blks.push(q.flat()));
    const fit = (src, dst) => { const h = lsqHomography(src, dst); if (!h) return null;
      const err = src.map((p, i) => { const q = apply(h, p[0], p[1]); return Math.hypot(q[0] - dst[i][0], q[1] - dst[i][1]); }), lim = Math.max(pxmm * 0.6, [...err].sort((a, b) => a - b)[Math.floor(err.length * 0.8)] * 2);
      return lsqHomography(src.filter((_, i) => err[i] <= lim), dst.filter((_, i) => err[i] <= lim)); };
    const four = (bs, o) => { const xs = bs.map(b => b.x), ys = bs.map(b => b.y), r = []; for (const x of [Math.min(...xs), Math.max(...xs)]) for (const y of [Math.min(...ys), Math.max(...ys)]) r.push([[x, y], apply(H, x + o.dx, y + o.dy)]); return r; };
    if (low) { // chỉ có hàng vạch dưới làm chỗ dựa: nắn dần từ dưới lên, mỗi hàng khối ô tròn khớp xong mới tới hàng trên, để phía trên không lệch cả ô
      const S = lowSide(tp).map(p => [p, refineDash(img, apply(H, p[0], p[1]), pxmm * 1.6)]).filter(x => x[1]); if (S.length < 8) return null;
      H = lsqSim(S) || H; const top = bs => Math.min(...bs.map(b => b.y)), rows = [...new Set(blks.map(top))].sort((a, b) => b - a);
      for (const y of rows) { for (const bs of blks) if (top(bs) === y) { const o = alignBlock(img, H, bs, 10, 12); if (o.s >= 8) S.push(...four(bs, o)); } H = lsqSim(S) || H; } }
    for (let it = 0; it < 4; it++) { const src = [], dst = [];
      side.forEach(p => { const e = apply(H, p[0], p[1]), q = refineDash(img, e, pxmm * 1.6); if (q && Math.hypot(q[0] - e[0], q[1] - e[1]) <= pxmm * 1.2) { src.push(p); dst.push(q); } });
      if (src.length < side.length * 0.5) return null;
      if (it || low) for (const bs of blks) { const o = alignBlock(img, H, bs, 10, 12); if (!(o.s >= 8)) continue;
        for (const [p, q] of four(bs, o)) { src.push(p); dst.push(q); } } // 4 góc khối cùng một độ dời: giữ được cả hướng của khối
      const h = fit(src, dst); if (!h) return null; H = h; }
    if (dashScore(img, H, sc) < 25) return null;
    const r = readT(img, tp, H, tp.corner.pts.map(p => apply(H, p[0], p[1]))); return r.ok ? r : null;
  }
  function processDash(img, tp, opt) {
    let H, pts;
    if (opt.pts) { // chạm tay 4 góc: phiếu có thể nằm ngang/ngược (scan xoay) và thầy cô chạm theo góc của ảnh → thử 4 chiều xoay, lấy chiều khớp vạch đen nhất
      // chạm lệch vài mm (hoặc hút nhầm vạch bên cạnh) vẫn đọc được: mỗi góc thử chỗ chạm + 4 vạch đen gần nhất, chấm bằng các vạch mép phiếu
      const bl = findDashSheet(img, tp, { blobs: 'full' }) || [], quick = { timing: tp.timing.filter((_, i) => i < 4 || i % 5 === 0), dash: tp.dash };
      const P = opt.pts, diag = Math.hypot(P[2][0] - P[0][0], P[2][1] - P[0][1]) || 1, rad = diag * 0.06;
      const near = p => [p].concat(bl.map(c => [c, Math.hypot(c[0] - p[0], c[1] - p[1])]).filter(x => x[1] < rad).sort((a, c) => a[1] - c[1]).slice(0, 4).map(x => x[0]));
      const top = [];
      for (const q of cornerOrders(P)) { const N = q.map(near);
        for (const a of N[0]) for (const b2 of N[1]) for (const c of N[2]) for (const d of N[3]) { const H1 = homography(tp.corner.pts, [a, b2, c, d]); if (!H1) continue;
          const sc = dashScore(img, H1, quick); if (top.length < 6 || sc > top[top.length - 1].sc) { top.push({ sc, H: H1, pts: [a, b2, c, d] }); top.sort((x, y) => y.sc - x.sc); if (top.length > 6) top.pop(); } } }
      let b = null; for (const t of top) { const sc = dashScore(img, t.H, tp); if (!b || sc > b.sc) b = Object.assign(t, { sc }); }
      if (!b) return { ok: false, reason: 'Không tính được phối cảnh' }; H = b.H; pts = b.pts; }
    else { // tự tìm: lần 1 như thường; không thấy hoặc đọc ra ô lệch (chọn nhầm góc) → lần 2 làm mờ + đóng lỗ (vạch in nhạt, lấm tấm khi scan)
      // Vạch mép có thể khớp đẹp dù góc bắt nhầm nét chữ → không tin riêng vạch đen: chỉ nhận ngay khi ô tròn in sẵn nằm đúng chỗ (share ≥ 0,93).
      // Chưa đạt thì thử thêm cách khác rồi lấy cách khớp nhất: lệch đúng một cột ô vẫn có thể đạt 0,8 vì các ô cách đều nhau.
      let best = null, last = null; const put = (r, min) => { if (!r.ok) { last = last || r; return false; } if (!best || r.share > best.share) best = r; return best.share >= min; };
      const f0 = findDashSheet1(img, tp, null, false); if (f0) { const r = dashFinish(img, tp, f0.H); if (put(r, 0.93)) return best; }
      for (const cl of [false, true]) for (const h of edgeSheet(img, tp, cl)) { const r = edgeFinish(img, tp, h); if (r && put(r, 0.87)) return best; }
      const f1 = findDashSheet1(img, tp, null, true), alts = (f1 ? [f1].concat(f1.alts) : []).concat(f0 ? f0.alts : []);
      for (const t of alts) { const r = dashFinish(img, tp, t.H); if (put(r, 0.87)) return best; }
      if (!best || best.share < 0.87) for (const cl of [false, true]) for (const h of edgeSheet(img, tp, cl, true)) { const r = edgeFinish(img, tp, h, true); if (r && put(r, 0.87)) return best; }
      if (!best) return last || { ok: false, reason: 'Không thấy đủ các vạch đen ở 4 góc và mép phiếu' };
      return best.share >= 0.85 ? best : { ok: false, reason: 'Định vị chưa đúng: ô tròn trên phiếu không khớp mẫu' };
    }
    return dashFinish(img, tp, H);
  }
  function dashFinish(img, tp, H) {
    // tinh chỉnh: tìm lại từng vạch đen quanh chỗ dự đoán rồi tính phối cảnh theo cả 58 vạch
    const pxmm = Math.hypot(...[0, 1].map(i => apply(H, 100, 150)[i] - apply(H, 101, 150)[i]));
    for (let it = 0; it < (typeof window !== 'undefined' && window.__noRefine ? 0 : 2); it++) {
      const src = [], dst = [];
      tp.timing.forEach((p, i) => { const e = apply(H, p[0], p[1]), q = refineDash(img, e, pxmm * (it ? 1.6 : 2.6));
        if (!q || Math.hypot(q[0] - e[0], q[1] - e[1]) > pxmm * (it ? 0.8 : 1.5)) return;
        // 4 vạch góc là điểm tựa duy nhất ở góc trái trên/dưới → nhân trọng số để vạch mép phải, mép dưới không kéo lệch
        for (let k = i < 4 ? 6 : 1; k > 0; k--) { src.push(p); dst.push(q); } });
      if (src.length < 12) break;
      const H2 = lsqHomography(src, dst); if (!H2) break;
      // bỏ vạch lệch xa (vết bẩn, chữ dính) rồi tính lại
      const err = src.map((p, i) => { const q = apply(H2, p[0], p[1]); return Math.hypot(q[0] - dst[i][0], q[1] - dst[i][1]); });
      const lim = Math.max(pxmm * 0.6, [...err].sort((a, b) => a - b)[Math.floor(err.length * 0.8)] * 2);
      const keep = err.map(e => e <= lim);
      const H3 = lsqHomography(src.filter((_, i) => keep[i]), dst.filter((_, i) => keep[i]));
      if (H3) H = H3;
    }
    if (dashScore(img, H, tp) < 25) return { ok: false, reason: 'Vạch đen ở mép phiếu không khớp – kiểm tra lại mẫu phiếu đã chọn' };
    return readT(img, tp, H, tp.corner.pts.map(p => apply(H, p[0], p[1])));
  }
  function processT(img, tp, opt) {
    opt = opt || {};
    if (tp.dash) return processDash(img, tp, opt);
    if (opt.pts) { // thầy cô tự chạm 4 góc khi app không tìm được (phiếu có thể nằm ngang/ngược: thử 4 chiều xoay)
      let b = null; for (const q of cornerOrders(opt.pts)) { const H = homography(tp.corner.pts, q); if (!H) continue;
        const sc = tp.marks ? markScore(img, H, tp) : regionDark(img, H, tp.title) - regionDark(img, H, tp.blankTitle); if (!b || sc > b.sc) b = { sc, H, q }; }
      if (!b) return { ok: false, reason: 'Không tính được phối cảnh' };
      return readT(img, tp, b.H, b.q);
    }
    const r0 = processT1(img, tp, 900);
    // phiếu nhỏ trong khung, ảnh hơi nhoè: thu nhỏ làm ô góc mờ mất → tìm lại trên ảnh to hơn (mọi điều kiện kiểm tra mẫu vẫn như cũ)
    if (!r0.ok && Math.ceil(img.w / 900) > Math.ceil(img.w / 1500)) { const r1 = processT1(img, tp, 1500); if (r1.ok) return r1; }
    return r0;
  }
  function processT1(img, tp, maxW) {
    const ds = downscale(img, maxW), g = tplGeom(tp);
    const m = findMarkers(ds.img, { ratio: g.ratio, rel: g.rel, all4: true, maxAreaRatio: tp.legacy ? 3 : 2.2, multi: tp.marks ? 40 : 0 });
    if (!m) return { ok: false, reason: 'Không tìm thấy đủ 4 ô vuông định vị' };
    const cache = new Map(); // mỗi ô góc chỉ tinh chỉnh 1 lần dù nằm trong nhiều bộ
    const up = p => { const k = p[0] + ',' + p[1]; if (!cache.has(k)) cache.set(k, refineMarker(img, [p[0] * ds.s + (ds.s - 1) / 2, p[1] * ds.s + (ds.s - 1) / 2], ds.s)); return cache.get(k); };
    const sets = (tp.marks ? m.flat() : m).map(set => set.map(up));
    let best = null; const good = [];
    for (const pts of sets) {
      const H = homography(tp.corner.pts, pts); if (!H) continue;
      const sc = tp.marks ? markScore(img, H, tp) : regionDark(img, H, tp.title) - regionDark(img, H, tp.blankTitle);
      if (!tp.marks) { if (!best || sc > best.sc) best = { H, sc, pts }; continue; }
      if (sc < 25) continue;
      const fit = fitScore(img, H, tp);
      const cx = pts.reduce((a, p) => a + p[0], 0) / 4 / img.w - 0.5, cy = pts.reduce((a, p) => a + p[1], 0) / 4 / img.h - 0.5;
      good.push({ H, sc, pts, fit, dc: Math.hypot(cx, cy) });
    }
    if (good.length) { // các bộ khớp tốt gần bằng nhau (cả phiếu bên cạnh) → lấy phiếu gần giữa khung hình nhất
      let fmax = Math.max(...good.map(x => x.fit)), lim = 10;
      if (fmax < 10) { lim = 8; // ảnh nhỏ/mờ (phiếu in nhỏ cuối trang đề, camera điện thoại): đo lại kiểu nới, có 2 điều kiện chặn nhận nhầm
        // (1) bộ 4 góc phải là 4 ô vuông đen LỚN NHẤT ảnh (ô góc thật, không phải ô tròn đã tô)
        // (2) mẫu đang chọn phải khớp rõ hơn mọi mẫu khác trong danh sách (đặt lên cùng 4 góc đó) (vd Mẫu 3 và Mẫu 5 cùng khổ 2 phiếu/A4)
        const bl = findMarkers(ds.img, { blobs: true }).sort((a, b2) => b2.area - a.area), a4 = bl.length >= 4 ? bl[3].area : Infinity;
        const big = p => bl.some(c => c.area >= a4 * 0.6 && Math.hypot(c.cx * ds.s - p[0], c.cy * ds.s - p[1]) < Math.sqrt(c.area) * ds.s);
        const L = root.TPL ? root.TPL.LIST.map(x => x[0]) : []; // chỉ so với các mẫu thầy cô chọn được
        const twins = L.map(id => { try { return root.TPL.get(id); } catch (e) { return null; } })
          .filter(t => t && t.id !== tp.id && t.marks && !t.dash);
        const c0 = tp.corner.pts, rT = Math.max(1, ...[].concat(...tp.p1).map(b2 => b2.r || 0)), cL = Math.hypot(c0[1][0] - c0[0][0], c0[1][1] - c0[0][1]);
        good.forEach(x => { x.fit = 0; if (!x.pts.every(big)) return;
          // ảnh rõ to nhưng nhoè (chụp gần, máy chưa nét): thu nhỏ đến khi ô tròn còn ~6 px rồi mới đo – nhoè lẫn vào điểm ảnh
          const rPx = rT * Math.hypot(x.pts[1][0] - x.pts[0][0], x.pts[1][1] - x.pts[0][1]) / cL, k = Math.max(1, Math.ceil(rPx / 6));
          const im = k > 1 ? downscale(img, img.w / k) : { img, s: 1 }, q = x.pts.map(p => [(p[0] - (im.s - 1) / 2) / im.s, (p[1] - (im.s - 1) / 2) / im.s]);
          const Hs = homography(tp.corner.pts, q); if (!Hs) return;
          const f = fitScore(im.img, Hs, tp, true); if (f < lim) return;
          const rival = Math.max(0, ...twins.map(t => { const H2 = homography(t.corner.pts, q); return H2 && markScore(im.img, H2, t) >= 25 ? fitScore(im.img, H2, t, true) : 0; }));
          if (f >= rival * 1.3) x.fit = f; });
        fmax = Math.max(...good.map(x => x.fit));
      }
      // ảnh thử: bộ đúng khớp ≥ 20, bộ lẫn góc ≤ 13 → dưới 10 coi như không có phiếu nào khớp mẫu
      if (fmax < lim) return { ok: false, reason: 'Ô tròn trên ảnh không khớp mẫu phiếu – kiểm tra lại mẫu phiếu đã chọn' };
      best = good.filter(x => x.fit >= fmax * 0.7).sort((a, b) => a.dc - b.dc)[0];
    }
    if (tp.marks && !best) return { ok: false, reason: 'Không thấy 2 ô đánh dấu chiều – có thể sai mẫu phiếu' };
    if (!best) return { ok: false, reason: 'Không tính được phối cảnh' };
    if (tp.marks && best.sc < 25) return { ok: false, reason: 'Không thấy 2 ô đánh dấu chiều – có thể sai mẫu phiếu' };
    return readT(img, tp, best.H, best.pts);
  }
  function readT(img, tp, H, pts) {
    const R = tp.legacy ? [1.3, 1.45] : [1.15, 1.27];
    const imR = img.r ? { w: img.w, h: img.h, g: img.r } : img; // phiếu Bộ in màu hồng: đọc ô tô trên kênh đỏ (màu hồng gần như biến mất)
    const nhom = []; let ten = ['so', 0]; const la = (k, i, f) => { const t = ten; ten = [k, i]; const r = f(); ten = t; return r; }, nhin = bs => { if (bs[0] && bs[0].r) nhom.push(Object.assign(bs.slice(), { ten })); return bs; }; // các nhóm ô đã căn, để biết có chỗ nào bị che
    // nền của một ô thấp dưới 0,85 lần nền sáng nhất trong cùng câu: có thể tô lem, đo lại nền
    const GD = bs => { const bg = [], v = bs.map(b => { const x = sampleB(imR, H, b, R); bg.push(sampleB.bg); return x; }), m = Math.max(...bg) * 0.85; return v.map((x, i) => bg[i] < m ? sampleB(imR, H, bs[i], R, m) : x); }, D = b => sampleB(imR, H, b, R), G = bs => GD(nhin(typeof window !== "undefined" && window.__noAlign ? bs : alignGroup(img, H, bs, tp.align)));
    // phiếu Bộ: ô số nằm sát đường kẻ ô (dễ kéo lệch khi căn) – vị trí đã chính xác nhờ 58 vạch nên đọc thẳng
    const GN = tp.official ? bs => GD(bs) : G;
    const regroup = (q, vals) => vals.reduce((a, v, i) => { (a[Math.floor(i / q[0].length)] = a[Math.floor(i / q[0].length)] || []).push(v); return a; }, []);
    let raw, fits = null, weak = [], share = 1;
    if (tp.official && !(typeof window !== 'undefined' && window.__noAlign)) {
      // phiếu Bộ (A4): căn cả khối trước (tìm rộng theo chiều dọc), rồi từng câu tinh chỉnh quanh chỗ đó
      // 14 khối: 4 cột phần I (10 câu/khối), 4 cặp câu Đ/S, 6 câu trả lời ngắn
      const blks = []; for (let k = 0; k < tp.p1.length; k += 10) blks.push(tp.p1.slice(k, k + 10).flat());
      for (let k = 0; k < tp.p2.length; k += 2) blks.push(tp.p2.slice(k, k + 2).flat(2));
      tp.p3.forEach(q => blks.push(q.flat()));
      const off = blks.map(bs => alignBlock(img, H, bs, 3, 12)), mid = off.map(o => o.s).sort((a, b) => a - b)[off.length >> 1];
      // Tờ scan bị xô ngang quá 0,5 mm: khối khớp kém hơn hẳn các khối khác, có khi rơi vào khoảng giữa hai hàng ô (đọc thành bỏ trống)
      // → chỉ khối đó dò lại rộng hơn theo chiều ngang; vẫn khớp kém thì ghi vào weak để app báo thầy cô xem.
      // Không dò rộng mọi khối: khối đang khớp tốt mà dò rộng thì có thể lệch theo đầu khối bên kia.
      off.forEach((o, i) => { if (o.s >= mid * 0.75) return; const w = alignBlock(img, H, blks[i], 8, 12); if (w.s > o.s) off[i] = w; });
      off.forEach((o, i) => { if (o.s < mid * 0.5) weak.push(i); });
      fits = off.map(o => Math.round(o.s));
      // Tỉ lệ ô tròn in sẵn thật sự thấy được viền ở đúng chỗ. Đúng vị trí: gần 1 dù ảnh nhạt, mờ; sai vị trí: chỉ khoảng một nửa.
      { const v = []; blks.forEach((bs, i) => { for (const b of bs) v.push(ringFit(img, H, [b], off[i].dx, off[i].dy)); });
        const m = [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.6)]; share = m <= 3 ? 0 : v.filter(x => x > m * 0.4).length / v.length; }
      let ib = 0; const F = (bs, o) => GD(nhin(alignGroup(img, H, shift(bs, o))));
      const p1 = []; for (let k = 0; k < tp.p1.length; k += 10) { const blk = tp.p1.slice(k, k + 10), o = off[ib++]; blk.forEach((q, j) => p1.push(la('p1', k + j, () => F(q, o)))); }
      const p2 = []; for (let k = 0; k < tp.p2.length; k += 2) { const blk = tp.p2.slice(k, k + 2), o = off[ib++]; blk.forEach((q, j) => p2.push(la('p2', k + j, () => regroup(q, F(q.flat(), o))))); }
      // cột số: mỗi cột tô 1 ô → dời cột (dọc tới ±1,6 mm) sao cho ô đậm nhất nổi rõ nhất; cột trống không bị ảnh hưởng
      const NC = col => { let best = null; for (let i = -1; i <= 1; i++) for (let j = -9; j <= 9; j++) {
        const v = GD(shift(col, { dx: i * 0.36, dy: j * 0.18 })), o = v.slice().sort((a, b) => b - a), g = o[0] - o[1] - Math.abs(j) * 0.3;
        if (!best || g > best.g) best = { g, v }; } return best.v; };
      raw = { sbd: tp.sbd.map(NC), stt: [], ma: tp.ma.map(NC), lop: [], p1, p2,
        p3: tp.p3.map((q, i) => { const o = off[ib++]; return q.map(c => la('p3', i, () => F(c, o))); }) };
    } else raw = { sbd: (tp.sbd || []).map(GN), stt: tp.stt.map(G), ma: tp.legacy ? [G(tp.ma)] : tp.ma.map(GN), lop: tp.lop.map(G), p1: tp.p1.map((q, i) => la('p1', i, () => G(q))),
      p2: tp.p2.map((q, i) => la('p2', i, () => regroup(q, G(q.flat())))), p3: tp.p3.map((q, i) => q.map(c => la('p3', i, () => G(c)))) };
    // vòng ô tròn không khớp ở một khối dù đã căn → giấy cong/nhăn quá, đọc tiếp dễ sai
    if (fits && Math.min(...fits) < 8) return { ok: false, reason: 'Phiếu bị cong, nhăn hoặc ảnh mờ – vuốt phẳng phiếu rồi chụp lại' };
    const all = [].concat(...raw.sbd, ...raw.stt, ...raw.ma, ...raw.lop, ...raw.p1, ...raw.p2.flat(), ...raw.p3.flat()).sort((a, b) => a - b);
    const blank = all[Math.floor(all.length * 0.35)], top = all.slice(-12);
    let full = top.reduce((s, v) => s + v, 0) / top.length; if (full - blank < 35) full = blank + 120;
    // Mức "tô kín" lấy theo chính nét tô của học sinh: nếu các ô đậm nhất là ô in sẵn đen đặc (mã đề/mã lớp in sẵn)
    // hay bút mực đậm hơn hẳn bút chì, ô bút chì xám sẽ bị coi là nhạt/trống → nâng thang theo độ đậm điển hình của câu trả lời
    const nv = v => (v - blank) / (full - blank), grp = [...raw.p1, ...raw.p2.flat(), ...raw.p3.flat()];
    const mx = grp.map(g => Math.max(...g.map(nv))).filter(m => m > 0.25).sort((a, b) => a - b);
    let fac = 1;
    if (mx.length >= Math.max(3, grp.length * 0.3)) { const ref = mx[Math.floor(mx.length * 0.75)]; if (ref < 1) fac = Math.min(2, 1 / ref); }
    const C = ds2 => classify(ds2.map(v => nv(v) * fac));
    // Số nhiều chữ số tô theo cột (STT, mã đề, mã lớp): cột trống bên trái coi là 0; cột trống xen giữa/bên phải → nghi ngờ
    // cột số (SBD, STT, mã đề): mỗi cột tô đúng 1 ô → ô nhạt nhưng nổi hẳn so với 9 ô còn lại vẫn nhận (đánh dấu nhạt)
    const CD = ds2 => { const c = C(ds2); if (c.state !== 'doubt') return c; const o = c.rs.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
      return o[0][0] >= 0.3 && o[0][0] - o[1][0] >= 0.22 && o[1][0] < 0.3 ? Object.assign({}, c, { state: 'ok', pick: o[0][1], light: true }) : c; };
    const num = cols => {
      const cs = cols.map(CD), st = cs.map(c => c.state);
      if (st.every(s => s === 'blank')) return { val: null, state: 'blank', cols: cs };
      if (st.some(s => s === 'multi')) return { val: null, state: 'multi', cols: cs };
      if (st.some(s => s === 'doubt')) return { val: null, state: 'doubt', cols: cs };
      const first = st.indexOf('ok');
      if (st.slice(first).some(s => s !== 'ok')) return { val: null, state: 'doubt', cols: cs };
      return { val: cs.reduce((v, c) => v * 10 + (c.state === 'ok' ? c.pick : 0), 0), state: 'ok', cols: cs };
    };
    const S = num(raw.stt), Lp = num(raw.lop), SB = num(raw.sbd);
    let M;
    if (tp.legacy) { const m = C(raw.ma[0]); M = { val: m.state === 'ok' ? tp.fixedCodes[m.pick] : null, state: m.state, cols: [m] }; } // phiếu cũ: 4 ô mã in sẵn
    else M = num(raw.ma);
    let stt = S.val, sttState = S.state;
    if (tp.sbd) { stt = SB.val; sttState = SB.state; } // phiếu Bộ: học sinh tô số thứ tự vào ô Số báo danh
    if (stt === 0) { stt = null; sttState = 'doubt'; }
    if (Lp.val === 0) { Lp.val = null; Lp.state = 'doubt'; }
    const p1 = raw.p1.map(C), p2 = raw.p2.map(q => q.map(C));
    // yeu: số đọc ra được nhưng có cột chỉ hơi đậm (đọc chưa chắc, hoặc nhạt hẳn so với các cột khác của chính câu đó: bóng chữ in, khung camera nhoè) → báo thầy cô liếc lại, không tự đổi số
    const yeuCot = cs => { const v = cs.filter(c => c.state === 'ok').map(c => [Math.max(...c.rs), c]), mx = Math.max(0, ...v.map(x => x[0])); return v.some(([a, c]) => c.light && (!c.ro || a < mx * 0.62)); };
    const p3 = raw.p3.map((q, k) => { const cols = q.map(C), r = Object.assign({ cols }, p3String(cols, tp.p3[k])); if (r.state === 'ok' && yeuCot(cols)) r.yeu = true; return r; });
    // che: các nhóm (câu, cột số) có quá 30% ô tròn in sẵn không thấy viền (tay, tờ khác đè lên), dạng [phần, câu]. Không đổi cách đọc; camera chấm liên tục dùng để chờ.
    // Câu phần I, II đã đọc rõ đáp án thì không tính: viền các ô còn lại chỉ bị nhạt, không mất thông tin.
    let che = [];
    if (nhom.length) { const V = nhom.map(bs => bs.map(b => ringFit(img, H, [b], 0, 0))), m = V.flat().sort((a, b) => a - b), k = m[Math.floor(m.length * 0.6)] * 0.3;
      const ro = ([p, i]) => p === 'p1' ? p1[i].state === 'ok' : p === 'p2' && p2[i].every(a => a.state === 'ok');
      if (k > 0) V.forEach((v, i) => { if (v.filter(x => x > k).length < v.length * 0.7 && !ro(nhom[i].ten)) che.push(nhom[i].ten); }); }
    const sbd = tp.sbd && SB.val != null ? String(SB.val).padStart(tp.sbd.length, '0') : null;
    return { ok: true, H, pts, fit: fits, share, weak, che, sbd, sbdState: SB.state, sbdRaw: SB.cols, stt, sttState, sttRaw: S.cols, ma: M.val, maState: M.state, maRaw: M.cols,
      lop: Lp.val, lopState: Lp.state, lopRaw: Lp.cols, p1, p2, p3 };
  }
  function warpT(img, H, tp, scale) {
    const w = Math.round(tp.W * scale), h = Math.round(tp.H * scale), out = new Uint8ClampedArray(w * h * 4);
    const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = H;
    for (let y = 0; y < h; y++) { const ty = y / scale; for (let x = 0; x < w; x++) {
      const tx = x / scale, d = a6 * tx + a7 * ty + a8, xi = Math.round((a0 * tx + a1 * ty + a2) / d), yi = Math.round((a3 * tx + a4 * ty + a5) / d), o = (y * w + x) * 4;
      const v = (xi >= 0 && yi >= 0 && xi < img.w && yi < img.h) ? img.g[yi * img.w + xi] : 255;
      out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
    } }
    return { w, h, data: out };
  }

  root.OMR = { setInk, T, toGray, findDashSheet, process, processT, warpT, p3String, classify, readSheet, findMarkers, grade, bestKey, warp, homography, apply, LET };
})(typeof window !== 'undefined' ? window : globalThis);
