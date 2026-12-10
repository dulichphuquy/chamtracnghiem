// Kiểm thử 2.9.1: ảnh lỗi còn sau khi tải lại trang, nút 📁 Ảnh cho em chưa có bài, ảnh cắt phần đầu phiếu ở mục Chưa rõ học sinh
// node test_anh_loi.js <index.html tuyệt đối> <đáp án 1.xlsx> <đáp án 2.xlsx> <danh sách kì thi.xlsx> <1 ảnh scan phiếu Bộ> <1 ảnh không đọc được> <1 ảnh scan không tô SBD> <thư mục lưu ảnh/>
const { chromium } = require('playwright'); const [, , html, k1, k2, ds, scan, bad, nosbd, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.click('#btnNewDot'); await p.fill('#stTen', 'KTGK I – Vật lý'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(600); await p.click('#keyImport [data-imp=replace]'); await p.waitForTimeout(300);
  await p.setInputFiles('#keyFile', k2); await p.waitForTimeout(600); await p.click('#keyImport [data-imp=merge]'); await p.waitForTimeout(300);
  await p.click('#btnEdSave'); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#addBox').open = true);
  await p.fill('#newCls', 'KHỐI 10'); await p.setInputFiles('#clsFile', ds); await p.waitForTimeout(800);
  if (await p.isVisible('#askModal.show')) await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  await p.click('#btnAddCls'); await p.waitForTimeout(500);
  await p.click('#btnStartCham'); await p.waitForTimeout(300);
  await p.setInputFiles('#fileIn', [scan, bad, nosbd]); await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 90000 });
  ok(await p.$$eval('#upFails [data-fl=pick]', a => a.length) === 1, 'có 1 ảnh không đọc được');
  // tải lại trang: danh sách ảnh lỗi vẫn còn
  await p.reload(); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('nav button[data-tab=tCham]').click()); await p.waitForTimeout(500);
  ok(await p.$$eval('#upFails [data-fl=pick]', a => a.length) === 1, 'tải lại trang: ảnh không đọc được vẫn còn trong danh sách');
  await p.click('#upFails [data-fl=see]'); await p.waitForTimeout(500); ok(await p.isVisible('#helpModal.show img'), 'xem được ảnh lỗi sau khi tải lại'); await p.click('#helpModal [data-hclose]');
  await p.locator('#upFails').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '1_anh-loi-sau-tai-lai.png' });
  // khung Rà soát lỗi: mục đầu Ảnh chưa định vị được
  await p.evaluate(() => document.querySelector('#chDone [data-xv]')?.click()); await p.waitForTimeout(400);
  ok(/1 ảnh/.test(await p.textContent('#chDone [data-rt=fail]').catch(() => '')), 'khung Rà soát lỗi có mục Ảnh chưa định vị được: 1 ảnh');
  await p.click('#chDone [data-rt=fail]'); await p.waitForTimeout(400);
  ok(await p.isVisible('#chDone .rsL [data-fl=pick]'), 'mở mục → có nút ✋ Chọn 4 góc');
  await p.locator('#chDone .rsBox').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '1b_ra-soat-anh-chua-dinh-vi.png' });
  await p.click('#chDone [data-rt=fail]'); await p.waitForTimeout(300);
  // em chưa có bài: nút 📁 Ảnh → chọn ảnh scan → gán cho em đó
  await p.evaluate(() => { const b = [...document.querySelectorAll('#chDone .chips button, #chDone [data-xf]')].find(x => /Chưa có bài/.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(300);
  const nXi = await p.$$eval('#chDone [data-xi]', a => a.length); ok(nXi > 0, 'dòng Chưa có bài có nút 📁 Ảnh: ' + nXi);
  const k = await p.$eval('#chDone [data-xi]', e => +e.dataset.xi);
  await p.locator('#chDone [data-xi]').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '2_nut-anh.png' });
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#chDone [data-xi]')]); await fc.setFiles(scan);
  await p.waitForSelector('#rv.show', { timeout: 20000 }); await p.waitForTimeout(400);
  const nm = (await p.textContent('#rvName')).replace(/\s+/g, ' '); const want = await p.evaluate(k => { const s = window.__app.S(); return s.classes[s.cur].find(x => x.stt === k).ten; }, k);
  ok(nm.includes(want), 'bài gán đúng em đã chọn: ' + nm);
  await p.screenshot({ path: out + '3_bai-cua-em-do.png' });
  const n0 = await p.evaluate(() => window.__app.R().length); await p.click('#rvSave'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => window.__app.R().length) === n0 + 1, 'Lưu → thêm 1 bài');
  // ảnh lỗi chọn 4 góc rồi huỷ: vẫn còn trong danh sách
  // mục Chưa rõ học sinh: ảnh cắt cả phần đầu phiếu
  await p.evaluate(() => { document.querySelector('nav button[data-tab=tSet]').click(); document.querySelector('nav button[data-tab=tCham]').click(); });
  await p.evaluate(() => document.querySelector('[data-up=rsb]')?.click()); await p.waitForTimeout(500);
  console.log('  ', (await p.textContent('#chDone')).replace(/\s+/g, ' ').slice(0, 300));
  if (await p.isVisible('#chDone [data-rt=stt]')) { await p.click('#chDone [data-rt=stt]'); await p.waitForTimeout(1500); }
  const hd = await p.$eval('#chDone img.rsHd', i => ({ w: i.naturalWidth, h: i.naturalHeight })).catch(() => null);
  ok(hd && hd.w > 0 && hd.w > hd.h, 'ảnh cắt phần đầu phiếu: ' + JSON.stringify(hd));
  await p.locator('#chDone .rsL').scrollIntoViewIfNeeded().catch(() => { }); await p.screenshot({ path: out + '4_chua-ro-hs-dau-phieu.png' });
  console.log('ERR', errs); await b.close();
})();
