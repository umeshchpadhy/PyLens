import type {ProjectBundle, Trace, TraceStep} from '../../../shared/trace-schema'

// Limited, non-evaluating fallback: no Python or JavaScript source execution.
export function fallback(p:ProjectBundle):Trace {
  const steps:TraceStep[]=[]
  let output=''
  const locals:Record<string,unknown>=Object.create(null)
  const failure=(line:number):Trace=>({steps,output,error:
    'Offline basics supports JSON literals, variable assignments and print(name) only. Reconnect for Python (line '+line+').'})
  if(p.mode!=='main'||Object.keys(p.files).length!==1||!p.files['main.py']) return failure(1)
  const literal=(v:string)=>{
    if(Object.hasOwn(locals,v)) return locals[v]
    if(/^'[^'\\]*'$/.test(v)) return v.slice(1,-1)
    if(v==='True'||v==='False'||v==='None')return {True:true,False:false,None:null}[v]
    if(!/^(-?\d|\[|\{|")/.test(v)) throw Error()
    return JSON.parse(v)
  }
  const lines=p.files['main.py'].split('\n')
  for(let i=0;i<lines.length;i++){
    const code=lines[i].trim()
    if(!code||code.startsWith('#')) continue
    const set=code.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/)
    const print=code.match(/^print\((.*)\)$/)
    try {
      if(set) locals[set[1]]=literal(set[2])
      else if(print) {
        const value=literal(print[1].trim())
        output+=(value===null?'None':value===true?'True':value===false?'False':
          typeof value==='object'?JSON.stringify(value):String(value))+'\n'
      } else return failure(i+1)
      if(output.length>32768||steps.length>=600||Object.keys(locals).length>100)return failure(i+1)
      steps.push({file:'main.py',line:i+1,event:'offline preview',func:'<module>',locals:{...locals},
        stack:['main.py:'+(i+1)],time:0,thread:'MainThread',output})
    }catch{return failure(i+1)}
  }
  return {steps,output}
}

export async function run(p:ProjectBundle):Promise<Trace>{
  if(navigator.onLine && location.protocol!=='file:'){
    try{
      const response=await fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(p),signal:AbortSignal.timeout(18000)})
      if(response.ok)return await response.json()
      if(![404,502,503,504].includes(response.status))return {steps:[],output:'',error:
        (await response.json()).detail||'Unable to run project'}
    }catch{ /* No reachable sandbox. Never execute untrusted code automatically in Pyodide. */ }
  }
  const basic=fallback(p)
  if(!basic.error)return basic
  if(p.mode==='pytest'||Object.values(p.files).some(code=>/\b(threading|ThreadPoolExecutor|asyncio)\b/.test(code)))
    return {steps:[],output:'',error:'This project needs the online Python runner. Reconnect and try again.'}
  if(!window.confirm('The isolated server is unavailable. Run ONLY your own trusted Python locally? Python here can access this site’s data and the network. Cancel for a limited offline preview.'))return basic
  const {default:PythonWorker}=await import('./python.worker.ts?worker&inline')
  return new Promise(resolve=>{
    const worker=new PythonWorker()
    const done=(trace:Trace)=>{clearTimeout(deadline);worker.terminate();resolve(trace)}
    const deadline=setTimeout(()=>done({...basic,error:'Local Python timed out. Reconnect and try again.'}),45000)
    worker.onmessage=e=>done(e.data??basic)
    worker.onerror=()=>done(basic)
    worker.postMessage(p)
  })
}
