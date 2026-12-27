import React from 'react'
import type {Studio} from './useStudio'
import {SkipBack,ChevronLeft,Play,Pause,ChevronRight} from 'lucide-react'

export function Playback({studio}:{studio:Studio}){
 const {step, jump, index, playing, play, end, speed, setSpeed}=studio
 return <>
 <footer>
 <button disabled={!step} aria-label="Restart" title="Restart" onClick={()=>jump(0)}><SkipBack/></button>
 <button aria-label="Previous" title="Previous" disabled={!index} onClick={()=>jump(index-1)}><ChevronLeft/></button>
 <button aria-label={playing?'Pause':'Play'} title={playing?'Pause':'Play'} disabled={!step} onClick={play} className="run">{playing?<Pause/>:<Play fill="currentColor"/>}</button>
 <button aria-label="Next" title="Next" disabled={index>=end} onClick={()=>jump(index+1)}><ChevronRight/></button>
 <input type="range" disabled={!step} aria-label="Step" value={index} min={0} max={Math.max(0,end)} onChange={e=>jump(+e.target.value)}/><small>{step?index+1:0} / {end+1}</small><select aria-label="Speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,1.5,2,3].map(n=>
 <option key={n} value={n}>{n}×</option>)}</select></footer>
 </>
}
