import React from 'react'
import type {Trace,TraceStep as Step, ProjectBundle} from '../../../shared/trace-schema'
import './stage.css'

const show=(x:any)=>x===null?'None':x===true?'True':x===false?'False':JSON.stringify(x)??'–'
const obj=(x:any)=>x!==null && typeof x==='object'
const lane=(s:Step)=>s.task || s.thread || 'main'
const changed=(a:any,b:any)=>show(a)!==show(b)

function Data({v,prev,depth=0,cursor=[]}:{v:any,prev:any,depth?:number,cursor?:number[]}) {
  if(!obj(v)||depth>3)return <span className={'tile '+(changed(v,prev)?'current':'')}>{show(v)}</span>
  if(Array.isArray(v)&&v.length&&v.every(obj)){
    const keys=[...new Set(v.flatMap(row=>Object.keys(row)))].slice(0,50)
    return <div style={{overflow:'auto'}}><table><thead><tr><th>#</th>{keys.map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{v.slice(0,100).map((row,i)=><tr key={i}><th>{i}</th>{keys.map(k=><td key={k} className={cursor[0]===i&&cursor[1]===Number(k)||changed(row[k],prev?.[i]?.[k])?'current':''}>{show(row[k])}</td>)}</tr>)}</tbody></table></div>
  }
  if(!Object.keys(v).length)return <span className="tile">{show(v)}</span>
  return <div className="flexible">{Object.entries(v).slice(0,100).map(([k,x])=>obj(x)?
    <details key={k} open={depth===0}><summary>{k} →</summary><Data v={x} prev={prev?.[k]} depth={depth+1}/></details>:
    <span key={k} className={'tile '+(changed(x,prev?.[k])?'current':'')}><small>{Array.isArray(v)?'['+k+']':k} </small>{show(x)}</span>)}</div>
}

const colors:Record<string,string>={running:'#22c55e',sleeping:'transparent',waiting:'repeating-linear-gradient(120deg,#eab308,#eab308 3px,#705808 3px,#705808 6px)',holding:'#a855f7',timeout:'#ef4444',cancelled:'#ef4444',paused:'transparent'}
const narration:Record<string,string>={waiting:'This lane waits until the resource is available.',sleeping:'This thread sleeps while other threads can run.',holding:'The lock protects the shared update.',paused:'Execution yields so another task can run.',timeout:'The operation reached its deadline.',cancelled:'Cancellation interrupts the pending work.'}
function Timeline({past,end}:{past:Step[],end:number}){
  const now=past[past.length-1], groups=new Map<string,Step[]>()
  for(const s of past){if(!groups.has(lane(s)))groups.set(lane(s),[]);groups.get(lane(s))!.push(s)}
  const total=Math.max(1,end),pct=(t:number)=>100*t/total+'%'
  const sem=past.slice().reverse().find(s=>s.semaphore)?.semaphore
  return <section><h4>Timeline · {(now.time/1000).toFixed(3)} s</h4>
    {[...groups].map(([key,list])=><div key={key}><b>{key}</b> <small>{list[list.length-1].state}</small>
      <div className="rail">{list.map((s,i)=>{
        const dt=(list[i+1]?.time??(s.event==="return"?s.time:now.time))-s.time,state=s.state||'running'
        return <i key={i} title={state+' · '+dt.toFixed(2)+' ms'} style={{left:pct(s.time),width:pct(dt),background:colors[state]||colors.running,borderBottom:colors[state]==='transparent'?'1px dashed #8e9cb9':''}}/>
      })}<i style={{left:pct(now.time),background:'#fff',height:18,top:-3}}/></div></div>)}
    {sem&&<div>Permits in use <progress max={sem.total} value={sem.total-sem.available}/> {sem.total-sem.available}/{sem.total}</div>}
    <small>{narration[now.state]||lane(now)+' executes '+now.func+' at line '+now.line+'.'}</small>
  </section>
}

type Branch={fn:string, children:Branch[],done?:string}
function Tree({nodes}:{nodes:Branch[]}){return <ul>{nodes.map((n,i)=><li key={i}><span className={n.done?'pass':'current'}>{n.fn} {n.done}</span>{n.children.length>0&&<Tree nodes={n.children}/>}</li>)}</ul>}
function Calls({past}:{past:Step[]}){
  const stack:Branch[]=[], roots:Branch[]=[]
  let recursive=false
  for(const s of past){
    if(s.event==='call'){
      if(stack.some(b=>b.fn===s.func))recursive=true
      const branch={fn:s.func,children:[]}
      ;(stack[stack.length-1]?.children||roots).push(branch)
      stack.push(branch)
    }else if((s.event==='return'||s.event==='yield') && stack.length)stack.pop()!.done='→ '+show(s.value)
  }
  return recursive?<section><h4>Recursion tree</h4><Tree nodes={roots}/></section>:null
}

