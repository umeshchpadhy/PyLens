// @ts-ignore Vite raw asset
import tracer from '../../../backend/tracer.py?raw'
self.onmessage=async({data})=>{
  try{
    const indexURL='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
    const {loadPyodide}=await import(/* @vite-ignore */ indexURL+'pyodide.mjs')
    const py=await loadPyodide({indexURL})
    py.globals.set('bundle_text',JSON.stringify(data))
    py.runPython(tracer.split('if __name__ == "__main__":')[0])
    self.postMessage(JSON.parse(py.runPython('json.dumps(trace_project(json.loads(bundle_text)))')))
  }catch{self.postMessage(null)}
}
