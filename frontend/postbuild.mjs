import fs from 'node:fs'
const read=f=>fs.readFileSync('dist/'+f,'utf8')
const html=read('index.html').replace(/<script [^>]*src="\/([^"]+)"[^>]*><\/script>/,(_,src)=>'<script type="module">'+read(src).replaceAll('</script','<\\/script')+'</script>').replace(/<link [^>]*href="\/([^"]+\.css)"[^>]*>/,(_,src)=>'<style>'+read(src)+'</style>')
if(html.includes('src="/assets/'))throw Error('Unbundled application')
fs.writeFileSync('dist/PyLens.html',html)
