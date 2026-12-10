// Kiểm thử chọn 4 góc + nút Xoay: node test_xoay.js <index.html> <đáp án .xlsx> <danh sách kì thi .xlsx> <ảnh scan Mẫu 6 nằm ngang, che 2 vạch góc để không tự đọc được> <thư mục lưu ảnh/>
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
  ok(await p.$$eval('#upFails [data-fl=pick]', a => a.length) === 1, 'ảnh ngang bị che góc: không tự đọc được');
  await p.click('#upFails [data-fl=pick]'); await p.waitForTimeout(500);
  await p.screenshot({ path: out + '18_chon-goc-truoc-xoay.png' });
  await p.click('#cpRot'); await p.waitForTimeout(300);
  const wh = await p.evaluate(() => [document.querySelector('#cpCanvas').width, document.querySelector('#cpCanvas').height]); ok(wh[1] > wh[0], 'bấm Xoay: ảnh đứng thẳng ' + wh);
  await p.screenshot({ path: out + '19_sau-xoay.png' });
  // góc phiếu sau khi xoay (TL, TR, BR, BL)
  const P = [[71, 142], [1547, 116], [1562, 2248], [87, 2263]];
  for (const [x, y] of P) { await p.evaluate(([x, y]) => { const cv = document.querySelector('#cpCanvas'), r = cv.getBoundingClientRect(), sc = Math.min(r.width / cv.width, r.height / cv.height), ox = (r.width - cv.width * sc) / 2, oy = (r.height - cv.height * sc) / 2; cv.onclick({ clientX: r.left + ox + x * sc, clientY: r.top + oy + y * sc }); }, [x, y]); await p.waitForTimeout(150); }
  await p.waitForTimeout(800);
  ok(await p.isVisible('#rv.show'), 'đọc được sau khi xoay + chọn 4 góc');
  console.log('  ', (await p.textContent('#rvName')).replace(/\s+/g, ' '), '|', (await p.textContent('#rvScore')).replace(/\s+/g, ' '));
  await p.screenshot({ path: out + '20_doc-duoc.png' });
  console.log('ERR', errs); await b.close();
})();
