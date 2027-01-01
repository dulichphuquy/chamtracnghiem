# Gộp index.src.html + core.js + templates.js + app.js thành một file index.html (đưa lên GitHub Pages)
s = open('index.src.html', encoding='utf-8').read()
import json
v = json.load(open('version.json', encoding='utf-8')); v.pop('size', None)
s = s.replace('<script>/*VER*/</script>', '<script>window.APP_VER = ' + json.dumps(v, ensure_ascii=False) + ';</script>', 1)
parts = {'CORE': 'core.js', 'TPL': 'templates.js', 'APP': 'app.js'}
import os
app = open('app.js', encoding='utf-8').read().replace('/*THUNGRAC*/', open('thungrac.js', encoding='utf-8').read(), 1).replace('/*SYNC*/', open('sync.js', encoding='utf-8').read(), 1).replace('/*GIAODIEN*/', open('giaodien.js', encoding='utf-8').read(), 1).replace('/*HELP*/', open('help.js', encoding='utf-8').read(), 1)
fb = json.load(open('firebase-config.json', encoding='utf-8')) if os.path.exists('firebase-config.json') else None
s = s.replace('<script>/*FBCFG*/</script>', '<script>window.FB_CFG = ' + json.dumps(fb) + ';</script>', 1)
for k, f in parts.items():
    code = app if k == 'APP' else open(f, encoding='utf-8').read()
    s = s.replace('>/*%s*/</script>' % k, '>\n' + code + '\n</script>', 1)
# ảnh xem trước phiếu Bộ: JPEG xám nhỏ, nhúng thẳng vào trang
try:
    from PIL import Image; import io, base64
    im = Image.open('tai_ve/phieu_bo25_xem.png').convert('L'); im = im.resize((560, round(im.height * 560 / im.width)))
    bb = io.BytesIO(); im.save(bb, 'JPEG', quality=55, optimize=True)
    s = s.replace('/*BO25IMG*/', 'data:image/jpeg;base64,' + base64.b64encode(bb.getvalue()).decode(), 1)
    im = Image.open('phieu20_cu.png').convert('L'); im = im.resize((640, round(im.height * 640 / im.width)))
    bb = io.BytesIO(); im.save(bb, 'JPEG', quality=60, optimize=True)
    s = s.replace('/*LEGIMG*/', 'data:image/jpeg;base64,' + base64.b64encode(bb.getvalue()).decode(), 1)
except Exception as ex:
    print('không nhúng được ảnh phiếu Bộ:', ex); s = s.replace('/*BO25IMG*/', 'tai_ve/phieu_bo25_xem.png', 1)
open('index.html', 'w', encoding='utf-8').write(s)
print(len(s), 'phiên bản', v['version'])
# cỡ trang (byte, chưa nén) để app tính % khi tải bản mới
v['size'] = os.path.getsize('index.html'); open('version.json', 'w', encoding='utf-8').write(json.dumps(v, ensure_ascii=False, indent=1) + '\n')
