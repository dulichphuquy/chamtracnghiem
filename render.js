// xuất SVG từng mẫu để xem/in
require('./templates.js'); const fs=require('fs');
fs.mkdirSync('tpl',{recursive:true});
for (const [id] of TPL.LIST) { if(id==='tn20_cu') continue; const t=TPL.get(id);
  fs.writeFileSync(`tpl/${id}.svg`, TPL.svg(t,{codes:['101','102','103','104'],classes:['10A1','10A2']}));
  fs.writeFileSync(`tpl/${id}.json`, JSON.stringify(t)); }
console.log('ok');
