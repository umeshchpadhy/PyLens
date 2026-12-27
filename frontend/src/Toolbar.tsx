import React from 'react'
import type {Studio} from './useStudio'
import {ScanLine,Code2,Upload,Share2} from 'lucide-react'
import {core} from './presets/core'
import {advanced} from './presets/advanced'
import {db} from './io'

export function Toolbar({studio}:{studio:Studio}){
 const {preset, recorded, choose, load, project, setPlaying, setEdit, setTab, input, upload, err, setMessage, share, exportProject, message}=studio
 return <>
 <header><strong><ScanLine size={29}/>PyLens</strong><span>Python visualizer</span><small style={{marginLeft:'auto'}}>{location.protocol==='file:'?'Local file':'Web workspace'}</small></header>
 <nav><select aria-label="Choose example" value={preset?.name||recorded||''} onChange={e=>choose(e.target.value)}>
 <option disabled value="">Workspace</option><optgroup label="Guided examples">{core.map(c=>
 <option key={c.name}>{c.name}</option>)}</optgroup><optgroup label="Recorded Python traces">{Object.keys(advanced).map(k=>
 <option key={k}>{k}</option>)}</optgroup></select>
 <button onClick={()=>{if(preset)load(project);else {setPlaying(false);setEdit(true);setTab('Code')}}}><Code2/> Edit code</button>
 <button onClick={()=>input.current?.click()}><Upload/> Import</button>
 <input hidden type="file" accept=".zip,.py,.json" ref={input} onChange={e=>{upload(e.target.files?.[0]).catch(err);e.target.value=''}}/>
 <button onClick={()=>db().then(p=>p?load(p):setMessage('No saved draft yet')).catch(err)}>Restore draft</button>
 <button className="push" onClick={()=>share().catch(e=>{if(e.name!=='AbortError')err(e)})}><Share2/> Share</button>
 <select aria-label="Export" value="" onChange={e=>exportProject(e.target.value)}>
 <option disabled value="">Export</option>
 <option value="png">Snapshot PNG</option>
 <option value="source">Current file</option>
 <option value="bundle">Project JSON</option>
 <option value="notes">Copy study notes</option>
 <option value="markdown">Study notes (.md)</option></select></nav>
 {message&&<aside role="status">{message}<button onClick={()=>setMessage('')}>Dismiss</button></aside>}
 </>
}
