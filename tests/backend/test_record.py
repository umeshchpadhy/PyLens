import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

class ReplayTests(unittest.TestCase):
    def test_recording_requires_trust_and_runs_threads(self):
        with tempfile.TemporaryDirectory() as folder:
            project=Path(folder,'demo.json')
            project.write_text(json.dumps({'files':{
                'main.py':'from pool import compute\nprint(compute())',
                'pool.py':'from concurrent.futures import ThreadPoolExecutor\ndef compute():\n    with ThreadPoolExecutor(2) as p:\n        return list(p.map(abs,[-2,-4]))'}}))
            cmd=[sys.executable,str(Path(__file__).resolve().parents[2]/'record.py'),str(project)]
            self.assertNotEqual(subprocess.run(cmd,capture_output=True).returncode,0)
            output=project.with_suffix('.trace.json')
            self.assertFalse(output.exists())
            subprocess.run(cmd+['--trusted'],capture_output=True,check=True,timeout=10)
            trace=json.loads(output.read_text())['recording']
            self.assertEqual(trace['output'],'[2, 4]\n')
            self.assertIn('pool.py',{s['file'] for s in trace['steps']})
