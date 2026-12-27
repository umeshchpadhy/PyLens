// Requires Node 22.18+ with native TypeScript type stripping.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {glossary,tokens} from '../../frontend/src/glossary.ts'
import {link,decode} from '../../frontend/src/io.ts'
import {fallback} from '../../frontend/src/engine/index.ts'

const project=(source,stdin='')=>({files:{'main.py':source},mode:'main',stdin})

test('builtins are unique and in order of first appearance',()=>{
  assert.deepEqual(tokens('for i, x in enumerate(zip(items2, seq)):\n print(i)\n print(x)'),['for','in','enumerate','zip','print'])
  assert.deepEqual(tokens('constructor toString zipfile my_zip zip2'),[])
})
test('concepts include method names and single-line descriptions',()=>{
  assert.deepEqual(tokens('await asyncio.wait_for(lock.acquire(),1)'),['await','wait_for'])
  for(const key of ['Protocol','dataclass','cache_info','Lock','Semaphore','fullmatch','replace'])
    assert.ok(glossary[key])
  for(const definition of Object.values(glossary))assert.match(definition,/^[^\r\n]+\.$/)
})
test('gzip links round-trip unicode, multiline stdin and fragment characters',async t=>{
  globalThis.confirm=()=>true
  t.after(()=>delete globalThis.confirm)
  const p=project('print("🐍 # + &")','café\nनमस्ते\n')
  const hash=await link(p)
  assert.match(hash,/^#code=H4sI/)
  assert.deepEqual(await decode(new URL('https://example.org/'+hash).hash),p)
})
test('invalid hashes never cause a project request',async()=>{
  assert.equal(await decode('#project=../xyz'),undefined)
  await assert.rejects(decode('#code=!!!'))
  await assert.rejects(decode('#code=YWJj'))
})
test('cancelled sharing does not upload or create long links',async t=>{
  globalThis.confirm=()=>false
  t.after(()=>delete globalThis.confirm)
  const p=project('pass\n'.repeat(61))
  assert.equal(await link(p),undefined)
  p.files['helper.py']='pass'
  assert.equal(await link(p),undefined)
})
test('shared projects use POST and retrieve the same bundle by ID',async t=>{
  globalThis.confirm=()=>true
  t.after(()=>delete globalThis.confirm)
  const p=project('import helper','abc')
  p.files['helper.py']='print(input())'
  const mock=t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(url==='/api/projects/share'){
      assert.equal(init.method,'POST')
      assert.deepEqual(JSON.parse(init.body),p)
      return Response.json({id:'p-42'})
    }
    assert.equal(url,'/api/projects/p-42')
    return Response.json(p)
  })
  assert.deepEqual(await decode(await link(p)),p)
  assert.equal(mock.mock.callCount(),2)
})
test('offline snapshots preserve nested values, aliases, stdout and source lines',()=>{
  const result=fallback(project('# comment\nx = [{"a":1}]\ny = x\n\nx = [{"a":2}]\nprint(y)'))
  assert.equal(result.error,undefined)
  assert.deepEqual(result.steps.map(s=>s.line),[2,3,5,6])
  assert.deepEqual(result.steps[0].locals,{x:[{a:1}]})
  assert.deepEqual(result.steps.at(-1).locals,{x:[{a:2}],y:[{a:1}]})
  assert.equal(result.steps[2].output,'')
  assert.equal(result.output,'[{"a":1}]\n')
})
test('offline preview formats Python scalar literals',()=>{
  assert.equal(fallback(project("print(True)\nprint(False)\nprint(None)\nprint('text')")).output,'True\nFalse\nNone\ntext\n')
})
test('unsupported Python reports its source line and preserves partial output',()=>{
  const result=fallback(project('print(12)\nimport asyncio\nprint(13)'))
  assert.match(result.error,/line 2/)
  assert.equal(result.output,'12\n')
})
test('offline basic mode rejects pytest and multi-file execution',()=>{
  const p=project('print(1)')
  assert.ok(fallback({...p,mode:'pytest'}).error)
  p.files['helper.py']='pass'
  assert.ok(fallback(p).error)
})
test('offline preview enforces 600-step limit',()=>{
  const trace=fallback(project('x = 1\n'.repeat(601)))
  assert.equal(trace.steps.length,600)
  assert.ok(trace.error)
})
