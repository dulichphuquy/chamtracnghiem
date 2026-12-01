s=open('index.src.html').read()
s=s.replace('/*CORE*/', lambda: None) if False else s
core=open('core.js').read(); app=open('app.js').read()
s=s.replace('<script>/*CORE*/</script>','<script>\n'+core+'\n</script>',1).replace('<script>/*APP*/</script>','<script>\n'+app+'\n</script>',1)
open('index.html','w').write(s); print(len(s))
