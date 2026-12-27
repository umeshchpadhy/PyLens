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
  const basic=fallback(p)
  if(p.mode==='pytest'||Object.values(p.files).some(code=>/^\s*(?:from|import)\s+(?:threading|concurrent\.futures|asyncio|multiprocessing)\b/m.test(code))){
    return {steps:[],output:'',error:'For threads, asyncio or pytest, export Project JSON, record it locally with record.py and import the trace. The built-in examples also have recorded playback.'}
  }
  if(!navigator.onLine&&!basic.error)return basic
  if(!window.confirm('Run trusted Python in this browser? Code can access site data and the network. Cancel to use the limited offline preview.'))return basic
  const {default:PythonWorker}=await import('./python.worker.ts?worker&inline')
  const indexURL=location.protocol==='file:'||import.meta.env.DEV
    ?'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
    :new URL('./python/',location.href).href
  return new Promise(resolve=>{
    const worker=new PythonWorker()
    const done=(trace:Trace)=>{clearTimeout(deadline);worker.terminate();resolve(trace)}
    const deadline=setTimeout(()=>done({...basic,error:'Python timed out. Check the connection or shorten the program.'}),60000)
    worker.onmessage=e=>done(e.data?.failure?basic.error?{...basic,error:e.data.failure}:basic:e.data)
    worker.onerror=e=>done(basic.error?{...basic,error:'The browser could not start the Python worker. '+(e.message||'Try opening the downloaded HTML in a current Chrome or Edge window. No project code has been traced.')}:basic)
    worker.postMessage({project:p,indexURL})
  })
}
