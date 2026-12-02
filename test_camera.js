// Kiểm thử camera bằng video giả: node test_camera.js <index.html tuyệt đối> <file .y4m từ 1 ảnh tn20_4> <thư mục lưu ảnh>
const { chromium } = require('playwright'); const path = require('path');
const [, , html, y4m, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] });
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, permissions: ['camera'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await p.fill('#stTen', 'KT camera'); await p.press('#stTen', 'Tab'); await p.selectOption('#stTpl', 'tn20_4');
  await p.fill('#keysTxt', '305|DCCACCDBCCABCDAAAAAA'); await p.click('#btnSaveKeys');
  await p.fill('#newCls', '10A2'); await p.fill('#newList', Array.from({ length: 40 }, (_, i) => (i + 1) + '\tHS ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  await p.evaluate(() => { window.__app.S().autoSave = false; });
  await p.click('nav button[data-tab=tCham]').catch(() => { });
  await p.click('#btnCam'); 
  // tự chụp
  const t0 = Date.now(); await p.waitForSelector('#rv.show', { timeout: 20000 }).catch(() => { });
  const r1 = await p.evaluate(() => { const s = document.querySelector('#rvScore')?.textContent; return { show: document.querySelector('#rv').classList.contains('show'), s, name: document.querySelector('#rvName').textContent, flags: document.querySelector('#rvFlags').textContent }; });
  ok(r1.show, 'tự chụp: mở màn hình bài sau ' + (Date.now() - t0) + ' ms – ' + r1.name + ' | ' + r1.s + ' | ' + r1.flags);
  await p.screenshot({ path: out + '/cam_review.png' });
  // phóng to + chạm sửa câu 8 (đang nghi ngờ) chọn ô B
  await p.click('#rvZoom [data-z=in]'); await p.click('#rvZoom [data-z=in]');
  const tf = await p.evaluate(() => document.querySelector('#rvCanvas').style.transform); ok(/scale/.test(tf), 'nút ＋ phóng to: ' + tf);
  const pt = await p.evaluate(() => { const tp = TPL.get('tn20_4'), b = tp.p1[7][1], cv = document.querySelector('#rvCanvas'), r = cv.getBoundingClientRect(); return [r.left + b.x / tp.W * r.width, r.top + b.y / tp.H * r.height]; });
  // kéo cho ô vào giữa khung nếu ngoài khung
  const box = await p.evaluate(() => { const r = document.querySelector('#rvZoom').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
  console.log('    ô câu 8B tại', pt.map(Math.round), 'khung', box.map(Math.round));
  if (pt[0] > box[0] && pt[0] < box[2] && pt[1] > box[1] && pt[1] < box[3]) {
    await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(200);
    const e8 = await p.evaluate(() => { const rec = window.__app.R ? null : null; return document.querySelector('#rvFlags').textContent; });
    ok(!/nghi ngờ.*\b8\b/.test(e8), 'chạm ô khi đang phóng to: câu 8 hết nghi ngờ – ' + e8);
  } else ok(false, 'ô câu 8 nằm ngoài khung khi phóng to');
  await p.screenshot({ path: out + '/cam_zoom.png' });
  await p.click('#rvZoom [data-z=fit]'); await p.waitForTimeout(200); await (await p.$('#rvCanvas')).screenshot({ path: out + '/cam_fix.png' });
  ok(await p.isVisible('#rvRetake'), 'có nút Chụp lại');
  await p.click('#rvRetake'); await p.waitForSelector('#rv.show', { timeout: 20000 }).catch(() => { });
  ok(await p.evaluate(() => document.querySelector('#rv').classList.contains('show')), 'Chụp lại: chụp lại đúng tờ đó');
  await p.click('#rvSkip'); await p.waitForTimeout(300);
  // chế độ bấm nút
  await p.click('#camMode [data-cm=manual]'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !document.querySelector('#rv').classList.contains('show')), 'Bấm nút chụp: không tự chụp');
  ok(await p.isVisible('#btnShot'), 'có nút tròn chụp: ' + await p.textContent('#camMsg'));
  await p.screenshot({ path: out + '/cam_manual.png' });
  await p.click('#btnShot'); await p.waitForSelector('#rv.show', { timeout: 10000 }).catch(() => { });
  ok(await p.evaluate(() => document.querySelector('#rv').classList.contains('show')), 'bấm nút tròn: chụp và chấm');
  ok(await p.evaluate(() => window.__app.S().camMode) === 'manual', 'nhớ chế độ chụp');
  await p.click('#rvSkip').catch(() => { }); await p.click('#btnCam'); await p.click('nav button[data-tab=tSet]'); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnTplPng')]); await dl.saveAs(out + '/phieu1.png');
  const im = require('child_process').execSync('file ' + out + '/phieu1.png').toString().trim().split(': ')[1]; ok(true, 'tải 1 phiếu PNG: ' + im + ' – ' + await p.textContent('#toast'));
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close();
})();
