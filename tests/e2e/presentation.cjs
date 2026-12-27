const assert=require('node:assert/strict')

module.exports=async function presentation(page){
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 async function fits(label){
   await page.waitForFunction(()=>{
     const v=document.querySelector('.viewport'),s=document.querySelector('.sheet')
     if(!v||!s)return false
     const a=v.getBoundingClientRect(),b=s.getBoundingClientRect()
     return a.height>100&&b.height>20&&b.top>=a.top-1&&b.bottom<=a.bottom+1&&b.right<=a.right+1
   },null,{timeout:3000}).catch(async e=>{
     throw Error(label+' '+JSON.stringify(await page.evaluate(()=>['.viewport','.sheet','footer'].map(n=>document.querySelector(n)?.getBoundingClientRect())))+' '+e.message)
   })
   const tip=page.locator('#studio[data-present=true] .visual div.tip')
   assert(await tip.isVisible(),label+' missing full-screen tip')
   assert(await tip.locator('b').innerText(),label+' missing glossary term')
   assert(await tip.evaluate(el=>{
     const rect=el.getBoundingClientRect()
     const scene=document.querySelector('.scene').getBoundingClientRect()
     const footer=document.querySelector('footer').getBoundingClientRect()
     return rect.top>=scene.bottom-1 && Math.abs(rect.bottom-footer.top)<=1 && rect.right<=innerWidth+1
   }),label+' tip must sit between the diagram and playback')
   const result=await page.evaluate(()=>{
     const f=document.querySelector('footer').getBoundingClientRect()
     const s=document.querySelector('#studio')
     return {bottom:f.bottom,screen:innerHeight,height:s.scrollHeight,available:s.clientHeight,width:s.scrollWidth,space:s.clientWidth}
   })
   assert(result.bottom<=result.screen+1&&result.height<=result.available+1&&result.width<=result.space+1,label+JSON.stringify(result))
 }
 for(const name of ['comprehension','pairs','sorting','fleet']){
   await page.getByLabel('Choose example').selectOption(name+'.py')
   await click('Full screen')
   await click('Final result')
   await fits(name)
   assert.equal(await page.locator('.code').isVisible(),false)
   if(name==='fleet')assert.match(await page.locator('.finalOutput').innerText(),/20/)
   await click('Show code')
   assert(await page.locator('.code').isVisible())
   await fits(name+' split')
   await click('Exit full screen')
   await page.locator('.tabs').waitFor()
 }
 await page.getByLabel('Choose example').selectOption('tasks.py')
 await page.setViewportSize({width:1280,height:640})
 await page.keyboard.press('f')
 await click('Show code')
 const code=page.locator('.lines')
 await code.hover()
 await page.mouse.wheel(0,440)
 await page.waitForFunction(()=>document.querySelector('.lines').scrollTop>0)
 assert.equal(await page.locator('.scene').evaluate(el=>el.scrollTop),0)
 await click('Exit full screen')
 await page.getByLabel('Choose example').selectOption('pairs.py')
 await page.setViewportSize({width:390,height:780})
 await click('Full screen')
 await click('Final result')
 await fits('mobile')
 await click('Exit full screen')
 await page.setViewportSize({width:1440,height:900})
 console.log('Presentation fit, independent source scrolling, mobile and final result passed')
}
