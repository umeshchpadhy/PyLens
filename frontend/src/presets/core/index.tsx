import React from "react"
import { motion } from "framer-motion"
import type { Trace, TraceStep } from "../../../../shared/trace-schema"
import { examples } from "./examples"
import "./core.css"

const nums = [3,8,1,6,4], sequence = [10,20,30,40,50,60]
const pets = ["cat","dog","cat","owl","cat","dog"]
const rows:[string,number][] = [["ana",31],["ben",25],["cy",42],["di",25]]
const names = ["ana","ben","cy"], ages = [31,25,42]
const slices = [[1,2,3],[4,5],[5,4,3,2,1,0]]
const list = (items:number[]) => "["+items.join(", ")+"]"

function build(file:string): Trace {
  const steps:TraceStep[] = []
  let output = ""
  function emit(line:number,caption:string,locals:Record<string,unknown>,extra:Record<string,unknown>={}) {
    steps.push({file,line,caption,event:"line",func:"<module>",locals,stack:[file],time:steps.length*850,thread:"MainThread",output,...extra})
  }
  switch(file) {
    case "comprehension.py": {
      let out:number[] = []
      emit(1,"Start with five numbers",{nums})
      emit(3,"Collect squares of even numbers",{nums,out})
      nums.forEach((x,i)=>{
        emit(4,"Take the next number",{nums,out,x},{i})
        emit(5,x%2 ? "Odd number • skip it" : "Even number • keep it",{nums,out,x},{i})
        if(x%2===0){
          out=[...out,x*x]
          emit(6,"Append the square",{nums,out,x},{i})
        }
      })
      emit(8,"the whole loop, in one line",{nums,out,x:4},{endLine:9})
      break
    }
    case "slicing.py": {
      const state:Record<string,unknown> = {nums:sequence}
      emit(1,"Each item has a positive and a negative index",{...state},{s:0,taken:[]})
      slices.forEach((indices,s)=>{
        const caption=["stop is not included","negative counts from the end","step -1 walks backwards"][s]
        indices.forEach((_,j)=>{
          const taken = indices.slice(0,j+1)
          if(taken.length===indices.length) state["abc"[s]]=taken.map(i=>sequence[i])
          emit(3+s,caption,{...state},{s,taken})
        })
      })
      emit(5,"[::-1] is the list reversed",state,{s:2,taken:slices[2]})
      break
    }
    case "counting.py": {
      let cnt:Record<string,number>={}
      emit(1,"Import the counting helper",{})
      emit(3,"Six pets, three kinds",{pets},{endLine:4})
      emit(6,"Begin with an empty dictionary",{pets,cnt})
      pets.forEach((p,i)=>{
        const before=cnt[p]??0
        emit(7,i===1 ? "cnt['dog'] here would be a KeyError" : before ? '"'+p+'" is already a key' : "Look up the current pet",{pets,cnt,p},{i,before})
        cnt={...cnt,[p]:before+1}
        emit(8,"Add one to the count",{pets,cnt,p},{i,before})
      })
      emit(10,"Counter(pets) does the loop for you",{pets,cnt,p:"dog"})
      emit(11,"Counter(pets) does the loop for you",{pets,cnt,p:"dog",top:[["cat",3]]})
      break
    }
    case "sorting.py": {
      const by_age=[...rows].sort((a,b)=>a[1]-b[1])
      const oldest=[...rows].sort((a,b)=>b[1]-a[1])
      emit(1,"Each row pairs a name with an age",{rows},{endLine:4})
      emit(6,"Start with a copy of the rows",{rows})
      rows.forEach((_,i)=>emit(7,"key says what to compare: the age",{rows},{i}))
      emit(6,"sorted by age, low to high",{rows,by_age})
      emit(6,"tie at 25: ben stays ahead of di",{rows,by_age},{tie:true})
      emit(8,"Sort the original rows again",{rows,by_age})
      emit(9,"Use the same age key",{rows,by_age})
      emit(10,"tie at 25: ben stays ahead of di",{rows,by_age,oldest},{tie:true})
      emit(10,"reverse=True: high to low",{rows,by_age,oldest})
      break
    }
    case "pairs.py": {
      emit(1,"Start with names",{names})
      emit(2,"Each name has a matching age",{names,ages})
      for(const z of [0,1]){
        names.forEach((n,j)=>{
          const a=ages[j]
          const local=z?{names,ages,i:2,n,a}:{names,ages,i:j,n}
          const caption=z?'n = "'+n+'", a = '+a:'i = '+j+', n = "'+n+'"'
          emit(z?7:4,caption,local,{z,j})
          output+=(z?n+" "+a:j+" "+n)+"\n"
          emit(z?8:5,caption,local,{z,j})
        })
      }
      emit(8,"no range(len(names)) needed",{names,ages,i:2,n:"cy",a:42})
    }
  }
  return {steps,output}
}
export const core=examples.map(example=>({...example,trace:build(example.name)}))

