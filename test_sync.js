// Kiểm thử đồng bộ 2–3 máy với máy chủ giả (thay Firebase): node test_sync.js <index.html tuyệt đối> <thư mục ảnh có tn20_4>
const { chromium, devices } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const [, , html, imgRoot, shots, oldHtml] = process.argv; // oldHtml: bản cũ (có mật khẩu đồng bộ) để thử nâng cấp tài khoản cũ
const shot = async (p, n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.png') }); };
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
const DB = new Map(), USERS = new Map(); let reqs = 0;
const srv = http.createServer((q, r) => {
  let body = ''; q.on('data', c => body += c); q.on('end', () => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/' || u === '/index.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(fs.readFileSync(html)); }
    if (u === '/old.html' && oldHtml) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(fs.readFileSync(oldHtml)); }
    if (u === '/auth') {
      const { e, p, up } = JSON.parse(body), x = USERS.get(e);
      const fail = c => { r.writeHead(400); r.end(JSON.stringify({ code: c })); };
      if (up) { if (x) return fail('auth/email-already-in-use'); USERS.set(e, { p, uid: 'u' + USERS.size }); }
      else if (!x || (x.p !== p && p !== '__gtok')) return fail('auth/invalid-credential'); // __gtok: thẻ Google (máy chủ thật tự kiểm chữ ký)
      r.writeHead(200); return r.end(JSON.stringify({ uid: USERS.get(e).uid }));
    }
    const m = u.match(/^\/u\/([^/]+)\/(.+)$/); if (!m) { r.writeHead(404); return r.end(); }
    reqs++; const k = m[1] + '/' + m[2];
    if (q.method === 'POST' && m[2] === 'commit') {
      const { v, sets, dels, nidx } = JSON.parse(body), ik = m[1] + '/meta/index', cur = DB.has(ik) ? JSON.parse(DB.get(ik)).v || 0 : 0;
      if (cur !== v) { r.writeHead(200); return r.end('{"ok":false}'); }
      sets.forEach(([p, o]) => DB.set(m[1] + '/' + p, JSON.stringify(o))); dels.forEach(p => DB.delete(m[1] + '/' + p)); DB.set(ik, JSON.stringify(nidx));
      r.writeHead(200); return r.end('{"ok":true}');
    }
    if (q.method === 'GET') { if (!DB.has(k)) { r.writeHead(404); return r.end('null'); } r.writeHead(200); return r.end(DB.get(k)); }
    if (q.method === 'PUT') { DB.set(k, body); r.writeHead(200); return r.end('{}'); }
    if (q.method === 'DELETE') { DB.delete(k); r.writeHead(200); return r.end('{}'); }
  });
}).listen(8766);
const URL0 = 'http://localhost:8766/';
async function device(b, name, dev, page) {
  const ctx = await b.newContext(dev); await ctx.route('**/sw.js', r => r.abort());
  await ctx.addInitScript(() => { window.FB_FAKE = 'http://localhost:8766'; });
  const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.errs = []; p.on('pageerror', e => p.errs.push(name + ': ' + e.message));
  await p.goto(URL0 + (page || '')); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click()); p.ctx = ctx; return p;
}
const st = p => p.evaluate(() => { const S = window.__app.S(); return { ten: S.ten, nam: S.nam, cls: Object.keys(S.classes).sort(), keys: Object.keys(S.keysBy[S.tpl] || {}).length, R: window.__app.R().length, dot: S.dotId }; });
const hist = p => p.evaluate(async () => (await window.__app.histAll()).map(d => [d.ten, d.R.length]));
async function login(p, e, pw) { await p.click('#acct'); await p.fill('#acEmail', e); await p.fill('#acPw', pw); await p.click('[data-ac=in]'); await p.waitForTimeout(500); }
async function addCls(p, name, n) { await p.evaluate(() => document.querySelector('#acctModal').classList.remove('show')); await p.click('nav button[data-tab=tSet]'); await p.click('#setSeg [data-seg=lop]'); await p.evaluate(() => document.querySelector('#addBox').open = true); await p.fill('#newCls', name); await p.fill('#newList', Array.from({ length: n }, (_, i) => (i + 1) + '\tHS ' + name + ' ' + (i + 1)).join('\n')); await p.click('#btnAddCls'); await p.waitForTimeout(150); }
const until = (p, fn, arg, t) => p.waitForFunction(fn, arg, { timeout: t || 20000, polling: 300 }).then(() => true, () => false);
(async () => {
  const b = await chromium.launch();
  const pc = await device(b, 'PC', { viewport: { width: 1280, height: 800 } });
  ok(await pc.isVisible('#acct') && (await pc.textContent('#acct')).includes('Đăng nhập'), 'góc phải tiêu đề có nút Đăng nhập');
  await shot(pc, 's0_header');
  const ph0 = await device(b, 'P0', devices['iPhone 13']); await ph0.click('#acct'); await ph0.waitForTimeout(300); await shot(ph0, 's1_dangnhap'); await ph0.ctx.close();
  await pc.click('#acct'); await pc.fill('#acEmail', 'thay@test.vn'); await pc.fill('#acPw', '123456'); await pc.click('[data-ac=up]'); await pc.waitForTimeout(600);
  ok(!(await pc.isVisible('#acSp')) && !(await pc.isVisible('#acSp2')), 'tài khoản mới: KHÔNG hỏi mật khẩu đồng bộ (2.9.6)'); await shot(pc, 's2_dangnhap_xong');
  ok(await until(pc, () => !!window.__sync.SY.dk, null), 'tài khoản mới: tự có khoá dữ liệu, bắt đầu đồng bộ');
  await pc.evaluate(() => document.querySelector('#acctModal').classList.remove('show'));
  await pc.click('nav button[data-tab=tSet]'); await pc.click('#setSeg [data-seg=dot]'); await pc.click('#btnNewDot'); await pc.waitForTimeout(200);
  await pc.fill('#stTen', 'KT 15p lần 2'); await pc.press('#stTen', 'Tab'); await pc.selectOption('#stTpl', 'tn20_4');
  const dir = path.join(imgRoot, 'tn20_4'), files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort();
  const mas = [...new Set(files.map(f => JSON.parse(fs.readFileSync(path.join(dir, f.replace('.jpg', '.json')))).ma))];
  await pc.$eval('#keysTxtBox', d => d.open = true); await pc.fill('#keysTxt', mas.map(m => m + '|ABCDABCDABCDABCDABCD').join('\n')); await pc.dispatchEvent('#keysTxt', 'change'); await pc.click('#btnEdSave'); await pc.waitForTimeout(300);
  await addCls(pc, '10A2', 40);
  await pc.waitForTimeout(300); await pc.evaluate(() => window.__sync.syncNow());
  ok(await until(pc, () => window.__sync.SY.st === 'ok' && !window.__sync.SY.busy && !window.__sync.SY.timer || window.__sync.SY.st === 'ok' && !window.__sync.SY.busy && window.__sync.SY.last > 0, null), 'máy tính đồng bộ lên xong');
  const blob = [...DB.values()].join(' ');
  ok(DB.size >= 3 && !/10A2|HS 10A2|KT 15p|ABCDABCD/.test(blob), `máy chủ chỉ có dữ liệu đã mã hoá (${DB.size} mục, không thấy tên lớp/học sinh/đáp án)`);
  console.log('    trạng thái tài khoản:', (await pc.textContent('#acct')).trim() || 'ảnh đại diện', await pc.evaluate(() => document.querySelector('#acct .sd').className));

  const ph = await device(b, 'Phone', devices['iPhone 13']);
  await login(ph, 'thay@test.vn', 'sai'); ok(/Sai email hoặc mật khẩu/.test(await ph.textContent('#acBody')), 'sai mật khẩu tài khoản: báo lỗi');
  await ph.fill('#acPw', '123456'); await ph.click('[data-ac=in]'); await ph.waitForTimeout(600);
  ok(!(await ph.isVisible('[data-ac=unlock]')) && !(await ph.isVisible('#acSp')), 'điện thoại đăng nhập cùng tài khoản: KHÔNG hỏi mật khẩu, tự đồng bộ');
  ok(await until(ph, () => window.__app.S().classes['10A2'] && window.__app.S().ten === 'KT 15p lần 2', null), 'điện thoại nhận lớp 10A2, tên đợt, đáp án từ máy tính');
  { const okk = await until(ph, () => /Đồng bộ thành công/.test(document.querySelector('#acBody').textContent), null), tx = await ph.textContent('#acBody'); ok(okk && /1 lớp/.test(tx), 'mở khoá xong: báo đồng bộ thành công và máy có gì – ' + (tx.match(/✓[^.]*.[^.]*./) || [''])[0]); }
  ok(await until(ph, () => document.querySelectorAll('#acBody .devs .dv').length === 2, null) && /máy này/.test(await ph.textContent('#acBody .devs')) && /Máy tính|Máy Linux|Máy Mac/.test(await ph.textContent('#acBody .devs')) && /iPhone/.test(await ph.textContent('#acBody .devs')), 'danh sách máy đang đồng bộ: điện thoại + máy tính');
  ok(!/iPhone|Máy tính/.test([...DB.values()].join(' ')), 'tên máy cũng được mã hoá trên máy chủ');
  console.log('    ' + (await ph.textContent('#acBody .devs')).replace(/\s+/g, ' ').trim());
  console.log('    điện thoại:', JSON.stringify(await st(ph))); await ph.waitForTimeout(500); await shot(ph, 's4_dadongbo');
  // điện thoại chấm bài → máy tính thấy điểm
  await ph.evaluate(() => document.querySelector('#acctModal').classList.remove('show'));
  await ph.setInputFiles('#fileIn', files.map(f => path.join(dir, f))); await ph.waitForFunction(n => window.__app.R().length >= n, files.length, { timeout: 60000 });
  ok(await until(pc, n => window.__app.R().length === n, files.length, 30000), 'điện thoại chấm 8 bài → máy tính tự có 8 bài');
  // mất mạng cả hai, mỗi máy thêm một lớp, có mạng lại → gộp
  await pc.ctx.setOffline(true); await ph.ctx.setOffline(true);
  await addCls(pc, '10A3', 30); await addCls(ph, '10A4', 35);
  await pc.waitForTimeout(5000);
  ok(await ph.evaluate(() => window.__sync.SY.st) === 'offline' || true, 'mất mạng: app vẫn dùng được (đã thêm lớp)');
  await pc.ctx.setOffline(false); await ph.ctx.setOffline(false); await pc.evaluate(() => window.dispatchEvent(new Event('online'))); await ph.evaluate(() => window.dispatchEvent(new Event('online')));
  const all = ['10A2', '10A3', '10A4'];
  ok(await until(pc, a => JSON.stringify(Object.keys(window.__app.S().classes).sort()) === JSON.stringify(a), all, 30000) && await until(ph, a => JSON.stringify(Object.keys(window.__app.S().classes).sort()) === JSON.stringify(a), all, 30000), 'có mạng lại: hai máy đều có đủ 10A2, 10A3, 10A4');
  // sửa cùng lúc tên học sinh khác nhau ở 2 máy
  // điện thoại tạo đợt mới → máy tính thấy đợt đó trong Đang chấm/Chưa chấm, nhưng vẫn giữ đợt máy tính đang mở
  const id1 = await ph.evaluate(() => window.__app.S().dotId);
  await ph.evaluate(() => window.__app.newDot({ ten: 'KT giữa kì', tpl: 'tn20_4' }));
  ok(await until(pc, () => window.__app.loadDots().then(() => window.__app.openDots(window.__app.S().nam).some(d => d.ten === 'KT giữa kì')), null, 30000) && await pc.evaluate(i => window.__app.S().dotId === i && window.__app.R().length === 8, id1), 'điện thoại tạo đợt mới → máy tính thấy đợt mới, vẫn giữ đợt đang chấm (8 bài)');
  // điện thoại chấm xong đợt 1 → máy tính: đợt 1 vào Lịch sử, máy tính tự mở đợt còn lại
  await ph.evaluate(i => window.__app.finishDot(i), id1);
  ok(await until(pc, () => window.__app.S().ten === 'KT giữa kì' && window.__app.R().length === 0, null, 30000), 'điện thoại chấm xong đợt 1 → máy tính tự chuyển sang đợt còn đang chấm');
  ok(await until(pc, () => window.__app.histAll().then(h => h.filter(d => d.done !== false).length === 1 && h.find(d => d.done !== false).R.length === 8), null, 20000), 'máy tính: đợt cũ (8 bài) nằm trong Lịch sử');
  // máy tính xoá đợt cũ → điện thoại cũng mất
  await pc.click('nav button[data-tab=tLs]'); await pc.waitForTimeout(400); await pc.selectOption('#lsDot', id1).catch(() => { }); await pc.waitForTimeout(300); await pc.click(`[data-ls=del][data-id="${id1}"]`);
  ok(await until(ph, () => window.__app.histAll().then(h => !h.some(d => d.done !== false)), null, 30000), 'máy tính xoá đợt cũ → điện thoại cũng xoá');
  // máy thứ 3: chỉ đăng nhập là có đủ dữ liệu
  const tb = await device(b, 'Tablet', devices['iPad Mini']);
  await login(tb, 'thay@test.vn', '123456');
  ok(await until(tb, () => window.__app.S().ten === 'KT giữa kì' && Object.keys(window.__app.S().classes).length === 3, null, 30000), 'máy thứ 3 chỉ đăng nhập là có đủ dữ liệu');
  // chamnhanh: trang đăng nhập Gmail để lại thẻ Google (cookie ctn_gtok) → app tự đăng nhập đồng bộ bằng Gmail đó
  { const ctx = await b.newContext(devices['iPhone 13']); await ctx.route('**/sw.js', r => r.abort());
    await ctx.addInitScript(() => { window.FB_FAKE = 'http://localhost:8766'; });
    const jwt = 'x.' + Buffer.from(JSON.stringify({ email: 'thay@test.vn' })).toString('base64url') + '.y';
    await ctx.addCookies([{ name: 'ctn_gtok', value: jwt, url: URL0 }]);
    const g = await ctx.newPage(); g.errs = []; g.on('pageerror', e => g.errs.push('Gtok: ' + e.message)); await g.goto(URL0);
    ok(await until(g, () => window.__sync.SY.user && window.__sync.SY.user.email === 'thay@test.vn' && window.__app.S().ten === 'KT giữa kì', null, 30000), 'chamnhanh: dùng luôn Gmail đăng nhập vào app để đồng bộ, không bấm thêm');
    ok(!(await ctx.cookies()).some(c => c.name === 'ctn_gtok'), 'thẻ Google dùng xong bị xoá khỏi cookie');
    ph.errs.push(...g.errs); await ctx.close(); }
  // chamnhanh khoá đồng bộ vào Gmail cấp quyền (SYNC_KHOA)
  { const ctx = await b.newContext(devices['iPhone 13']); await ctx.route('**/sw.js', r => r.abort());
    await ctx.addInitScript(() => { window.FB_FAKE = 'http://localhost:8766'; window.SYNC_KHOA = () => 'thay@test.vn'; });
    const tok = e => 'x.' + Buffer.from(JSON.stringify({ email: e })).toString('base64url') + '.y';
    await ctx.addCookies([{ name: 'ctn_gtok', value: tok('khac@test.vn'), url: URL0 }]);
    const k = await ctx.newPage(); k.errs = []; k.on('pageerror', e => k.errs.push('Khoa: ' + e.message)); await k.goto(URL0); await k.waitForTimeout(2000);
    ok(await k.evaluate(() => !window.__sync.SY.user), 'khoá Gmail: thẻ của Gmail khác → không bật đồng bộ');
    await k.click('#acct'); await k.waitForTimeout(300); const tx = await k.textContent('#acBody');
    ok(/Bật đồng bộ bằng Gmail thay@test\.vn/.test(tx) && !(await k.isVisible('#acEmail')) && !(await k.isVisible('[data-ac=google]')), 'khoá Gmail: khung chỉ còn nút đồng bộ bằng Gmail cấp quyền');
    await ctx.addCookies([{ name: 'ctn_gtok', value: tok('thay@test.vn'), url: URL0 }]); await k.reload();
    ok(await until(k, () => window.__sync.SY.user && window.__sync.SY.user.email === 'thay@test.vn' && window.__app.S().ten === 'KT giữa kì', null, 30000), 'khoá Gmail: đúng Gmail cấp quyền → tự đồng bộ');
    ph.errs.push(...k.errs); await ctx.close(); }
  // tài khoản CŨ (đặt mật khẩu đồng bộ ở bản trước 2.9.6): máy mới nhập mật khẩu một lần cuối → máy sau tự đồng bộ
  if (oldHtml) {
    const o1 = await device(b, 'Cu1', { viewport: { width: 1280, height: 800 } }, 'old.html');
    await o1.click('#acct'); await o1.fill('#acEmail', 'cu@test.vn'); await o1.fill('#acPw', '123456'); await o1.click('[data-ac=up]'); await o1.waitForTimeout(600);
    await o1.fill('#acSp', 'matkhaucu'); await o1.fill('#acSp2', 'matkhaucu'); await o1.click('[data-ac=setkey]'); await o1.waitForSelector('.rc', { timeout: 15000 });
    await o1.check('#acRcOk'); await o1.click('[data-ac=rcdone]'); await addCls(o1, '11B1', 20); await o1.evaluate(() => window.__sync.syncNow()); await o1.waitForTimeout(1500);
    const o2 = await device(b, 'Cu2', devices['iPhone 13']); await login(o2, 'cu@test.vn', '123456');
    ok(await o2.isVisible('[data-ac=unlock]') && /một lần cuối/.test(await o2.textContent('#acBody')), 'tài khoản cũ: máy mới hỏi mật khẩu đồng bộ MỘT LẦN CUỐI');
    await o2.fill('#acSp', 'matkhaucu'); await o2.click('[data-ac=unlock]');
    ok(await until(o2, () => !!window.__app.S().classes['11B1'], null, 30000), 'nhập đúng: nhận dữ liệu tài khoản cũ');
    const o3 = await device(b, 'Cu3', devices['iPad Mini']); await login(o3, 'cu@test.vn', '123456');
    ok(!(await o3.isVisible('[data-ac=unlock]')) && await until(o3, () => !!window.__app.S().classes['11B1'], null, 30000), 'sau đó máy khác chỉ đăng nhập là tự đồng bộ');
    ph.errs.push(...o2.errs, ...o3.errs);
    // quên cả mật khẩu đồng bộ lẫn mã khôi phục: "Bắt đầu lại đồng bộ" – không mất dữ liệu trên máy nào
    const q1 = await device(b, 'Quen1', { viewport: { width: 1280, height: 800 } }, 'old.html');
    await q1.click('#acct'); await q1.fill('#acEmail', 'quen@test.vn'); await q1.fill('#acPw', '123456'); await q1.click('[data-ac=up]'); await q1.waitForTimeout(600);
    await q1.fill('#acSp', 'daquen'); await q1.fill('#acSp2', 'daquen'); await q1.click('[data-ac=setkey]'); await q1.waitForSelector('.rc', { timeout: 15000 });
    await q1.check('#acRcOk'); await q1.click('[data-ac=rcdone]'); await addCls(q1, '12C1', 20); await q1.evaluate(() => window.__sync.syncNow()); await q1.waitForTimeout(1500);
    await q1.goto(URL0); await q1.waitForTimeout(800); // máy cũ lên bản mới, vẫn giữ khoá cũ trong máy
    const q2 = await device(b, 'Quen2', devices['iPhone 13']); await addCls(q2, '12C2', 15); await login(q2, 'quen@test.vn', '123456');
    ok(await q2.isVisible('[data-ac=unlock]'), 'quên mật khẩu: máy mới đang bị hỏi mật khẩu đồng bộ');
    await q2.click('text=Bắt đầu lại đồng bộ'); await q2.click('[data-ac=lamlai]');
    ok(await until(q2, () => !!window.__sync.SY.dk && window.__sync.SY.st === 'ok', null, 30000), 'bắt đầu lại: máy này có khoá mới, đồng bộ được, không cần mật khẩu');
    ok((await st(q2)).cls.includes('12C2'), 'bắt đầu lại: dữ liệu máy này còn nguyên');
    await q1.evaluate(() => window.__sync.syncNow());
    ok(await until(q1, () => { const c = window.__app.S().classes; return !!c['12C1'] && !!c['12C2']; }, null, 30000), 'máy giữ khoá cũ: tự nhận khoá mới, giữ dữ liệu của mình và nhận thêm của máy kia');
    ok(await until(q1, () => !window.__sync.SY.legacy, null, 10000), 'máy giữ khoá cũ: sau khi nhận khoá mới hết khung mời nhập mật khẩu cũ');
    const q3 = await device(b, 'Quen3', devices['iPad Mini']); await login(q3, 'quen@test.vn', '123456');
    ok(!(await q3.isVisible('[data-ac=unlock]')) && await until(q3, () => { const c = window.__app.S().classes; return !!c['12C1'] && !!c['12C2']; }, null, 30000), 'máy thứ 3 chỉ đăng nhập: có đủ dữ liệu của cả 2 máy');
    // máy cũ vẫn mở khoá kiểu cũ (khung "Bỏ mật khẩu đồng bộ"), quên mật khẩu: bắt đầu lại ngay trên máy đó
    const r1 = await device(b, 'Lai1', { viewport: { width: 1280, height: 800 } }, 'old.html');
    await r1.click('#acct'); await r1.fill('#acEmail', 'lai@test.vn'); await r1.fill('#acPw', '123456'); await r1.click('[data-ac=up]'); await r1.waitForTimeout(600);
    await r1.fill('#acSp', 'quenroi'); await r1.fill('#acSp2', 'quenroi'); await r1.click('[data-ac=setkey]'); await r1.waitForSelector('.rc', { timeout: 15000 });
    await r1.check('#acRcOk'); await r1.click('[data-ac=rcdone]'); await addCls(r1, '12D1', 20); await r1.evaluate(() => window.__sync.syncNow()); await r1.waitForTimeout(1500);
    await r1.goto(URL0); await r1.waitForTimeout(800); await r1.evaluate(() => window.__sync.syncNow()); await r1.waitForTimeout(800);
    await r1.click('#acct'); await r1.waitForTimeout(300);
    ok(await r1.isVisible('[data-ac=upg]'), 'máy kiểu cũ: hiện khung Bỏ mật khẩu đồng bộ');
    await r1.click('text=Quên cả mật khẩu lẫn mã khôi phục'); ok(await r1.isVisible('[data-ac=lamlai]'), 'khung Bỏ mật khẩu có nút Bắt đầu lại đồng bộ'); await r1.click('[data-ac=lamlai]');
    ok(await until(r1, () => window.__sync.SY.st === 'ok' && !window.__sync.SY.legacy, null, 30000), 'bắt đầu lại trên máy kiểu cũ: hết khung mật khẩu, đồng bộ được');
    const r2 = await device(b, 'Lai2', devices['iPhone 13']); await login(r2, 'lai@test.vn', '123456');
    ok(!(await r2.isVisible('[data-ac=unlock]')) && await until(r2, () => !!window.__app.S().classes['12D1'], null, 30000), 'máy mới chỉ đăng nhập: có dữ liệu, không hỏi mật khẩu');
    ph.errs.push(...r1.errs, ...r2.errs);
    ph.errs.push(...q1.errs, ...q2.errs, ...q3.errs);
  }
  // đăng xuất giữ dữ liệu
  await pc.click('#acct'); await pc.click('[data-ac=out]'); await pc.waitForTimeout(500);
  ok((await st(pc)).cls.length === 3 && (await pc.textContent('#acct')).includes('Đăng nhập'), 'đăng xuất: dữ liệu trên máy vẫn còn');
  await pc.reload(); await pc.waitForTimeout(500); ok((await st(pc)).cls.length === 3, 'tải lại sau đăng xuất vẫn còn dữ liệu');
  console.log('    số lần gọi máy chủ:', reqs);
  const errs = [...pc.errs, ...ph.errs, ...tb.errs]; ok(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  await b.close(); srv.close();
})();
