// node tests/e2e/smoke.cjs after building frontend and installing Playwright.
// PREVIEW_URL=https://... enables integration checks with a real runner.
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {readFile}=require('node:fs/promises')
const {execFileSync}=require('node:child_process')
const {resolve,extname,sep}=require('node:path')
const {once}=require('node:events')
const {gzipSync}=require('node:zlib')
const assert=require('node:assert/strict')
const root=resolve(__dirname,'../../frontend/dist')
const server=createServer(async(req,res)=>{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname)
  try{
    const f=path===root?root+'/index.html':path
    if(!f.startsWith(root+sep))throw Error()
    const body=await readFile(f)
    const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'}
    res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'}).end(body)
  }catch{res.writeHead(404).end()}
})
async function smoke(url){
  const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('dialog',async d=>d.message().startsWith('Run trusted Python')?d.accept():d.dismiss())
    await page.goto(url)
    const examples=page.getByLabel('Choose example')
    await require('./presentation.cjs')(page)
    for(const name of ['comprehension','slicing','counting','sorting','pairs']){
      await examples.selectOption(name+'.py')
      assert((await page.locator('.bar').innerText()).includes(name+'.py'))
      await page.getByTitle('Next',{exact:true}).click()
      assert.equal(await page.getByLabel('Step',{exact:true}).inputValue(),'1')
      await page.getByTitle('Play',{exact:true}).click()
      await page.waitForFunction(()=>Number(document.querySelector('input[type=range]').value)>1)
      await page.getByTitle('Restart',{exact:true}).click()
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    await examples.selectOption('fleet.py')
    await page.getByRole('button',{name:'Graph',exact:true}).click()
    await page.locator('.map button').filter({hasText:'fleet/service.py'}).click()
    await page.getByLabel('Source code').waitFor()
    assert.match(await page.locator('.code').innerText(),/inspect_fleet/)
    for(const width of [320,390,768,860,1200]){
      await page.setViewportSize({width,height:840})
      for(const name of ['Visualize','Code','Graph','Output']){
        await page.getByRole('button',{name,exact:true}).click()
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow at '+width)
        assert.equal(await page.locator('.code').isVisible(),name==='Code'||width>800)
        assert.equal(await page.locator('.visual').isVisible(),name!=='Code')
      }
    }
    await page.setViewportSize({width:1440,height:900})
    await examples.selectOption('comprehension.py')
    for(const value of ['markdown','bundle','png']){
      const download=page.waitForEvent('download')
      await page.getByLabel('Export',{exact:true}).selectOption(value)
      assert.equal(await (await download).failure(),null)
    }
    console.log('Responsive layouts, map navigation and downloads passed')
    const buffer=execFileSync('python3',['-c',`import zipfile,sys
with zipfile.ZipFile(sys.stdout.buffer,'w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('demo/main.py','from service import double\\nprint(double(2))')
 z.writestr('demo/service.py','def double(n): return n*2')`])
    await page.locator('input[type=file]').setInputFiles({name:'demo.zip',mimeType:'application/zip',buffer})
    const source=page.getByLabel('Source',{exact:true})
    assert.match(await source.inputValue(),/double\(2\)/)
    await source.fill('from service import double\nprint(double(7))')
    await page.locator('.tabs').getByText('Graph').click()
    await page.locator('.scene button').filter({hasText:'service.py'}).first().click()
    assert.match(await source.inputValue(),/def double/)
    if(process.env.PREVIEW_URL){
      await page.getByLabel('Speed').selectOption('3')
      await page.getByText('Run main.py',{exact:true}).click()
      await page.getByText('Run finished',{exact:true}).or(page.getByRole('alert')).waitFor({timeout:65000})
      if(await page.getByRole('alert').count())throw Error(await page.getByRole('alert').innerText())
      await page.waitForFunction(()=>document.querySelector('.explanation').innerText.includes('service.py'))
      await page.locator('.tabs').getByText('Output').click()
      await page.locator('.scene').getByText('14',{exact:false}).first().waitFor()
      await examples.selectOption('workers.py')
      await page.locator('.rail').first().waitFor()
      console.log('Multi-file ZIP execution and recorded Python worker timeline passed')
      await page.getByRole('button',{name:'Edit code'}).click()
      await source.fill('print(1/0)')
      await page.getByText('Run main.py',{exact:true}).click()
      await page.getByRole('alert').filter({hasText:'ZeroDivisionError'}).waitFor()
      await page.getByText('Review code',{exact:true}).click()
      await source.fill('')
      await page.getByText('Run main.py',{exact:true}).click()
      await page.getByText(/Add Python code/).waitFor()
      console.log('Runtime error recovery and empty input passed')
    }
    const bundle={files:{'main.py':'print(123)'},mode:'main',stdin:''}
    await page.goto(url+'#code='+gzipSync(JSON.stringify(bundle)).toString('base64'))
    await page.reload()
    assert.equal(await source.inputValue(),'print(123)')
    assert.deepEqual(errors,[])
    console.log('Desktop Chromium','passed')
  }finally{await browser.close()}
}
async function main(){
  let url=process.env.PREVIEW_URL
  if(!url){
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    url='http://127.0.0.1:'+server.address().port+'/'
  }
  try{
    await smoke(url).catch(e=>{console.error(e.message);process.exitCode=1})
  }finally{if(server.listening)server.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
