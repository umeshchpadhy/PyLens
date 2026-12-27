import {test} from 'node:test'
import assert from 'node:assert/strict'
import {explain} from '../../frontend/src/explain.ts'
import {decode} from '../../frontend/src/io.ts'
import {gzipSync} from 'node:zlib'
const step={func:'answer',event:'line',file:'logic.py',locals:{}}
test('an assignment describes the next action',()=>assert.match(explain(step,'total = x + 2'),/first, then store.*total/))
test('a return explains the value',()=>assert.match(explain({...step,event:'return',value:0},''), /0 back/))
test('a handled error is not a failed run',()=>assert.match(explain({...step,exception:'ValueError'},''),/except/))
test('guided explanations show actual arithmetic',()=>assert.match(explain({...step,file:'comprehension.py',caption:'Square',line:6,locals:{x:4,out:[16]}},''),/4 × 4 = 16/))
test('decompressed project size is bounded',async()=>assert.rejects(decode('#code='+gzipSync('x'.repeat(1100000)).toString('base64')),/1 MiB/))
