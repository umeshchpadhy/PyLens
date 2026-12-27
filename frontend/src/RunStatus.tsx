import React from 'react'
import type {Studio} from './useStudio'


export function RunStatus({studio}:{studio:Studio}){
 const {active, preset, recorded, status, playback, size, setSize, tabs, tab, changeTab, trace, setTab, setEdit, step, playing, explanation, busy, project}=studio
 return <>
 <div className="bar"><i/>{active}<span>{preset?.subtitle||(recorded?'Recorded · '+recorded:'workspace')}</span><b>Python</b></div>
 <div className="tabs" role="group" aria-label="Workspace views">
 <span className="status" role="status"><strong>{status}</strong>{playback&&' · '+playback}</span>
 <label className="width">Code width<input type="range" aria-label="Code width" min="30" max="65" value={size} onChange={e=>setSize(+e.target.value)}/></label>
 {tabs.map(t=>
 <button key={t} aria-pressed={tab===t} className={tab===t?'on':''} onClick={()=>changeTab(t)}>{t}</button>)}</div>
 {trace.error&&<div role="alert" className="error"><strong>Python could not finish</strong> {trace.error}<button onClick={()=>{setTab('Code');setEdit(true)}}>Review code</button></div>}
 {trace.truncated&&<aside>Only the first part of this run was recorded. Try a smaller input.</aside>}
 {step&&<div className="explanation" aria-live={playing?'off':'polite'}><b>{step.file} · line {step.line}</b><span>{explanation}</span></div>}
 {busy&&<div role="status" className="working"><progress/> Running {project.files['main.py']?'your project':'tests'}…</div>}
 </>
}
