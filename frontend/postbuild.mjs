import fs from 'node:fs'
const read=f=>fs.readFileSync('dist/'+f,'utf8')
const html=read('index.html').replace(/<script [^>]*src="\/([^"]+)"[^>]*><\/script>/,(_,src)=>'<script type="module">'+read(src).replaceAll('</script','<\\/script')+'</script>').replace(/<link [^>]*href="\/([^"]+\.css)"[^>]*>/,(_,src)=>'<style>'+read(src)+'</style>')
if(html.includes('src="/assets/'))throw Error('Unbundled application')
fs.writeFileSync('dist/PyLens.html',html)
// The hosted build serves the Python runtime locally. The portable HTML uses a CDN.
if(fs.existsSync('node_modules/pyodide/pyodide.mjs')){
  fs.mkdirSync('dist/python',{recursive:true})
  for(const file of ['pyodide.js','pyodide.mjs','pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip'])
    fs.copyFileSync('node_modules/pyodide/'+file,'dist/python/'+file)
}
