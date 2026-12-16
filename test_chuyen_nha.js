// Kiểm thử chuyển nhà dữ liệu (địa chỉ cũ → địa chỉ mới Lớp Vui), giả lập 2 địa chỉ bằng 2 máy chủ cục bộ:
// node test_chuyen_nha.js <index.html> <đáp án .xlsx Mẫu 6> <danh sách kì thi .xlsx> <thư mục ảnh scan Mẫu 6>
const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http');
const [, , html, key, ds, dir] = process.argv;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort().slice(0, +process.env.N || 6).map(f => dir + '/' + f);
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
const CU = 'http://127.0.0.1:8771', MOI = 'http://localhost:8772/';
const serve = port => http.createServer((q, r) => { const u = q.url.split('?')[0];
  if (u === '/' || u === '/index.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(fs.readFileSync(html)); }
  r.writeHead(404); r.end(); }).listen(port);
const snap = p => p.evaluate(async () => { const A = window.__app, S = A.S(), R = A.R();
  const cnt = s => new Promise(res => { const q = indexedDB.open('omr_img'); q.onsuccess = () => { const t = q.result.transaction(s).objectStore(s).count(); t.onsuccess = () => res(t.result); }; });
  return { ten: S.ten, nam: S.nam, lop: Object.keys(S.classes || {}), bai: R.length, diem: R.map(r => A.score(r).diem).join(','), anh: await cnt('img'), hist: await cnt('hist') }; });
(async () => {
  const s1 = serve(8771), s2 = serve(8772);
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(o => { window.NHA_TEST = o; }, { bat: true, cu: [CU], moi: MOI });
  const errs = []; ctx.on('page', pg => pg.on('pageerror', e => errs.push(e.message)));
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  // địa chỉ cũ: chấm 1 đợt, cất vào Lịch sử, chấm tiếp đợt thứ 2
  await p.goto(CU); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  ok(await p.isVisible('#nhaBanner') && /chuyển sang địa chỉ mới/.test(await p.textContent('#nhaBanner')), 'địa chỉ cũ hiện dải "App đã chuyển sang địa chỉ mới"');
  const dot = async (ten, imgs) => {
    await p.evaluate(() => { document.querySelector('nav button[data-tab=tSet]').click(); document.querySelector('#setSeg [data-seg=dot]')?.click(); });
    await p.click('#btnNewDot'); await p.fill('#stTen', ten); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
    await p.setInputFiles('#keyFile', key); await p.waitForTimeout(600); await p.click('#keyImport [data-imp=replace]'); await p.waitForTimeout(300);
    await p.click('#btnEdSave'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#addBox').open = true);
    if (!(await p.evaluate(() => Object.keys(window.__app.S().classes || {}).includes('KHỐI 10')))) {
      await p.fill('#newCls', 'KHỐI 10'); await p.setInputFiles('#clsFile', ds); await p.waitForTimeout(800);
      if (await p.isVisible('#askModal.show')) await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
      await p.click('#btnAddCls'); await p.waitForTimeout(500);
    } else await p.evaluate(() => { const c = [...document.querySelectorAll('[data-tick], input[type=checkbox]')].find(x => /KHỐI 10/.test(x.closest('label,div')?.textContent || '')); if (c && !c.checked) c.click(); });
    await p.click('#btnStartCham'); await p.waitForTimeout(300);
    await p.setInputFiles('#fileIn', imgs); await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 120000 });
  };
  await dot('Đợt A', files.slice(0, 3));
  await p.evaluate(async () => { await window.__app.finishDot(window.__app.S().dotId); });
  await dot('Đợt B', files.slice(3));
  const cu0 = await snap(p); console.log('  cũ:', JSON.stringify(cu0));
  ok(cu0.bai === files.length - 3 && cu0.hist >= 1 && cu0.anh >= files.length, 'địa chỉ cũ có 2 đợt, ' + files.length + ' ảnh');
  // bấm chuyển: mở trang mới, nhận dữ liệu, tự tải lại
  const [np] = await Promise.all([ctx.waitForEvent('page'), p.click('#nhaBanner [data-nha=go]')]);
  np.on('dialog', d => d.accept());
  await p.waitForFunction(() => /Đã chuyển xong/.test(document.querySelector('#toast').textContent), null, { timeout: 120000 });
  await np.waitForLoadState(); await np.waitForTimeout(1500);
  const moi = await snap(np); console.log('  mới:', JSON.stringify(moi));
  ok(np.url() === MOI, 'trang mới bỏ dấu #nhan-du-lieu: ' + np.url());
  ok(moi.ten === cu0.ten && moi.bai === cu0.bai && moi.diem === cu0.diem && moi.anh === cu0.anh && moi.hist === cu0.hist && JSON.stringify(moi.lop) === JSON.stringify(cu0.lop), 'địa chỉ mới có đủ đợt, lớp, bài, điểm, ảnh y như cũ');
  ok(await np.evaluate(() => window.__app.doneDots().some(d => d.ten === 'Đợt A')), 'Lịch sử ở địa chỉ mới có Đợt A');
  const img1 = await np.evaluate(async () => { const r = window.__app.R()[0]; return new Promise(res => { const q = indexedDB.open('omr_img'); q.onsuccess = () => { const t = q.result.transaction('img').objectStore('img').get(r.id); t.onsuccess = () => res(t.result && t.result.size); }; }); });
  ok(img1 > 10000, 'ảnh bài mở được ở địa chỉ mới (' + img1 + ' byte)');
  ok(/Đã chuyển dữ liệu/.test(await p.textContent('#nhaBanner')), 'địa chỉ cũ báo đã chuyển, vẫn giữ dữ liệu');
  const cu1 = await snap(p); ok(JSON.stringify(cu1) === JSON.stringify(cu0), 'dữ liệu ở địa chỉ cũ không đổi');
  ok(!(await np.isVisible('#nhaBanner')), 'địa chỉ mới không hiện dải chuyển nhà');
  // chuyển lại khi địa chỉ mới đã có dữ liệu: hỏi, chọn Huỷ thì giữ nguyên
  await np.close();
  const [np2] = await Promise.all([ctx.waitForEvent('page'), p.click('#nhaBanner [data-nha=go]')]);
  await np2.waitForSelector('#askModal.show', { timeout: 15000 });
  ok(/đã có dữ liệu/.test(await np2.textContent('#askBody')), 'địa chỉ mới đã có dữ liệu thì hỏi trước khi thay');
  await np2.click('#askModal [data-ask="1"]');
  await p.waitForFunction(() => /huỷ/i.test(document.querySelector('#toast').textContent), null, { timeout: 10000 });
  const moi2 = await snap(np2); ok(JSON.stringify(moi2) === JSON.stringify(moi), 'chọn Huỷ: dữ liệu ở địa chỉ mới giữ nguyên');
  // địa chỉ không nằm trong danh sách cũ không gửi được dữ liệu vào
  const lạ = await np2.evaluate(() => new Promise(res => { window.postMessage({ lv: 'nha', t: 'goi', i: 0, n: 1, g: { t: 'ls', d: { omr_res: '[]' } } }, '*'); setTimeout(() => res(window.__app.R().length), 500); }));
  ok(lạ === moi.bai, 'tin nhắn từ địa chỉ lạ bị bỏ qua');
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close(); s1.close(); s2.close();
})();
