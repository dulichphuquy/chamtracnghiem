// Kiểm thử giao diện 3.0.5: kiểu màu, chuông, tải lại/cập nhật có %, mất mạng, cài app. node test_giao_dien.js <index.html tuyệt đối> [thư mục lưu ảnh]
// Tự dựng máy chủ nhỏ, gửi trang nhỏ giọt để thấy % chạy thật.
const { chromium } = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const [, , html, out] = process.argv, goc = path.dirname(html), trang = fs.readFileSync(html, 'utf8'), V = JSON.parse(fs.readFileSync(path.join(goc, 'version.json'), 'utf8'));
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
const moi = trang.replace(/(window\.APP_VER = \{"version": ?")[^"]+/, '$19.9.9');
const chay = async w => {
  const may = { ver: V, trang, kieu: '' }; // kieu: '' gửi nhỏ giọt, 'dut' đứt giữa chừng
  const srv = http.createServer(async (q, r) => { const u = new URL(q.url, 'http://x');
    if (u.pathname === '/version.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(may.ver)); }
    if (u.pathname === '/') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); const b = Buffer.from(may.trang); if (!u.searchParams.has('tai')) return r.end(b);
      for (let i = 0, k = Math.ceil(b.length / 20); i < b.length; i += k) { if (may.kieu === 'dut' && i > b.length * .45) return r.destroy(); r.write(b.subarray(i, i + k)); await new Promise(z => setTimeout(z, 50)); } return r.end(); }
    const f = path.join(goc, u.pathname); if (!f.startsWith(goc) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200); r.end(fs.readFileSync(f)); });
  await new Promise(z => srv.listen(0, z)); const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: w, height: 760 }, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, w + ' JS ' + e.message)); p.on('dialog', d => d.accept());
  if (w > 1000 ? true : false) await ctx.addInitScript(() => { window.DN_TEST = undefined; });
  const shot = async n => out && p.screenshot({ path: `${out}/${w}_${n}.png` }), vt = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('nav button, .gp > button, #btnCam')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }))), T = () => p.textContent('#toast');
  const mau = () => p.evaluate(() => [getComputedStyle(document.querySelector('header')).backgroundColor, getComputedStyle(document.body).backgroundImage, getComputedStyle(document.documentElement).getPropertyValue('--red')].join('|'));
  await p.goto(url); await p.waitForTimeout(1700); await p.click('nav [data-tab=tCham]');
  ok(await p.evaluate(() => { const h = document.querySelector('header h1'); return document.documentElement.scrollWidth <= innerWidth && h.scrollWidth <= h.clientWidth; }), w + ' thanh tiêu đề không tràn'); await shot('1');
  // kiểu màu: đổi, nhớ sau khi tải lại, không nháy
  const m0 = await mau(), hep = w <= 480; const moMau = async () => { if (hep) { await p.click('#btnThem'); await p.click('#menuMau'); } else await p.click('#btnMau'); };
  const tap = new Set([m0]); for (const k of ['xanh', 'tim', 'hong', 'chi']) { await moMau(); await p.click(`#bangMau [data-mau=${k}]`); const m = await mau(); ok(m.split('|')[2] === m0.split('|')[2] && m.split('|')[1] !== m0.split('|')[1], `${w} màu ${k}: nền đổi theo, màu báo sai giữ nguyên`); tap.add(m); }
  ok(tap.size === 5, w + ' đủ 5 kiểu khác nhau'); await p.reload(); ok(await p.evaluate(() => document.documentElement.dataset.mau) === 'chi', w + ' mở lại vẫn nhớ màu'); await p.waitForTimeout(1700); await moMau(); await shot('2-mau'); await p.click('#bangMau [data-mau=ngoc]'); ok(await mau() === m0, w + ' về lại Xanh ngọc');
  ok(await p.isHidden('#soTin') && await p.isHidden('#bangTin'), w + ' chưa có tin thì chuông không có số');
  // tải lại có %
  const v0 = await vt(); await p.click('#btnTai'); await p.waitForFunction(() => /^Đang tải lại app… ([3-7]\d)%/.test(document.querySelector('#bangTai').textContent)); await shot('3-tai-lai'); ok(await vt() === v0, w + ' ⟳ có %, nút đứng yên'); await p.waitForFunction(() => /Đã tải lại/.test(document.querySelector('#toast').textContent)); ok(true, w + ' tải lại xong, có báo');
  // mất mạng khi tải lại
  may.kieu = 'dut'; await p.waitForTimeout(1700); await p.click('#btnTai'); await p.waitForFunction(() => /mất mạng/.test(document.querySelector('#toast').textContent)); ok(await p.isHidden('#bangTai'), w + ' ⟳ đứt mạng: app vẫn chạy, có báo');
  // bản mới + tin riêng
  may.ver = Object.assign({}, V, { version: '9.9.9', tin: [{ id: 'a1', ngay: '02/01/2027', tieuDe: 'Video <b>mới</b>', noiDung: 'Nội dung', link: 'https://example.com/' }] });
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForSelector('#soTin:not([hidden])'); ok(await p.textContent('#soTin') === '2', w + ' chuông báo 2 tin'); await shot('4-chuong');
  await p.click('nav [data-tab=tCham]'); const v1 = await vt(); await p.click('#btnTin'); ok(await p.isHidden('#soTin') && (await p.textContent('#dsTin')).includes('Video <b>mới</b>'), w + ' mở chuông: hết số, tin riêng hiện dạng chữ'); await shot('5-tin');
  const cao = () => p.$eval('#upd', e => Math.round(e.getBoundingClientRect().height)), c0 = await cao();
  await p.click('#updGo'); await p.waitForFunction(() => /Mất mạng khi đang tải \(\d+%\)/.test(document.querySelector('#upd').textContent)); ok(Math.abs(await cao() - c0) <= 1 && await vt() === v1, w + ' cập nhật đứt mạng: giữ bản cũ, bảng và nút đứng yên'); await shot('6-mat-mang');
  may.kieu = ''; await p.click('#updGo'); await p.waitForFunction(() => /Đang tải bản mới… \d+%/.test(document.querySelector('#upd').textContent)); await p.waitForFunction(() => /Bản mới đang được đưa lên/.test(document.querySelector('#upd').textContent)); ok(true, w + ' trang chưa lên kịp bản mới: báo thử lại sau, không tải nhầm bản cũ');
  await p.click('#updLater'); ok(await p.isHidden('#bangTin'), w + ' Để sau thì đóng'); await p.click('#btnTin'); ok(await p.isVisible('#updGo'), w + ' mở chuông vẫn xem lại được'); await p.keyboard.press('Escape');
  // đang sửa dở thì hỏi
  await p.evaluate(() => window.__app.openEditor(null, true, { ten: 'Thử', tpl: 'tn20_4' })); await p.click('#btnTai'); ok(/chưa bấm Lưu đợt/.test(await p.textContent('#askModal')), w + ' đang tạo đợt dở: hỏi trước'); await p.click('#askModal [data-ask="1"]'); ok(await p.isVisible('#dotEd'), w + ' chọn Khoan: phần đang nhập còn nguyên'); await p.click('#btnEdCancel');
  may.trang = moi; await p.click('#btnTin'); await p.click('#updGo'); await p.waitForFunction(() => /%/.test(document.querySelector('#upd .tienDo')?.textContent || '')); await shot('7-cap-nhat'); await p.waitForFunction(() => window.APP_VER.version === '9.9.9' && /Đã cập nhật lên v9\.9\.9/.test(document.querySelector('#toast').textContent)); ok(true, w + ' cập nhật xong sang bản mới, có báo');
  // cài app
  ok(await p.evaluate(() => document.querySelector('#btnCai').hidden && document.querySelector('#menuCai').hidden), w + ' trình duyệt không mời cài thì không có nút');
  await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); }); if (hep) await p.click('#btnThem'); await shot('8-cai'); await p.click(hep ? '#menuCai' : '#btnCai'); await p.waitForSelector('#instModal.show'); ok(await p.evaluate(() => document.querySelector('#btnCai').hidden), w + ' cài xong nút tự ẩn');
  await b.close(); srv.closeAllConnections && srv.closeAllConnections(); srv.close(); };
Promise.all([320, 360, 1280].map(chay)).catch(e => { console.log('FAIL', e.message); process.exit(1); });