export function ProjectMap({project,trace,index,onSelect}:{project:ProjectBundle,trace:Trace,index:number,onSelect?:(f:string)=>void}){
  const now=trace.steps[index]
  const [query,setQuery]=React.useState('')
  const names=Object.keys(project.files)
  const visible=names.filter(f=>f.toLowerCase().includes(query.toLowerCase()))
  return <section className="pyl-stage map">
    <h4>Project map · {names.length} files</h4>
    {names.length>4&&<input type="search" aria-label="Filter files" placeholder="Filter files" value={query} onChange={e=>setQuery(e.target.value)}/>}
    {!visible.length&&<p>No matching files. Try a shorter name.</p>}
    {visible.map(file=>{
      const imports=[...new Set(trace.imports?.filter(edge=>edge.from===file).map(edge=>edge.to))]
      const visits=trace.steps.filter(step=>step.file===file).length
      return <div key={file}>
        <button className={now?.file===file?'current':''} onClick={()=>onSelect?.(file)}>
          <strong>{file}</strong><small>{now?.file===file?'Current · line '+now.line:visits?visits+' steps':file==='main.py'?'Entry point':'Open'} →</small>
        </button>
        {imports.length>0&&<small>Imports {imports.join(', ')}</small>}
      </div>
    })}
  </section>
}

