// Dựng bản PHÁT HÀNH (đã xáo mã) để đưa lên GitHub Pages.
//   node build_release.js            -> tạo dist/index.html, dist/sw.js, dist/version.json + chép tài nguyên tĩnh
// Bản gốc dễ đọc (core.js, templates.js, app.js, sync.js, index.src.html...) KHÔNG đưa lên kho công khai.
// Mã chạy y hệt bản gốc; chỉ đổi tên biến + giấu chuỗi để người khác khó đọc/chép.
const fs = require('fs'), path = require('path');
const JO = require('javascript-obfuscator');

const SRC = __dirname, DIST = path.join(SRC, 'dist');
const rd = f => fs.readFileSync(path.join(SRC, f), 'utf8');

// --- Cấu hình xáo mã: nhẹ về tốc độ (app chạy camera trên điện thoại) nhưng khó đọc ---
// KHÔNG bật controlFlowFlattening / deadCodeInjection: làm chậm vòng lặp xử lý ảnh.
const base = {
  compact: true, simplify: true, target: 'browser',
  renameGlobals: false,            // không đổi tên biến toàn cục (OMR, TPL... dùng chung giữa các khối)
  identifierNamesGenerator: 'mangled-shuffled',
  controlFlowFlattening: false, deadCodeInjection: false,
  numbersToExpressions: false, transformObjectKeys: false,
  unicodeEscapeSequence: false, selfDefending: false, debugProtection: false,
};
// Lõi thuật toán (core.js, templates.js): giấu luôn chuỗi. Giữ tên tham số "root"
// để app vẫn tìm thấy "root.OMR" khi dựng Worker đọc ảnh nền.
const heavy = Object.assign({}, base, {
  reservedNames: ['^root$'],
  stringArray: true, stringArrayThreshold: 0.8,
  stringArrayEncoding: ['base64'], stringArrayRotate: true, stringArrayShuffle: true,
  stringArrayWrappersCount: 2, stringArrayWrappersType: 'variable',
  splitStrings: true, splitStringsChunkLength: 8,
});
// app.js (+sync.js): giấu chuỗi TẮT. Hàm analyze được chuyển thành văn bản (analyze.toString())
// để chạy trong Worker, nên nó phải tự chứa, không gọi bộ giải chuỗi của khối app.
const light = Object.assign({}, base, { stringArray: false });

const obf = (code, opt) => JO.obfuscate(code, opt).getObfuscatedCode();

// 1) Gộp sync.js vào app.js (giống build.py)
const app = rd('app.js').replace('/*SYNC*/', rd('sync.js'), 1);

// 2) Xáo mã từng khối
//    Dấu mốc "root.OMR" ở cuối core: app kiểm tra /root\.OMR/ trên văn bản core khi dựng
//    Worker đọc ảnh nền; trình xáo mã đổi root.OMR thành root['OMR'] nên thêm chú thích này
//    để Worker vẫn bật (mất Worker vẫn chấm đúng, chỉ chậm hơn khi quét camera).
// Tiền tố định danh riêng: Worker ghép văn bản core + templates vào cùng một phạm vi;
// không tách thì hai bộ giải chuỗi toàn cục trùng tên sẽ đè nhau.
const oCore = obf(rd('core.js'), Object.assign({}, heavy, { identifiersPrefix: 'c0' })) + '\n/*root.OMR*/';
const oTpl = obf(rd('templates.js'), Object.assign({}, heavy, { identifiersPrefix: 't0' }));
const oApp = obf(app, light);

// 3) Chèn vào khung index.src.html (giống build.py)
let s = rd('index.src.html');
const v = JSON.parse(rd('version.json'));
s = s.replace('<script>/*VER*/</script>', '<script>window.APP_VER = ' + JSON.stringify(v) + ';</script>', 1);
const fb = fs.existsSync(path.join(SRC, 'firebase-config.json')) ? JSON.parse(rd('firebase-config.json')) : null;
s = s.replace('<script>/*FBCFG*/</script>', '<script>window.FB_CFG = ' + JSON.stringify(fb) + ';</script>', 1);
s = s.replace('>/*CORE*/</script>', '>\n' + oCore + '\n</script>', 1);
s = s.replace('>/*TPL*/</script>', '>\n' + oTpl + '\n</script>', 1);
s = s.replace('>/*APP*/</script>', '>\n' + oApp + '\n</script>', 1);

// 4) Ghi dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), s);
fs.writeFileSync(path.join(DIST, 'sw.js'), obf(rd('sw.js'), base));
fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify(v, null, 1));

// 5) Chép tài nguyên tĩnh cần cho app chạy (không phải mã nguồn)
for (const d of ['icons', 'vendor', 'tai_ve', 'mau_phieu']) {
  if (fs.existsSync(path.join(SRC, d))) fs.cpSync(path.join(SRC, d), path.join(DIST, d), { recursive: true });
}
for (const f of ['manifest.webmanifest', 'phieu20_cu.png']) {
  if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(DIST, f));
}
console.log('dist/ xong – index.html', s.length, 'B · phiên bản', v.version);
