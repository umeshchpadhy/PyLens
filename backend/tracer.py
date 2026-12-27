"""Trusted test harness and disposable runner entrypoint. Never import into API process."""
import ast
import asyncio
import builtins
import contextlib
import dis
import functools
import inspect
import io
import itertools
import json
import math
import os
import re
import runpy
import sys
import tempfile
import threading
import time
import traceback
from pathlib import Path
from types import ModuleType, FunctionType


def normalize(files):
    if not 1 <= len(files) <= 100:
        raise ValueError("Expected 1–100 project files")
    for name in files:
        if (len(name) > 220 or any(c in name for c in "\x00\\:")
                or any(x in ("", ".", "..") for x in name.split("/"))):
            raise ValueError("Invalid project path")
    clean = {k: v for k, v in files.items()
             if not set(k.split("/")) & {"__pycache__", ".DS_Store", ".venv", "__MACOSX"}}
    if not clean:
        raise ValueError("Empty project")
    if len({k.split("/")[0] for k in clean}) == 1 and all("/" in k for k in clean):
        clean = {k.split("/", 1)[1]: v for k, v in clean.items()}
    return clean


def snapshot(value, depth=0):
    if depth > 4:
        return "…"
    if value is None or isinstance(value, bool):
        return value
    if isinstance(value, int) and value.bit_length() <= 53:
        return value
    if isinstance(value, float) and math.isfinite(value):
        return value
    if isinstance(value, (tuple, list, set, frozenset)):
        return [snapshot(x, depth + 1) for x in itertools.islice(value, 64)]
    if isinstance(value, dict):
        return {str(k)[:100]: snapshot(v, depth + 1)
                for k, v in itertools.islice(value.items(), 64)}
    if hasattr(value, "__dict__") and not isinstance(value, (type, ModuleType, FunctionType)):
        return snapshot(vars(value), depth + 1)
    return str(value)[:512]


class Console(io.StringIO):
    def write(self, data):
        if self.tell() + len(data) > 32768:
            raise ValueError("Console output limit reached")
        return super().write(data)