export default function Stage({trace,index,project}:{trace:Trace,index:number,project:ProjectBundle}){
  const s=trace.steps[index]
  if(!s)return <ProjectMap {...{trace,index,project}}/>
  const past=trace.steps.slice(0,index+1)
  const prev=trace.steps[index-1]
  const localPast=past.filter(x=>lane(x)===lane(s))
  const before=localPast.slice(0,-1).reverse().find(x=>x.func===s.func && x.file===s.file && x.stack?.length===s.stack?.length)
  const executed=before?(project.files[before.file]||"").split("\n")[before.line-1]||"":""
  const line=(project.files[s.file]||'').split('\n')[s.line-1]||''
  const [onlyChanges,setOnlyChanges]=React.useState(false)
  const entries=Object.entries(s.locals||{})
  const differs=([k,v]:[string,unknown])=>changed(v,before?.locals?.[k])
  const visible=onlyChanges?entries.filter(differs):entries
  const removed=Object.keys(before?.locals||{}).filter(k=>!Object.hasOwn(s.locals||{},k))
  const pipeline=line.match(/\b(map|filter|reduce)\s*\(|\bfor\b.+\bin\b/)
  const concurrent=trace.steps.some(x=>x.task||x.thread!==s.thread||x.state==='sleeping'||x.state==='waiting')
  const returns=past.filter(x=>x.event==='return'&&x.func!=='<module>')
  const returnRows=returns.map((r,i)=><div className="pass" key={i}><small>{r.func}() → {r.valueType}</small> {r.valueRepr||show(r.value)}</div>)
  const files={...Object.fromEntries(Object.entries(project.files).filter(([k])=>!k.endsWith('.py'))),...s.files}
  const decorators=(project.files[s.file]||'').split('\n')
  const at=decorators.findIndex(l=>l.includes('def '+s.func+'('))
  const layers:string[]=[]
  for(let i=at-1;i>=0&&decorators[i].trim().startsWith('@');i--)layers.unshift(decorators[i].trim())
  return <div className="pyl-stage">
    <section><h4>Call stack</h4><div className="flexible">{(s.stack?.length?s.stack:[s.file]).map((f,i)=><React.Fragment key={i}>{i>0&&'→'}<span className={'tile '+(i===s.stack?.length-1?'current':'')}>{f}</span></React.Fragment>)}</div>
      {s.closure?.length>0&&<div className="purple">Local → Enclosing ({s.closure.join(', ')}) → Global → Builtins</div>}
      {prev&&prev.file!==s.file&&lane(prev)===lane(s)&&<div key={index} className="flow">{prev.file} → {s.file} · {prev.exception||prev.valueRepr||'line '+s.line}</div>}
      {s.types?.self&&<div className="purple">self → {s.types.self}.{s.func}()</div>}
      {s.event==='yield'&&<span className="current">Paused at yield · {s.valueRepr||show(s.value)}</span>}
      {/(__enter__|__exit__)/.test(s.func)&&<div className="pass">{s.func==='__enter__'?'Opening context':'Cleaning up context'}</div>}
    </section>
    {concurrent&&<Timeline past={past} end={Math.max(...trace.steps.map(x=>x.time))}/>}
    {s.exception&&<div className="fail">{String(s.exception)} {s.argumentsUnchanged&&<span className="pass"> · Argument snapshots unchanged</span>}</div>}
    {layers.length>0&&<div className="purple">{layers.join(' → ')} → {s.func}</div>}
    {Object.entries<any>(s.cache||{}).map(([k,v])=><div key={k} className="tile">{k} cache · <span className="pass">{v.hits} hits</span> · {v.misses} misses {v.hits>before?.cache?.[k]?.hits?' · HIT':v.misses>before?.cache?.[k]?.misses?' · MISS':''}</div>)}
    {s.regex&&<section><h4>Capture groups</h4>{Array.from(String(s.regex.input)).map((char,i)=>{
      const group=s.regex.spans.findIndex(([a,b]:number[])=>i>=a&&i<b)
      return <span key={i} title={group>=0?'Group '+(group+1):''} style={{whiteSpace:'pre-wrap',color:group<0?'inherit':['#38bdf8','#c084fc','#4ade80','#facc15'][group%4]}}>{char}</span>
    })}</section>}
    {pipeline&&<div key={index} className="flow">Input → {pipeline[1]||'iterate'} → {line.includes('=')?line.split('=')[0]:'loop body'}</div>}
    <section><div className="inspect"><h4>Variables · {entries.length}</h4><label><input type="checkbox" checked={onlyChanges} onChange={e=>setOnlyChanges(e.target.checked)}/> Changes only</label></div>
      {removed.map(k=><div key={k}>{k} · removed</div>)}
      {onlyChanges&&entries.length>0&&!visible.length&&!removed.length&&<small>No variables changed in this step.</small>}
      {!entries.length&&<small>No values assigned in this frame yet.</small>}
      {visible.map(([k,v])=>{
        const aliases=obj(v)&&s.ids?.[k]!=null?entries.filter(([n])=>n!==k&&s.ids?.[n]===s.ids?.[k]).map(([n])=>n):[]
        const copy=obj(v)&&s.ids?.[k]!=null&&entries.some(([n,x])=>n!==k&&s.ids?.[n]!==s.ids?.[k]&&!changed(x,v)&&executed.includes(n)&&executed.includes(k)&&/copy|\[:\]|list\(/.test(executed))
        const cursor=obj(v)?v.index??v._index??v.cursor??v._cursor:null
        const flag=differs([k,v])?(Object.hasOwn(before?.locals||{},k)?'changed':'new'):''
        const summary=<><b>{k}</b> <small>{s.types?.[k]}</small> {flag&&<small className="flow">{flag}</small>}</>
        if(!obj(v)&&show(v).length<85)return <div className="scalar" key={k}>{summary}<code>{show(v)}</code></div>
        return <details key={k} className="variable"><summary>{summary} · {Array.isArray(v)?v.length+' items':show(v).slice(0,48)+(show(v).length>48?'…':'')}</summary>
          {s.frozen?.includes(k)&&<span className="purple">🔒 frozen</span>}
          {aliases.length>0&&<span className="flow"> ↔ {aliases.join(', ')} · shared reference</span>}
          {copy&&<span className="pass">Independent copy</span>}
          {Number.isInteger(cursor)&&<span className="current"> ▸ index {cursor}</span>}
          {Array.isArray(v)&&/window/i.test(k)&&<span className="flow"> [ size {v.length} ]</span>}
          <Data v={v} prev={before?.locals?.[k]} cursor={[s.locals.r??s.locals.row,s.locals.c??s.locals.col]}/>
        </details>
      })}
    </section>
    <Calls past={localPast}/>
    {returns.length>0&&<section><h4>Return values · {returns.length}</h4>
      {returns.length>3&&<details><summary>{returns.length-3} earlier returns</summary>{returnRows.slice(0,-3)}</details>}
      {returnRows.slice(-3)}
    </section>}
    {Object.keys(files).length>0&&<section><h4>Workspace files</h4>
      {(s.event==='replace'||line.includes('os.replace('))&&<div className="flow">Atomic swap · {s.operation||line.trim()}</div>}
      {Object.entries(files).map(([k,v])=><details key={k} open={changed(v,prev?.files?.[k]??project.files[k])}><summary>{k}</summary><pre>{String(v).slice(0,2048)}</pre></details>)}</section>}
  </div>
}
