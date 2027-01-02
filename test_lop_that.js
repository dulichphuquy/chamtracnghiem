// Kiểm thử chia theo lớp thật (danh sách kì thi chung): node test_lop_that.js <index.html> <đáp án 1.xlsx> <đáp án 2.xlsx> <danh sách kì thi.xlsx> <thư mục ảnh scan Mẫu 6> <thư mục lưu file/>
const { chromium } = require('playwright'); const fs = require('fs'); const { execSync } = require('child_process');
const [, , html, k1, k2, ds, dir, out] = process.argv;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort().map(f => dir + '/' + f);
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1000, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.click('#btnNewDot'); await p.fill('#stTen', 'KTGK I – Vật lý'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(600); await p.waitForTimeout(300);
  await p.setInputFiles('#keyFile', k2); await p.waitForTimeout(600); await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#addBox').open = true);
  await p.fill('#newCls', 'KHỐI 10'); await p.setInputFiles('#clsFile', ds); await p.waitForTimeout(800);
  if (await p.isVisible('#askModal.show')) await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  await p.click('#btnAddCls'); await p.waitForTimeout(500);
  await p.click('#btnStartCham'); await p.waitForTimeout(300);
  await p.setInputFiles('#fileIn', files); await p.waitForFunction(() => /Đã chấm/.test(document.querySelector('#upMsg').textContent), null, { timeout: 180000 });
  const want = await p.evaluate(() => { const s = window.__app.S(), R = window.__app.R(), L = s.classes['KHỐI 10'];
    return R.map(r => { const st = L.find(x => x.sbd === r.read.sbd); return st ? st.lop : 'Chua ro hoc sinh'; }); });
  await p.evaluate(() => document.querySelector('nav button[data-tab=tKq]').click()); await p.waitForTimeout(500);
  const [dz] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#btnImgsDot')]); await dz.saveAs(out + 'anh.zip');
  const names = execSync(`python3 -c "import zipfile,sys;print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))" ${out}anh.zip`).toString().trim().split('\n');
  const dirs = [...new Set(names.map(n => n.split('/')[0]))].sort(); console.log('  thư mục:', dirs.join(', '));
  const wd = [...new Set(want)].sort();
  ok(names.length === files.length && names.every(n => n.split('/').length === 2), `${names.length} ảnh, mỗi ảnh trong 1 thư mục lớp`);
  ok(JSON.stringify(dirs) === JSON.stringify(wd), 'thư mục = các lớp thật của bài đã chấm');
  const [dx] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#btnXlsxDot')]); await dx.saveAs(out + 'diem.xlsx'); require('./test_goi')(out + 'diem.xlsx');
  const sh = execSync(`python3 -c "import openpyxl,sys;print('|'.join(openpyxl.load_workbook(sys.argv[1]).sheetnames))" ${out}diem.xlsx`).toString().trim(); console.log('  trang Excel:', sh);
  ok(wd.filter(l => l !== 'Chua ro hoc sinh').every(l => sh.includes('Lop ' + l)), 'Excel có mỗi lớp thật 1 trang');
  // điện thoại, 1 lớp: hỏi .zip hay từng ảnh
  await p.evaluate(() => { Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14) Mobile' }); });
  const cl = await p.evaluate(() => [...document.querySelectorAll('#rsCls option')].map(o => o.value).find(v => v && v !== '__all__'));
  await p.selectOption('#rsCls', cl); await p.click('#btnImgs'); await p.waitForSelector('#askModal.show');
  const q = await p.textContent('#askBody'); ok(/1 file \.zip/.test(q) && /từng ảnh/.test(q), 'điện thoại: hỏi gửi .zip hay lưu từng ảnh');
  await p.click('#askModal [data-ask="2"]'); await p.waitForTimeout(300); ok(!(await p.isVisible('#askModal.show')), 'bấm Huỷ: đóng, không làm gì');
  await p.evaluate(() => { const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__dlName = this.download; return c.call(this); }; });
  await p.click('#btnImgs'); await p.waitForSelector('#askModal.show');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#askModal [data-ask="0"]')]);
  // trang file:// (blob:null) nên Playwright không báo tên file – đọc tên từ thẻ <a download>
  const nm = await p.evaluate(() => window.__dlName); ok(/^Anh_bai_cham_.+_KTGK.*\.zip$/.test(nm), 'chọn .zip → 1 file ' + nm);
  console.log('ERR', errs); await b.close();
})();
