// Đọc nhiều ảnh scan cùng lúc phải cho kết quả Y HỆT đọc từng ảnh: ô đọc, thứ tự bài, ảnh lưu, danh sách ảnh lỗi; luồng nền treo thì không đứng cả đợt.
// node test_nhieu_anh.js <index.html tuyệt đối> <thư mục ảnh> <mã mẫu> [số ảnh]   – thêm ảnh hỏng, ảnh xoay theo EXIF, ảnh lớn, ảnh PNG
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const os = require('os');
const [, , html, dir, tpl, N] = process.argv;
const KEY = '101: ABCDABCDABCD' + (/^(bo25|p3|tnds)/.test(tpl) ? ' | DSDS SDSD' : '') + (/^(bo25|p3|tnl)/.test(tpl) ? ' | 24 2 7 600' : ''); // đáp án đúng các phần mẫu phiếu có
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nhieu_'));
  const files = fs.readdirSync(dir).filter(f => /\.jpe?g$/i.test(f)).sort().slice(0, +N || 16).map(f => path.join(dir, f));
  { // ảnh phụ: hỏng, EXIF xoay 90°, phóng lớn (chụp điện thoại), PNG
    const p = await b.newPage(), src = fs.readFileSync(files[0]).toString('base64');
    const mk = await p.evaluate(async s => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + s; await i.decode(); const w = i.naturalWidth, h = i.naturalHeight, out = {};
      const go = (W, H, f, type) => { const c = document.createElement('canvas'); c.width = W; c.height = H; f(c.getContext('2d')); return c.toDataURL(type || 'image/jpeg', .9).split(',')[1]; };
      out['z_lon.jpg'] = go(Math.round(w * 1.7), Math.round(h * 1.7), g => g.drawImage(i, 0, 0, Math.round(w * 1.7), Math.round(h * 1.7)));
      out['z_png.png'] = go(w, h, g => g.drawImage(i, 0, 0), 'image/png');
      out['z_exif.jpg'] = go(h, w, g => { g.translate(0, w); g.rotate(-Math.PI / 2); g.drawImage(i, 0, 0); }); return out; }, src);
    for (const k in mk) { let d = Buffer.from(mk[k], 'base64');
      if (k === 'z_exif.jpg') d = Buffer.concat([d.subarray(0, 2), Buffer.from('ffe1002245786966000049492a00080000000100120103000100000006000000000000000000'.slice(0, 72), 'hex'), d.subarray(2)]);
      fs.writeFileSync(path.join(tmp, k), d); files.splice(3, 0, path.join(tmp, k)); }
    fs.writeFileSync(path.join(tmp, 'z_hong.jpg'), fs.readFileSync(files[0]).subarray(0, 300)); files.splice(2, 0, path.join(tmp, 'z_hong.jpg')); await p.close();
  }
  const run = async (name, init, after) => {
    const ctx = await b.newContext(), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(init); await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
    await p.evaluate(t => window.__app.openEditor(null, true, { ten: 'Thử', tpl: t }), tpl); await p.waitForTimeout(500); // ô tên đợt tự nhận con trỏ sau một nhịp
    await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', KEY); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p);
    await p.evaluate(() => { const S = window.__app.S(); S.classes.K = Array.from({ length: 99 }, (_, i) => ({ stt: i + 1, ten: 'HS ' + (i + 1) })); S.cur = 'K'; S.lops = ['K']; });
    await p.click('nav button[data-tab="tCham"]'); const t = Date.now(); await p.setInputFiles('#fileIn', files);
    await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 100000 }); const s = (Date.now() - t) / 1000;
    const r = await p.evaluate(async () => {
      const names = (await indexedDB.databases()).map(d => d.name).filter(Boolean), img = {}; for (const n of names) { const d = await new Promise(r => { const q = indexedDB.open(n); q.onsuccess = () => r(q.result); }); if (d.objectStoreNames.contains('img')) { 
        for (const rec of window.__app.R()) { const v = await new Promise(r => { const q = d.transaction('img').objectStore('img').get(rec.id); q.onsuccess = () => r(q.result); }); if (v) { const h = await v.arrayBuffer(); let x = 0; new Uint8Array(h).forEach(c => x = (x * 31 + c) >>> 0); img[rec.src] = h.byteLength + ':' + x; } } } d.close(); }
      return { recs: window.__app.R().map(r => [r.src, r.cls, r.read]), img, msg: document.querySelector('#upMsg').textContent, fail: document.querySelector('#upFails').textContent }; });
    console.log(`  ${name}: ${files.length} ảnh ${s.toFixed(1)} giây`); ok(!errs.length, name + ': không lỗi JS ' + errs.join(' | ')); await ctx.close(); return r;
  };
  const A = await run('từng ảnh', () => { window.__noWorker = 1; });
  const cmp = (B, n) => { ok(A.recs.length > 0 && JSON.stringify(A.recs) === JSON.stringify(B.recs), `${n}: ${B.recs.length} bài, ô đọc và thứ tự y hệt đọc từng ảnh`);
    ok(Object.keys(A.img).length === A.recs.length && JSON.stringify(A.img) === JSON.stringify(B.img), `${n}: ảnh lưu y hệt từng byte`); ok(A.fail === B.fail && /z_hong/.test(B.fail) && A.msg === B.msg, `${n}: ảnh lỗi và dòng tổng kết như cũ`); };
  const [B, C, D] = await Promise.all([run('nhiều ảnh', () => { }),
    // luồng nền nhận việc rồi im lặng
    run('luồng nền treo', () => { window.__scanWait = 400; const W = Worker; let k = 0; window.Worker = function (u) { const w = new W(u); if (k++ % 2) w.postMessage = () => { }; return w; }; }),
    run('luồng nền hỏng', () => { window.Worker = function () { throw new Error('không có Worker'); }; })]);
  cmp(B, 'nhiều ảnh'); cmp(C, 'luồng nền treo'); cmp(D, 'luồng nền hỏng');
  await b.close(); fs.rmSync(tmp, { recursive: true });
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
