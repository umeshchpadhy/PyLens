import {useState,useEffect,useRef} from 'react'
import type {ProjectBundle,Trace} from '../../shared/trace-schema'
import {core} from './presets/core'
import {advanced,fleet} from './presets/advanced'
import {glossary,tokens} from './glossary'
import recordings from './recordings.json'
import {save,png,db,link,decode} from './io'
import {unzip} from './workspace/unzip'
import {explain} from './explain'
export const empty:Trace={steps:[],output:''}, pack=(code:string):ProjectBundle=>({files:{'main.py':code},stdin:'',mode:'main'})
export function useStudio(){
 const [lesson,setLesson]=useState(0)
 const [project,setProject]=useState(pack(core[0].code))
 const [trace,setTrace]=useState(core[0].trace)
 const [index,setIndex]=useState(0)
 const [playing,setPlaying]=useState(false)
 const [speed,setSpeed]=useState(1)
 const [tab,setTab]=useState('Visualize')
 const [file,setFile]=useState('main.py')
 const [edit,setEdit]=useState(false)
 const [word,setWord]=useState('')
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [phase,setPhase]=useState('Guided example')
 const [size,setSize]=useState(42)
 const input=useRef<HTMLInputElement>(null),pane=useRef<HTMLDivElement>(null),epoch=useRef(0)
 const recorded=Object.keys(advanced).find(k=>recordings[k]===trace),preset=core[lesson],step=trace.steps[index],end=trace.steps.length-1,active=preset?.name||file,source=project.files[file]||'',line=step&&(preset||step.file===file)?step.line:0
 const currentCode=(preset?source:project.files[step?.file]||'').split('\n')[(step?.line||1)-1]||''
 const explanation=step?explain(step,currentCode,trace.steps[index-1]):''
 const output=index===end||!step?trace.output:step.output||''
 const status=busy?'Running Python…':trace.error?'Run failed':trace.truncated?'Trace limit reached':phase
 const playback=!step?'':playing?'Playing':index===end?'End of trace':index?'Paused':'Ready'
 const words=tokens(source),key=word||tokens(source.split('\n')[line-1]||'')[0]||words[0]
 function revise(p:ProjectBundle){
   epoch.current++;setBusy(false);setProject(p);setTrace(empty);setIndex(0);setPlaying(false);setWord('');setMessage('');setPhase('Edited · run to update')
 }
 function selectFile(f:string){
   setPlaying(false);setWord('');setFile(f);setTab('Code')
   requestAnimationFrame(()=>document.querySelector<HTMLElement>('.code textarea,.code .lines')?.focus({preventScroll:true}))
 }
 function changeTab(t:string){
   if(t==='Code'||t==='Graph')setPlaying(false)
   setTab(t)
 }
 const err=(e:any)=>setMessage(e?.message||String(e))
 function jump(i:number){if(!step||busy)return;setPlaying(false);if(!preset)setFile(trace.steps[Math.min(end,Math.max(0,i))].file);setIndex(Math.min(Math.max(0,end),Math.max(0,i)));setEdit(false);setWord('')}
 function load(p:ProjectBundle,n=-1){
 if(typeof p?.files?.['main.py']!=='string'||Object.values(p.files).some(v=>typeof v!=='string')||Object.keys(p.files).length>100||Object.keys(p.files).some(f=>f.split('/').some(part=>['','..','.'].includes(part))||/[\\:\x00]/.test(f)))throw Error('Include main.py at the project root.')
 setBusy(false);setPhase(n<0?'Ready to run':'Guided example');epoch.current++;setProject({...p,stdin:String(p.stdin??''),mode:'main'});setLesson(n);setTrace(core[n]?.trace||empty);setFile('main.py');setTab(n<0?'Code':'Visualize');setEdit(n<0);setIndex(0);setWord('');setPlaying(false);setMessage('')
 }
 async function execute(mode:ProjectBundle['mode']='main'){
 
 if(!project.files['main.py'].trim()&&mode==='main'){setMessage('Add Python code to main.py before running.');selectFile('main.py');setEdit(true);return}
 const gen=++epoch.current
 setBusy(true);setPlaying(false);setMessage('');setTrace(empty);setIndex(0);setWord('');setTab('Visualize')
 try{
   const t=await (await import('./engine')).run({...project,mode})
   if(gen!==epoch.current)return
   setTrace(t);setLesson(-1);setFile(t.steps[0]?.file||'main.py');setEdit(false)
   setPhase(t.steps[0]?.event==='offline preview'?'Limited offline preview':mode==='pytest'?'Tests finished':'Run finished')
   setPlaying(!t.error&&t.steps.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 }catch(e){
   if(gen===epoch.current)setTrace({...empty,error:e instanceof Error?e.message:'Could not start Python. Try again.'})
 }finally{if(gen===epoch.current)setBusy(false)}
 }
 function play(){
   if(!step||busy)return
   if(tab==='Code')setTab('Visualize');if(!preset)setFile(step.file)
   setEdit(false);if(index===end)setIndex(0);setPlaying(!playing)
 }
 useEffect(()=>{if(!playing)return;if(index>=end){setPlaying(false);return}const timer=setTimeout(()=>setIndex(index+1),1050/speed);return()=>clearTimeout(timer)},[index,playing,speed,end])
 useEffect(()=>{if(step&&!preset&&Object.hasOwn(project.files,step.file))setFile(step.file)},[step])
 useEffect(()=>{if(pane.current&&line){
   const row=pane.current.children[line-1] as HTMLElement
   if(row)pane.current.scrollTop=Math.max(0,row.offsetTop-pane.current.clientHeight*.38)
 }},[line,tab,edit])
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(/INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement).tagName))return
 if([' ','ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();e.key===' '?play():jump(e.key==='Home'?0:index+(e.key==='ArrowLeft'?-1:1))}}
 window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)})
 useEffect(()=>{const gen=epoch.current;if(location.hash)decode(location.hash).then(p=>{if(p&&epoch.current===gen){load(p);setMessage('Review shared files before running.')}}).catch(err)
 },[])
 useEffect(()=>{if(!preset&&!recorded&&!location.hash&&'indexedDB' in window){const timer=setTimeout(()=>db(project).catch(()=>{}),350);return()=>clearTimeout(timer)}},[project,lesson])
 async function upload(f?:File){
   if(!f)return
   if(f.size>8*1024*1024)throw Error('Choose a file under 8 MiB.')
   const name=f.name.toLowerCase()
   if(name.endsWith('.zip'))return load({...pack(''),files:await unzip(f)})
   if(!name.endsWith('.json'))return load(pack(await f.text()))
   const {recording,...bundle}=JSON.parse(await f.text())
   if(recording && (!Array.isArray(recording.steps)||recording.steps.length>600||
     typeof recording.output!=='string'||recording.steps.some((s:any)=>!s||!Object.hasOwn(bundle.files,s.file)||!Number.isInteger(s.line)||!Array.isArray(s.stack)||!s.locals)))
     throw Error('This recording does not contain valid PyLens steps.')
   load(bundle)
   if(recording){
     setTrace(recording);setEdit(false);setTab('Visualize');setPhase('Imported recording')
   }
 }
 async function copy(s:string){try{await navigator.clipboard.writeText(s);setMessage('Copied to clipboard')}catch{prompt('Copy this text',s)}}
 async function share(){
   setPlaying(false)
   if(location.protocol==='file:'){
     const file=new File([JSON.stringify(project,null,2)],'project.pylens.json',{type:'application/json'})
     if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]})
     else {save(file.name,file);setMessage('Project saved with all files and inputs. Send the JSON to someone who can import it in PyLens.')}
     return
   }
   const h=await link(project)
   if(h){
     const url=location.origin+location.pathname+h
     await copy(url)
     if(h.startsWith('#project='))setMessage('Project link valid for 24 hours. Anyone with the link can read all files and inputs.')
   }
 }
 function exportProject(v:string){
   setPlaying(false)
   if(v==='png')png().catch(()=>setMessage('Snapshot unavailable in this browser. Try exporting notes instead.'))
   if(v==='native')setMessage('For trusted projects only, run python3 record.py project.pylens.json --trusted from the repository. Add --pytest for tests. Import the resulting .trace.json file here.')
   if(v==='bundle'||v==='native')save('project.pylens.json',new Blob([JSON.stringify(project,null,2)],{type:'application/json'}))
   if(v==='source')save(active.split('/').pop()||'main.py',new Blob([source],{type:'text/plain'}))
   const notes=['# '+active,step?'Step '+(index+1)+' of '+(end+1)+' · '+step.file+' line '+step.line:status,explanation,key&&glossary[key],'~~~python',source,'~~~','## Output',output||'No output',trace.error].filter(Boolean).join('\n')
   if(v==='notes')copy(notes)
   if(v==='markdown')save('PyLens-notes.md',new Blob([notes],{type:'text/markdown'}))
 }
 function choose(name:string){
   const n=core.findIndex(c=>c.name===name)
   if(n>=0)return load(pack(core[n].code),n)
   if(!Object.hasOwn(advanced,name))return
   const p=pack(advanced[name])
   if(name==='fleet.py')Object.assign(p.files,fleet)
   load(p)
   setPhase('Recorded example')
   setTrace(recordings[name])
   setEdit(false)
   setTab('Visualize')
 }
 const tabs=['Code','Visualize','Graph','Output']
 return {
  active,
  busy,
  changeTab,
  choose,
  edit,
  end,
  err,
  execute,
  explanation,
  exportProject,
  file,
  index,
  input,
  jump,
  key,
  line,
  load,
  message,
  output,
  pane,
  play,
  playback,
  playing,
  preset,
  project,
  recorded,
  revise,
  selectFile,
  setEdit,
  setMessage,
  setPlaying,
  setSize,
  setSpeed,
  setTab,
  setWord,
  share,
  size,
  source,
  speed,
  status,
  step,
  tab,
  tabs,
  trace,
  upload,
  words
 }
}
export type Studio=ReturnType<typeof useStudio>
