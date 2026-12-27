import tracer from '../../../backend/tracer.py?raw'

type Python = {
 globals:{set:(name:string,value:string)=>void}
 runPython:(code:string)=>string
}
declare function importScripts(url:string):void
declare function loadPyodide(options:{indexURL:string}):Promise<Python>

self.onmessage=async({data})=>{
 const {indexURL,project}=data
 let stage='load the Python runtime'
 try{
   // A classic worker also works when the HTML is opened as a local file.
   importScripts(indexURL+'pyodide.js')
   stage='initialize Python'
   const py=await loadPyodide({indexURL})
   stage='start the Python tracer'
   py.globals.set('bundle_text',JSON.stringify(project))
   py.runPython(tracer.split('if __name__ == "__main__":')[0])
   self.postMessage(JSON.parse(py.runPython('json.dumps(trace_project(json.loads(bundle_text)))')))
 }catch(e){
   const tip=indexURL.startsWith('https://cdn.jsdelivr.net/')?' This download needs access to cdn.jsdelivr.net.':''
   self.postMessage({failure:'Could not '+stage+'.'+tip+' '+String(e).slice(0,240)})
 }
}
