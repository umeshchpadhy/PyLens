"""Exercise trusted fixtures in disposable Python interpreters, never customer code."""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import textwrap
import unittest

RUNNER = Path(__file__).resolve().parents[2] / "backend" / "tracer.py"


def execute(source, stdin="", files=None, mode="main", check=True):
    project = {"files": {"main.py": textwrap.dedent(source), **(files or {})},
               "stdin": stdin, "mode": mode}
    proc = subprocess.run([sys.executable, "-I", str(RUNNER)], input=json.dumps(project),
                          text=True, capture_output=True, timeout=8, check=check)
    if not check:
        return proc
    trace = json.loads(proc.stdout)
    if "warning" in trace:
        raise AssertionError(trace["warning"])
    return trace


class TracerTests(unittest.TestCase):
    def test_package_and_stdin(self):
        result = execute("from pkg.service import go\nprint(go(input()))", "42\n", {
            "pkg/__init__.py": "", "pkg/service.py": "from .repository import fetch\ndef go(x): return fetch(x)",
            "pkg/repository.py": "def fetch(x): return int(x)+1"})
        self.assertEqual(result["output"], "43\n")
        self.assertTrue(any(s["file"] == "pkg/repository.py" and s.get("value") == 43
                            for s in result["steps"]))

    def test_wrapper(self):
        bundle = {"files": {"wrapped/main.py": "from lib import x\nprint(x)", "wrapped/lib.py": "x=4"}}
        data = subprocess.check_output([sys.executable, "-I", str(RUNNER)], text=True,
                                       input=json.dumps(bundle), timeout=8)
        self.assertEqual(json.loads(data)["output"], "4\n")

    def test_frozen(self):
        r = execute("""
            from dataclasses import dataclass
            @dataclass(frozen=True)
            class Car:
                speed: int
            car=Car(10)
            car.speed=20
        """)
        self.assertIn("FrozenInstanceError", r["error"])
        self.assertIn("car", r["steps"][-1]["frozen"])
        self.assertEqual(r["steps"][-1]["locals"]["car"]["speed"], 10)

    def test_unchanged_arguments(self):
        r = execute("""
            def validate(items):
                if not items: raise ValueError("empty")
            validate([])
        """)
        self.assertTrue(any(s.get("argumentsUnchanged") for s in r["steps"]))

    def test_decorators(self):
        r = execute("""
            from functools import lru_cache, wraps
            def audit(f):
                @wraps(f)
                def wrapper(x):
                    print("audit")
                    return f(x)
                return wrapper
            @lru_cache(None)
            @audit
            def square(x): return x*x
            print(square(2), square(2))
        """)
        self.assertEqual(r["output"], "audit\n4 4\n")
        cache = r["steps"][-1]["cache"]["square"]
        self.assertEqual((cache["hits"], cache["misses"]), (1, 1))

    def test_iterators(self):
        r = execute("""
            from contextlib import contextmanager
            @contextmanager
            def snapshot(items):
                yield tuple(items)
            items=[1,2]
            with snapshot(items) as frozen:
                a,b=iter(frozen),iter(frozen)
                items.append(3)
                print(next(a), next(a), next(b), frozen)
        """)
        self.assertEqual(r["output"], "1 2 1 (1, 2)\n")

    def test_match(self):
        r = execute("import re\nmatch=re.fullmatch('(ECU)-(42)', 'ECU-42')")
        self.assertEqual(r["steps"][-1]["regex"]["spans"], [[0, 3], [4, 6]])

    def test_atomic_export(self):
        r = execute("""
            import csv,json,os
            from pathlib import Path
            with open("a.csv") as f: rows=list(csv.DictReader(f))
            Path("out.tmp").write_text(json.dumps(rows))
            os.replace("out.tmp", "out.json")
        """, files={"a.csv": "id\n123\n"})
        swap = next(s for s in r["steps"] if s["event"] == "replace")
        self.assertEqual(json.loads(swap["files"]["out.json"]), [{"id": "123"}])
        self.assertNotIn("out.tmp", swap["files"])

    def test_threads(self):
        r = execute("""
            import time, threading
            from concurrent.futures import ThreadPoolExecutor
            lock=threading.Lock()
            def f(i):
                with lock:
                    time.sleep(0.005)
                    return i*i
            with ThreadPoolExecutor(2) as pool:
                print(list(pool.map(f,[3,1,2])))
        """)
        self.assertEqual(r["output"], "[9, 1, 4]\n")
        self.assertTrue({"waiting", "holding", "sleeping"} <= {s["state"] for s in r["steps"]})

    def test_async(self):
        r = execute("""
            import asyncio
            async def main():
                sem=asyncio.Semaphore(1)
                async def work():
                    async with sem:
                        await asyncio.sleep(0.01)
                await asyncio.gather(work(),work())
                try: await asyncio.wait_for(asyncio.sleep(1),0.01)
                except asyncio.TimeoutError: print("timeout")
                t=asyncio.create_task(work())
                await asyncio.sleep(0)
                t.cancel()
                await asyncio.gather(t, return_exceptions=True)
            asyncio.run(main())
        """)
        self.assertEqual(r["output"], "timeout\n")
        self.assertTrue({"waiting","cancelled","timeout"} <= {s["state"] for s in r["steps"]})

    def test_path_traversal(self):
        proc = execute("", files={"../invalid.txt": ""}, check=False)
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("Invalid project path", proc.stderr)

    def test_system_denied(self):
        self.assertIn("PermissionError", execute("import os\nos.system('true')")["error"])

    def test_trace_cap(self):
        r = execute("for n in range(700):\n    x=n")
        self.assertEqual(len(r["steps"]), 600)
        self.assertTrue(r["truncated"])

    @unittest.skipUnless(importlib.util.find_spec("pytest"), "pytest unavailable")
    def test_pytest(self):
        r = execute("", files={"tests/test_one.py": "def test_one(): assert 1+1==2"}, mode="pytest")
        self.assertIn("1 passed", r["output"])


if __name__ == "__main__":
    unittest.main()
