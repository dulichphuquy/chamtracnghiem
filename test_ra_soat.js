// Kiểm thử 2.9 (chấm scan, rà soát): node test_ra_soat.js <index.html tuyệt đối> <đáp án 1.xlsx> <đáp án 2.xlsx> <danh sách kì thi.xlsx> <1 ảnh scan phiếu Bộ> <1 ảnh không đọc được> <thư mục lưu ảnh/>
const { chromium } = require('playwright'); const [, , html, k1, k2, ds, scan, bad, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.click('#btnNewDot'); await p.fill('#stTen', 'KTGK I – Vật lý'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(600); await p.waitForTimeout(300);
  await p.setInputFiles('#keyFile', k2); await p.waitForTimeout(600); await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#addBox').open = true);
  await p.fill('#newCls', 'KHỐI 10'); await p.setInputFiles('#clsFile', ds); await p.waitForTimeout(800);
  if (await p.isVisible('#askModal.show')) await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  await p.click('#btnAddCls'); await p.waitForTimeout(500);
  await p.click('#btnStartCham'); await p.waitForTimeout(300);
  await p.setInputFiles('#fileIn', [scan, scan, scan, bad]); await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 90000 });
  console.log('  upMsg:', (await p.textContent('#upMsg')).replace(/\s+/g, ' '));
  ok(await p.$$eval('#upFails [data-fl=pick]', a => a.length) === 1, 'ảnh không đọc được: hiện trong danh sách, có nút Chọn 4 góc');
  await p.locator('#upFails').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '1_sau-khi-cham-scan.png' });
  await p.click('#upFails [data-fl=see]'); await p.waitForTimeout(400); ok(await p.isVisible('#helpModal.show img'), 'Xem ảnh lỗi + lý do');
  await p.screenshot({ path: out + '2_xem-anh-loi.png' }); await p.click('#helpModal [data-hclose]');
  // giả lập 1 bài không tô SBD
  await p.evaluate(() => { const R = window.__app.R(); const r = R[R.length - 1]; r.read.sbd = null; r.read.stt = null; r.read.sbdLa = false; });
  await p.evaluate(() => { document.querySelector('nav button[data-tab=tSet]').click(); document.querySelector('nav button[data-tab=tCham]').click(); });
  await p.click('#chDone [data-xv]'); await p.waitForTimeout(300);
  const nR = await p.evaluate(() => window.__app.R().length), shown = await p.$$eval('#chDone .hr button[data-xo]', a => a.length);
  ok(shown === nR, `mọi bài đều có dòng ở Chấm bài (${shown}/${nR})`);
  const chips = (await p.textContent('#chDone .bd')).replace(/\s+/g, ' ').slice(0, 900); console.log('  ', chips);
  ok(/Chưa rõ học sinh: 1/.test(chips) && /Bài trùng: 1/.test(chips), 'chip Chưa rõ học sinh / Bài trùng');
  await p.locator('#chDone').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '3_danh-sach.png' });
  // rà soát lần lượt
  await p.evaluate(() => window.__app.startReview(window.__app.S().cur)); await p.waitForTimeout(700);
  ok(await p.isVisible('#rv.show #rvNav button[data-nav]'), 'Rà soát: mở bài đầu, có ‹ Bài trước / Bài tiếp ›: ' + (await p.textContent('#rvNav')).replace(/\s+/g, ' '));
  // đi tới bài chưa rõ SBD
  for (let i = 0; i < 4; i++) { if (/Chưa rõ học sinh/.test(await p.textContent('#rvName'))) break; await p.click('#rvNav [data-nav="1"]'); await p.waitForTimeout(600); }
  ok(/Chưa rõ học sinh/.test(await p.textContent('#rvName')), 'tới bài chưa rõ SBD');
  ok(await p.isVisible('#rvFind'), 'có ô gõ SBD');
  await p.locator('#rvFind').scrollIntoViewIfNeeded(); await p.screenshot({ path: out + '4_bai-chua-ro-sbd.png' });
  const sb = await p.evaluate(() => window.__app.S().classes['KHỐI 10'][5].sbd); await p.fill('#rvFind', sb); await p.waitForTimeout(200);
  const sug = await p.textContent('#rvFindR'); console.log('  gợi ý:', sug.replace(/\s+/g, ' ').slice(0, 120));
  await p.screenshot({ path: out + '5_go-sbd.png' });
  await p.click('#rvFindR [data-fs]'); await p.waitForTimeout(300);
  const nm = (await p.textContent('#rvName')).replace(/\s+/g, ' '); ok(!/Chưa rõ/.test(nm), 'gõ SBD → gán đúng em: ' + nm);
  // sửa TLN bằng ô gõ
  await p.click('#rvGrid [data-g="p3:0"]'); await p.waitForTimeout(200); ok(await p.isVisible('#rvTl'), 'chạm ô TL1 → hiện ô gõ số');
  await p.fill('#rvTl', '-1.5'); await p.screenshot({ path: out + '6_sua-tln.png' }); await p.click('#rvPick [data-tl=ok]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#askModal'), 'gõ khác ô đã tô → hỏi lại'); await p.click('#askModal [data-ask="1"]'); await p.waitForTimeout(300); // 3.0.0
  const tl = (await p.textContent('#rvGrid [data-g="p3:0"]')).replace(/\s+/g, ' '); ok(/-1,5/.test(tl) && /✎/.test(tl), 'TL1 = -1,5 có ✎: ' + tl);
  await p.screenshot({ path: out + '7_da-sua-tln.png' });
  console.log('ERR', errs); await b.close();
})();
