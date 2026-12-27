import React from 'react'
import type {Studio} from './useStudio'
import {motion} from 'framer-motion'
import {glossary} from './glossary'

export function CodePanel({studio,viewing}:{studio:Studio,viewing:boolean}){
 const {preset, file, project, selectFile, setPlaying, setEdit, edit, busy, execute, source, revise, pane, line, setWord, setTab}=studio
 return <>
 <section className="code" aria-label="Code panel">
 {!preset&&!viewing&&<div className="tools"><select aria-label="Project file" value={file} onChange={e=>{selectFile(e.target.value)}}>{Object.keys(project.files).map(f=>
 <option key={f}>{f}</option>)}</select>
 <button onClick={()=>{setPlaying(false);setEdit(!edit)}}>{edit?'Read':'Edit'}</button>
 <button disabled={busy} onClick={()=>execute()} className="run">{busy?'Running…':'Run main.py'}</button></div>}
 {edit?<textarea spellCheck={false} aria-label="Source" value={source} onChange={e=>{revise({...project,files:{...project.files,[file]:e.target.value}})}}/>:<div className="lines" tabIndex={0} aria-label="Source code" ref={pane}>{source.split('\n').map((s,i)=><div key={i} className="row" aria-current={line===i+1?"step":undefined}>{line===i+1&&<motion.div className="highlight" layoutId="line"/>}<em>{i+1}</em>{s.split(/("[^"]*"|'[^']*'|#.*|\b\w+\b)/g).map((v,j)=>Object.hasOwn(glossary,v)?<button type="button" key={j} className={/^(for|if|in|def|return|import|lambda|yield|async|await)$/.test(v)?'kw':'builtin'} onClick={()=>{setPlaying(false);setWord(v);setTab('Visualize')}}>{v}</button>:<span key={j} className={/^['"]/.test(v)?'str':/^\d/.test(v)?'num':''}>{v}</span>)}</div>)}</div>}
 {!preset&&!viewing&&<div className="tools">
 <input aria-label="Inputs (stdin)" placeholder="Inputs (stdin) • use \\n for lines" value={project.stdin.replaceAll('\n','\\n')} onChange={e=>revise({...project,stdin:e.target.value.replaceAll('\\n','\n')})}/>
 <button onClick={()=>studio.exportProject('native')}>Local Python</button></div>}
 </section>
 </>
}