def trace_project(project):
    files = normalize(project["files"])
    result = {"steps": [], "output": "", "imports": [], "modules": {}, "docs": {}}
    console = Console()
    old_dir, old_stdin = os.getcwd(), sys.stdin
    with tempfile.TemporaryDirectory() as temp:
        os.chdir(temp)
        root = Path.cwd()
        sys.path.insert(0, str(root))
        sys.stdin = io.StringIO(project.get("stdin", ""))
        sys.dont_write_bytecode = True
        try:
            for name, content in files.items():
                path = Path(name)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf8")
                if not name.endswith(".py"):
                    continue
                try:
                    nodes = list(ast.walk(ast.parse(content, name)))
                except SyntaxError:
                    continue
                result["modules"][name] = [n.name for n in nodes if isinstance(
                    n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))]
                for node in nodes:
                    if isinstance(node, (ast.Import, ast.ImportFrom)):
                        for alias in node.names:
                            target = getattr(node, "module", None) or alias.name
                            result["imports"].append({"from": name, "to": target})
                    if isinstance(node, ast.Name) and hasattr(builtins, node.id):
                        doc = inspect.getdoc(getattr(builtins, node.id))
                        if doc:
                            result["docs"][node.id] = doc.splitlines()[0][:200]

            paths = {str(root / name): name for name in files if name.endswith(".py")}
            guard = threading.RLock()
            start = time.monotonic()
            size = 0
            steps = result["steps"]
            held = {}
            permits = {}
            baselines = {}
            old_replace = os.replace
            old_lock = threading.Lock
            old_acquire = asyncio.Semaphore.acquire
            old_release = asyncio.Semaphore.release
            old_wait = asyncio.wait_for

            def record(frame, event, arg, state="running", **extra):
                nonlocal size
                if len(steps) >= 600 or size > 2500000:
                    result["truncated"] = True
                    return
                with guard:
                    if len(steps) >= 600:
                        return
                    code = frame.f_code
                    name = paths[code.co_filename]
                    current = frame
                    stack = []
                    while current:
                        file = paths.get(current.f_code.co_filename)
                        if file:
                            stack.append(f"{file}:{current.f_lineno} {current.f_code.co_name}")
                        current = current.f_back
                    local = {k: v for k, v in frame.f_locals.items()
                             if not k.startswith("__") and not isinstance(v, (type, ModuleType, FunctionType))}
                    values = {k: snapshot(v) for k, v in local.items()}
                    if state == "running" and held.get(threading.get_ident()):
                        state = "holding"
                    step = dict(file=name, line=max(1, frame.f_lineno), event=event,
                                func=code.co_name, locals=values, stack=stack[::-1],
                                time=round((time.monotonic()-start)*1000, 3),
                                thread=threading.current_thread().name,
                                types={k: type(v).__name__ for k, v in local.items()},
                                ids={k: id(v) for k, v in local.items()},
                                frozen=[k for k, v in local.items() if getattr(
                                    getattr(v, "__dataclass_params__", None), "frozen", False)],
                                closure=list(code.co_freevars), output=console.getvalue()[-2048:], **extra)
                    try:
                        task = asyncio.current_task()
                        if task:
                            step["task"] = task.get_name()
                    except RuntimeError:
                        pass
                    for key, value in local.items():
                        if isinstance(value, re.Match):
                            step["regex"] = dict(input=str(value.string)[:1024],
                                                 groups=snapshot(value.groups()), spans=list(value.regs)[1:])
                        if isinstance(value, functools._lru_cache_wrapper):
                            step.setdefault("cache", {})[key] = dict(value.cache_info()._asdict())
                        if isinstance(value, asyncio.Semaphore):
                            total = permits.setdefault(id(value), value._value)
                            step["semaphore"] = dict(available=value._value, total=total)
                    if event == "call":
                        baselines[id(frame)] = values
                    if event == "return":
                        op = dis.opname[code.co_code[frame.f_lasti]]
                        if op.startswith("YIELD") or op == "RETURN_GENERATOR":
                            state = "paused"
                            step["event"] = "yield"
                        step.update(value=snapshot(arg), valueType=type(arg).__name__, valueRepr=repr(arg)[:1024])
                        baselines.pop(id(frame), None)
                    if event == "exception":
                        step["exception"] = f"{arg[0].__name__}: {arg[1]}"[:512]
                        if issubclass(arg[0], asyncio.CancelledError):
                            state = "cancelled"
                        if issubclass(arg[0], (TimeoutError, asyncio.TimeoutError)):
                            state = "timeout"
                        baseline = baselines.get(id(frame), {})
                        step["argumentsUnchanged"] = bool(baseline) and all(
                            values.get(k) == v for k, v in baseline.items())
                    step["state"] = state
                    if "files" not in step:
                        changed = {}
                        for path in itertools.islice(root.rglob("*"), 100):
                            if path.is_file() and not path.is_symlink() and path.suffix in (".csv", ".json", ".tmp", ".txt"):
                                key = str(path.relative_to(root))
                                with path.open("rb") as f:
                                    data = f.read(1024).decode("utf8", "replace")
                                if files.get(key, "")[:1024] != data or key not in files:
                                    changed[key] = data
                        step["files"] = changed
                    size += len(json.dumps(step))
                    steps.append(step)

            def hook(frame, event, arg):
                if frame.f_code.co_filename not in paths:
                    return None
                try:
                    record(frame, event, arg)
                except Exception as exc:
                    result["warning"] = str(exc)[:200]
                return hook

            def profile(frame, event, fn):
                if frame.f_code.co_filename not in paths or event not in ("c_call", "c_return"):
                    return
                name = getattr(fn, "__name__", "")
                entering = event == "c_call"
                tid = threading.get_ident()
                if fn is time.sleep:
                    record(frame, "sleep", None, "sleeping" if entering else "running")
                elif name in ("acquire", "release", "__enter__", "__exit__") and type(
                        getattr(fn, "__self__", None)).__name__ in ("lock", "RLock"):
                    if name in ("acquire", "__enter__"):
                        if entering:
                            record(frame, "lock", None, "waiting")
                        else:
                            held[tid] = True
                            record(frame, "lock", None, "holding")
                    elif not entering:
                        held.pop(tid, None)
                        record(frame, "unlock", None)
                elif name == "cancel" and entering:
                    record(frame, "cancel", None, "cancelled")

            def replace(src, dst, *args, **kwargs):
                caller = sys._getframe(1)
                val = old_replace(src, dst, *args, **kwargs)
                if caller.f_code.co_filename in paths:
                    record(caller, "replace", None, operation=f"{src} → {dst}")
                return val

            class ProjectLock:
                def __init__(self):
                    self.lock = old_lock()

                def __getattr__(self, key):
                    return getattr(self.lock, key)

                def acquire(self, *args, **kwargs):
                    caller = sys._getframe(1)
                    if caller.f_code.co_filename in paths:
                        record(caller, "lock", None, "waiting")
                    acquired = self.lock.acquire(*args, **kwargs)
                    if acquired:
                        held[threading.get_ident()] = True
                        if caller.f_code.co_filename in paths:
                            record(caller, "lock", None, "holding")
                    return acquired

                __enter__ = acquire

                def release(self):
                    self.lock.release()
                    held.pop(threading.get_ident(), None)
                    caller = sys._getframe(1)
                    if caller.f_code.co_filename in paths:
                        record(caller, "unlock", None)

                def __exit__(self, *args):
                    self.release()

            def new_lock():
                if sys._getframe(1).f_code.co_filename in paths:
                    return ProjectLock()
                return old_lock()

            def caller_frame():
                frame = sys._getframe(2)
                while frame and frame.f_code.co_filename not in paths:
                    frame = frame.f_back
                return frame

            async def acquire(sem):
                caller = caller_frame()
                total = permits.setdefault(id(sem), sem._value)
                if caller and sem.locked():
                    record(caller, "queue", None, "waiting", semaphore=dict(
                        available=sem._value, total=total))
                acquired = await old_acquire(sem)
                if caller:
                    record(caller, "permit", None, semaphore=dict(available=sem._value, total=total))
                return acquired

            def release(sem):
                old_release(sem)
                caller = caller_frame()
                if caller:
                    record(caller, "release", None, semaphore=dict(
                        available=sem._value, total=permits.get(id(sem), sem._value)))

            async def wait_for(fut, timeout):
                caller = caller_frame()
                if caller:
                    record(caller, "wait_for", None, "waiting", timeout=timeout)
                return await old_wait(fut, timeout)

            threading.Lock = new_lock
            asyncio.Semaphore.acquire = acquire
            asyncio.Semaphore.release = release
            asyncio.wait_for = wait_for
            os.replace = replace
            with contextlib.redirect_stdout(console), contextlib.redirect_stderr(console):
                threading.settrace(hook)
                threading.setprofile(profile)
                sys.settrace(hook)
                sys.setprofile(profile)
                if project.get("mode") == "pytest":
                    import pytest
                    status = pytest.main(["-q", "-s", "-p", "no:cacheprovider"])
                    if status:
                        result["error"] = f"pytest exited with status {status}"
                else:
                    runpy.run_path(str(root / "main.py"), run_name="__main__")
        except BaseException as exc:
            result["error"] = "".join(traceback.format_exception_only(type(exc), exc)).strip()[:1024]
        finally:
            sys.settrace(None)
            sys.setprofile(None)
            threading.settrace(None)
            threading.setprofile(None)
            threading.Lock = old_lock
            asyncio.Semaphore.acquire = old_acquire
            asyncio.Semaphore.release = old_release
            asyncio.wait_for = old_wait
            os.replace = old_replace
            sys.stdin = old_stdin
            os.chdir(old_dir)
            sys.path.remove(str(root))
            result["output"] = console.getvalue()
    return result


def restrict():
    # Defence in depth. Isolation is supplied by the external container, not this hook.
    def audit(event, args):
        if event in {"os.system", "os.exec", "os.posix_spawn", "subprocess.Popen", "os.fork",
                     "socket.connect", "socket.bind", "socket.getaddrinfo", "ctypes.dlopen"}:
            raise PermissionError(f"{event} blocked by PyLens")
    sys.addaudithook(audit)


if __name__ == "__main__":
    restrict()
    print(json.dumps(trace_project(json.load(sys.stdin)), allow_nan=False))
