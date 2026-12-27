import React,{useEffect,useRef,useState} from 'react'
import {Maximize2,Minimize2,PanelLeft,StepForward} from 'lucide-react'
import type {Studio} from './useStudio'

export function usePresentation(studio:Studio){
 const [active,setActive]=useState(false)
 const [code,setCode]=useState(false)
 const root=useRef<HTMLElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 const leave=useRef<HTMLButtonElement>(null)
 function reset(){
   setActive(false)
   setCode(false)
   requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))
 }
 function close(){
   if(document.fullscreenElement===root.current&&document.fullscreenElement)
     document.exitFullscreen().catch(reset)
   else reset()
 }
 function open(){
   if(!studio.step)return
   if(studio.tab!=='Output')studio.setTab('Visualize')
   studio.setEdit(false)
   setActive(true)
   if(document.fullscreenEnabled&&root.current?.requestFullscreen)
     root.current.requestFullscreen().catch(()=>{/* The fixed workspace still fills the window. */})
 }
 useEffect(()=>{
   const changed=()=>{if(!document.fullscreenElement)reset()}
   document.addEventListener('fullscreenchange',changed)
   return ()=>document.removeEventListener('fullscreenchange',changed)
 },[])
 useEffect(()=>{
   if(active)leave.current?.focus({preventScroll:true})
 },[active])
 useEffect(()=>{
   function shortcut(e:KeyboardEvent){
     if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))return
     if(e.key.toLowerCase()==='f'){e.preventDefault();active?close():open()}
     else if(active&&e.key==='Escape'){e.preventDefault();close()}
     else if(active&&e.key.toLowerCase()==='c')setCode(v=>!v)
   }
   window.addEventListener('keydown',shortcut)
   return ()=>window.removeEventListener('keydown',shortcut)
 })
 return {active,code,setCode,root,trigger,leave,open,close}
}
type View=ReturnType<typeof usePresentation>

export function Expand({view}:{view:View}){
 return <button ref={view.trigger} className="expand" title="Full screen (F)" aria-label="Full screen" aria-keyshortcuts="F" onClick={view.open}>
   <Maximize2/><span>Full screen</span>
 </button>
}

export function PresentationBar({studio:s,view:v}:{studio:Studio,view:View}){
 return <div className="presentBar">
   <div className="presentFile"><i/>{s.step?.file||s.active}</div>
   <button aria-label="Show code" aria-keyshortcuts="C" aria-pressed={v.code} onClick={()=>v.setCode(!v.code)} title="Toggle source code (C)"><PanelLeft/><span>Code</span></button>
   {['Visualize','Output'].map(t=><button key={t} aria-pressed={s.tab===t} onClick={()=>s.setTab(t)}>{t}</button>)}
   <button title="Jump to the final step" aria-label="Final result" className="result" onClick={()=>{s.jump(s.end);s.setTab('Visualize')}}><StepForward/><span>Final result</span></button>
   <button ref={v.leave} title="Exit full screen (Esc)" aria-label="Exit full screen" onClick={v.close}><Minimize2/><span>Exit</span></button>
 </div>
}
