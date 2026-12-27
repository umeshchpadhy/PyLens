"""Record trusted teaching samples only. Never run imported projects here."""
from pathlib import Path
import json,subprocess,sys
root=Path(__file__).resolve().parent
samples=json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',"import {advanced,fleet} from './src/presets/advanced/index.ts';console.log(JSON.stringify({advanced,fleet}))"],cwd=root))
traces={}
for name,code in samples['advanced'].items():
    files={'main.py':code}
    if name=='fleet.py': files.update(samples['fleet'])
    data=subprocess.check_output([sys.executable,'-B',str(root.parent/'backend/tracer.py')],input=json.dumps(dict(files=files,stdin='',mode='main')).encode(),timeout=10)
    t=json.loads(data)
    print(name,len(t['steps']),t.get('error'),t['output'][-80:])
    assert t['steps'] and not t.get('error')
    traces[name]=t
(root/'src/recordings.json').write_text(json.dumps(traces,separators=(',',':')))
