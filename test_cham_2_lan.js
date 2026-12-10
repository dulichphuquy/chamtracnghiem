// Kiểm thử chọn lại ảnh đã chấm (hỏi bỏ qua/chấm lại), xoá bài chấm 2 lần, nút Đóng: node test_cham_2_lan.js <index.html> <đáp án .xlsx> <danh sách kì thi .xlsx> <1 ảnh scan Mẫu 6 đọc được> <thư mục lưu ảnh/>
const { chromium } = require('playwright'); const [, , html, k1, ds, img, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.click('#btnNewDot'); await p.fill('#stTen', 'KT'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(600); await p.click('#keyImport [data-imp=replace]'); await p.waitForTimeout(300);
  await p.click('#btnEdSave'); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#addBox').open = true); await p.fill('#newCls', 'KHỐI 10'); await p.setInputFiles('#clsFile', ds); await p.waitForTimeout(800);
  if (await p.isVisible('#askModal.show')) await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  await p.click('#btnAddCls'); await p.waitForTimeout(500); await p.click('#btnStartCham'); await p.waitForTimeout(300);
  await p.setInputFiles('#fileIn', [img]); await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 60000 });
  ok(await p.evaluate(() => window.__app.R().length) === 1, 'chấm lần 1: 1 bài');
  await p.setInputFiles('#fileIn', [img]); await p.waitForTimeout(800);
  ok(await p.isVisible('#askModal.show'), 'chọn lại ảnh đã chấm → hỏi: ' + (await p.textContent('#askBody')).replace(/\s+/g, ' ').slice(0, 160));
  await p.screenshot({ path: out + '21_hoi-anh-da-cham.png' });
  await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => window.__app.R().length) === 1, 'Bỏ qua → vẫn 1 bài');
  // giả lập dữ liệu đã lỡ chấm 2 lần (bản cũ chưa có câu hỏi)
  await p.evaluate(() => { const R = window.__app.R(); const r = JSON.parse(JSON.stringify(R[0])); r.id = 'x2'; r.t += 1000; R.push(r); });
  await p.evaluate(() => { document.querySelector('nav button[data-tab=tSet]').click(); document.querySelector('nav button[data-tab=tCham]').click(); });
  await p.click('#chDone [data-xv]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#chDone [data-xa=dfile]'), 'có nút xoá bản chấm 2 lần');
  await p.locator('#chDone [data-xa=dfile]').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '22_xoa-cham-2-lan.png' });
  await p.click('#chDone [data-xa=dfile]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__app.R().length) === 1, 'xoá xong còn 1 bài');
  // nút Đóng
  await p.click('#chDone button[data-xo]'); await p.waitForTimeout(600);
  ok(await p.isVisible('#rvNav [data-nav=x]'), 'màn hình bài có nút ✕ Đóng');
  await p.screenshot({ path: out + '23_nut-dong.png' });
  await p.click('#rvNav [data-nav=x]'); await p.waitForTimeout(300); ok(!(await p.isVisible('#rv.show')), 'bấm Đóng → về danh sách');
  console.log('ERR', errs); await b.close();
})();
