// nút Excel tải về .zip (file chung + thư mục Tung lop): lấy file chung ra đúng chỗ f, trả về danh sách file từng lớp
const fs = require('fs'), { execFileSync: x } = require('child_process');
module.exports = f => { const L = x('unzip', ['-Z1', f]).toString().trim().split('\n'); if (L.includes('[Content_Types].xml')) return [];
  const d = f + '_goi'; fs.rmSync(d, { recursive: true, force: true }); x('unzip', ['-q', '-o', f, '-d', d]); fs.copyFileSync(d + '/' + L.find(n => !n.includes('/')), f); return L.filter(n => n.includes('/')).map(n => d + '/' + n); };
// lưu đợt (3.0.8) có thể hỏi "Tổng điểm chưa khớp" → Vẫn lưu, rồi "Điểm của N bài … sẽ đổi" → Lưu và tính lại
module.exports.luu = async p => { for (const [re, n] of [[/chưa khớp/, 2], [/đã chấm sẽ đổi/, 0]]) { await p.waitForTimeout(200); if (await p.evaluate(s => !!document.querySelector('#askModal.show') && new RegExp(s).test(document.querySelector('#askBody').textContent), re.source)) await p.click(`#askModal [data-ask="${n}"]`); } };
