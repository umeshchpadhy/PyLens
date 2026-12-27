import React from 'react'
import {FitScene} from './FitScene'
import type {Studio} from './useStudio'
import {BookOpen,Layers} from 'lucide-react'
import {glossary} from './glossary'
import {empty} from './useStudio'
import Stage,{ProjectMap} from './workspace/Stage'
import Core from './presets/core'

export function ExecutionPanel({studio,viewing}:{studio:Studio,viewing:boolean}){
 const {busy, tab, words, key, setPlaying, setWord, trace, index, project, selectFile, output, step, end, preset, execute}=studio
 const content=tab==='Graph'?<ProjectMap project={project} trace={trace} index={index} onSelect={selectFile}/>:
 tab==='Output'?<pre>{output||(busy?'Waiting for Python…':step&&index<end?'Nothing printed yet. Advance to a print statement.':trace===empty?'Run a program to see its output.':'This run printed nothing.')}</pre>:
 preset?<Core name={preset.name} index={index}/>:step?<>
 {index===end&&output&&<section className="finalOutput"><h4>Program output</h4><pre>{output}</pre></section>}<Stage trace={trace} project={project} index={index}/></>:
 <div className="blank"><Layers/><p>{busy?'Collecting execution steps…':trace.error?'Fix the error above and run again.':trace!==empty?'No executable lines were recorded.':'Run main.py to see variables and function calls.'}</p>
 {!busy&&<button className="run" onClick={()=>execute()}>Start execution</button>}</div>
 return <>
 <section className="visual" aria-label="Execution panel" aria-busy={busy}>
 {!viewing&&tab==='Visualize'&&<div className="chips">{words.map(w=>
 <button key={w} className={w===key?'on':''} aria-pressed={key===w} onClick={()=>{setPlaying(false);setWord(w)}}>{w}</button>)}</div>}
 <div className="scene" data-fit={tab!=='Graph'} key={tab} tabIndex={0} aria-label={tab}>
 {tab==='Graph'?content:<FitScene lesson={!!preset&&tab==='Visualize'} wide={viewing} frame={index}>{content}</FitScene>}</div>
 {!viewing&&key&&tab==='Visualize'&&<div className="tip"><BookOpen/><b>{key}</b>{glossary[key]}</div>}</section>
 </>
}