function Filter({i,line,locals:{out=[],x}}:TraceStep){
  const verdict=line===4?"amber":x%2?"red":"green"
  return <>
    <small>nums</small>
    <div className="strip">{nums.map((n,k)=><b key={k} className={i===k?verdict:""}>{n}</b>)}</div>
    <div className="pipeline">
      <span className={"pill "+(line===5?verdict:"")}>if <strong key={i} className="amber drop">{i==null?"x":x}</strong> % 2 == 0</span>
      <span>→</span><span className={"pill "+(line===6?"green":"")}>{line===6?x+" * "+x:"x * x"}</span>
    </div>
    <small>out</small>
    <div className="strip">{[0,1,2].map(k=><b key={k} className={out[k]?"green":"empty"}>{out[k]&&<span className="pop">{out[k]}</span>}</b>)}</div>
    <strong className="green">out = {list(out)}</strong>
  </>
}
function Slice({s,taken,locals,line}:TraceStep) {
  const ticks=[["","start","","","stop",""],["","","","","start","end"],[]][s]
  return <>
    <strong className="big">nums[<span className="blue">{["1","-2",""][s]}</span>:<span className="amber">{["4","",":"][s]}</span><span className="green">{s===2?"-1":""}</span>]</strong>
    <small><span className="blue">start</span> · <span className="amber">stop</span> · <span className="green">step</span></small>
    <div className="strip">{sequence.map((n,k)=><div key={k}><small>{k}</small><b className={taken.includes(k)?"green":""}>{n}</b><small>{k-6}</small><small className={ticks[k]==="stop"?"amber":"blue"}>{ticks[k]&&line!==1?"↑ "+ticks[k]:""}</small></div>)}</div>
    {s===2&&<small className="blue">← step -1: from the end, backwards</small>}
    <div className="results">{["a","b","c"].map((name,k)=>k<=s&&line!==1?<div key={name} className={k===s?"green":""}>{name} = {list(locals[name] || taken.map((j:number)=>sequence[j]))}</div>:null)}</div>
  </>
}
function Count({i,line,before,locals:{cnt={},p}}:TraceStep){
  return <>
    <small>pets</small>
    <div className="strip">{pets.map((n,k)=><b key={k} className={i===k?"amber":""}>{n}</b>)}</div>
    <small>cnt</small>
    <div className="counts">{["cat","dog","owl"].map(key=><div key={key} style={{visibility:cnt[key]?"visible":"hidden"}}><b className="green">"{key}"</b><div><div style={{width:100*cnt[key]/3+"%"}}/></div><strong>{cnt[key]}</strong></div>)}</div>
    <div className="pop" key={line}>{line>=10?<><span>cnt.most_common(1)</span>{line===11&&<strong className="green"> → [('cat', 3)]</strong>}</>:i!=null?<><span>cnt.get("{p}", 0) + 1 = {line===8?before+1:"?"}</span><small>{before?before+" before, "+(before+1)+" after":"new key: get gives 0"}</small></>:<span>cnt = {"{}"}</span>}</div>
  </>
}
function Sort({line,locals,i,tie}:TraceStep){
  const order:typeof rows=locals.oldest||(line>=8?rows:locals.by_age||rows)
  return <>
    <strong>key=lambda r: <span className="amber">r[1]</span>{line>=8&&<span className="blue">, reverse=True</span>}</strong>
    <div className="rank">
      <small>name　　　　　 age</small>
      {order.map(([name,age],pos)=>{
        return <motion.div layout="position" transition={{type:"spring",stiffness:260,damping:24}} key={name}><small>{pos}</small><strong>{name}</strong><b className={tie&&age===25?"green":i===pos?"amber":""}>{age}</b></motion.div>
      })}
    </div>
    <div className="results">{["by_age","oldest"].map(key=>locals[key]&&<div key={key}>{key}: {locals[key].map(([n]:[string])=>n).join(", ")}</div>)}</div>
  </>
}
function Pairs({output,z,j}:TraceStep){
  const lines=output?.trim().split("\n")||[]
  return <>{["enumerate(names)","zip(names, ages)"].map((label,k)=><div className="pair" key={label}>
    <strong className="blue">{label}</strong>
    <div className="columns">
      {names.map((n,m)=><div key={m}><b>{k?n:m}</b><b>{k?ages[m]:n}</b>
        {z===k&&j===m&&<motion.span layoutId="pair-pointer" transition={{type:"spring",stiffness:260,damping:24}}/>}
      </div>)}
    </div>
    <small>print　<span className="green">{lines.slice(k*3,k*3+3).join(" · ")}</span></small>
  </div>)}</>
}
const views=[Filter,Slice,Count,Sort,Pairs]
export default function Core({name,index}:{name:string,index:number}){
  const id=core.findIndex(item=>item.name===name)
  const View=views[id],steps=core[id]?.trace.steps
  const step=steps?.[index]
  if(!step) return null
  return <div className="pyl-core">
    <View {...step}/>
    <div className={"caption "+(index===steps.length-1||step.line===10&&id===2?"green":"")} key={step.caption}>{step.caption}</div>
  </div>
}
