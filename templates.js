/* Mẫu phiếu – một nguồn toạ độ dùng chung cho IN phiếu và ĐỌC phiếu (đơn vị mm, trừ phiếu cũ đơn vị px). */
(function (root) {
  'use strict';
  const r2 = v => Math.round(v * 100) / 100;

  function makeBuilder(W, H, compact) {
    const t = { W, H, unit: 'mm', boxes: [], texts: [], writes: [], stt: [[], []], ma: [], lop: [], p1: [], p2: [], p3: [], compact };
    t.text = (x, y, s, str, o) => t.texts.push(Object.assign({ x: r2(x), y: r2(y), s, t: str }, o || {}));
    t.box = (x, y, w, h) => t.boxes.push({ x: r2(x), y: r2(y), w: r2(w), h: r2(h) });
    t.bub = (x, y, r, lab) => ({ x: r2(x), y: r2(y), r: r2(r), l: lab });
    return t;
  }

  // ---- khung chung: 4 ô góc, 2 ô đánh dấu chiều, tiêu đề, họ tên ----
  function frame(t, inset, cs, ms) {
    const { W, H } = t;
    t.corner = { size: cs, pts: [[inset, inset], [W - inset, inset], [W - inset, H - inset], [inset, H - inset]] };
    t.marks = { size: ms, pts: [[inset + cs * 0.5 + ms * 1.4, inset], [W - inset - cs * 0.5 - ms * 1.4, inset]] };
    const ts = t.compact ? 3.3 : 4.2;
    t.text(W / 2, inset + ts * 0.36, ts, 'PHIẾU TRẢ LỜI TRẮC NGHIỆM', { b: 1, a: 'middle' });
    const y = t.compact ? 13 : 17;
    t.text(inset + 6, y, t.compact ? 2.7 : 3.2, 'Họ và tên: ' + '.'.repeat(t.compact ? 78 : 80) + '   Lớp: ' + '.'.repeat(18));
  }

  // ---- STT + mã đề + lớp ----
  function info(t, x, y, w, h) {
    const c = t.compact;
    const rr = c ? 1.7 : 1.9, px = c ? 4.9 : 5.0;
    t.box(x, y, w, h);
    t.text(x + 1.5, y + (c ? 3.2 : 3.8), c ? 2.4 : 2.8, 'SỐ THỨ TỰ (trong danh sách lớp)', { b: 1 });
    const bx = x + (c ? 20 : 25);
    const rows = c ? [y + 8, y + 13.2] : [y + 9.5, y + 16];
    ['Chục', 'Đơn vị'].forEach((lab, k) => {
      t.text(x + 1.5, rows[k] + 0.9, c ? 2.3 : 2.7, lab);
      t.writes.push({ x: r2(bx - (c ? 7 : 8.5)), y: r2(rows[k] - 2.3), w: c ? 4 : 4.6, h: 4.6 });
      for (let d = 0; d < 10; d++) t.stt[k].push(t.bub(bx + px * d, rows[k], rr, String(d)));
    });
    // mã đề + lớp ở dòng dưới (gọn) hoặc bên phải (thường)
    let my, mx;
    if (c) { my = y + 20.5; mx = x + 15; t.text(x + 1.5, my + 0.9, 2.4, 'Mã đề', { b: 1 }); }
    else { mx = x + 84; my = y + 10; t.text(mx - 4, y + 3.8, 2.8, 'MÃ ĐỀ', { b: 1 }); }
    const mp = c ? 8.6 : 10;
    for (let i = 0; i < 4; i++) { const b = t.bub(mx + mp * i, my, c ? 1.8 : 2.1, ''); b.code = i; t.ma.push(b); }
    let lx = c ? mx + mp * 4 + 7 : mx + mp * 4 + 6, ly = my;
    t.text(lx - (c ? 1 : 2), c ? my - 3.2 : y + 3.8, c ? 2.4 : 2.8, c ? 'Lớp' : 'LỚP', { b: 1 });
    for (let i = 0; i < 2; i++) { const b = t.bub(lx + mp * i, ly, c ? 1.8 : 2.1, ''); b.cls = i; t.lop.push(b); }
    t.maLabelY = my + (c ? 4.2 : 5.6); t.lopLabelY = t.maLabelY;
    if (!c) {
      const hx = lx + mp * 2 + 2;
      ['Tô kín ô tròn bằng', 'bút chì/bút đen.', 'Ô vuông: viết số.', 'Không viết vào', 'các ô vuông đen.'].forEach((s, i) => t.text(hx, y + 4 + i * 4.2, 2.5, s));
    }
  }

  // ---- Phần I: n câu A–D, xếp ngang thành các dải perRow câu ----
  function part1(t, x, y, w, h, n, perRow, title) {
    t.box(x, y, w, h);
    t.text(x + 1.5, y + 3.3, t.compact ? 2.4 : 2.8, title, { b: 1 });
    const bands = Math.ceil(n / perRow), bh = (h - 4.5) / bands, lab = t.compact ? 5 : 7;
    const pitch = (w - lab - 1) / perRow;
    for (let b = 0; b < bands; b++) {
      const y0 = y + 4.5 + bh * b, rowP = (bh - 4.2) / 4;
      const rr = Math.min(1.9, pitch * 0.36, rowP * 0.42);
      if (b) t.boxes.push({ x: x, y: r2(y0), w: r2(w), h: 0 });
      'ABCD'.split('').forEach((L, j) => t.text(x + lab / 2 + 0.5, y0 + 4.2 + rowP * (j + 0.5) + 0.8, 2.6, L, { b: 1, a: 'middle' }));
      for (let i = 0; i < perRow && b * perRow + i < n; i++) {
        const q = b * perRow + i, cx = x + lab + pitch * (i + 0.5);
        t.text(cx, y0 + 3.2, t.compact ? 2.3 : 2.7, String(q + 1), { b: 1, a: 'middle' });
        t.p1.push('ABCD'.split('').map((L, j) => t.bub(cx, y0 + 4.2 + rowP * (j + 0.5), rr, L)));
        if (i % 5 === 0 && i) t.boxes.push({ x: r2(x + lab + pitch * i), y: r2(y0 + 1), w: 0, h: r2(bh - 2) });
      }
    }
  }

  // ---- Phần II: n câu, mỗi câu 4 ý a–d × (Đ, S) ----
  function part2(t, x, y, w, h, n) {
    t.box(x, y, w, h);
    t.text(x + 1.5, y + 3.3, t.compact ? 2.4 : 2.8, 'PHẦN II. Đúng/Sai', { b: 1 });
    const cw = w / n, rowP = t.compact ? 4.9 : 5.5, top = y + (t.compact ? 14 : 14);
    for (let k = 0; k < n; k++) {
      const x0 = x + cw * k;
      t.text(x0 + cw / 2, y + (t.compact ? 6.6 : 7.3), t.compact ? 2.4 : 2.7, 'Câu ' + (k + 1), { b: 1, a: 'middle' });
      const xd = x0 + cw * 0.55, xs = x0 + cw * 0.83;
      t.text(xd, top - 3.1, 2.4, 'Đ', { b: 1, a: 'middle' }); t.text(xs, top - 3.1, 2.4, 'S', { b: 1, a: 'middle' });
      const items = [];
      'abcd'.split('').forEach((L, j) => {
        const yy = top + rowP * j;
        t.text(x0 + cw * 0.22, yy + 0.9, 2.6, L + ')', { a: 'middle' });
        items.push([t.bub(xd, yy, t.compact ? 1.75 : 1.9, 'Đ'), t.bub(xs, yy, t.compact ? 1.75 : 1.9, 'S')]);
      });
      t.p2.push(items);
      if (k) t.boxes.push({ x: r2(x0), y: r2(y + 5), w: 0, h: r2(h - 6) });
    }
  }

  // ---- Phần III: n câu trả lời ngắn, mỗi câu 4 cột: (−), (,), 0–9 ----
  function part3(t, x, y, w, h, n, title) {
    t.box(x, y, w, h);
    t.text(x + 1.5, y + 3.3, t.compact ? 2.4 : 2.8, title || 'PHẦN III. Trả lời ngắn', { b: 1 });
    const cw = w / n, colP = Math.min(4.6, (cw - 3) / 4);
    const top = y + (t.compact ? 9.5 : 11), rowP = (y + h - 1.6 - top) / 11.5;
    const rr = r2(Math.min(1.7, rowP * 0.44, colP * 0.4));
    for (let k = 0; k < n; k++) {
      const x0 = x + cw * k + (cw - colP * 4) / 2 + colP / 2;
      t.text(x + cw * k + cw / 2, y + (t.compact ? 6.6 : 7.5), t.compact ? 2.3 : 2.6, 'Câu ' + (k + 1), { b: 1, a: 'middle' });
      const cols = [];
      for (let j = 0; j < 4; j++) {
        const cx = x0 + colP * j, col = [];
        if (j === 0) col.push(t.bub(cx, top, rr, '−'));
        if (j === 1 || j === 2) col.push(t.bub(cx, top + rowP, rr, ','));
        for (let d = 0; d < 10; d++) col.push(t.bub(cx, top + rowP * (2 + d) - rowP * 0.5 + rowP * 0.5, rr, String(d)));
        cols.push(col);
      }
      t.p3.push(cols);
      if (k) t.boxes.push({ x: r2(x + cw * k), y: r2(y + 4.5), w: 0, h: r2(h - 5.5) });
    }
  }

  function hint(t, x, y, lines) { lines.forEach((s, i) => t.text(x, y + i * (t.compact ? 3.3 : 4), t.compact ? 2.3 : 2.6, s)); }

  // ---------------- CÁC MẪU ----------------
  const H3 = ['Phần III: tô từ cột trái sang,', 'mỗi cột một ký tự. Dấu "−" ở', 'cột 1, dấu phẩy ở cột 2 hoặc 3.', 'Ví dụ −1,5 → − | 1 | , | 5'];
  function build(id) {
    let t;
    if (id.endsWith('_2')) { // 2 phiếu / A4: 210 × 148,5
      t = makeBuilder(210, 148.5, false); frame(t, 9, 6, 3.5);
      info(t, 14, 21, 182, 27);
      if (id === 'p3_2') { part1(t, 14, 51, 182, 29, 20, 20, 'PHẦN I. Trắc nghiệm nhiều lựa chọn'); part2(t, 14, 83, 64, 38, 4); part3(t, 81, 83, 115, 54, 6); hint(t, 15, 125, H3); }
      if (id === 'tn40_2') { part1(t, 14, 51, 182, 86, 40, 20, 'Trắc nghiệm nhiều lựa chọn (40 câu)'); }
      if (id === 'tnds_2') { part1(t, 14, 51, 182, 29, 24, 24, 'PHẦN I. Trắc nghiệm nhiều lựa chọn'); part2(t, 14, 83, 182, 38, 8); hint(t, 15, 127, ['Phần II: mỗi ý a), b), c), d) tô một ô Đ (đúng) hoặc S (sai).']); }
      if (id === 'tnl_2') { part1(t, 14, 51, 182, 29, 24, 24, 'PHẦN I. Trắc nghiệm nhiều lựa chọn'); part3(t, 14, 83, 182, 54, 8, 'PHẦN II. Trả lời ngắn (tô như mẫu: dấu − ở cột 1, dấu phẩy ở cột 2 hoặc 3)'); }
    } else { // 3 phiếu / A4: 210 × 99
      t = makeBuilder(210, 99, true); frame(t, 7, 5, 3);
      info(t, 12, 15.5, 70, 25.5);
      if (id === 'p3_3') { part1(t, 85, 15.5, 113, 25.5, 20, 20, 'PHẦN I. Nhiều lựa chọn'); part2(t, 12, 43, 70, 33, 4); part3(t, 85, 43, 113, 47.5, 6); hint(t, 13, 80, H3.slice(0, 3)); }
      if (id === 'tn40_3') { part1(t, 85, 15.5, 113, 74.5, 40, 20, 'Trắc nghiệm nhiều lựa chọn (40 câu)'); hint(t, 13, 46, ['Tô kín ô tròn bằng bút chì', 'hoặc bút bi đen.', 'Ô vuông: viết số.', 'Không viết vào 4 ô vuông đen.']); }
      if (id === 'tnds_3') { part1(t, 85, 15.5, 113, 25.5, 24, 24, 'PHẦN I. Nhiều lựa chọn'); part2(t, 12, 43, 186, 33, 8); hint(t, 13, 81, ['Phần II: mỗi ý a), b), c), d) tô một ô Đ (đúng) hoặc S (sai).']); }
      if (id === 'tnl_3') { part1(t, 85, 15.5, 113, 25.5, 24, 24, 'PHẦN I. Nhiều lựa chọn'); part3(t, 12, 43, 186, 47.5, 8, 'PHẦN II. Trả lời ngắn (dấu − ở cột 1, dấu phẩy ở cột 2 hoặc 3)'); }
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

  const LIST = [
    ['p3_2', '3 phần (20 TN + 4 Đ/S + 6 TLN) – 2 phiếu/A4'],
    ['p3_3', '3 phần (20 TN + 4 Đ/S + 6 TLN) – 3 phiếu/A4'],
    ['tn40_2', '40 câu trắc nghiệm – 2 phiếu/A4'],
    ['tn40_3', '40 câu trắc nghiệm – 3 phiếu/A4'],
    ['tnds_2', 'Trắc nghiệm (tối đa 24) + đúng/sai (tối đa 8) – 2 phiếu/A4'],
    ['tnds_3', 'Trắc nghiệm (tối đa 24) + đúng/sai (tối đa 8) – 3 phiếu/A4'],
    ['tnl_2', 'Trắc nghiệm (tối đa 24) + trả lời ngắn (tối đa 8) – 2 phiếu/A4'],
    ['tnl_3', 'Trắc nghiệm (tối đa 24) + trả lời ngắn (tối đa 8) – 3 phiếu/A4'],
    ['tn20_cu', 'Phiếu 20 câu (mẫu trong đề kiểm tra B10–B13)']
  ];
  const cache = {};
  function get(id) { return cache[id] || (cache[id] = id === 'tn20_cu' ? legacy20() : build(id)); }

  // ---------------- VẼ SVG ĐỂ IN ----------------
  function svg(t, opt) {
    opt = opt || {};
    const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const o = [];
    o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t.W} ${t.H}" width="${t.W}mm" height="${t.H}mm" font-family="Times New Roman, Liberation Serif, serif">`);
    o.push(`<rect x="0" y="0" width="${t.W}" height="${t.H}" fill="#fff"/>`);
    const sq = (p, s) => o.push(`<rect x="${r2(p[0] - s / 2)}" y="${r2(p[1] - s / 2)}" width="${s}" height="${s}" fill="#000"/>`);
    t.corner.pts.forEach(p => sq(p, t.corner.size)); t.marks.pts.forEach(p => sq(p, t.marks.size));
    t.boxes.forEach(b => o.push(b.w === 0 || b.h === 0 ? `<line x1="${b.x}" y1="${b.y}" x2="${r2(b.x + b.w)}" y2="${r2(b.y + b.h)}" stroke="#000" stroke-width="0.2"/>` : `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#000" stroke-width="0.3" rx="0.8"/>`));
    t.writes.forEach(b => o.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#000" stroke-width="0.25"/>`));
    t.texts.forEach(x => o.push(`<text x="${x.x}" y="${x.y}" font-size="${x.s}" ${x.b ? 'font-weight="bold"' : ''} ${x.a ? `text-anchor="${x.a}"` : ''}>${e(x.t)}</text>`));
    const bub = b => o.push(`<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="none" stroke="#000" stroke-width="0.25"/>` + (b.l ? `<text x="${b.x}" y="${r2(b.y + b.r * 0.42)}" font-size="${r2(b.r * 1.15)}" text-anchor="middle" fill="#333">${e(b.l)}</text>` : ''));
    [t.stt[0], t.stt[1], t.ma, t.lop, ...t.p1].forEach(g => g.forEach(bub));
    t.p2.forEach(q => q.forEach(it => it.forEach(bub))); t.p3.forEach(q => q.forEach(col => col.forEach(bub)));
    const codes = opt.codes || ['', '', '', ''], cls = opt.classes || ['', ''];
    t.ma.forEach((b, i) => o.push(`<text x="${b.x}" y="${t.maLabelY}" font-size="${t.compact ? 2.4 : 2.8}" font-weight="bold" text-anchor="middle">${e(codes[i] || '')}</text>`));
    t.lop.forEach((b, i) => o.push(`<text x="${b.x}" y="${t.lopLabelY}" font-size="${t.compact ? 2.4 : 2.8}" font-weight="bold" text-anchor="middle">${e(cls[i] || '')}</text>`));
    if (opt.footer) o.push(`<text x="${t.W / 2}" y="${t.H - 2}" font-size="2.2" text-anchor="middle" fill="#555">${e(opt.footer)}</text>`);
    o.push('</svg>');
    return o.join('');
  }

  root.TPL = { LIST, get, svg };
})(typeof window !== 'undefined' ? window : globalThis);
