import type {ProjectBundle} from '../../shared/trace-schema'
export async function link(p:ProjectBundle){
 if(Object.keys(p.files).length>1){
 if(!confirm('Upload all project files and inputs to the sharing server? Anyone with the link can read them.'))return
 const r=await fetch('/api/projects/share',{method:'POST',body:JSON.stringify(p),headers:{'Content-Type':'application/json'}})
 if(!r.ok)throw Error('Sharing server unavailable. Export a project bundle instead.')
 return '#project='+(await r.json()).id}
 if(p.stdin&&!confirm('The link includes your input as well as the code. Continue?'))return
 if(p.files['main.py'].split('\n').length>60&&!confirm('Long links may be truncated. Continue?'))return
 const data=await new Response(new Blob([JSON.stringify(p)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
 if(data.byteLength>5900)throw Error('This link is too large. Export Project JSON instead.')
 return '#code='+btoa(Array.from(new Uint8Array(data),n=>String.fromCharCode(n)).join(''))
}
export async function decode(h:string){
 if(/^#project=[\w-]+$/.test(h)){
   const response=await fetch('/api/projects/'+h.slice(9))
   if(!response.ok)throw Error('Project link unavailable or expired. Ask for a new link or a JSON export.')
   return response.json()
 }
 if(h.startsWith('#code=')){
   if(h.length>100000)throw Error('Shared link is too large.')
   const reader=new Blob([Uint8Array.from(atob(h.slice(6)),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
   const chunks:Uint8Array[]=[]
   let bytes=0
   for(;;){
     const {done,value}=await reader.read()
     if(done)break
     bytes+=value.length
     if(bytes>1048576){await reader.cancel();throw Error('Project exceeds 1 MiB.')}
     chunks.push(value)
   }
   return JSON.parse(await new Blob(chunks).text())
 }
}
export function save(name:string,data:Blob){
 const a=document.createElement('a'); a.download=name;a.href=URL.createObjectURL(data);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export async function png(){
 const el=document.querySelector('#studio') as HTMLElement,w=el.offsetWidth,h=el.offsetHeight
 const css=Array.from(document.styleSheets).flatMap(s=>Array.from(s.cssRules,c=>c.cssText)).join('')
 const clone=el.cloneNode(true) as HTMLElement
 clone.querySelectorAll('textarea').forEach(t=>t.textContent=t.value)
 clone.querySelectorAll('select').forEach((select,i)=>{
   const source=el.querySelectorAll('select')[i]
   select.querySelectorAll('option').forEach((option,j)=>option.toggleAttribute('selected',source.selectedIndex===j))
 })
 clone.querySelectorAll('input').forEach((field,i)=>{
   const source=el.querySelectorAll('input')[i]
   field.setAttribute('value',source.value)
   field.toggleAttribute('checked',source.checked)
 })
 clone.querySelectorAll<HTMLElement>('.scene:not([data-fit=true]),.lines').forEach((container,i)=>{
   const original=el.querySelectorAll<HTMLElement>('.scene:not([data-fit=true]),.lines')[i]
   const wrapper=document.createElement('div')
   wrapper.style.cssText='flex:none;transform:translate(-'+original.scrollLeft+'px,-'+original.scrollTop+'px)'
   wrapper.append(...Array.from(container.childNodes))
   container.append(wrapper)
 })
 const style=document.createElement('style');style.textContent=css+'#studio{width:'+w+'px;height:'+h+'px}#studio *{animation:none!important;transition:none!important}';clone.prepend(style)
 const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%">'+new XMLSerializer().serializeToString(clone)+'</foreignObject></svg>')
 await img.decode();const c=document.createElement('canvas');c.width=w*2;c.height=h*2;c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);await new Promise<void>((resolve,reject)=>c.toBlob(b=>{if(!b)return reject(Error('PNG failed'));save('PyLens.png',b);resolve()}))
}
export async function db(p?:ProjectBundle){return new Promise<any>((resolve,reject)=>{
 const r=indexedDB.open('pylens',1);r.onupgradeneeded=()=>r.result.createObjectStore('projects');r.onerror=reject;r.onsuccess=()=>{const s=r.result.transaction('projects','readwrite').objectStore('projects');const q=p?s.put(p,'draft'):s.get('draft');q.onsuccess=()=>resolve(q.result);q.onerror=reject;r.result.close()}
})}
