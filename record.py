"""Generate a replay for your own trusted Python project. No network listener."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project',type=Path,help='Project JSON exported from PyLens')
    parser.add_argument('--pytest',action='store_true')
    parser.add_argument('--trusted',action='store_true',help='I reviewed the project and trust it to run with my local permissions')
    args=parser.parse_args()
    if not args.trusted:
        parser.error('Review all files first. Only use --trusted for your own trusted code.')
    source=json.loads(args.project.read_text(encoding='utf-8'))
    project=dict(files=source['files'],stdin=source.get('stdin',''),mode='pytest' if args.pytest else 'main')
    worker=Path(__file__).resolve().parent/'backend'/'tracer.py'
    result=subprocess.run([sys.executable,'-I','-B',str(worker)],input=json.dumps(project),text=True,
                          capture_output=True,timeout=30,check=True)
    trace=json.loads(result.stdout)
    output=args.project.with_suffix('.trace.json')
    with output.open('x',encoding='utf-8') as f:
        json.dump(dict(**project,recording=trace),f)
    print('Import',output,'in PyLens')
if __name__=='__main__':
    main()
