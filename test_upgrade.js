// Mô phỏng cập nhật phiên bản trên cùng một máy (cùng origin, cùng localStorage)
// Chạy: node test_upgrade.js <thư mục chứa các bản index.html cũ theo mã commit + new.html> – kiểm tra cập nhật bản mới và mở 2 cửa sổ không làm mất lớp
const { chromium, devices } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const [, , verDir] = process.argv;
let cur = '';
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/' || u === '/index.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return r.end(fs.readFileSync(path.join(verDir, cur + '.html'))); } r.writeHead(404); r.end(); }).listen(8765);
const cls = p => p.evaluate(() => { const S = window.__app.S(); return { ver: (window.APP_VER || {}).version, nam: S.nam, classes: Object.keys(S.classes), lopBy: S.lopBy && Object.fromEntries(Object.entries(S.lopBy).map(([k, v]) => [k, Object.keys(v)])), raw: Object.keys(JSON.parse(localStorage.getItem('omr_cfg') || '{}')) }; });
async function addCls(p, name) {
  await p.evaluate(() => { const s = document.querySelector('#setSeg [data-seg=lop]'); if (s) { document.querySelector('nav button[data-tab=tSet]').click(); s.click(); } document.querySelectorAll('details').forEach(d => d.open = true); });
  await p.fill('#newCls', name); await p.fill('#newList', '1\tA\n2\tB\n3\tC'); await p.click('#btnAddCls'); await p.waitForTimeout(200);
}
(async () => {
  const b = await chromium.launch();
  for (const [label, seq, addAt] of [
    ['2.2.2 → 2.3.0 → 2.3.1 → 2.3.2', ['01bc469', 'd41a391', '21d5cae', 'c65535d'], 0],
    ['2.3.1 (thêm lớp) → 2.3.2', ['21d5cae', 'c65535d'], 0],
    ['2.3.0 (thêm lớp) → 2.3.1 → 2.3.2 → mới', ['d41a391', '21d5cae', 'c65535d', 'new'], 0], ['2.2.2 (thêm lớp) → mới', ['01bc469', 'new'], 0], ['2.9.2 (thêm lớp) → mới', ['6fd9d74', 'new'], 0]]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'] }); await ctx.route('**/sw.js', r => r.abort());
    const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => console.log('  JS', e.message));
    console.log('== ' + label);
    for (let i = 0; i < seq.length; i++) {
      cur = seq[i]; await p.goto('http://localhost:8765/'); await p.waitForTimeout(400);
      if (i === addAt) { await addCls(p, '10A2'); await addCls(p, '10A3'); }
      console.log('  ', JSON.stringify(await cls(p)));
    }
    await ctx.close();
  }
  for (const [label, oldV] of [['cửa sổ cũ là bản mới (đứng yên lâu)', 'new'], ['cửa sổ cũ là bản 2.3.1 (chưa cập nhật)', '21d5cae']]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'] }); await ctx.route('**/sw.js', r => r.abort());
    console.log('== hai cửa sổ: ' + label);
    cur = oldV; const a = await ctx.newPage(); a.on('dialog', d => d.accept()); await a.goto('http://localhost:8765/'); await a.waitForTimeout(400);
    cur = 'new'; const c = await ctx.newPage(); c.on('dialog', d => d.accept()); await c.goto('http://localhost:8765/'); await c.waitForTimeout(400);
    await addCls(c, '10A2'); await addCls(c, '10A3');
    await a.evaluate(() => { const t = document.querySelector('#optSound'); t.click(); });
    await a.waitForTimeout(200);
    console.log('  cửa sổ cũ thấy:', JSON.stringify((await cls(a)).classes));
    await c.reload(); await c.waitForTimeout(300); console.log('  cửa sổ mới sau khi tải lại:', JSON.stringify((await cls(c)).classes));
    await addCls(a, '10A4'); await c.reload(); await c.waitForTimeout(300); console.log('  cửa sổ cũ thêm 10A4 → mới thấy:', JSON.stringify((await cls(c)).classes));
    await ctx.close();
  }
  await b.close(); srv.close();
})();
