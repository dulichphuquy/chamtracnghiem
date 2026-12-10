// Kiểm thử khung Rà soát lỗi theo loại (sửa tại chỗ, Giữ nguyên, gõ SBD, mở lần lượt): node test_ra_soat_loai.js <index.html> <đáp án 1.xlsx> <đáp án 2.xlsx> <danh sách kì thi.xlsx> <thư mục ảnh scan Mẫu 6 sinh bằng gen_bo25.py, có bài tô nhiều ô và 1 SBD lạ> <thư mục lưu ảnh>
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
  await p.click('[data-up=rsb]'); await p.waitForTimeout(600);
  const T2 = async () => (await T('#chDone .rsBox')).slice(0, 300);
  console.log('  ', await T2());
  ok(await p.isVisible('#chDone .rsBox .rsT'), 'khung Rà soát lỗi có các mục');
  await p.locator('#chDone .rsBox').scrollIntoViewIfNeeded(); await shot(p, 'khung-ra-soat');
  const cnt = async k => { const t = await p.$eval(`#chDone [data-rt=${k}]`, e => e.textContent).catch(() => ''); const m = t.match(/(\d+) bài/); return m ? +m[1] : 0; };
  const m0 = await cnt('multi'); ok(m0 > 0, 'mục Tô nhiều ô: ' + m0 + ' bài');
  await p.click('#chDone [data-rt=multi]'); await p.waitForTimeout(1500);
  const nImg = await p.$$eval('#chDone .rsL img.rsC', a => a.filter(i => i.src && i.naturalWidth > 0).length); ok(nImg > 0, 'ảnh cắt câu hiện ra: ' + nImg);
  await p.locator('#chDone .rsL').scrollIntoViewIfNeeded(); await shot(p, 'muc-to-nhieu-o');
  await p.click('#chDone .rsL [data-rsp]'); await p.waitForTimeout(600);
  ok(await cnt('multi') === m0 - 1, 'chọn đáp án tại chỗ → còn ' + (await cnt('multi')));
  await p.click('#chDone .rsL [data-rskeep]'); await p.waitForTimeout(600);
  ok(await cnt('multi') === m0 - 2, 'Giữ nguyên → còn ' + (await cnt('multi')));
  // chưa rõ học sinh: gõ SBD tại chỗ
  ok(await cnt('stt') === 1, 'mục Chưa rõ học sinh: 1');
  await p.click('#chDone [data-rt=stt]'); await p.waitForTimeout(1200); await shot(p, 'muc-chua-ro-hs');
  await p.fill('#chDone [data-rsf]', '100066'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  ok(await cnt('stt') === 0, 'gõ SBD → mục Chưa rõ học sinh biến mất');
  // mở lần lượt theo mục
  await p.click('#chDone [data-rt=multi]'); await p.waitForTimeout(800);
  await p.click('#chDone [data-xa=rsk]'); await p.waitForTimeout(800);
  ok(/rà soát/.test(await T('#rvNav')), 'Mở lần lượt: ' + (await T('#rvNav')));
  await p.click('#rvNav [data-nav=x]'); await p.waitForTimeout(400);
  // kết quả: đường dẫn sang Chấm bài
  await p.evaluate(() => document.querySelector('nav button[data-tab=tKq]').click()); await p.waitForTimeout(500);
  console.log('  KQ:', await T('#rsErr'));
  ok(await p.isVisible('#rsErr [data-gors]'), 'Kết quả có đường dẫn Rà soát ở Chấm bài');
  await p.click('#rsErr [data-gors]'); await p.waitForTimeout(800); ok(await p.isVisible('#chDone .rsBox'), 'bấm → về khung rà soát');
  console.log('ERR', errs); await b.close();
})();
