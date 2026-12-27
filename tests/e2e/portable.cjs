// Exercises the exact standalone download, including its real CDN requests.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
async function check(){
 const browser=await chromium.launch()
 try{
  const page=await browser.newPage()
  page.on('dialog',d=>d.message().startsWith('Run trusted Python')?d.accept():d.dismiss())
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',m=>console.log(m.type(),m.text().slice(0,300)))
  page.on('requestfailed',r=>console.log(r.url().slice(0,120),r.failure()))
  await page.goto(pathToFileURL(resolve(process.argv[2]||'PyLens.html')).href)
  const project={files:{
    'main.py':'from data import MODULE_DATA\nfrom operations import ModuleRegistry\nprint(ModuleRegistry().count(MODULE_DATA))',
    'data.py':'MODULE_DATA = ["Math", "Python", "History"]',
    'operations.py':'class ModuleRegistry:\n    def count(self, modules):\n        return len(modules)'
  },stdin:''}
  await page.locator('input[type=file]').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))})
  await page.getByLabel('Source',{exact:true}).waitFor()
  await page.getByLabel('Speed').selectOption('3')
  await page.getByText('Run main.py',{exact:true}).click()
  const error=page.getByRole('alert')
  await page.getByText('Run finished',{exact:true}).or(error).waitFor({timeout:75000})
  if(await error.count())throw Error(await error.innerText())
  await page.getByText('Output',{exact:true}).click()
  await page.getByText('3',{exact:true}).and(page.locator('.scene pre')).waitFor({timeout:20000})
  assert.equal((await page.locator('.scene pre').innerText()).trim(),'3')
  console.log('Standalone three-file run passed',process.platform)
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
