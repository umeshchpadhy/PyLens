import recordings from './recordings.json'
import React,{useState as state,useEffect as effect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {motion} from 'framer-motion'
import {Play,Pause,SkipBack,ChevronLeft,ChevronRight,Upload,Share2,Download,ScanLine,Code2,Layers,BookOpen} from 'lucide-react'
import type {ProjectBundle,Trace} from '../../shared/trace-schema'
import Core,{core} from './presets/core'
import {advanced,fleet} from './presets/advanced'
import Stage,{ProjectMap} from './workspace/Stage'
import {unzip} from './workspace/unzip'
import {glossary,tokens} from './glossary'
import {save,png,db,link,decode} from './io'
import './style.css'
const empty:Trace={steps:[],output:''}, pack=(code:string):ProjectBundle=>({files:{'main.py':code},stdin:'',mode:'main'})
function App(){
 const [lesson,L]=state(0),[project,P]=state(pack(core[0].code)),[trace,T]=state(core[0].trace),[index,I]=state(0),[playing,A]=state(false),[speed,S]=state(1),[tab,B]=state('Visualize'),[file,F]=state('main.py'),[edit,E]=state(false),[word,W]=state(''),[message,M]=state(''),[busy,R]=state(false)
 const input=useRef<HTMLInputElement>(null),pane=useRef<HTMLDivElement>(null),epoch=useRef(0)
 const recorded=Object.keys(advanced).find(k=>recordings[k]===trace),preset=core[lesson],step=trace.steps[index],end=trace.steps.length-1,active=preset?.name||file,source=project.files[file]||'',line=step&&(preset||step.file===file)?step.line:0
 const words=tokens(source),key=word||tokens(source.split('\n')[line-1]||'')[0]||words[0]
 const err=(e:any)=>M(e?.message||String(e))
 function jump(i:number){A(false);I(Math.min(Math.max(0,end),Math.max(0,i)));E(false);W('')}
 function load(p:ProjectBundle,n=-1){
 if(typeof p?.files?.['main.py']!=='string'||Object.values(p.files).some(v=>typeof v!=='string'))throw Error('Include main.py at the project root.')
 epoch.current++;P({...p,stdin:String(p.stdin??''),mode:'main'});L(n);T(core[n]?.trace||empty);F('main.py');B(n<0?'Code':'Visualize');E(n<0);I(0);W('');A(false);M('')
 }
 async function execute(mode:ProjectBundle['mode']='main'){
 if(location.protocol==='file:' && recorded && mode==='main' && !project.stdin){E(false);I(0);A(true);B('Visualize');return}
 const gen=++epoch.current;R(true);A(false);M('')
 try{const t=await (await import('./engine')).run({...project,mode});if(gen!==epoch.current)return
 T(t);L(-1);I(0);F('main.py');E(false);B('Visualize');A(t.steps.length>1);M(t.error||'')
 }catch(e){err(e)}finally{R(false)}
 }
 function play(){if(!step)return;B(tab==="Code"?"Visualize":tab);E(false);if(index===end)I(0);A(!playing)}
 effect(()=>{if(!playing)return;if(index>=end){A(false);return}const timer=setTimeout(()=>I(index+1),1050/speed);return()=>clearTimeout(timer)},[index,playing,speed,end])
 effect(()=>{if(step&&!preset&&Object.hasOwn(project.files,step.file))F(step.file)},[step,playing])
 effect(()=>{if(pane.current&&line)pane.current.scrollTop=Math.max(0,line*29-180)},[line,tab,edit])
 effect(()=>{const fn=(e:KeyboardEvent)=>{if(/INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement).tagName))return
 if([' ','ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();e.key===' '?play():jump(e.key==='Home'?0:index+(e.key==='ArrowLeft'?-1:1))}}
 window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)})
 effect(()=>{if(location.hash)decode(location.hash).then(p=>{if(p){load(p);M('Review shared files before running.')}}).catch(err)
 },[])
 effect(()=>{if(!preset&&!recorded&&!location.hash&&'indexedDB' in window){const timer=setTimeout(()=>db(project).catch(()=>{}),350);return()=>clearTimeout(timer)}},[project,lesson])
 async function upload(f?:File){if(f)load(f.name.endsWith('.zip')?{...pack(''),files:await unzip(f)}:f.name.endsWith('.json')?JSON.parse(await f.text()):pack(await f.text()))}
 async function copy(s:string){try{await navigator.clipboard.writeText(s);M('Copied to clipboard')}catch{prompt('Copy this text',s)}}
 const tabs=['Code','Visualize','Graph','Output']
 return <main onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files[0]).catch(err)}}>
 <header><strong><ScanLine size={29}/>PyLens</strong><span>Python visualizer</span><small style={{marginLeft:'auto'}}>{location.protocol==='file:'?'Desktop edition · Local file':'Desktop edition'}</small></header>
 <nav><select aria-label="Choose example" value={preset?.name||recorded||''} onChange={e=>{let name=e.target.value,n=core.findIndex(c=>c.name===name);if(n>=0)load(pack(core[n].code),n);else if(name){let p=pack(advanced[name]);if(name==='fleet.py')Object.assign(p.files,fleet);load(p);T(recordings[name]);E(false);B("Visualize")}}}>
 <option disabled value="">Workspace</option><optgroup label="Guided examples">{core.map(c=><option key={c.name}>{c.name}</option>)}</optgroup><optgroup label="Recorded Python traces">{Object.keys(advanced).map(k=><option key={k}>{k}</option>)}</optgroup></select>
 <button onClick={()=>{if(preset)load(project);else {A(false);E(true)}}}><Code2/> Edit code</button><button onClick={()=>input.current?.click()}><Upload/> Import</button><input hidden type="file" accept=".zip,.py,.json" ref={input} onChange={e=>{upload(e.target.files?.[0]).catch(err);e.target.value=''}}/>
 <button onClick={()=>db().then(p=>p?load(p):M('No saved draft yet')).catch(err)}>Restore draft</button>
 <button className="push" onClick={()=>location.protocol==='file:'?M('Use Export → Project JSON to share this local project. Links require a hosted copy.'):link(project).then(h=>h&&copy(location.origin+'/'+h)).catch(err)}><Share2/> Share</button>
 <select aria-label="Export" value="" onChange={e=>{const v=e.target.value;if(v==='png')png().catch(err);if(v==='bundle')save('project.pylens.json',new Blob([JSON.stringify(project)]));if(v==='notes')copy(['# '+active,'Step '+(index+1)+' · line '+line,step?.caption||step?.event,key&&glossary[key],'~~~python',source,'~~~',step?.output||trace.output].join('\n'))}}><option disabled value="">Export</option><option value="png">Snapshot PNG</option><option value="bundle">Project JSON</option><option value="notes">Copy study notes</option></select></nav>
 {message&&<aside role="status">{message}<button onClick={()=>M('')}>Dismiss</button></aside>}
 <article id="studio" data-tab={tab}>
 <div className="bar"><i/>{active}<span>{preset?.subtitle||(recorded?'Recorded · '+recorded:'workspace')}</span><b>Python</b></div>
 <div className="tabs">{tabs.map(t=><button key={t} className={tab===t?'on':''} onClick={()=>B(t)}>{t}</button>)}</div>
 <div className="split">
 <section className="code">
 {!preset&&<div className="tools"><select value={file} onChange={e=>{A(false);F(e.target.value)}}>{Object.keys(project.files).map(f=><option key={f}>{f}</option>)}</select><button onClick={()=>{A(false);E(!edit)}}>{edit?'Read':'Edit'}</button><button disabled={busy} onClick={()=>execute()} className="run">{busy?'Running…':'Run main.py'}</button></div>}
 {edit?<textarea spellCheck={false} aria-label="Source" value={source} onChange={e=>{epoch.current++;T(empty);I(0);P({...project,files:{...project.files,[file]:e.target.value}})}}/>:<div className="lines" ref={pane}>{source.split('\n').map((s,i)=><div key={i} className="row">{line===i+1&&<motion.div className="highlight" layoutId="line"/>}<em>{i+1}</em>{s.split(/("[^"]*"|'[^']*'|#.*|\b\w+\b)/g).map((v,j)=>Object.hasOwn(glossary,v)?<span key={j} className={/^(for|if|in|def|return|import|lambda|yield|async|await)$/.test(v)?'kw':'builtin'} onClick={()=>{W(v);B('Visualize')}}>{v}</span>:<span key={j} className={/^['"]/.test(v)?'str':/^\d/.test(v)?'num':''}>{v}</span>)}</div>)}</div>}
 {!preset&&<div className="tools"><input aria-label="Inputs (stdin)" placeholder="Inputs (stdin) • use \\n for lines" value={project.stdin.replaceAll('\n','\\n')} onChange={e=>P({...project,stdin:e.target.value.replaceAll('\\n','\n')})}/><button disabled={busy} onClick={()=>execute('pytest')}>Run pytest</button></div>}
 </section>
 <section className="visual">
 <div className="chips">{words.map(w=><button key={w} className={w===key?'on':''} onClick={()=>W(w)}>{w}</button>)}</div>
 <div className="scene">{tab==='Graph'?<ProjectMap project={project} trace={trace} index={index} onSelect={f=>{A(false);F(f);B('Code')}}/>:tab==='Output'?<pre>{(index===end?trace.output:step?.output)??trace.output??''}{trace.error}{!trace.output&&!trace.error&&'No output yet'}</pre>:preset?<Core name={preset.name} index={index}/>:step?<Stage trace={trace} project={project} index={index}/>:<div className="blank"><Layers/><p>Run main.py to trace this project.</p></div>}</div>
 {key&&<div className="tip"><BookOpen/><b>{key}</b>{glossary[key]}</div>}</section></div>
 <footer><button title="Restart" onClick={()=>jump(0)}><SkipBack/></button><button title="Previous" disabled={!index} onClick={()=>jump(index-1)}><ChevronLeft/></button><button title={playing?'Pause':'Play'} disabled={!step} onClick={play} className="run">{playing?<Pause/>:<Play fill="currentColor"/>}</button><button title="Next" disabled={index>=end} onClick={()=>jump(index+1)}><ChevronRight/></button><input type="range" aria-label="Step" value={index} min={0} max={Math.max(0,end)} onChange={e=>jump(+e.target.value)}/><small>{step?index+1:0} / {end+1}</small><select aria-label="Speed" value={speed} onChange={e=>S(+e.target.value)}>{[.5,1,1.5,2,3].map(n=><option key={n} value={n}>{n}×</option>)}</select></footer>
 </article></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
