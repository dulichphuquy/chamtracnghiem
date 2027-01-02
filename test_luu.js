// Kiểm thử 2.7.2: chụp xong xem bài, bấm Lưu mới lưu; mỗi HS 1 bài; bảng đáp án chạm sửa
// node test_luu.js <index.html tuyệt đối> <file .y4m 1 phiếu tn20_4>
const { chromium } = require('playwright');
const [, , html, y4m] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] });
  const ctx = await b.newContext({ viewport: { width: 414, height: 896 }, permissions: ['camera'] }); const p = await ctx.newPage();
  const errs = [], dlg = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dlg.push(d.message()); d.accept(); });
  await p.goto('file://' + html); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.evaluate(() => window.__app.openEditor(null, true));
  await p.fill('#stTen', 'KT'); await p.press('#stTen', 'Tab'); await p.selectOption('#stTpl', 'tn20_4');
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', '305|DCCACCDBCCABCDAAAAAA'); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.evaluate(() => { document.querySelector('#addBox').open = true; });
  await p.fill('#newCls', '10A2'); await p.fill('#newList', Array.from({ length: 40 }, (_, i) => (i + 1) + '\tHS ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  ok(await p.evaluate(() => window.__app.S().autoSave === false), 'mặc định tắt lưu nhanh');
  const n = () => p.evaluate(() => window.__app.R().length);
  await p.click('nav button[data-tab=tCham]'); await p.evaluate(() => document.querySelector('#btnCam').click());
  await p.waitForSelector('#rv.show', { timeout: 20000 }).catch(() => { });
  ok(await p.evaluate(() => document.querySelector('#rv').classList.contains('show')) && await n() === 0, 'Tự chụp: mở màn hình bài, chưa lưu');
  // bảng đáp án: chạm câu 8 → chọn B
  ok(await p.$$eval('#rvGrid button', x => x.length) === 20, 'bảng đáp án 20 ô');
  await p.click('#rvGrid [data-g="p1:7"]'); const v8 = await p.textContent('#rvGrid [data-g="p1:7"]'), moi = /A/.test(v8.replace('ĐA', '')) ? 1 : 0; await p.click(`#rvPick [data-v="${moi}"]`); // chọn khác đáp án app đọc
  const c8 = await p.textContent('#rvGrid [data-g="p1:7"]'); ok(/✎/.test(c8) && c8.includes('AB'[moi]), 'chạm ô bảng sửa câu 8: ' + c8);
  await p.click('#rvSave'); await p.waitForTimeout(300);
  ok(await n() === 1, 'bấm Lưu mới lưu: 1 bài');
  await p.waitForTimeout(4000);
  ok(!(await p.evaluate(() => document.querySelector('#rv').classList.contains('show'))) && await n() === 1, 'tờ cũ còn trong khung: không chụp lại, vẫn 1 bài – ' + await p.textContent('#camMsg'));
  // bấm nút chụp: không tự lưu
  await p.click('#camMode [data-cm=manual]'); await p.waitForTimeout(800); await p.click('#btnShot');
  await p.waitForSelector('#rv.show', { timeout: 10000 }).catch(() => { });
  ok(await p.evaluate(() => document.querySelector('#rv').classList.contains('show')) && await n() === 1, 'Bấm nút chụp: hiện bài, chưa lưu');
  await p.click('#rvSave'); await p.waitForTimeout(300); // bài cũ đã sửa tay câu 8 → phải hỏi (hộp của app, từ 3.0.5)
  const hoi = await p.isVisible('#askModal') ? await p.textContent('#askBody') : ''; if (hoi) await p.click('#askModal [data-ask="1"]'); await p.waitForTimeout(400);
  ok(await n() === 1 && /sửa tay/.test(hoi) && !dlg.length, 'lưu lại cùng STT: hỏi thay bài cũ, vẫn 1 bài – ' + hoi.slice(0, 40));
  // bật lưu nhanh: tự chụp lại đúng tờ → giữ 1 bài, không hỏi
  await p.evaluate(() => { const S = window.__app.S(); S.autoSave = true; S.camMode = 'auto'; window.__cam.paintMode(); window.__cam.rearm(); });
  await p.waitForTimeout(4000);
  ok(await n() === 1 && !dlg.length && !await p.isVisible('#askModal'), 'lưu nhanh, chụp lại đúng tờ: vẫn 1 bài');
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close();
})();
