// Kiểm thử thiết lập điểm: node test_diem.js <index.html> <file đáp án .xlsx Mẫu 6 (12 TN + 2 Đ/S + 4 TLN)> <ảnh bất kì> <thư mục lưu ảnh/>
const { chromium } = require('playwright'); const [, , html, k1, scan, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.click('#btnNewDot'); await p.fill('#stTen', 'KTGK I – Vật lý'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(600); await p.click('#keyImport [data-imp=replace]'); await p.waitForTimeout(300);
  const txt = async () => (await p.textContent('#stPts')).replace(/\s+/g, ' ');
  let t = await txt(); console.log('  ', t.slice(0, 400));
  ok(/Thang điểm.*Điểm trắc nghiệm.*Điểm tự luận.*Phần I/.test(t), 'Thang/TN/TL ở đầu, trước Phần I');
  ok((await p.$$('#stPts .ptSum')).length === 3, '3 ô Tổng phần');
  await p.locator('#stPts').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '8_thiet-lap-diem-10.png' });
  await p.fill('#stPts [data-pt=tn]', '7'); await p.dispatchEvent('#stPts [data-pt=tn]', 'change'); await p.waitForTimeout(200);
  t = await txt(); console.log('  ', t.slice(-200));
  ok(await p.inputValue('#stPts [data-pt=tl]') === '3', 'TN 7 → tự luận 3');
  ok(/còn thiếu 1/.test(t), 'tổng các phần 6 < 7 → báo còn thiếu');
  await p.locator('#stPts .banner').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '9a_tn7-thieu.png' });
  await p.fill('#stPts [data-pt=c1]', '40'); await p.dispatchEvent('#stPts [data-pt=c1]', 'change'); await p.waitForTimeout(200);
  t = await txt(); ok(/vượt/.test(t), 'Phần I 40 câu → báo vượt'); await p.locator('#stPts .banner').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '9_tn7-vuot.png' });
  await p.click('#btnEdSave'); await p.waitForTimeout(300); ok(await p.isVisible('#stPts'), 'vượt → không cho lưu');
  await p.fill('#stPts [data-pt=c1]', '16'); await p.dispatchEvent('#stPts [data-pt=c1]', 'change'); await p.waitForTimeout(200);
  t = await txt(); ok(/✓ Tổng các phần 7/.test(t), 'Phần I 16 câu → đủ 7: ' + t.slice(-90));
  // đổi thang 10 → giữ tự luận 3
  await p.fill('#stPts [data-pt=thang]', '20'); await p.dispatchEvent('#stPts [data-pt=thang]', 'change'); await p.waitForTimeout(200);
  ok(await p.inputValue('#stPts [data-pt=tn]') === '17', 'đổi thang 20 → TN 17, TL vẫn 3');
  await p.fill('#stPts [data-pt=thang]', '10'); await p.dispatchEvent('#stPts [data-pt=thang]', 'change'); await p.waitForTimeout(200);
  await p.locator('#stPts').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '10_tn7-dung.png', fullPage: false });
  console.log('ERR', errs); await b.close();
})();
