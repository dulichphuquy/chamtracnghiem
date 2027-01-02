// Kiểm thử tờ phiếu Bộ (Mẫu 6) bị xô ngang ở giữa (scan lệch): app phải dò lại đúng ô, không báo bỏ trống ô đã tô;
// khối vẫn không khớp thì báo "Ảnh lệch" chờ thầy cô xem.
// node test_lech.js <index.html tuyệt đối> <thư mục ảnh từ gen_bo25.py> [thư mục lưu ảnh/]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [, , html, dir, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  const all = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort();
  // chỉ lấy ảnh chụp thẳng đứng (ảnh xoay thì hướng xô khác)
  const files = all.filter(f => { const o = JSON.parse(fs.readFileSync(path.join(dir, f.replace('.jpg', '.json')))).opt; return !o.rot90 && !o.rot180 && !o.frame; }).slice(0, 6);
  const b64 = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
  for (const mm of [-3, -1.5, 1.5, 3]) {
    let sot = 0, sai = 0, n = 0;
    for (const f of files) {
      const tr = JSON.parse(fs.readFileSync(path.join(dir, f.replace('.jpg', '.json'))));
      const r = await p.evaluate(async ([d, mm]) => {
        const i = new Image(); i.src = d; await i.decode(); const w = i.naturalWidth, h = i.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
        // như máy scan cuốn giấy lệch: mép phải đứng yên, mép trái xô nhiều nhất ở khoảng 2/3 phiếu (phần II, III)
        for (let y = 0; y < h; y++) { const d = mm * (w / 215) * Math.sin(Math.PI * Math.pow(y / h, 1.8)); g.drawImage(i, 0, y, w, 1, d, y, w - d, 1); }
        const r = window.__app.readImage(c, w, h, 'bo25'); return r.ok ? r.read : { err: r.reason };
      }, [b64(f), mm]);
      if (r.err) { ok(false, f + ' ' + mm + ' mm: ' + r.err); continue; }
      const cmp = (x, t, blank) => { n++; if (x === t) return; if (blank) sot++; else sai++; };
      r.p1.forEach((q, i) => { if (!tr.doubt.includes('p1_' + i) && q.state !== 'doubt') cmp(q.state === 'multi' ? -2 : q.pick, tr.p1[i], q.state === 'blank'); });
      r.p2.forEach((q, i) => q.forEach((x, j) => { if (x.state !== 'doubt') cmp(x.state === 'multi' ? -2 : x.pick, tr.p2[i][j], x.state === 'blank'); }));
      r.p3.forEach((q, i) => { if (q.state !== 'doubt') cmp(q.str, tr.p3[i], q.state === 'blank'); });
    }
    ok(!sot && !sai, `xô ngang ${mm} mm: ${files.length} ảnh, ${n} ô/câu, bỏ sót ${sot}, sai ${sai}`);
  }
  // ---- báo "Ảnh lệch" ----
  await p.evaluate(() => window.__app.openEditor(null, true, { ten: 'Thử lệch', tpl: 'bo25' }));
  const tr0 = JSON.parse(fs.readFileSync(path.join(dir, files[0].replace('.jpg', '.json')))), f0 = path.join(dir, files[0]);
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', tr0.ma + ': ' + 'ABCDABCDABCD | DSDS SDSD | 24 2 7 600'); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p);
  await p.evaluate(() => { const S = window.__app.S(); S.classes['10A2'] = Array.from({ length: 99 }, (_, i) => ({ stt: i + 1, ten: 'HS ' + (i + 1) })); S.cur = '10A2'; S.lops = ['10A2']; });
  await p.click('nav button[data-tab="tCham"]'); await p.setInputFiles('#fileIn', f0);
  await p.waitForFunction(() => window.__app.R().length > 0, null, { timeout: 60000 });
  const fl = () => p.evaluate(() => window.__app.flags(window.__app.R()[0]).filter(x => x[0] === 'lech').map(x => x[1]).join());
  ok(await fl() === '', 'ảnh thẳng: không báo lệch');
  const set = w => p.evaluate(w => { const r = window.__app.R()[0]; r.read.weak = w; r.ov = Object.assign({}, r.ov); delete r.ov.lechOk; }, w);
  await set([12, 13, 2, 7]); ok(await fl() === '', 'khối lệch không có câu trong đề (câu 21–30, II.7–8, III.5–6): không báo');
  await set([8, 1]); const t = await fl(); ok(/III\.1, câu 11–12$/.test(t), 'khối lệch có câu trong đề: ' + t);
  await p.click('nav button[data-tab="tKq"]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#rsTable tr[data-id]').click()); await p.waitForTimeout(600);
  ok(await p.isVisible('#rvFlags [data-act=lechOk]'), 'màn xem bài có nút Đã xem');
  if (out) await p.screenshot({ path: out + 'anh-lech.png' });
  await p.click('#rvFlags [data-act=lechOk]'); await p.waitForTimeout(300); ok(!(await p.$('#rvFlags [data-act=lechOk]')), 'bấm Đã xem → hết báo');
  await p.click('#rvSave'); await p.waitForTimeout(400); ok(await fl() === '', 'lưu xong vẫn hết báo');
  // Rà soát theo loại: Giữ nguyên chỉ xoá báo lệch của bài đó
  await set([8]); await p.click('nav button[data-tab="tSet"]'); await p.click('nav button[data-tab="tCham"]'); await p.waitForTimeout(400);
  if (!(await p.isVisible('#chDone [data-rt=lech]'))) await p.click('#chDone [data-xv]'); await p.waitForTimeout(300);
  await p.click('#chDone [data-rt=lech]'); await p.waitForTimeout(400); await p.click('#chDone .rsL [data-rskeep]'); await p.waitForTimeout(400);
  const ov = await p.evaluate(() => window.__app.R()[0].ov); ok(ov.lechOk && !ov.doubtOk && !ov.multiOk, 'Rà soát › Ảnh lệch › Giữ nguyên: chỉ bỏ báo lệch');
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | ')); await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
