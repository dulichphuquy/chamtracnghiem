// Kiểm thử 2.8: nhiều đợt chấm song song, tick lớp, chấm, chấm lại, chấm xong → Lịch sử, mở lại, Excel cả đợt, chụp phiếu đáp án
// node test_dot.js <index.html tuyệt đối> <file .y4m 1 phiếu tn20_4 mã 305>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { execSync } = require('child_process');
const [, , html, y4m] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] });
  const ctx = await b.newContext({ viewport: { width: 414, height: 896 }, permissions: ['camera'], acceptDownloads: true }); const p = await ctx.newPage();
  const errs = [], dlg = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dlg.push(d.message()); d.accept(); });
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  const A = (f, a) => p.evaluate(f, a), n = () => A(() => window.__app.R().length), vis = s => p.isVisible(s);
  ok(await vis('#tSet') && await vis('#btnNewDot'), 'mở lần đầu: Thiết lập › Đợt chấm');
  // ---- tạo đợt 1 ----
  async function mkDot(ten, keys) {
    await p.click('nav button[data-tab=tSet]'); await p.click('#setSeg [data-seg=dot]'); await p.click('#btnNewDot'); await p.waitForTimeout(200);
    await p.fill('#stTen', ten); await p.press('#stTen', 'Tab'); await p.selectOption('#stTpl', 'tn20_4');
    if (keys) { await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', keys); await p.dispatchEvent('#keysTxt', 'change'); }
    await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.waitForTimeout(300);
  }
  await mkDot('KT 15p', '305|DCCACCDBCCABCDAAAAAA');
  ok(await vis('#segLop') && await vis('#lopTbl'), 'lưu đợt xong tự mở Lớp & danh sách');
  await p.evaluate(() => { document.querySelector('#addBox').open = true; });
  await p.fill('#newCls', '10A2'); await p.fill('#newList', Array.from({ length: 40 }, (_, i) => (i + 1) + '\tHS ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  await p.evaluate(() => { document.querySelector('#addBox').open = true; });
  await p.fill('#newCls', '10A3'); await p.fill('#newList', Array.from({ length: 30 }, (_, i) => (i + 1) + '\tHT ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  ok(JSON.stringify(await A(() => window.__app.S().lops)) === '["10A2","10A3"]', 'thêm lớp: tự tick cho đợt đang mở');
  await p.uncheck('#lopTbl [data-lt="10A3"]'); ok(JSON.stringify(await A(() => window.__app.S().lops)) === '["10A2"]', 'bỏ tick lớp chưa có bài');
  await p.click('#btnStartCham'); await p.waitForTimeout(200);
  const ban = await p.textContent('#chBanner'); ok(/KT 15p/.test(ban) && /10A2/.test(ban), 'Chấm bài: dải "Đang chấm" – ' + ban);
  ok(await p.$$eval('#chCls option', o => o.map(x => x.textContent).join()) === '10A2', 'ô Lớp chỉ có lớp đã tick');
  // ---- chấm 1 bài bằng camera ----
  await p.click('#btnCam'); await p.waitForSelector('#rv.show', { timeout: 20000 }).catch(() => { });
  await p.click('#rvSave'); await p.waitForTimeout(400); await p.evaluate(() => window.__cam.stop());
  ok(await n() === 1, 'chấm và lưu 1 bài');
  ok(await vis('#chDoneBox'), 'hiện "Các lớp đã chấm trong đợt này"');
  await p.click('#chDone [data-xv="10A2"]');
  ok((await p.$$('#chDone .hr')).length === 40, 'Xem & sửa: danh sách 40 em theo tên');
  await p.click('#chDone [data-xf="chua"]'); ok((await p.$$('#chDone .hr')).length === 39, 'lọc Chưa có bài: 39 em');
  await p.click('#chDone [data-xf="all"]'); await p.click('#chDone [data-xa="pick"]');
  const stt = await A(() => window.__app.flags && window.__app.R()[0] && (window.__app.R()[0].ov.stt ?? window.__app.R()[0].read.stt));
  await p.check(`#chDone [data-xk="${stt}"]`); await p.click('#chDone [data-xa="redo"]'); await p.waitForTimeout(300);
  ok(await A(() => !!window.__cam.target && window.__cam.target.left.size === 1), 'tick 1 em → Chấm lại: camera đếm còn 1 em');
  await p.waitForSelector('#rv.show', { timeout: 20000 }).catch(() => { });
  const d0 = dlg.length; await p.click('#rvSave'); await p.waitForTimeout(1500);
  ok(await n() === 1 && dlg.length === d0 && !(await A(() => window.__cam.on)), 'chấm lại: thay bài cũ không hỏi, xong thì tắt camera');
  // ---- đợt 2 song song ----
  const id1 = await A(() => window.__app.S().dotId);
  await mkDot('KT 1 tiết', '305|DCCACCDBCCABCDAAAAAB');
  ok(await A(() => window.__app.R().length === 0 && window.__app.openDots(window.__app.S().nam).length === 2), 'tạo đợt 2: đợt 1 vẫn ở Đang chấm');
  const g = await p.textContent('#dotList').catch(() => ''); await p.click('#setSeg [data-seg=dot]'); const g2 = await p.textContent('#dotList');
  ok(/Đang chấm/.test(g2) && /Chưa chấm/.test(g2), 'danh sách đợt chia nhóm Đang chấm / Chưa chấm');
  await p.click('nav button[data-tab=tCham]'); await p.selectOption('#chDot', id1); await p.waitForTimeout(400);
  ok(await n() === 1 && /KT 15p/.test(await p.textContent('#chBanner')), 'chọn lại đợt 1 ở Chấm bài: thấy 1 bài');
  // sửa đáp án đợt có bài → báo đổi điểm
  await A(() => window.__app.openEditor(window.__app.S().dotId, false)); await p.waitForTimeout(300);
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', '305|ACCACCDBCCABCDAAAAAA'); await p.dispatchEvent('#keysTxt', 'change'); await p.waitForTimeout(200);
  ok(/đổi điểm/.test(await p.textContent('#keysMsg')), 'sửa đáp án: chấm lại, báo số em đổi điểm – ' + (await p.textContent('#keysMsg')).slice(-60));
  await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.waitForTimeout(300);
  // Excel cả đợt
  await p.click('nav button[data-tab=tKq]');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('#btnXlsxDot')]);
  if (dl) { const f = path.join(os.tmpdir(), 'dot28.xlsx'); await dl.saveAs(f); require('./test_goi')(f); const l = execSync('unzip -l ' + f).toString(); ok(/sheet3\.xml/.test(l), 'Excel cả đợt: Tổng hợp + lớp + Phân tích câu (' + (l.match(/sheet\d\.xml/g) || []).length + ' trang)'); } else ok(false, 'Excel cả đợt: không tải được');
  // chấm xong → Lịch sử → mở lại
  await A(() => window.__app.finishDot(window.__app.S().dotId)); await p.waitForTimeout(400);
  ok(await A(() => window.__app.S().ten === 'KT 1 tiết' && window.__app.doneDots().length === 1), 'Chấm xong: đợt vào Lịch sử, app mở đợt còn lại');
  await p.click('nav button[data-tab=tLs]'); await p.waitForTimeout(400);
  ok(/KT 15p/.test(await p.textContent('#lsOut')), 'Lịch sử có đợt đã xong');
  await p.click('#lsOut [data-ls=see]'); await p.waitForTimeout(300);
  ok(/10A2/.test(await p.textContent('#lsOut table')), 'chọn 1 đợt: bảng từng lớp');
  await p.click('#lsOut [data-ls=open]'); await p.waitForTimeout(500);
  ok(await A(() => window.__app.S().ten === 'KT 15p' && window.__app.R().length === 1 && window.__app.doneDots().length === 0), 'Mở lại: đợt về Đang chấm');
  // ---- chụp phiếu đáp án ----
  await mkDot('KT có chụp đáp án', null);
  await A(() => window.__app.openEditor(window.__app.S().dotId, false)); await p.waitForTimeout(300);
  await p.click('#btnKeyCam'); await p.waitForSelector('#rv.show.key', { timeout: 20000 }).catch(() => { });
  const kt = await p.textContent('#rvName').catch(() => ''); ok(/mã 305/.test(kt) && await vis('#rvCanvas') && (await p.$$('#rvGrid button')).length >= 15, 'chụp phiếu đáp án: hiện ảnh + bảng đáp án, mã 305 – ' + kt);
  ok(!(await A(() => (window.__app.S().keysBy.tn20_4 || {})[305])), 'chưa bấm Lưu thì chưa lưu đáp án');
  await p.click('#rvSave'); await p.waitForTimeout(300); await A(() => window.__cam.stop());
  ok(await A(() => (window.__app.S().keysBy.tn20_4 || {})[305] && window.__app.S().keysBy.tn20_4[305].p1.length >= 15), 'lưu đáp án mã 305 từ phiếu chụp: ' + await A(() => JSON.stringify((window.__app.S().keysBy.tn20_4 || {})[305])));
  // ---- đổi năm học ----
  await p.click('nav button[data-tab=tSet]'); await p.click('#setSeg [data-seg=dot]');
  ok((await p.$$eval('#stNam option', o => o.map(x => x.value))).includes('__new'), 'ô Năm học có "＋ Năm học khác…"');
  // hướng dẫn riêng từng trang
  for (const tb of ['tSet', 'tCham', 'tKq', 'tPt', 'tLs']) {
    await p.click('nav button[data-tab=' + tb + ']'); await p.click('#' + tb + ' .hlp');
    const hv = await vis('#helpModal.show') && (await p.$$('#helpBody details')).length > 0; await p.click('#helpModal .imx'); ok(hv, 'nút ❓ Hướng dẫn trang ' + tb);
  }
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close();
})();
