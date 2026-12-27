import React,{useLayoutEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'

// Use the actual panel bounds, including after fullscreen changes and disclosure toggles.
// Measure at the unscaled width so transforms never feed back into the observer.
export function FitScene({children,lesson,wide,frame}:{children:React.ReactNode,lesson:boolean,wide:boolean,frame:number}){
 const box=useRef<HTMLDivElement>(null)
 const sheet=useRef<HTMLDivElement>(null)
 const [page,setPage]=useState(0)
 const [count,setCount]=useState(1)
 useLayoutEffect(()=>setPage(0),[frame])
 useLayoutEffect(()=>{
   const host=box.current!,body=sheet.current!
   const measure=()=>{
     const w=host.clientWidth,h=host.clientHeight
     if(!w||!h)return
     const width=lesson?Math.min(590,Math.max(340,w)):Math.max(320,Math.round(w/(wide&&w>950?1.16:1)))
     body.style.width=width+'px'
     body.style.transform='none'
     body.classList.toggle('spread',!lesson&&width>=750)
     const naturalW=Math.max(width,body.scrollWidth)
     const naturalH=Math.max(1,body.offsetHeight,body.scrollHeight)
     const limit=Math.min(lesson?2.25:wide?1.32:1,w/naturalW)
     const fit=Math.min(limit,h/naturalH)
     // Short lessons always fit as a single figure. Long logs use readable pages.
     const scale=lesson||fit>=.68?fit:Math.min(limit,.9)
     const pageHeight=Math.max(1,Math.floor(h/scale))
     const overlap=32
     const stride=Math.max(1,pageHeight-overlap)
     const pages=scale===fit?1:Math.max(1,Math.ceil((naturalH-overlap)/stride))
     const current=Math.min(page,pages-1)
     const offset=pages===1?0:Math.min(current*stride,naturalH-pageHeight)
     const x=Math.max(0,(w-naturalW*scale)/2)
     const y=pages===1?Math.max(0,(h-naturalH*scale)/2):-offset*scale
     body.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
     setCount(pages)
     if(current!==page)setPage(current)
   }
   measure()
   const observer=new ResizeObserver(measure)
   observer.observe(host)
   observer.observe(body)
   return ()=>observer.disconnect()
 },[lesson,wide,page,frame,children])
 return <div className="fit">
   <div className="viewport" ref={box}>
     <div className="sheet" ref={sheet} onFocus={e=>{
       if(count<=1)return
       const host=box.current!.getBoundingClientRect(),r=e.target.getBoundingClientRect()
       if(r.top<host.top-1||r.bottom>host.bottom+1)
         setPage(Math.min(count-1,Math.max(0,page+Math.floor((r.top-host.top)/Math.max(1,host.height-28)))))
     }}>{children}</div>
   </div>
   {count>1&&<div className="pages">
     <button aria-label="Previous page" disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft/></button>
     <span aria-live="polite">Page {page+1} of {count}</span>
     <button aria-label="Next page" disabled={page>=count-1} onClick={()=>setPage(page+1)}><ChevronRight/></button>
   </div>}
 </div>
}
