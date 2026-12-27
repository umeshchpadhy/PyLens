"""Compare the trace with CPython for trusted projects on disk."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from test_tracer import execute

class ProjectParity(unittest.TestCase):
    def compare(self, source, files, stdin=''):
        with tempfile.TemporaryDirectory() as tmp:
            for name, value in {'main.py':source, **files}.items():
                path=Path(tmp,name)
                path.parent.mkdir(exist_ok=True,parents=True)
                path.write_text(value)
            ref=subprocess.run([sys.executable,'-B','main.py'],cwd=tmp,input=stdin,
                               text=True,capture_output=True,check=True,timeout=5)
        trace=execute(source,stdin,files)
        self.assertFalse(trace.get('error'),trace.get('error'))
        self.assertEqual(trace['output'],ref.stdout)
        self.assertEqual(trace['steps'][-1]['file'],'main.py')
        return trace

    def test_package_data_and_stdin(self):
        trace=self.compare('from shop.prices import cost\nprint(cost(int(input())))',{
            'shop/__init__.py':'',
            'shop/prices.py':'from .data import prices\ndef cost(qty): return prices()["book"]*qty',
            'shop/data.py':'import json\nfrom pathlib import Path\ndef prices(): return json.loads(Path("stock.json").read_text())',
            'stock.json':'{"book":7}'},'3\n')
        self.assertEqual(trace['output'],'21\n')
        self.assertTrue(any(s['file']=='shop/prices.py' and s['event']=='return' and s['value']==21 for s in trace['steps']))

    def test_cross_module_recursion(self):
        t=self.compare('from mathkit import fact\nprint(fact(5))',{'mathkit.py':'def fact(n): return n*fact(n-1) if n else 1'})
        self.assertEqual(t['output'],'120\n')
        self.assertEqual(sum(s['event']=='call' and s['func']=='fact' for s in t['steps']),6)

    def test_exception_recovery(self):
        t=self.compare('from parse import parse\ntry:\n    parse("bad")\nexcept ValueError:\n    print("recovered")',{'parse.py':'def parse(s): return int(s)'})
        self.assertTrue(any(s['file']=='parse.py' and s['event']=='exception' for s in t['steps']))
        self.assertEqual(t['output'],'recovered\n')

if __name__=='__main__':
    unittest.main()
