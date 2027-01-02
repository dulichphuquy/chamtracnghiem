// Kiểm thử 3.0.1: nút Định vị lại 4 góc trong màn xem bài
// node test_dinh_vi_lai.js <index.html tuyệt đối> <ảnh scan phiếu Bộ đọc được> <ảnh scan phiếu Bộ không rõ SBD> <danh sách.txt> <thư mục lưu ảnh/>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'); const [, , html, scan, nosbd, list, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => d.open = true); window.__app.openEditor(null, true); });
  await p.fill('#stTen', 'Thử'); await p.press('#stTen', 'Tab'); await p.selectOption('#stTpl', 'bo25'); await p.$eval('#keysTxtBox', d => d.open = true);
  await p.fill('#keysTxt', '201: ABCDABCDABCD | DDDDSSSS | 1; 2; 3; 4'); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p);
  await p.evaluate(() => { document.querySelector('#addBox').open = true; }); await p.fill('#newCls', 'KHỐI'); await p.fill('#newList', fs.readFileSync(list, 'utf8')); await p.click('#btnAddCls'); await p.waitForTimeout(300);
  await p.click('nav button[data-tab="tCham"]'); await p.setInputFiles('#fileIn', [scan, nosbd]); await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 60000 });
  const recs = () => p.evaluate(() => window.__app.R().map(r => ({ id: r.id, t: r.t, src: r.src, ov: r.ov, read: JSON.stringify([r.read.sbd, r.read.ma, r.read.p1.map(x => x.pick ?? x.state), r.read.p2, r.read.p3.map(x => x.str || x.state)]) })));
  const corners = f => p.evaluate(async d => { const i = new Image(); i.src = d; await i.decode(); const r = window.__app.readImage(i, i.naturalWidth, i.naturalHeight, 'bo25'); return { pts: r.pts, w: i.naturalWidth, h: i.naturalHeight }; }, 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const tap4 = async f => { const { pts } = await corners(f); await p.waitForSelector('#cornerPick.show'); await p.waitForTimeout(200);
    for (const [i, q] of pts.entries()) { const s = await p.evaluate(q => { const c = document.querySelector('#cpCanvas'), b = c.getBoundingClientRect(), k = Math.min(b.width / c.width, b.height / c.height); return [b.left + (b.width - c.width * k) / 2 + q[0] * k, b.top + (b.height - c.height * k) / 2 + q[1] * k]; }, [q[0] + [5, -5, 4, -4][i], q[1] + 4]);
      await p.mouse.click(...s); await p.waitForTimeout(80); } await p.waitForTimeout(1500); };
  const A = path.basename(scan), B = path.basename(nosbd), R0 = await recs(), a0 = R0.find(r => r.src === A), b0 = R0.find(r => r.src === B); ok(a0 && b0, 'chấm được 2 ảnh');
  // giả lập bài đọc sai vị trí: đổi phần đọc + một câu sửa tay + gán tay học sinh
  await p.evaluate(id => { const r = window.__app.R().find(r => r.id === id); r.read.p1.forEach(x => { x.state = 'blank'; x.pick = undefined; }); r.read.sbd = null; r.ov.p1 = { 0: 1 }; r.ov.stt = 1; }, a0.id);
  const open = id => p.evaluate(id => document.querySelector(`#rsTable tr[data-id="${id}"] td`).click(), id); await open(a0.id); await p.waitForSelector('#rv.show'); await p.waitForTimeout(400);
  ok(await p.isVisible('#rvLoc'), 'bài quét có nút Định vị lại'); await p.screenshot({ path: out + 'dvl1.png' });
  const relocA = async () => { await p.click('#rvLoc'); await p.waitForSelector('#askModal.show'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#askModal [data-ask="0"]')]); await fc.setFiles(scan); await tap4(scan); };
  await relocA(); ok(await p.textContent('#rvSkip') === 'Giữ bài cũ', 'đọc lại xong, có nút Giữ bài cũ'); await p.screenshot({ path: out + 'dvl2.png' });
  await p.click('#rvSkip'); await p.waitForTimeout(400); const k = (await recs()).find(r => r.id === a0.id); ok(k.read !== a0.read && k.ov.p1 && await p.textContent('#rvSkip') === 'Xoá bài', 'Giữ bài cũ: bài cũ còn nguyên');
  await relocA(); await p.click('#rvSave'); await p.waitForTimeout(700); const n = await recs(), a1 = n.find(r => r.id === a0.id);
  ok(n.length === 2 && a1 && a1.read === a0.read, 'Lưu: đọc lại đúng như ảnh gốc, vẫn 2 bài'); ok(a1.t === a0.t && a1.ov.stt === 1 && !(a1.ov.p1 && 0 in a1.ov.p1), 'giữ giờ chấm và học sinh gán tay, bỏ câu sửa tay');
  // bài không rõ học sinh: ảnh gốc đã giữ, không phải chọn lại
  await p.reload(); await p.waitForTimeout(700); if (await p.isVisible('#rv.show').catch(() => 0)) await p.click('#rvSkip');
  await open(b0.id); await p.waitForSelector('#rv.show'); await p.waitForTimeout(400); await p.click('#rvLoc'); await p.waitForTimeout(500);
  ok(await p.isVisible('#cornerPick.show') && !(await p.isVisible('#askModal.show')), 'bài chưa rõ học sinh: mở thẳng 4 góc, không phải chọn lại ảnh'); await p.screenshot({ path: out + 'dvl3.png' });
  await p.click('#cpCancel'); await p.waitForTimeout(300); ok(await p.isVisible('#rv.show') && (await recs()).find(r => r.id === b0.id).read === b0.read, 'Huỷ chọn góc: bài không đổi');
  ok(!errs.length, 'không lỗi JS ' + errs); await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
