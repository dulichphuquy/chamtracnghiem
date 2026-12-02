/* Mẫu phiếu – một nguồn toạ độ dùng chung cho IN phiếu và ĐỌC phiếu (đơn vị mm, trừ phiếu cũ đơn vị px). */
(function (root) {
  'use strict';
  const r2 = v => Math.round(v * 100) / 100;

  function makeBuilder(W, H, compact) {
    const t = { W, H, unit: 'mm', boxes: [], texts: [], writes: [], stt: [], ma: [], lop: [], p1: [], p2: [], p3: [], compact };
    t.text = (x, y, s, str, o) => t.texts.push(Object.assign({ x: r2(x), y: r2(y), s, t: str }, o || {}));
    t.box = (x, y, w, h) => t.boxes.push({ x: r2(x), y: r2(y), w: r2(w), h: r2(h) });
    t.bub = (x, y, r, lab) => ({ x: r2(x), y: r2(y), r: r2(r), l: lab });
    return t;
  }

  // ---- khung chung: 4 ô góc, 2 ô đánh dấu chiều, tiêu đề, họ tên ----
  // L: thông số theo khổ (xem FMT bên dưới)
  function frame(t, L) {
    const { W, H } = t, inset = L.inset, cs = L.cs, ms = L.ms;
    t.corner = { size: cs, pts: [[inset, inset], [W - inset, inset], [W - inset, H - inset], [inset, H - inset]] };
    const mx = inset + cs * 0.5 + ms * 1.4;
    t.marks = { size: ms, pts: [[mx, inset], [W - mx, inset]] };
    t.text(W / 2, inset + L.title * 0.36, L.title, 'PHIẾU TRẢ LỜI TRẮC NGHIỆM', { b: 1, a: 'middle' });
    // dòng họ tên bắt đầu sau ô đánh dấu chiều (vùng ngay dưới ô đánh dấu phải để trống – app dùng để xác định chiều phiếu)
    t.text(mx + ms + 3, L.nameY, L.nameS, 'Họ và tên: ' + '.'.repeat(L.nameDots) + '   Lớp: ' + '.'.repeat(16));
    // ghi chú mẫu ở cuối dòng họ tên, canh phải, chừa vùng ngay dưới ô đánh dấu chiều bên phải
    if (LABEL[t.id]) t.text(W - mx - ms - 3, L.nameY, L.nameS * 0.95, LABEL[t.id], { b: 1, a: 'end' });
  }
  const LABEL = {
    tn20_4: 'MẪU 01 · 20 câu trắc nghiệm',
    tn40_3: 'MẪU 02 · 40 câu trắc nghiệm',
    p3_2: 'MẪU 03 · 3 phần: 20 TN + 4 Đ/S + 6 TLN',
    tnds_3: 'MẪU 04 · TN 24 câu + Đúng/Sai 8 câu',
    tnl_2: 'MẪU 05 · TN 24 câu + Trả lời ngắn 8 câu'
  };

  // ---- Khối thông tin kiểu cột dọc (như phiếu thi tốt nghiệp) ----
  // 7 cột: STT 2 cột, Mã đề 3 cột, Mã lớp 2 cột. Mỗi cột: ô vuông viết số ở đầu + 10 ô tròn 0–9.
  // Trả về bề rộng khối.
  function infoV(t, x, y, L) {
    const cp = L.cp, rp = L.rp, rr = L.rr, gg = 2, pad = 1.6;
    const groups = [['STT', 'stt', 2], ['MÃ ĐỀ', 'ma', 3], ['LỚP', 'lop', 2]];
    const w = pad * 2 + cp * 7 + gg * 2;
    const hdr = 3.4, wb = 4.4, y0 = y + hdr + wb + 1.4 + rr; // tâm hàng số 0
    const h = (y0 - y) + rp * 9 + rr + 1.4;
    t.box(x, y, w, h);
    let cx = x + pad;
    groups.forEach(([lab, key, n], gi) => {
      if (gi) { t.boxes.push({ x: r2(cx - gg / 2), y: r2(y + 1), w: 0, h: r2(h - 2) }); }
      t.text(cx + cp * n / 2, y + 2.9, L.small, lab, { b: 1, a: 'middle' });
      t[key] = [];
      for (let i = 0; i < n; i++) {
        const bx = cx + cp * (i + 0.5);
        t.writes.push({ x: r2(bx - cp / 2 + 0.3), y: r2(y + hdr), w: r2(cp - 0.6), h: wb });
        const col = [];
        for (let d = 0; d < 10; d++) col.push(t.bub(bx, y0 + rp * d, rr, String(d)));
        t[key].push(col);
      }
      cx += cp * n + gg;
    });
    t.infoBox = { x, y, w: r2(w), h: r2(h) };
    return w;
  }

  // ---- Phần I: n câu A–D, xếp ngang thành các dải perRow câu ----
  function part1(t, x, y, w, h, n, perRow, title) {
    t.box(x, y, w, h);
    t.text(x + 1.5, y + 3.3, t.compact ? 2.4 : 2.8, title, { b: 1 });
    const bands = Math.ceil(n / perRow), bh = (h - 4.5) / bands, lab = t.compact ? 5 : 7;
    const pitch = (w - lab - 1) / perRow;
    for (let b = 0; b < bands; b++) {
      const y0 = y + 4.5 + bh * b, rowP = Math.min(6.5, (bh - 4.2) / 4);
      const rr = Math.min(1.9, pitch * 0.36, rowP * 0.42);
      if (b) t.boxes.push({ x: x, y: r2(y0), w: r2(w), h: 0 });
      'ABCD'.split('').forEach((L, j) => t.text(x + lab / 2 + 0.5, y0 + 4.2 + rowP * (j + 0.5) + 0.8, 2.6, L, { b: 1, a: 'middle' }));
      for (let i = 0; i < perRow && b * perRow + i < n; i++) {
        const q = b * perRow + i, cx = x + lab + pitch * (i + 0.5);
        t.text(cx, y0 + 3.2, t.compact ? 2.3 : 2.7, String(q + 1), { b: 1, a: 'middle' });
        t.p1.push('ABCD'.split('').map((L, j) => t.bub(cx, y0 + 4.2 + rowP * (j + 0.5), rr, L)));
        if (i % 5 === 0 && i) t.boxes.push({ x: r2(x + lab + pitch * i), y: r2(y0 + 1), w: 0, h: r2(4.2 + rowP * 4 - 1) });
      }
    }
  }

  // ---- Phần II: n câu, mỗi câu 4 ý a–d × (Đ, S); cols câu mỗi hàng ----
  function part2(t, x, y, w, h, n, cols) {
    cols = cols || n;
    t.box(x, y, w, h);
    t.text(x + 1.5, y + 3.3, t.compact ? 2.4 : 2.8, 'PHẦN II. Đúng/Sai', { b: 1 });
    const rowsQ = Math.ceil(n / cols), cw = w / cols, qh = (h - 4) / rowsQ;
    const rowP = Math.min(t.compact ? 4.6 : 5.5, (qh - 8.6) / 3.6), rr = t.compact ? 1.65 : 1.9;
    for (let k = 0; k < n; k++) {
      const ci = k % cols, ri = Math.floor(k / cols), x0 = x + cw * ci, yq = y + 4 + qh * ri, top = yq + 8.6;
      t.text(x0 + cw / 2, yq + 3.0, t.compact ? 2.4 : 2.7, 'Câu ' + (k + 1), { b: 1, a: 'middle' });
      const xd = x0 + cw * 0.52, xs = x0 + cw * 0.8;
      t.text(xd, top - 2.3, 2.4, 'Đ', { b: 1, a: 'middle' }); t.text(xs, top - 2.3, 2.4, 'S', { b: 1, a: 'middle' });
      const items = [];
      'abcd'.split('').forEach((L, j) => {
        const yy = top + rowP * j;
        t.text(x0 + cw * 0.22, yy + 0.9, 2.6, L + ')', { a: 'middle' });
        items.push([t.bub(xd, yy, rr, 'Đ'), t.bub(xs, yy, rr, 'S')]);
      });
      t.p2.push(items);
      if (ci) t.boxes.push({ x: r2(x0), y: r2(yq + 1), w: 0, h: r2(qh - 2) });
      if (ri && !ci) t.boxes.push({ x: r2(x), y: r2(yq), w: r2(w), h: 0 });
    }
  }

  // ---- Phần III: n câu trả lời ngắn, mỗi câu 4 cột: (−), (,), 0–9 ----
  function part3(t, x, y, w, h, n, title) {
    t.box(x, y, w, h);
    t.text(x + 1.5, y + 3.3, t.compact ? 2.4 : 2.8, title || 'PHẦN III. Trả lời ngắn', { b: 1 });
    const cw = w / n, colP = Math.min(4.6, (cw - 3) / 4);
    const top = y + (t.compact ? 9.5 : 11), rowP = Math.min(5, (y + h - 1.6 - top) / 11.5);
    const rr = r2(Math.min(1.7, rowP * 0.44, colP * 0.4));
    for (let k = 0; k < n; k++) {
      const x0 = x + cw * k + (cw - colP * 4) / 2 + colP / 2;
      t.text(x + cw * k + cw / 2, y + (t.compact ? 6.6 : 7.5), t.compact ? 2.3 : 2.6, 'Câu ' + (k + 1), { b: 1, a: 'middle' });
      const cols = [];
      for (let j = 0; j < 4; j++) {
        const cx = x0 + colP * j, col = [];
        if (j === 0) col.push(t.bub(cx, top, rr, '−'));
        if (j === 1 || j === 2) col.push(t.bub(cx, top + rowP, rr, ','));
        for (let d = 0; d < 10; d++) col.push(t.bub(cx, top + rowP * (2 + d), rr, String(d)));
        cols.push(col);
      }
      t.p3.push(cols);
      if (k) t.boxes.push({ x: r2(x + cw * k), y: r2(y + 4.5), w: 0, h: r2(h - 5.5) });
    }
  }

  function hint(t, x, y, lines) { lines.forEach((s, i) => t.text(x, y + i * (t.compact ? 3.1 : 4), t.compact ? 2.3 : 2.6, s)); }

  // ---------------- CÁC MẪU ----------------
  // Thông số theo khổ: 2, 3, 4 phiếu trên một tờ A4 dọc.
  const FMT = {
    2: { H: 148.5, inset: 9, cs: 6, ms: 3.5, title: 4.2, nameY: 16.5, nameS: 3.2, nameDots: 70, top: 20, cp: 4.6, rp: 4.9, rr: 1.9, small: 2.6, compact: false },
    3: { H: 99, inset: 7, cs: 6, ms: 3.5, title: 3.4, nameY: 12.6, nameS: 2.8, nameDots: 72, top: 14.5, cp: 4.3, rp: 4.2, rr: 1.7, small: 2.4, compact: true },
    4: { H: 74.25, inset: 6.5, cs: 6, ms: 3.5, title: 3.2, nameY: 10.4, nameS: 2.6, nameDots: 72, top: 12, cp: 4.2, rp: 4.0, rr: 1.65, small: 2.3, compact: true }
  };
  const HINT = ['Tô kín ô tròn bằng bút chì', 'hoặc bút bi đen.', 'Ô vuông: viết số.', 'Không viết vào 4 ô vuông đen.'];
  const HDS = ['Đúng/Sai: mỗi ý a), b), c), d)', 'tô một ô Đ (đúng) hoặc S (sai).'];
  const H3 = ['Trả lời ngắn: tô từ cột trái sang,', 'mỗi cột một ký tự. Dấu "−" ở', 'cột 1, dấu phẩy ở cột 2 hoặc 3.', 'Ví dụ −1,5 → − | 1 | , | 5'];
  function build(id) {
    const per = +id.split('_')[1], L = FMT[per];
    const t = makeBuilder(210, L.H, L.compact); t.per = per; t.id = id;
    frame(t, L);
    const X0 = L.inset + 5, X1 = 210 - L.inset - 5, Y0 = L.top, Y1 = L.H - L.inset + 0.5;  // vùng nội dung
    const iw = infoV(t, X0, Y0, L), ib = t.infoBox;
    const rx = X0 + iw + 3, rw = X1 - rx;   // cột bên phải khối thông tin
    const below = ib.y + ib.h + 3;          // ngay dưới khối thông tin
    if (per === 2) {
      if (id === 'tn20_2') { part1(t, rx, Y0, rw, 62, 20, 10, 'Trắc nghiệm nhiều lựa chọn (20 câu)'); hint(t, rx + 2, Y0 + 70, HINT); }
      if (id === 'tn40_2') { part1(t, rx, Y0, rw, 2 * (4.5 + 4.2 + 4 * 6.5) + 4.5, 40, 20, 'Trắc nghiệm nhiều lựa chọn (40 câu)'); hint(t, X0 + 1, below + 3, HINT); }
      if (id === 'tnds_2') { part1(t, rx, Y0, rw, 27, 24, 24, 'PHẦN I. Trắc nghiệm nhiều lựa chọn'); hint(t, rx + 2, Y0 + 33, HINT.concat(HDS)); part2(t, X0, below, X1 - X0, 42, 8); }
      if (id === 'tnl_2') { part1(t, rx, Y0, rw, 27, 24, 24, 'PHẦN I. Trắc nghiệm nhiều lựa chọn'); hint(t, rx + 2, Y0 + 33, HINT.slice(0, 2).concat(H3.slice(0, 3))); part3(t, X0, below, X1 - X0, Y1 - below, 8, 'PHẦN II. Trả lời ngắn'); }
      if (id === 'p3_2') { part1(t, rx, Y0, rw, 27, 20, 20, 'PHẦN I. Trắc nghiệm nhiều lựa chọn'); part2(t, rx, Y0 + 29, rw, below - 2 - (Y0 + 29), 4);
        part3(t, X0, below, 128, Y1 - below, 6); hint(t, X0 + 131, below + 6, H3); }
    } else if (per === 3) {
      if (id === 'tn40_3') { part1(t, rx, Y0, rw, Y1 - Y0, 40, 20, 'Trắc nghiệm nhiều lựa chọn (40 câu)'); hint(t, X0 + 1, below + 2, HINT); }
      if (id === 'tnds_3') { part1(t, rx, Y0, rw, 25, 24, 24, 'PHẦN I. Nhiều lựa chọn'); part2(t, rx, Y0 + 27, rw, 32, 8); hint(t, X0 + 1, below + 2, HDS); }
      if (id === 'tnl_3') { part1(t, rx, Y0, rw, 25, 24, 24, 'PHẦN I. Nhiều lựa chọn'); part3(t, rx, Y0 + 27, rw, Y1 - Y0 - 27, 6, 'PHẦN II. Trả lời ngắn'); hint(t, X0 + 1, below + 2, H3.slice(0, 3)); }
      if (id === 'p3_3') { // 3 phần: TLN cạnh khối thông tin, Đ/S lưới 2×2 bên phải, Phần I dải ngang dưới cùng
        const w3 = 112, x2 = rx + w3 + 2;
        part3(t, rx, Y0, w3, ib.h, 6); part2(t, x2, Y0, X1 - x2, ib.h, 4, 2);
        part1(t, X0, below - 1, X1 - X0, Y1 - below + 1, 20, 20, 'PHẦN I. Nhiều lựa chọn'); }
    } else { // 4 phiếu / A4
      if (id === 'tn20_4') { part1(t, rx, Y0, rw, 30, 20, 20, 'Trắc nghiệm nhiều lựa chọn (20 câu)'); hint(t, rx + 2, Y0 + 35, HINT); }
      if (id === 'tn40_4') { part1(t, rx, Y0, rw, Y1 - Y0, 40, 20, 'Trắc nghiệm nhiều lựa chọn (40 câu)'); }
    }
    t.id = id;
    delete t.text; delete t.box; delete t.bub;
    return t;
  }

  // Phiếu cũ 20 câu (đã in) – toạ độ px của ảnh gốc 2067 × 850
  function legacy20() {
    const R = 21, cp = (1947 - 120 - 70) / 20;
    const b = (x, y, l) => ({ x, y, r: R, l });
    return {
      id: 'tn20_cu', unit: 'px', W: 2067, H: 850, legacy: true,
      corner: { size: 80, pts: [[40, 40], [2027, 40], [2027, 810], [40, 810]] },
      title: [760, 18, 1307, 64], blankTitle: [760, 786, 1307, 832],
      stt: [0, 1].map(k => Array.from({ length: 10 }, (_, c) => b(430 + 62 * c, 250 + 70 * k, String(c)))),
      ma: [0, 1, 2, 3].map(i => Object.assign(b(1145 + 116 * i, 260, ''), { code: i })), lop: [],
      p1: Array.from({ length: 20 }, (_, i) => 'ABCD'.split('').map((L, j) => b(190 + cp * (i + 0.5), 484 + 78 * j, L))), p2: [], p3: [],
      fixedCodes: [101, 102, 103, 104]
    };
  }


  // Mẫu 6: phiếu trả lời trắc nghiệm của Bộ (thi TN THPT từ 2025) – in nguyên mẫu, 1 phiếu/A4.
  // Toạ độ (mm) đo trên file mẫu DuThaoPhieuTracNghiepTHPT2025_in_Mau.pdf (ảnh 4909×7009, 23,94 px/mm).
  // Không có ô vuông góc: app tìm phiếu bằng các vạch đen (3,72 × 1,36 mm) ở 4 góc, cột vạch mép phải và hàng vạch mép dưới.
  function bo25() {
    const r = 1.45, B = (x, y, l) => ({ x, y, r, l });
    const RX = 199.55, BY = 284.63, DW = 3.72, DH = 1.36;
    const rightY = [32.83, 38.59, 44.36, 50.12, 55.89, 61.65, 67.41, 73.18, 78.94, 84.71, 101.83, 107.72, 112.48, 117.54, 122.55, 127.39, 132.45, 137.33, 142.43, 147.23, 152.16,
      173.34, 178.39, 183.45, 188.33, 193.01, 219.87, 224.92, 229.98, 234.99, 239.92, 245.01, 249.61, 254.62, 259.67, 264.48, 269.36, 274.46].map(y => [RX, y + 0.68]);
    const botX = [19.51, 27.73, 35.96, 44.11, 65.91, 74.14, 82.41, 90.55, 112.36, 120.58, 128.81, 137.17, 158.76, 166.99, 175.26, 183.36].map(x => [x + 1.86, BY]);
    const TL = [5.70, 9.94], TR = [RX, 9.94], BR = [RX, BY], BL = [5.70, BY];
    const dg = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rowY = [33.51, 39.27, 45.03, 50.80, 56.56, 62.33, 68.08, 73.85, 79.61, 85.37];
    const col = x => dg.map(d => B(x, rowY[d], String(d)));
    const p1X = [[22.07, 30.30, 38.53, 46.68], [68.44, 76.67, 84.89, 93.04], [114.80, 123.03, 131.26, 139.40], [161.16, 169.39, 177.66, 185.78]];
    const p1Y = [107.59, 112.52, 117.45, 122.38, 127.31, 132.26, 137.19, 142.14, 147.07, 151.99];
    const p1 = []; p1X.forEach(xs => p1Y.forEach(y => p1.push(xs.map((x, j) => B(x, y, 'ABCD'[j])))));
    const p2X = [[22.12, 29.97], [38.41, 46.76], [68.10, 75.96], [84.35, 92.70], [114.47, 122.32], [130.76, 139.07], [160.83, 168.68], [177.12, 185.47]];
    const p2Y = [176.97, 181.92, 186.87, 191.80];
    const p2 = p2X.map(([xd, xs]) => p2Y.map(y => [B(xd, y, 'Đ'), B(xs, y, 'S')]));
    const p3X = [20.99, 50.60, 80.17, 109.79, 139.40, 168.97], p3dx = [0, 4.93, 9.86, 14.78];
    const p3Y = [229.85, 234.78, 239.71, 244.64, 249.59, 254.51, 259.46, 264.39, 269.32, 274.25];
    const p3 = p3X.map(x0 => p3dx.map((dx, j) => { const x = x0 + dx, c = [];
      if (j === 0) c.push(B(x, 219.87, '−')); if (j === 1 || j === 2) c.push(B(x, 224.82, ','));
      p3Y.forEach((y, d) => c.push(B(x, y, String(d)))); return c; }));
    return { id: 'bo25', unit: 'mm', W: 205.04, H: 292.76, per: 1, official: true, dash: { w: DW, h: DH },
      corner: { size: DW, pts: [TL, TR, BR, BL] }, timing: [TL, TR, BR, BL].concat(rightY, botX),
      sbd: [151.18, 155.15, 159.16, 163.13, 167.14, 171.10].map(col), stt: [], ma: [182.34, 186.31, 190.34].map(col), lop: [], p1, p2, p3 };
  }

  // 5 mẫu chính thức (thầy An chọn 01/12/2026) + phiếu cũ
  const LIST = [
    ['tn20_4', 'Mẫu 1 – 20 câu trắc nghiệm (4 phiếu/A4)'],
    ['tn40_3', 'Mẫu 2 – 40 câu trắc nghiệm (3 phiếu/A4)'],
    ['p3_2', 'Mẫu 3 – 3 phần chuẩn 2025: 20 TN + 4 Đ/S + 6 TLN (2 phiếu/A4)'],
    ['tnds_3', 'Mẫu 4 – Trắc nghiệm (tối đa 24) + Đúng/Sai (tối đa 8) (3 phiếu/A4)'],
    ['tnl_2', 'Mẫu 5 – Trắc nghiệm (tối đa 24) + Trả lời ngắn (tối đa 8) (2 phiếu/A4)'],
    ['bo25', 'Mẫu 6 – Phiếu chuẩn của Bộ (thi TN THPT 2025): 40 TN + 8 Đ/S + 6 TLN, SBD 6 số (1 phiếu/A4)'],
    ['tn20_cu', 'Phiếu 20 câu cũ (mẫu trong đề kiểm tra B10–B13)']
  ];
  // Các khổ khác vẫn dựng được bằng TPL.get(id) nhưng không hiện trong danh sách:
  const HIDDEN = ['tn20_2', 'tn40_4', 'tn40_2', 'p3_3', 'tnds_2', 'tnl_3'];
  const cache = {};
  function get(id) { return cache[id] || (cache[id] = id === 'tn20_cu' ? legacy20() : id === 'bo25' ? bo25() : build(id)); }

  // ---------------- VẼ SVG ĐỂ IN ----------------
  // opt.fill = { ma: '101', lop: '02' }: in sẵn mã đề / mã lớp (ô tô đen + số trong ô vuông)
  // opt.lopName: in tên lớp cạnh dòng họ tên; opt.footer: dòng chữ nhỏ cuối phiếu
  function svgBody(t, opt) {
    opt = opt || {};
    const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const o = [];
    o.push(`<rect x="0" y="0" width="${t.W}" height="${t.H}" fill="#fff"/>`);
    const sq = (p, s) => o.push(`<rect x="${r2(p[0] - s / 2)}" y="${r2(p[1] - s / 2)}" width="${s}" height="${s}" fill="#000"/>`);
    t.corner.pts.forEach(p => sq(p, t.corner.size)); t.marks.pts.forEach(p => sq(p, t.marks.size));
    t.boxes.forEach(b => o.push(b.w === 0 || b.h === 0 ? `<line x1="${b.x}" y1="${b.y}" x2="${r2(b.x + b.w)}" y2="${r2(b.y + b.h)}" stroke="#000" stroke-width="0.2"/>` : `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#000" stroke-width="0.3" rx="0.8"/>`));
    t.writes.forEach(b => o.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#000" stroke-width="0.25"/>`));
    t.texts.forEach(x => o.push(`<text x="${x.x}" y="${x.y}" font-size="${x.s}" ${x.b ? 'font-weight="bold"' : ''} ${x.a ? `text-anchor="${x.a}"` : ''}>${e(x.t)}</text>`));
    const filled = new Set();
    const pre = (cols, str) => { if (!str) return; String(str).padStart(cols.length, '0').slice(-cols.length).split('').forEach((ch, i) => {
      const b = cols[i][+ch]; filled.add(b);
      const wb = t.writes.find(w => Math.abs(w.x + w.w / 2 - b.x) < 0.8);
      if (wb) o.push(`<text x="${r2(wb.x + wb.w / 2)}" y="${r2(wb.y + wb.h * 0.78)}" font-size="${r2(wb.h * 0.85)}" font-weight="bold" text-anchor="middle">${ch}</text>`);
    }); };
    if (opt.fill) { pre(t.ma, opt.fill.ma); pre(t.lop, opt.fill.lop); }
    const bub = b => o.push(filled.has(b) ? `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="#000"/>` :
      `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="none" stroke="#000" stroke-width="0.25"/>` + (b.l ? `<text x="${b.x}" y="${r2(b.y + b.r * 0.42)}" font-size="${r2(b.r * 1.15)}" text-anchor="middle" fill="#333">${e(b.l)}</text>` : ''));
    [...t.stt, ...t.ma, ...t.lop, ...t.p1].forEach(g => g.forEach(bub));
    t.p2.forEach(q => q.forEach(it => it.forEach(bub))); t.p3.forEach(q => q.forEach(col => col.forEach(bub)));
    if (opt.footer) o.push(`<text x="${t.W / 2}" y="${r2(t.H - 1.2)}" font-size="2" text-anchor="middle" fill="#555">${e(opt.footer)}</text>`);
    return o.join('');
  }
  function svg(t, opt) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t.W} ${t.H}" width="${t.W}mm" height="${t.H}mm" font-family="Times New Roman, Liberation Serif, serif">` + svgBody(t, opt) + '</svg>';
  }
  // Cả tờ A4 dọc: t.per phiếu, giữa các phiếu có đường cắt nét đứt. optList: mảng opt cho từng phiếu (hoặc một opt dùng chung).
  function page(t, optList) {
    const per = t.per || 1, o = [];
    o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" font-family="Times New Roman, Liberation Serif, serif"><rect width="210" height="297" fill="#fff"/>`);
    for (let k = 0; k < per; k++) {
      const op = Array.isArray(optList) ? optList[k] : optList;
      o.push(`<g transform="translate(0 ${r2(t.H * k)})">${svgBody(t, op)}</g>`);
      if (k) o.push(`<line x1="0" y1="${r2(t.H * k)}" x2="210" y2="${r2(t.H * k)}" stroke="#777" stroke-width="0.25" stroke-dasharray="2 1.5"/><text x="3" y="${r2(t.H * k - 0.8)}" font-size="2.2" fill="#777">✂</text>`);
    }
    o.push('</svg>');
    return o.join('');
  }

  root.TPL = { LIST, HIDDEN, get, svg, page, FMT };
})(typeof window !== 'undefined' ? window : globalThis);
