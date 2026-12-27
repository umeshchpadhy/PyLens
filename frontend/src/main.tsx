import React from 'react'
import {createRoot} from 'react-dom/client'
import {MotionConfig} from 'framer-motion'
import {useStudio} from './useStudio'
import {Toolbar} from './Toolbar'
import {RunStatus} from './RunStatus'
import {CodePanel} from './CodePanel'
import {ExecutionPanel} from './ExecutionPanel'
import {Playback} from './Playback'
import {usePresentation} from './Presentation'
import './style.css'
import './presentation.css'

function App(){
 const studio=useStudio()
 const view=usePresentation(studio)
 return <main className={view.active?'presenting':undefined} onDragOver={e=>e.preventDefault()} onDrop={e=>{
   e.preventDefault()
   if(view.active)return
   studio.upload(e.dataTransfer.files[0]).catch(studio.err)
 }}>
   {!view.active&&<Toolbar studio={studio}/>}
   <article ref={view.root} data-present={view.active} data-code={view.code} id="studio" data-tab={studio.tab}>
     <RunStatus studio={studio} view={view}/>
     <div className="split">
       <CodePanel studio={studio} viewing={view.active}/>
       <ExecutionPanel studio={studio} viewing={view.active}/>
     </div>
     <Playback studio={studio}/>
   </article>
 </main>
}
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App/></MotionConfig>)
