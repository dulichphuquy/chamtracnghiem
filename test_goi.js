// nút Excel tải về .zip (file chung + thư mục Tung lop): lấy file chung ra đúng chỗ f, trả về danh sách file từng lớp
const fs = require('fs'), { execFileSync: x } = require('child_process');
module.exports = f => { const L = x('unzip', ['-Z1', f]).toString().trim().split('\n'); if (L.includes('[Content_Types].xml')) return [];
  const d = f + '_goi'; fs.rmSync(d, { recursive: true, force: true }); x('unzip', ['-q', '-o', f, '-d', d]); fs.copyFileSync(d + '/' + L.find(n => !n.includes('/')), f); return L.filter(n => n.includes('/')).map(n => d + '/' + n); };
