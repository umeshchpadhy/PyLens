import React from 'react'
import {createRoot} from 'react-dom/client'
import {MotionConfig} from 'framer-motion'
import {useStudio} from './useStudio'
import {Toolbar} from './Toolbar'
import {RunStatus} from './RunStatus'
import {CodePanel} from './CodePanel'
import {ExecutionPanel} from './ExecutionPanel'
import {Playback} from './Playback'
import './style.css'

function App(){
 const studio=useStudio()
 return <main onDragOver={e=>e.preventDefault()} onDrop={e=>{
   e.preventDefault()
   studio.upload(e.dataTransfer.files[0]).catch(studio.err)
 }}>
   <Toolbar studio={studio}/>
   <article id="studio" data-tab={studio.tab} style={{'--size':studio.size+'%'} as React.CSSProperties}>
     <RunStatus studio={studio}/>
     <div className="split">
       <CodePanel studio={studio}/>
       <ExecutionPanel studio={studio}/>
     </div>
     <Playback studio={studio}/>
   </article>
 </main>
}
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App/></MotionConfig>)
