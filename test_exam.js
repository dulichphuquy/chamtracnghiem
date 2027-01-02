// Kiểm thử mã lớp (5 mẫu) và kì thi chung (Mẫu 6):
// node test_exam.js <index.html tuyệt đối> <thư mục ảnh Mẫu 6 từ gen_bo25.py> <thư mục ảnh tn20_4 từ gen_test2.py>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const [, , html, boDir, tnDir] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 420, height: 900 }, acceptDownloads: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  // ---- Kì thi chung, Mẫu 6 ----
  const files = fs.readdirSync(boDir).filter(f => f.endsWith('.jpg')).sort(), tr = files.map(f => JSON.parse(fs.readFileSync(path.join(boDir, f.replace('.jpg', '.json')))));
  await p.evaluate(() => window.__app.openEditor(null, true));
  await p.fill('#stTen', 'CK1'); await p.press('#stTen', 'Tab'); await p.selectOption('#stTpl', 'bo25');
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', '101: ' + 'ABCD'.repeat(10)); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.evaluate(() => { document.querySelector('#addBox').open = true; });
  // danh sách theo phòng thi: STT đánh lại từng phòng (trùng) – ảnh 0..4 có trong danh sách (ảnh 1: SBD 8 số), ảnh 5 không có
  const rows = [['STT', 'SBD', 'Họ và tên', 'Lớp', 'Phòng']];
  tr.slice(0, 5).forEach((t, i) => rows.push([i % 3 + 1, i === 1 ? '01' + t.sbd : t.sbd, 'Học sinh ' + i, i < 3 ? '10a1' : '10A2', i % 2 ? '02' : '01']));
  for (let k = 0; k < 6; k++) rows.push([k + 4, '99' + String(1000 + k), 'Khác ' + k, k % 2 ? '10A1' : '10A3', '03']);
  await p.fill('#newCls', 'Khối 10 – CK1'); await p.fill('#newList', rows.map(r => r.join('\t')).join('\n'));
  const prev = await p.textContent('#addPrev'); ok(/11 thí sinh · 3 lớp · 3 phòng/.test(prev), 'nhận danh sách kì thi: ' + prev.trim().slice(0, 80));
  await p.click('#btnAddCls');
  const st = await p.evaluate(() => window.__app.S().classes['Khối 10 – CK1']);
  ok(st.length === 11 && new Set(st.map(x => x.stt)).size === 11 && st[0].sbd && st[0].lop === '10A1', 'lưu: 11 HS, STT liên tục, có SBD/lớp/phòng');
  await p.click('nav button[data-tab="tCham"]'); ok(await p.isVisible('#phongBox'), 'tab Chấm có chọn túi phòng');
  await p.selectOption('#chPhong', '01');
  await p.setInputFiles('#fileIn', files.map(f => path.join(boDir, f)));
  await p.waitForFunction(n => window.__app.R().length >= n, files.length, { timeout: 120000 });
  const out = await p.evaluate(() => window.__app.R().map(r => { const s = window.__app.score(r); return { src: r.src, stt: s.e.stt, sbd: r.read.sbd, f: window.__app.flags(r).map(x => x[0] + ':' + x[1]) }; }));
  const nm = await p.evaluate(() => window.__app.S().classes['Khối 10 – CK1']);
  out.forEach((o, i) => { const t = tr[i], s = nm.find(x => x.stt === o.stt);
    if (i < 5) ok(s && s.ten === 'Học sinh ' + i, `ảnh ${i} SBD ${t.sbd} → ${s ? s.ten + ' · ' + s.lop + ' · P' + s.phong : 'không thấy'}`);
    else ok(o.stt == null && o.f.some(x => /không có trong danh sách/.test(x)), `ảnh ${i}: SBD lạ được báo – ${o.f[0]}`);
    if (i < 5) ok(o.f.some(x => x.startsWith('phong:')) === (i % 2 === 1), `ảnh ${i} phòng ${i % 2 ? '02 (lẫn túi phòng 01)' : '01'}: ${o.f.filter(x => x.startsWith('phong')).join('') || 'không báo'}`);
  });
  await p.click('nav button[data-tab="tKq"]');
  const opts = await p.$$eval('#rsSub option', o => o.map(x => x.value));
  ok(opts.join(',') === ',L:10A1,L:10A2,L:10A3,P:01,P:02,P:03', 'lọc kết quả: ' + opts.join(','));
  await p.selectOption('#rsSub', 'L:10A1'); const n1 = await p.$$eval('#rsTable tr[data-id]', x => x.length); const sum = await p.textContent('#rsSum');
  ok(n1 === 3 && /3\/6/.test(sum.replace(/\s/g, '')), 'lọc lớp 10A1: ' + n1 + ' bài · ' + sum.slice(0, 40));
  await p.selectOption('#rsSub', '');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsxDot')]); const xf = '/tmp/claude-0/exam_test.xlsx'; await dl.saveAs(xf); require('./test_goi')(xf);
  const wb = execSync(`unzip -p ${xf} xl/workbook.xml`).toString(); const names = [...wb.matchAll(/name="([^"]+)"/g)].map(m => m[1]);
  ok(['Tong hop', 'Lop 10A1', 'Lop 10A2', 'Lop 10A3', 'Dap an'].every(n => names.includes(n)), 'Excel: ' + names.join(', '));
  // mở 1 bài: tên có SBD, lớp, phòng
  await p.evaluate(() => [...document.querySelectorAll('#rsTable tr[data-id]')].find(t => t.cells[0].textContent.trim() !== '?').click()); await p.waitForTimeout(300); ok(/SBD .* lớp .* phòng/.test(await p.textContent('#rvName')), 'màn hình bài: ' + (await p.textContent('#rvName')));
  await p.click('#rvSave');
  // ---- Mã lớp, 5 mẫu trên lớp ----
  await p.evaluate(() => window.__app.openEditor(null, true)); await p.fill('#stTen', 'KT 15p');
  const tf = fs.readdirSync(tnDir).filter(f => f.endsWith('.jpg')).sort().slice(0, 3), tt = tf.map(f => JSON.parse(fs.readFileSync(path.join(tnDir, f.replace('.jpg', '.json')))));
  await p.selectOption('#stTpl', 'tn20_4'); await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', [...new Set(tt.map(t => t.ma))].map(m => m + ': ' + 'ABCD'.repeat(5)).join('\n')); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.evaluate(() => { document.querySelector('#addBox').open = true; });
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await p.fill('#newCls', '10A2'); await p.fill('#newList', Array.from({ length: 40 }, (_, i) => (i + 1) + '\tHS ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await p.fill('#newCls', '10A5'); await p.fill('#newList', Array.from({ length: 40 }, (_, i) => (i + 1) + '\tEm ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  ok(await p.isVisible('#stMaLop'), 'có ô mã lớp');
  await p.fill('#stMaLop', '7'); await p.press('#stMaLop', 'Tab'); // 10A5 = 07
  await p.click('#lopTbl [data-lv="10A2"]'); await p.fill('#stMaLop', '02'); await p.press('#stMaLop', 'Tab');
  const L = tt[0].lop; await p.evaluate(l => { const S = window.__app.S(); S.maLopBy[S.nam]['10A5'] = l; }, L); // ảnh 0 tô mã lớp L → thuộc 10A5
  await p.click('nav button[data-tab="tCham"]'); await p.selectOption('#chCls', '10A2');
  const before = await p.evaluate(() => window.__app.R().length);
  await p.setInputFiles('#fileIn', path.join(tnDir, tf[0]));
  await p.waitForFunction(n => window.__app.R().length > n, before, { timeout: 60000 });
  const r0 = await p.evaluate(() => { const r = window.__app.R().slice(-1)[0]; return { id: r.id, lop: r.read.lop, f: window.__app.flags(r).map(x => x[0] + ':' + x[1]) }; });
  ok(r0.f.some(x => x.startsWith('lop:') && x.includes('10A5')), `bài tô mã lớp ${L} chấm ở 10A2 → báo: ${r0.f.find(x => x.startsWith('lop')) || 'không báo'}`);
  await p.click('nav button[data-tab="tKq"]'); await p.selectOption('#rsCls', '10A2'); await p.click(`#rsTable tr[data-id="${r0.id}"]`); await p.waitForTimeout(300);
  ok(await p.isVisible('#rvFlags [data-act=moveCls]'), 'có nút Chuyển sang 10A5');
  await p.click('#rvFlags [data-act=moveCls]'); await p.waitForTimeout(200);
  const moved = await p.evaluate(id => { const r = window.__app.R().find(x => x.id === id); return { cls: r.cls, f: window.__app.flags(r).map(x => x[0]) }; }, r0.id);
  ok(moved.cls === '10A5' && !moved.f.includes('lop'), 'đã chuyển bài sang 10A5, hết báo lớp');
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close();
})();
