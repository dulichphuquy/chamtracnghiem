// Kiểm thử camera bằng video giả: node test_camera.js <index.html tuyệt đối> <file .y4m từ 1 ảnh tn20_4> <thư mục lưu ảnh>
const { chromium } = require('playwright'); const path = require('path');
const [, , html, y4m, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] });
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, permissions: ['camera'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'log' && console.log('   page:', m.text())); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.evaluate(() => window.__app.openEditor(null, true));
  await p.fill('#stTen', 'KT camera'); await p.press('#stTen', 'Tab'); await p.selectOption('#stTpl', 'tn20_4');
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', '305|DCCACCDBCCABCDAAAAAA'); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.evaluate(() => { document.querySelector('#addBox').open = true; });
  await p.fill('#newCls', '10A2'); await p.fill('#newList', Array.from({ length: 40 }, (_, i) => (i + 1) + '\tHS ' + (i + 1)).join('\n')); await p.click('#btnAddCls');
  await p.evaluate(() => { window.__app.S().autoSave = false; });
  await p.click('nav button[data-tab=tCham]').catch(() => { });
  await p.evaluate(() => document.querySelector('#btnCam').click()); 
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
  await p.click('#rvSkip').catch(() => { }); await p.click('#btnCamOff'); ok(!(await p.evaluate(() => document.querySelector('#camBox').classList.contains('on'))), 'nút ✕ Tắt trên màn hình camera tắt được camera'); await p.evaluate(() => window.__app.openEditor(window.__app.S().dotId, false)); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnTplPng')]); await dl.saveAs(out + '/phieu1.png');
  const im = require('child_process').execSync('file ' + out + '/phieu1.png').toString().trim().split(': ')[1]; ok(true, 'tải 1 phiếu PNG: ' + im + ' – ' + await p.textContent('#toast'));
  // tự lưu ngay + điểm nổi trên camera (không mở màn hình bài)
  await p.click('nav button[data-tab=tCham]').catch(() => { });
  await p.evaluate(() => { const S = window.__app.S(); S.autoSave = true; S.stopOnWarn = false; S.camMode = 'auto'; });
  const n0 = await p.evaluate(() => window.__app.R().length);
  await p.evaluate(() => document.querySelector('#btnCam').click()); await p.waitForSelector('#camHit.show', { timeout: 20000 }).catch(() => { });
  const hit = await p.evaluate(() => ({ t: document.querySelector('#camHit').textContent, rv: document.querySelector('#rv').classList.contains('show'), tpl: document.querySelector('#camTpl').textContent }));
  await p.screenshot({ path: out + '/cam_hit.png' });
  await p.waitForTimeout(1000);
  ok(/Đã chấm 1 bài/.test(hit.t) && !hit.rv, 'tự lưu: hiện điểm nổi, không dừng – ' + hit.t + ' | ' + hit.tpl);
  ok(await p.evaluate(() => window.__app.R().length) > n0, 'tự lưu: đã có bài trong kết quả');
  await p.evaluate(() => document.querySelector('#btnCam').click());
  // chạm 4 góc bằng tay: chạm đúng chỗ góc máy dò được, kết quả phải giống tự dò
  const fr = await p.evaluate(async () => {
    const c = document.createElement('canvas');
    await new Promise(r => navigator.mediaDevices.getUserMedia({ video: { width: 1280 } }).then(s => { const v = document.createElement('video'); v.srcObject = s; v.muted = true; v.play(); v.onplaying = () => setTimeout(() => { c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); s.getTracks().forEach(t => t.stop()); r(); }, 300); }));
    const auto = window.__app.readImage(c, c.width, c.height, 'tn20_4'); if (!auto.ok) return { err: 'auto ' + auto.reason };
    window.__frame = c; window.__auto = auto.read; return { pts: auto.pts };
  });
  if (fr && fr.pts) {
    const prom = p.evaluate(() => window.__pickCorners(window.__frame).then(v => { window.__picked = v; }));
    await p.waitForSelector('#cornerPick.show');
    ok(/1\/4/.test(await p.textContent('#cpMsg')), 'màn hình chạm góc: ' + await p.textContent('#cpMsg'));
    for (const q of fr.pts) {
      const xy = await p.evaluate(([x, y]) => { const cv = document.querySelector('#cpCanvas'), b = cv.getBoundingClientRect(), sc = Math.min(b.width / cv.width, b.height / cv.height); return [b.left + (b.width - cv.width * sc) / 2 + (x + cv.width * 0.008) * sc, b.top + (b.height - cv.height * sc) / 2 + (y - cv.width * 0.006) * sc]; }, q);
      await p.mouse.click(xy[0], xy[1]); if (q === fr.pts[2]) await p.screenshot({ path: out + '/cam_pick.png' });
    }
    await prom;
    const cmp = await p.evaluate(() => { const c = window.__frame, r = window.__app.readImage(c, c.width, c.height, 'tn20_4', window.__picked); if (!r.ok) return 'lỗi ' + r.reason; let d = 0; r.read.p1.forEach((q, i) => { if (q.pick !== window.__auto.p1[i].pick) d++; }); return d + ' câu khác, stt ' + r.read.stt + '/' + window.__auto.stt + ' ' + JSON.stringify(window.__picked.map(p => p.map(Math.round))); });
    ok(/^0 câu khác/.test(cmp), 'chạm 4 góc bằng tay (chạm lệch vẫn hút vào tâm ô): đọc giống tự dò – ' + cmp);
  } else ok(false, 'không dựng được khung hình: ' + JSON.stringify(fr));
  // độ đậm bút + thời gian giữ yên
  await p.click('nav button[data-tab=tCham]').catch(() => { }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await p.selectOption('#optInk', 'light'); await p.selectOption('#optHold', '1000');
  ok(await p.evaluate(() => window.__app.S().ink === 'light' && window.__app.S().hold === 1000), 'lưu chọn bút nhạt + giữ yên 1 giây');
  // học từ quét QR: chốt khi 2 lần đọc khớp, chạm lấy nét, tự phóng to, gợi ý bật đèn
  ok(await p.evaluate(() => window.__cam.reads >= 2), 'tự chụp: đọc ' + await p.evaluate(() => window.__cam.reads) + ' lần trước khi chốt (2 lần đọc phải khớp)');
  await p.click('nav button[data-tab=tCham]').catch(() => { }); await p.evaluate(() => document.querySelector('#btnCam').click());
  await p.waitForTimeout(300); const vb = await (await p.$('#video')).boundingBox();
  await p.mouse.click(vb.x + vb.width * 0.3, vb.y + vb.height * 0.4); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.querySelector('#focusRing').classList.contains('show')), 'chạm màn hình camera: hiện vòng lấy nét');
  const z = await p.evaluate(() => { const c = window.__cam; c.cap = Object.assign({}, c.cap, { zoom: { min: 1, max: 4, step: 0.05 } }); c.zoom = 1; c.zoomT = 0;
    c.autoZoom([[260, 200], [380, 200], [380, 280], [260, 280]], 640, 480); const z1 = c.zoom; c.zoomT = 0;
    c.autoZoom([[5, 5], [635, 5], [635, 475], [5, 475]], 640, 480); const z2 = c.zoom; c.zoomT = 0; c.seen = Date.now() - 5000;
    c.autoZoom([[60, 200], [380, 200], [380, 280], [60, 280]], 640, 480); return [z1, z2, c.zoom]; });
  ok(z[0] > 1 && z[1] < z[0], 'tự phóng to khi phiếu nhỏ giữa khung, thu lại khi sát mép: ' + z.join(' → '));
  const dk = await p.evaluate(() => { document.querySelector('#btnTorch').style.display = ''; window.__cam.torch = false;
    const w = 200, h = 150, g = new Uint8Array(w * h).fill(60); const r = window.__frameHint({ w, h, g }, [[10, 10], [190, 10], [190, 140], [10, 140]]);
    return [r && r.msg, document.querySelector('#btnTorch').classList.contains('pulse')]; });
  ok(dk[1] && /Đèn/.test(dk[0]), 'ảnh tối: nút đèn nhấp nháy + nhắc: ' + dk[0]);
  await p.evaluate(() => document.querySelector('#btnCam').click());
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close();
})();
