// xuất SVG từng mẫu (1 phiếu) và cả tờ A4 để xem/in:  node render.js [thư_mục]
require('./templates.js'); const fs = require('fs');
const out = process.argv[2] || 'tpl'; fs.mkdirSync(out, { recursive: true });
for (const [id] of TPL.LIST) { if (id === 'tn20_cu') continue; const t = TPL.get(id);
  fs.writeFileSync(`${out}/${id}.svg`, TPL.svg(t));
  fs.writeFileSync(`${out}/${id}_A4.svg`, TPL.page(t, { fill: { ma: '101', lop: '02' }, footer: 'In sẵn: mã đề 101, mã lớp 02 (ví dụ)' }));
  fs.writeFileSync(`${out}/${id}.json`, JSON.stringify(t)); }
console.log('ok');
