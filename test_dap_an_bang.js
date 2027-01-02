// Kiểm thử sửa đáp án trực tiếp trên bảng (2.9.8): node test_dap_an_bang.js <index.html tuyệt đối> <đáp án 1.xlsx (Mẫu 6, 3 cột)> <đáp án 2.xlsx> [thư mục lưu ảnh/]
const { chromium } = require('playwright'); const [, , html, k1, k2, out] = process.argv;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let promptVal = ''; p.on('dialog', d => d.type() === 'prompt' ? d.accept(promptVal) : d.accept());
  const shot = async n => { if (out) await p.screenshot({ path: out + n + '.png' }); };
  const sum = async () => (await p.textContent('#keysSum')).replace(/\s+/g, ' ').trim();
  const cell = (m, part, ix) => `#keysChk td[data-k="${m}|${part}|${ix}"]`;
  await p.goto('file://' + html); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-inst=later]')?.click());
  await p.click('#btnNewDot'); await p.fill('#stTen', 'Thử bảng đáp án'); await p.selectOption('#stTpl', 'bo25'); await p.waitForTimeout(200);
  ok(/Chưa có đáp án/.test(await sum()), 'chưa có đáp án → dòng nhắc: ' + (await sum()).slice(0, 60));
  ok(!(await p.$('#btnSaveKeys')) && !(await p.$('#keysBox')), 'không còn nút Lưu đáp án / khung kiểm tra gập');
  ok(!(await p.isVisible('#keysTxt')), 'ô dạng chữ thu gọn');
  // tải file 1: không hỏi, thêm mã
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(700);
  ok(!(await p.isVisible('#askModal')), 'file đầu: không hỏi');
  let s = await sum(); ok(/✓ 4 mã đề \(101, 103, 105, 107\) đủ đáp án cả 3 phần/.test(s), 'tự kiểm tra: ' + s);
  ok(/thêm 4 mã/.test(await p.textContent('#keysMsg')), 'báo thêm 4 mã: ' + (await p.textContent('#keysMsg')).slice(0, 80));
  // file 2 (mã khác) → hỏi vì mã 101 không có trong file → Gộp
  await p.setInputFiles('#keyFile', k2); await p.waitForTimeout(700);
  ok(await p.isVisible('#askModal'), 'file 2 có mã cũ không trong file → hỏi'); await shot('1_hoi-gop');
  await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  s = await sum(); ok(/✓ 8 mã đề \(101, 103, 105, 107, 202, 204, 206, 208\)/.test(s), 'gộp → 8 mã: ' + s);
  // nhập lại file 1 → hỏi → Chỉ dùng mã trong file
  await p.setInputFiles('#keyFile', k1); await p.waitForTimeout(700);
  await p.click('#askModal [data-ask="1"]'); await p.waitForTimeout(300);
  s = await sum(); ok(/✓ 4 mã đề \(101, 103, 105, 107\)/.test(s), 'chỉ dùng mã trong file → còn 4 mã của file: ' + s);
  ok(/thay 4 mã, bỏ 4 mã cũ/.test(await p.textContent('#keysMsg')), 'báo thay/bỏ: ' + (await p.textContent('#keysMsg')).slice(0, 90));
  await p.setInputFiles('#keyFile', k2); await p.waitForTimeout(700); await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  // chạm ô TN mã 101 câu 1 → bảng chọn → Xoá → ô đỏ, báo thiếu
  const v0 = await p.textContent(cell(101, 1, 0));
  await p.click(cell(101, 1, 0)); await p.waitForTimeout(150);
  ok(await p.isVisible('#kPick'), 'chạm ô → hiện bảng chọn'); ok(/Mã 101 · Phần I · Câu 1/.test(await p.textContent('#kPick')), 'tiêu đề bảng chọn đúng ô'); await shot('2_chon-o');
  await p.click('#kPick [data-kv=""]'); await p.waitForTimeout(200);
  ok(/sel/.test(await p.getAttribute(cell(101, 1, 1), 'class')), 'tự chuyển xuống câu 2');
  ok(/\bm\b/.test(await p.getAttribute(cell(101, 1, 0), 'class')), 'ô câu 1 đỏ (thiếu)');
  s = await sum(); ok(/Mã 101.*TN thiếu đáp án câu 1/.test(s), 'tự kiểm tra báo thiếu câu 1: ' + s.slice(0, 120)); await shot('3_thieu');
  // chọn lại
  await p.click(cell(101, 1, 0)); await p.click('#kPick [data-kv="B"]'); await p.waitForTimeout(200);
  ok((await p.textContent(cell(101, 1, 0))).trim() === 'B', 'ô câu 1 = B (trước: ' + v0 + ')');
  ok(/✓ 8 mã đề/.test(await sum()), 'đủ lại');
  // bàn phím máy tính: đang ở câu 2 → gõ c
  await p.keyboard.press('c'); await p.waitForTimeout(150); ok((await p.textContent(cell(101, 1, 1))).trim() === 'C', 'gõ phím C → câu 2 = C');
  await p.keyboard.press('Escape'); ok(!(await p.isVisible('#kPick')), 'Esc đóng bảng chọn');
  // Đúng/Sai: ý a câu 1
  await p.click(cell(101, 2, 0)); await p.waitForTimeout(100); const ds0 = (await p.textContent(cell(101, 2, 0))).trim();
  await p.click(`#kPick [data-kv="${ds0 === 'D' ? 'S' : 'Đ'}"]`); await p.waitForTimeout(150);
  ok((await p.textContent(cell(101, 2, 0))).trim() === (ds0 === 'D' ? 'S' : 'D'), 'Đ/S ý a đổi ' + ds0 + ' → ' + (await p.textContent(cell(101, 2, 0))).trim());
  ok(/ý b/.test(await p.textContent('#kPick')), 'tự chuyển sang ý b');
  await p.keyboard.press('Escape');
  // trả lời ngắn
  await p.click(cell(101, 3, 0)); await p.waitForTimeout(100); await shot('4_tln');
  await p.fill('#kpIn', '12345'); await p.click('#kPick [data-kv="ok"]'); await p.waitForTimeout(100);
  ok(/tối đa 4 ký tự/.test(await p.textContent('#kpErr')), 'TLN 12345 → báo không ghi được');
  await p.fill('#kpIn', '-1.5'); await p.press('#kpIn', 'Enter'); await p.waitForTimeout(150);
  ok((await p.textContent(cell(101, 3, 0))).trim() === '-1,5', 'TLN -1.5 → -1,5');
  await p.keyboard.press('Escape');
  // đổi số mã 202 → 205
  promptVal = '205'; await p.click('#keysChk th[data-dm="202"]'); await p.waitForTimeout(150); await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(300);
  ok(/205/.test(await sum()) && !/202/.test(await sum()), 'đổi mã 202 → 205: ' + (await sum()).slice(0, 60));
  // ＋ Mã đề 303 → cột trống đỏ, bảng chọn mở ô đầu
  promptVal = '303'; await p.click('#btnKeyAdd'); await p.waitForTimeout(300);
  ok(await p.isVisible('#kPick') && /Mã 303 · Phần I · Câu 1/.test(await p.textContent('#kPick')), '＋ Mã đề → mở ô câu 1 mã 303');
  await p.click('#kPick [data-kv="A"]'); await p.waitForTimeout(100); await p.keyboard.press('Escape');
  s = await sum(); ok(/⚠ 1\/9 mã đề chưa đủ/.test(s) && /Mã 303/.test(s), 'mã 303 thiếu → cảnh báo: ' + s.slice(0, 100)); await shot('5_ma-moi');
  // Lưu đợt khi còn thiếu → hỏi; Sửa tiếp giữ màn sửa
  await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.waitForTimeout(200);
  ok(await p.isVisible('#askModal') && /Đáp án còn thiếu/.test(await p.textContent('#askModal')), 'Lưu đợt còn thiếu → hỏi'); await shot('6_luu-thieu');
  await p.click('#askModal [data-ask="0"]'); await p.waitForTimeout(200); ok(await p.isVisible('#btnEdSave'), 'Sửa tiếp → vẫn ở màn sửa đợt');
  // xoá mã 303
  await p.click('#keysChk th[data-dm="303"]'); await p.waitForTimeout(150); await p.click('#askModal [data-ask="1"]'); await p.waitForTimeout(300);
  ok(/✓ 8 mã đề/.test(await sum()), 'xoá mã 303 → đủ');
  // ô dạng chữ: gõ là tự cập nhật bảng
  await p.$eval('#keysTxtBox', d => d.open = true);
  const t0 = await p.inputValue('#keysTxt'); ok(/^101\|B C/.test(t0.replace(/(\w)(?=\w)/, '$1 ')) || t0.startsWith('101|BC'), 'ô chữ theo bảng: ' + t0.split('\n')[0].slice(0, 30));
  await p.fill('#keysTxt', t0.replace(/^101\|BC/, '101|DD')); await p.waitForTimeout(1300);
  ok((await p.textContent(cell(101, 1, 0))).trim() === 'D', 'gõ ô chữ → bảng tự cập nhật (không cần bấm lưu)');
  await p.click('#btnEdSave'); await require('./test_goi').luu(p); await p.waitForTimeout(400);
  ok(!(await p.isVisible('#askModal')) && !(await p.isVisible('#btnEdSave')), 'đủ đáp án → Lưu đợt không hỏi');
  console.log('ERR', errs); ok(!errs.length, 'không lỗi JS'); await b.close();
})();
