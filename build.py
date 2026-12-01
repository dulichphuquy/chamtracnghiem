# Gộp index.src.html + core.js + templates.js + app.js thành một file index.html (đưa lên GitHub Pages)
s = open('index.src.html', encoding='utf-8').read()
parts = {'CORE': 'core.js', 'TPL': 'templates.js', 'APP': 'app.js'}
for k, f in parts.items():
    code = open(f, encoding='utf-8').read()
    s = s.replace('<script>/*%s*/</script>' % k, '<script>\n' + code + '\n</script>', 1)
open('index.html', 'w', encoding='utf-8').write(s)
print(len(s))
