// Kiểm thử Thùng rác + đồng bộ 2 máy (máy chủ giả như test_sync.js): node test_thung_rac.js <index.html tuyệt đối> [thư mục lưu hình]
const src = require('fs').readFileSync(__dirname + '/test_sync.js', 'utf8').split('const hist = p')[0].replace('const [, , html, imgRoot, shots, oldHtml] = process.argv;', 'const [, , html, shots] = process.argv, imgRoot = "", oldHtml = "";');
module.paths.push(...require('module').globalPaths); eval(src + '\n;(' + main + ')()');
async function main() {
  const until = (p, fn, arg, t) => p.waitForFunction(fn, arg, { timeout: t || 15000, polling: 200 }).then(() => true, () => false);
  const dong = p => p.evaluate(() => document.querySelector('#acctModal').classList.remove('show'));
  const sync = p => p.evaluate(async () => { for (let i = 0; i < 40; i++) { const s = window.__sync.SY; if (!s.busy) break; await new Promise(r => setTimeout(r, 100)); } await window.__sync.syncNow(); });
  const doi = async (...ps) => { for (const p of ps) await sync(p); for (const p of ps) await sync(p); };
  const nR = p => p.evaluate(() => window.__app.R().length);
  const kv = (p, t) => p.evaluate(t => window.__app.rac.all().then(a => a.map(e => [e.vi, e.R.length, e.ca])), t);
  const ls = async p => { await p.evaluate(() => document.querySelector('nav button[data-tab=tLs]').click()); await p.waitForTimeout(400); };
  const b = await chromium.launch();
  try {
  const A = await device(b, 'A', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await A.click('#acct'); await A.fill('#acEmail', 'thay@test.vn'); await A.fill('#acPw', '123456'); await A.click('[data-ac=up]'); await until(A, () => !!window.__sync.SY.dk); await dong(A);
  // đợt 11: hai lớp, 12 bài, mỗi bài có ảnh
  await A.evaluate(async () => {
    const a = window.__app; await a.newDot({ ten: 'Kiểm tra cuối HKI - Lớp 11', tpl: 'tn20_4' }); const S = a.S(), ds = n => Array.from({ length: n }, (_, i) => ({ stt: i + 1, name: 'HS ' + (i + 1) }));
    S.classes['11A1'] = ds(6); S.classes['11A2'] = ds(6); S.lops = ['11A1', '11A2']; S.keysBy.tn20_4 = { 101: { p1: 'ABCDABCDABCDABCDABCD', p2: [], p3: [] } };
    for (let i = 0; i < 12; i++) { const id = 'r' + i; a.R().push({ id, tpl: 'tn20_4', cls: i < 6 ? '11A1' : '11A2', stt: String(i % 6 + 1).padStart(2, '0'), ma: '101', t: Date.now(), src: id + '.jpg', read: { stt: String(i % 6 + 1).padStart(2, '0'), ma: '101', p1: 'ABCDABCDABCDABCDABCD'.split(''), p2: [], p3: [] }, edits: {} }); await a.rac.anh(id, new Blob(['x'.repeat(1000)])); }
    a.rac.luu();
  });
  const B = await device(b, 'B', Object.assign({}, devices['iPhone 13'], { defaultBrowserType: undefined }));
  await sync(A); await B.click('#acct'); await B.fill('#acEmail', 'thay@test.vn'); await B.fill('#acPw', '123456'); await B.click('[data-ac=in]');
  ok(await until(B, () => window.__app.R().length === 12), 'máy B nhận đủ 12 bài'); await dong(B);
  const d0 = await A.evaluate(() => window.__app.S().dotId);

  // 1. A xoá một lớp → B mất theo nhưng có trong Thùng rác → B lấy lại → A cũng có lại
  await A.evaluate(() => window.__app.rac.xoa(window.__app.R().filter(r => r.cls === '11A1').map(r => r.id))); await doi(A, B);
  ok(await nR(A) === 6 && await nR(B) === 6, 'A xoá 6 bài lớp 11A1 → B còn 6 bài');
  ok(JSON.stringify(await kv(B)) === '[["máy khác xoá",6,false]]', 'B có 6 bài trong Thùng rác, lý do máy khác xoá');
  await ls(A); await ls(B); ok(/6 bài · Kiểm tra cuối HKI - Lớp 11/.test(await A.textContent('#racBox')) && /còn đủ ảnh/.test(await A.textContent('#racBox')), 'A: Thùng rác ghi 6 bài, còn đủ ảnh'); ok(/chỉ còn điểm/.test(await B.textContent('#racBox')), 'B: ghi chỉ còn điểm');
  await shot(A, 'rac_may_tinh'); await B.locator('#racBox').scrollIntoViewIfNeeded(); await B.evaluate(() => { const t = document.querySelector('#toast'); if (t) t.style.visibility = 'hidden'; }); await shot(B, 'rac_dien_thoai'); await B.evaluate(() => { const t = document.querySelector('#toast'); if (t) t.style.visibility = ''; });
  await B.click('[data-rac=lai]'); await until(B, () => window.__app.R().length === 12); await doi(B, A);
  ok(await nR(A) === 12 && await nR(B) === 12, 'B lấy lại → cả hai máy đủ 12 bài'); await ls(A); ok(!(await A.isVisible('[data-rac=lai]')), 'A: Thùng rác không còn bày bài đã có lại');
  ok(await A.evaluate(() => window.__app.rac.coAnh('r0')), 'ảnh bài lấy lại còn trên máy A');
  await doi(A, B); ok(await nR(A) === 12 && await nR(B) === 12, 'đồng bộ thêm lượt nữa vẫn đủ 12');

  // 2. Máy A tự mất hết bài (không bấm xoá) → không xoá ở B, A được trả lại
  await A.evaluate(() => { window.__app.R().length = 0; window.__app.rac.luu(); }); await doi(A, B);
  ok(await nR(A) === 12 && await nR(B) === 12, 'A tự mất 12 bài → lấy lại từ máy chủ, B không mất bài nào');
  // 2b. mất cả bộ nhớ của app rồi mở lại
  await A.evaluate(() => { ['omr_cfg', 'omr_res'].forEach(k => localStorage.removeItem(k)); }); await A.reload(); await until(A, () => !!window.__sync.SY.dk); await doi(A, B);
  ok(await A.evaluate(async i => window.__app.S().dotId === i ? window.__app.R().length : ((await window.__app.histAll()).find(d => d.id === i) || { R: [] }).R.length, d0) === 12 && await nR(B) === 12, 'A mất bộ nhớ → đợt về lại đủ 12 bài, B nguyên vẹn');

  // 3. xoá hẳn: không sống lại sau đồng bộ
  await B.evaluate(() => window.__app.rac.xoa(['r0', 'r1'])); await ls(B); await B.click('[data-rac=han]'); await B.click("[data-ask=\"0\"]"); await B.waitForTimeout(300); await doi(B, A); await doi(B, A);
  ok(await nR(B) === 10 && (await kv(B)).every(e => e[1] !== 2), 'B xoá hẳn 2 bài → vẫn 10 bài sau đồng bộ, không sống lại');

  // 4. xoá cả đợt → lấy lại cả đợt có đáp án
  await B.evaluate(i => window.__app.rac.xoaDot(i), d0); await doi(B, A);
  ok(await B.evaluate(i => window.__app.histAll().then(h => !h.some(d => d.id === i) && window.__app.S().dotId !== i), d0) && await A.evaluate(i => window.__app.histAll().then(h => !h.some(d => d.id === i) && window.__app.S().dotId !== i), d0), 'B xoá cả đợt → hai máy đều không còn đợt');
  await ls(A); await A.locator('.rac', { hasText: '10 bài' }).locator('[data-rac=lai]').click(); await A.waitForTimeout(800); await doi(A, B);
  const xem = i => (window.__app.S().dotId === i ? Promise.resolve({ R: window.__app.R(), keysBy: window.__app.S().keysBy, lops: window.__app.S().lops }) : window.__app.histAll().then(h => h.find(d => d.id === i) || { R: [], keysBy: {}, lops: [] })).then(d => [d.R.length, Object.keys(d.keysBy.tn20_4 || {}).join(), d.lops.length].join('|'));
  ok(await A.evaluate(xem, d0) === '10|101|2' && await B.evaluate(xem, d0) === '10|101|2', 'A lấy lại → cả hai máy có lại đợt: 10 bài, đáp án, 2 lớp');

  // 5. quá 30 ngày thì dọn, kèm ảnh
  await A.evaluate(async () => { await window.__app.rac.gia(31); await window.__app.rac.don(); });
  ok((await kv(A)).length === 0, 'quá 30 ngày: Thùng rác tự dọn');
  // 6. chấm thêm đúng lúc đang đồng bộ → không mất bài
  const n0 = await B.evaluate(async i => { if (window.__app.S().dotId !== i) await window.__app.activate(i); return window.__app.R().length; }, d0); await doi(B, A);
  if (await A.evaluate(i => window.__app.S().dotId !== i, d0)) await A.evaluate(i => window.__app.activate(i), d0);
  await A.evaluate(() => window.__app.rac.xoa(['r5'])); await sync(A);
  await B.evaluate(async () => { const p = window.__sync.syncNow(); for (let i = 0; i < 40; i++) { window.__app.R().push({ id: 'm' + i, tpl: 'tn20_4', cls: '11A1', stt: '01', ma: '101', t: Date.now(), read: { stt: '01', ma: '101', p1: [], p2: [], p3: [] }, edits: {} }); window.__app.rac.luu(); await new Promise(r => setTimeout(r, 3)); } await p; }); await doi(B, A);
  ok(await nR(B) === n0 - 1 + 40 && await nR(A) === n0 - 1 + 40, `chấm 40 bài đúng lúc đang đồng bộ: không mất bài nào (${await nR(B)}/${n0 + 39})`);
  const errs = [...A.errs, ...B.errs]; ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  } catch (e) { ok(false, 'lỗi: ' + e.message.slice(0, 400)); }
  await b.close(); srv.close();
}
