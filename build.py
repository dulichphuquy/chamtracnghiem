# Gộp index.src.html + core.js + templates.js + app.js thành một file index.html (đưa lên GitHub Pages)
s = open('index.src.html', encoding='utf-8').read()
import json
v = json.load(open('version.json', encoding='utf-8'))
s = s.replace('<script>/*VER*/</script>', '<script>window.APP_VER = ' + json.dumps(v, ensure_ascii=False) + ';</script>', 1)
parts = {'CORE': 'core.js', 'TPL': 'templates.js', 'APP': 'app.js'}
for k, f in parts.items():
    code = open(f, encoding='utf-8').read()
    s = s.replace('<script>/*%s*/</script>' % k, '<script>\n' + code + '\n</script>', 1)
open('index.html', 'w', encoding='utf-8').write(s)
print(len(s), 'phiên bản', v['version'])
