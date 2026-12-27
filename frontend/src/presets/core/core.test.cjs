const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const ts = require('typescript')
const { renderToStaticMarkup } = require('react-dom/server')
const { createElement } = require('react')
for (const ext of ['.ts','.tsx']) {
  require.extensions[ext] = (module,filename) => module._compile(
    ts.transpileModule(readFileSync(filename,'utf8'), {filename,compilerOptions:{
      jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS
    }}).outputText,filename)
}
require.extensions['.css'] = () => {}
const {core,default:Core} = require('./index.tsx')
for (const {name,trace,code} of core) {
  test(name+' renders all steps and matches CPython',()=>{
    trace.steps.forEach((step,index)=>{
      const view=renderToStaticMarkup(createElement(Core,{name,index}))
      assert.ok(view.includes('caption'))
      assert.ok(code.split('\n')[step.line-1])
    })
    const py='import json\n'+code+'\nimport sys\nprint(json.dumps({k:v for k,v in globals().copy().items() if k in '+JSON.stringify(Object.keys(trace.steps.at(-1).locals))+'}),file=sys.stderr)'
    const real=spawnSync('python3',['-c',py],{encoding:'utf-8'})
    assert.equal(real.status,0,real.stderr)
    assert.deepEqual(JSON.parse(real.stderr),trace.steps.at(-1).locals)
    assert.equal(real.stdout,trace.output)
  })
}
