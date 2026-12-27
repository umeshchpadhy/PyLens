import type {TraceStep} from '../../shared/trace-schema'

export function explain(s:TraceStep,code:string,previous?:TraceStep):string {
 const line=code.trim(), name=s.func==='<module>'?s.file:s.func+'()'
 if(s.caption){
   const x=s.locals?.x
   if(s.file==='comprehension.py'){
     if(s.line===5)return x%2 ? x+' leaves a remainder of 1 when divided by 2. Skip it.':x+' divides evenly by 2. Keep it and square it next.'
     if(s.line===6)return 'Add '+x+' × '+x+' = '+x*x+' to out. It now holds ['+s.locals.out.join(', ')+'].'
     if(s.line===8)return 'The shorter expression does the same work. Keep even numbers, then square each one to get [64, 36, 16].'
   }
   return String(s.caption)
 }
 if(s.exception)return 'Python raised '+String(s.exception).slice(0,140)+'. A matching except block can handle it.'
 if(s.event==='call')return s.func==='<module>'?'Start reading '+s.file+' from the top.':'Enter '+name+' and give it its own set of local variables.'
 if(s.event==='return'){
   if(previous?.event==='exception'&&previous.func===s.func)return 'Leave '+name+' because the error was not handled here.'
   return s.func==='<module>'?'Finish reading '+s.file+'.':'Send '+String(s.valueRepr??JSON.stringify(s.value)??'None').slice(0,100)+' back to the code that called '+name+'.'
 }
 if(s.event==='yield')return 'Give the caller one item and pause here until it asks for another.'
 if(s.state==='waiting')return 'This task must wait for a free resource. Other tasks can still make progress.'
 if(s.event==='offline preview')return line.startsWith('print(')?'Write the value to Output.':'Save the value under the name '+line.split('=')[0].trim()+'.'
 if(/^(from|import) /.test(line))return 'Load the requested Python module so this file can use its code.'
 if(/^def |^async def /.test(line))return 'Define a function now. Its body runs when the function is called.'
 if(/^class /.test(line))return 'Create a class that describes how its objects behave.'
 if(/^for /.test(line))return 'Take the next item, if there is one. Otherwise leave this loop.'
 if(/^(if|elif|while) /.test(line))return 'Check the condition. Python enters the indented block only if it is true.'
 if(/^return\b/.test(line))return 'Work out the result to send back to the caller.'
 if(/^print\(/.test(line))return 'Evaluate the arguments and write them to Output.'
 if(/\bawait\b/.test(line))return 'Wait for the result. If it is not ready, another task can run.'
 const assignment=line.match(/^(\w+)\s*=(?!=)\s*(.+)/)
 if(assignment)return 'Evaluate '+assignment[2].slice(0,80)+' first, then store the result in '+assignment[1]+'.'
 if(/^with /.test(line))return 'Enter a managed block. Python will run its cleanup when the block ends.'
 if(/^@/.test(line))return 'This decorator changes how the following function or class works.'
 if(/\w+\(/.test(line))return 'Evaluate the arguments and call the function. Watch the call stack for the next location.'
 return 'Python is about to run this line in '+name+'. Step forward to see its effect.'
}
