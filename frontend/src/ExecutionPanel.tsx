import React from 'react'
import type {Studio} from './useStudio'
import {BookOpen,Layers} from 'lucide-react'
import {glossary} from './glossary'
import {empty} from './useStudio'
import Stage,{ProjectMap} from './workspace/Stage'
import Core from './presets/core'

export function ExecutionPanel({studio}:{studio:Studio}){
 const {busy, tab, words, key, setPlaying, setWord, trace, index, project, selectFile, output, step, end, preset, execute}=studio
 return <>
 <section className="visual" aria-label="Execution panel" aria-busy={busy}>
 {tab==='Visualize'&&<div className="chips">{words.map(w=>
 <button key={w} className={w===key?'on':''} aria-pressed={key===w} onClick={()=>{setPlaying(false);setWord(w)}}>{w}</button>)}</div>}
 <div className="scene" key={tab} tabIndex={0} aria-label={tab}>
 {tab==='Graph'?<ProjectMap project={project} trace={trace} index={index} onSelect={selectFile}/>:
 tab==='Output'?<pre>{output||(busy?'Waiting for Python…':step&&index<end?'Nothing printed yet. Advance to a print statement.':trace===empty?'Run a program to see its output.':'This run printed nothing.')}</pre>:
 preset?<Core name={preset.name} index={index}/>:step?<Stage trace={trace} project={project} index={index}/>:
 <div className="blank"><Layers/><p>{busy?'Collecting execution steps…':trace.error?'Fix the error above and run again.':trace!==empty?'No executable lines were recorded.':'Run main.py to see variables and function calls.'}</p>
 {!busy&&<button className="run" onClick={()=>execute()}>Start execution</button>}</div>}</div>
 {key&&tab==='Visualize'&&<div className="tip"><BookOpen/><b>{key}</b>{glossary[key]}</div>}</section>
 </>
}
