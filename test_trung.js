// Kiểm thử khung bài trùng SBD: node test_trung.js <index.html> <đáp án 1.xlsx> <đáp án 2.xlsx> <danh sách kì thi.xlsx> <thư mục ảnh scan Mẫu 6 có 2 bài cùng SBD và 2 ảnh giống hệt> <thư mục lưu ảnh>
// đóng vai GV: chấm trọn 1 đợt, chụp màn hình từng bước
const { chromium } = require('playwright'); const fs = require('fs');
const [, , html, k1, k2, ds, dir, out] = process.argv;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort().map(f => dir + '/' + f);
let n = 0; const shot = async (p, name, full) => { n++; await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}_${name}.png`, fullPage: !!full }); };
const step = async (name, fn) => { try { await fn(); console.log('OK  ', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); } };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { console.log('  dialog:', d.message().slice(0, 120)); d.accept(); });
  const T = async sel => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
  await p.goto('file://' + html); await p.waitForTimeout(800);
  await shot(p, 'mo-app', true);
  await step('bỏ qua giới thiệu', async () => { await p.evaluate(() => document.querySelector('[data-inst=later]')?.click()); await shot(p, 'thiet-lap-dau', true); });
  await step('tạo đợt', async () => { await p.click('#btnNewDot'); await p.waitForTimeout(300); await shot(p, 'tao-dot', true); });
  await step('tên + mẫu', async () => { await p.fill('#stTen', 'KT giữa kì I – Vật lý 10'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(300); });
  await step('điểm TN 7', async () => { await p.click('#stPts [data-pt=tn]'); await p.keyboard.press('Control+A'); await p.keyboard.type('7'); await p.click('#stPts [data-pt=d3]'); await p.waitForTimeout(200); });
  await step('nhập đáp án 1', async () => { await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(700); await shot(p, 'hoi-nhap-dap-an', true); await p.click('#keyImport [data-imp=replace]'); await p.waitForTimeout(300); });
  await step('nhập đáp án 2', async () => { await p.setInputFiles('#keyFile', k2); await p.waitForTimeout(700); await p.click('#keyImport [data-imp=merge]'); await p.waitForTimeout(300); });
  console.log('  điểm:', (await T('#stPts')).slice(-160));
  await shot(p, 'dot-sau-nhap-dap-an', true);
  await step('lưu đợt', async () => { await p.click('#btnEdSave'); await p.waitForTimeout(500); await shot(p, 'sau-luu-dot', true); });
  await step('thêm lớp từ file', async () => {
    await p.evaluate(() => document.querySelector('#addBox').open = true); await p.fill('#newCls', 'Khối 10 – Lí Hóa Sinh'); await p.setInputFiles('#clsFile', ds); await p.waitForTimeout(900);
    if (await p.isVisible('#askModal.show')) { console.log('  hỏi:', (await T('#askModal')).slice(0, 300)); await shot(p, 'hoi-mon'); await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(400); }
    await p.click('#btnAddCls'); await p.waitForTimeout(600); await shot(p, 'sau-them-lop', true);
  });
  await step('sang chấm bài', async () => { await p.click('#btnStartCham'); await p.waitForTimeout(500); await shot(p, 'cham-bai', true); });
  await step('chấm ảnh', async () => {
    await p.setInputFiles('#fileIn', files); await p.waitForTimeout(1500); await shot(p, 'dang-cham');
    await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 180000 });
    console.log('  ', await T('#upMsg')); await p.locator('#upMsg').scrollIntoViewIfNeeded(); await shot(p, 'cham-xong'); await shot(p, 'cham-xong-ca-trang', true);
  });
  const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
  await p.evaluate(() => window.__app.startReview(window.__app.S().cur)); await p.waitForTimeout(800);
  for (let i = 0; i < 6 && !(await p.isVisible('#rvDup .dupR')); i++) { await p.click('#rvNav [data-nav="1"]'); await p.waitForTimeout(700); }
  ok(await p.isVisible('#rvDup .dupR'), 'mở bài trùng: có khung nhóm trùng');
  console.log('  ', (await T('#rvDup')).slice(0, 300));
  await p.locator('#rvDup').scrollIntoViewIfNeeded(); await shot(p, 'khung-trung');
  const rows = await p.$$eval('#rvDup .dupR', a => a.length); ok(rows >= 2, 'đủ các bài trùng: ' + rows);
  // bài scan_001 và scan_025 giống hệt → có nút Xoá bản thừa
  const hasDel = await p.$$eval('#rvDup [data-ddel]', a => a.length);
  console.log('  nút xoá bản thừa:', hasDel);
  if (hasDel) { await shot(p, 'khung-trung-giong-het'); const n0 = await p.evaluate(() => window.__app.R().length); await p.click('#rvDup [data-ddel]'); await p.waitForTimeout(500); ok(await p.evaluate(() => window.__app.R().length) === n0 - 1, 'xoá bản thừa'); ok(!(await p.isVisible('#rvDup .dupR')), 'hết trùng sau khi xoá'); await p.click('#rvNav [data-nav="1"]'); await p.waitForTimeout(700);
    for (let i = 0; i < 6 && !(await p.isVisible('#rvDup .dupR')); i++) { await p.click('#rvNav [data-nav="1"]'); await p.waitForTimeout(700); } }
  ok(await p.isVisible('#rvDup .dupR'), 'tới nhóm trùng 100004');
  console.log('  ', (await T('#rvDup')).slice(0, 300));
  await shot(p, 'khung-trung-2');
  // sửa SBD bài kia sang 100066
  const other = await p.$eval('#rvDup .dupR:not(.me) [data-dsf]', e => e.dataset.dsf);
  await p.fill(`#rvDup [data-dsf="${other}"]`, '100066'); await p.click(`#rvDup [data-dsok="${other}"]`); await p.waitForTimeout(500);
  ok(!(await p.isVisible('#rvDup .dupR')), 'sửa SBD bài kia → hết trùng');
  const nm = await p.evaluate(id => { const r = window.__app.R().find(x => x.id === id); return r.ov.stt; }, other); console.log('  bài kia stt =', nm);
  console.log('  why:', await T('#rvWhy')); await shot(p, 'sau-sua-sbd');
  // sai SBD
  console.log('ERR', errs); await b.close();
})();
