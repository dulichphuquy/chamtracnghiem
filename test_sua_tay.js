// Kiểm thử sửa tay câu trả lời ngắn (3.0.0): ô gõ hiện số app đọc, hỏi lại khi gõ khác ô đã tô, nhật ký sửa, Excel
// node test_sua_tay.js <index.html tuyệt đối> <1 ảnh Mẫu 6 từ gen_bo25.py> [thư mục lưu ảnh/]
const { chromium } = require('playwright'); const fs = require('fs'); const [, , html, img, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const W = () => p.waitForTimeout(250), shot = async n => { if (out) await p.screenshot({ path: out + n + '.png' }); };
  const T = async s => (await p.textContent(s)).replace(/\s+/g, ' ').trim(), asked = () => p.isVisible('#askModal');
  const rec = () => p.evaluate(() => { const r = window.__app.R()[0], s = window.__app.score(r); return { ov: r.ov, nk: r.nk || null, tl: s.i3.map(x => x.str), d: s.diem }; });
  const open = async g => { await p.click(`#rvGrid [data-g="${g}"]`); await W(); };
  const go = async v => { await p.fill('#rvTl', v); await p.click('#rvPick [data-tl=ok]'); await W(); };
  await p.goto('file://' + html); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.evaluate(() => window.__app.openEditor(null, true, { ten: 'Thử sửa tay', tpl: 'bo25' }));
  const ma = JSON.parse(fs.readFileSync(img.replace(/\.jpg$/, '.json'))).ma;
  await p.$eval('#keysTxtBox', d => d.open = true); await p.fill('#keysTxt', ma + ': ABCDABCDABCD | DSDS SDSD | 10 18,5 90 2'); await p.dispatchEvent('#keysTxt', 'change'); await p.click('#btnEdSave'); await require('./test_goi').luu(p);
  await p.evaluate(() => { const S = window.__app.S(); S.classes['10A2'] = Array.from({ length: 9 }, (_, i) => ({ stt: i + 1, ten: 'HS ' + (i + 1) })); S.cur = '10A2'; S.lops = ['10A2']; });
  await p.click('nav button[data-tab="tCham"]'); await p.setInputFiles('#fileIn', img); await p.waitForFunction(() => window.__app.R().length > 0, null, { timeout: 60000 });
  // dựng đúng tình huống thật: TL3 tô 6 và dấu phẩy; TL1 đọc rõ 10; TL2 tô mờ (đoán 24); TL4 bỏ trống
  await p.evaluate(() => { const r = window.__app.R()[0], tp = TPL.get('bo25');
    const cols = (k, t) => tp.p3[k].map((c, j) => { const i = t[j] ? c.findIndex(x => x.l === t[j]) : -1; return { pick: i, state: i >= 0 ? 'ok' : 'blank' }; });
    [['10', 'ok', '10'], ['24', 'doubt', ''], ['6,', 'invalid', '6,'], ['', 'blank', '']].forEach(([t, state, str], k) => { r.read.p3[k] = { state, str, cols: cols(k, t) }; }); r.read.p3[1].cols[0].state = 'doubt'; r.read.stt = 1; r.read.weak = undefined; r.ov = {}; delete r.nk; });
  await p.click('nav button[data-tab="tKq"]'); await W(); await p.evaluate(() => document.querySelector('#rsTable tr[data-id]').click()); await p.waitForTimeout(500);
  const d0 = (await rec()).d;
  await open('p3:2'); let t = await T('#rvPick'); ok(/app đọc từ ảnh: 6, \(tô sai dạng\)/.test(t) && !/đáp án|90/.test(t), 'ô gõ hiện số app đọc, không hiện đáp án: ' + t.slice(0, 80)); await shot('1-o-go');
  await go('90'); ok(await asked(), 'gõ 90 khác ô tô → hỏi'); t = await T('#askBody'); ok(/App đọc từ ảnh: 6,/.test(t) && /Thầy cô gõ: 90/.test(t) && /→/.test(t), t.slice(0, 130)); ok(await p.$('#askBody .tlHoi img'), 'có ảnh câu đang sửa'); await shot('2-hoi-lai');
  ok(!(await rec()).ov.p3s, 'chưa trả lời thì chưa lưu');
  await p.click('#askModal [data-ask="0"]'); await W(); ok(!(await rec()).ov.p3s && await p.isVisible('#rvTl') && (await rec()).d === d0, 'Gõ lại: không lưu gì, điểm giữ nguyên, ô gõ còn mở');
  await go('90'); await p.mouse.click(5, 5); await W(); ok(!(await asked()) && !(await rec()).ov.p3s, 'chạm ra ngoài: coi như Gõ lại');
  await p.focus('#rvTl'); await p.fill('#rvTl', '60'); await p.keyboard.press('Enter'); await W(); await p.keyboard.press('Enter'); await W(); ok(await asked() && !(await rec()).ov.p3s, 'bấm Enter 2 lần không lọt qua khung hỏi');
  await p.click('#askModal [data-ask="1"]'); await W(); let r = await rec(); ok(r.tl[2] === '60' && r.nk['p3:2'][0] > 1e12 && r.nk['p3:2'][1].length > 3, 'HS ghi 60 tô dấu phẩy: xác nhận thì sửa được, có giờ + máy: ' + r.nk['p3:2'][1]);
  await open('p3:2'); t = await T('#rvPick .suaLog'); ok(/6, \(tô sai dạng\) → 60 · .*2\d{3}/.test(t), 'nhật ký trong app: ' + t); await shot('3-nhat-ky');
  const t1 = r.nk['p3:2'][0]; await go('60'); ok(!(await asked()) && (await rec()).nk['p3:2'][0] === t1, 'bấm ✔ lại số cũ: không hỏi, không đổi giờ');
  await open('p3:0'); await go('10'); ok(!(await asked()), 'gõ đúng số đã tô: không hỏi');
  await open('p3:1'); await go('24'); ok(!(await asked()) && (await rec()).tl[1] === '24', 'tô mờ, gõ đúng ô đậm nhất: không hỏi');
  await open('p3:3'); await p.click('#rvPick [data-tl=blank]'); await W(); ok(!(await asked()), 'câu bỏ trống bấm Trống: không hỏi');
  await open('p3:0'); await p.click('#rvPick [data-tl=blank]'); await W(); ok(await asked(), 'câu có tô mà bấm Trống → hỏi'); await p.click('#askModal [data-ask="0"]'); await W(); await p.click('#rvGrid [data-g="p3:0"]');
  await open('p3:2'); await p.click('#rvPick [data-tl=img]'); await W(); r = await rec(); ok(r.tl[2] === '6,' && !r.nk['p3:2'] && r.d === d0, 'Theo ảnh: về đúng số app đọc, xoá dòng nhật ký');
  await open('p3:2'); await go('60'); await p.click('#askModal [data-ask="1"]'); await W(); await open('p1:0'); await p.click('#rvPick [data-v="2"]'); await W();
  // bài sửa từ bản cũ: có số sửa mà không có nhật ký
  await p.evaluate(() => { const r = window.__app.R()[0]; r.ov.p3s[3] = '2'; delete r.nk['p3:3']; }); await open('p3:3'); ok(/bỏ trống → 2 \(sửa từ bản cũ/.test(await T('#rvPick .suaLog')), 'bài sửa từ bản cũ: ' + await T('#rvPick .suaLog'));
  await p.click('#rvSave'); await p.waitForTimeout(400);
  for (const [sel, nm] of [['#btnXlsxDot', 'Excel cả đợt']]) {
    await p.selectOption('#rsCls', '10A2').catch(() => { }); const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); const f = (out || '/tmp/') + 'sua_tay.xlsx'; await d.saveAs(f); require('./test_goi')(f);
    const z = require('child_process').execFileSync('unzip', ['-p', f], { maxBuffer: 1 << 28 }).toString(); ok(/name="Nhat ky sua"/.test(z), nm + ' có trang Nhat ky sua'); ok(/✎ [^<]*TL3: 6, \(tô sai dạng\) → 60/.test(z), 'cột Sửa tay ghi rõ TL3'); ok(/không có \(sửa từ bản cũ\)/.test(z), 'dòng bản cũ ghi không có giờ');
  }
  // tải lại trang: nhật ký còn nguyên
  await p.reload(); await p.waitForTimeout(500); r = await rec(); ok(r.nk && r.nk['p3:2'] && r.nk['p1:0'], 'tải lại trang: nhật ký còn');
  // phiếu đáp án của thầy cô: không hỏi, không ghi nhật ký
  await p.evaluate(async () => { const a = window.__app, r0 = a.R()[0], rec = a.makeRec(JSON.parse(JSON.stringify(r0.read)), '', 'key', 'bo25'); rec.isKey = true; const c = document.createElement('canvas'); c.width = 1290; c.height = 1800; window.__key = rec; a.openReview(rec, c, true); });
  await W(); await open('p3:2'); ok(/gõ đáp án đúng/.test(await T('#rvPick')), 'phiếu đáp án: nhãn riêng'); await go('90'); ok(!(await asked()) && await p.evaluate(() => window.__key.ov.p3s[2] === '90' && !window.__key.nk), 'phiếu đáp án: không hỏi, không ghi nhật ký');
  ok(!errs.length, 'không lỗi JS ' + errs.join(' | ')); await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
