"""Control plane. All project execution happens in disposable containers."""
import asyncio
import json
import os
import secrets
import sqlite3
import time
from contextlib import closing
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, ValidationError

if __package__:
    from .tracer import normalize
else:
    from tracer import normalize

app = FastAPI()
slots = asyncio.Semaphore(3)
database = os.getenv("PYLENS_DB", "projects.db")


class ProjectBundle(BaseModel):
    files: dict[str, str]
    stdin: str = ""
    mode: Literal["main", "pytest"] = "main"


async def read_project(request):
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 512 * 1024:
            raise HTTPException(413, "Project exceeds 512 KiB")
    try:
        p = ProjectBundle.model_validate_json(data)
        p.files = normalize(p.files)
        return p.model_dump_json()
    except (ValueError, ValidationError) as error:
        raise HTTPException(422, "Check project paths and file contents") from error


def projects():
    db = sqlite3.connect(database)
    db.execute("CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, data TEXT, expires REAL)")
    db.execute("DELETE FROM projects WHERE expires <= ?", (time.time(),))
    db.commit()
    return db


@app.post("/api/projects/share")
async def share(request: Request):
    data = await read_project(request)
    key = secrets.token_urlsafe(16)
    with closing(projects()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT COUNT(*) FROM projects").fetchone()[0] >= 1000:
            raise HTTPException(503, "Share storage full")
        db.execute("INSERT INTO projects VALUES (?,?,?)", (key, data, time.time() + 86400))
    return {"id": key}


@app.get("/api/projects/{key}")
def restore(key: str):
    with closing(projects()) as db:
        row = db.execute("SELECT data FROM projects WHERE id=? AND expires>?", (key, time.time())).fetchone()
    if not row:
        raise HTTPException(404, "Project expired or missing")
    return json.loads(row[0])


async def sandbox(data):
    name = "pylens-" + secrets.token_hex(16)
    proc = await asyncio.create_subprocess_exec(
        "docker", "run", "--pull=never", "--rm", "-i", "--name", name,
        "--read-only", "--network=none", "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--memory=192m", "--memory-swap=192m", "--pids-limit=32", "--cpus=1",
        "--ulimit", "cpu=5:6", "--ulimit", "nofile=96:96", "--ulimit", "fsize=4194304:4194304",
        "--user=65534:65534", "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=24m,mode=1777",
        "--log-driver=none", "pylens-runner:local", stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)

    async def transact():
        proc.stdin.write(data.encode())
        await proc.stdin.drain()
        proc.stdin.close()
        buf = bytearray()
        while chunk := await proc.stdout.read(65536):
            buf.extend(chunk)
            if len(buf) > 4_000_000:
                raise ValueError("Excess output")
        if await proc.wait():
            raise ValueError("Runner stopped")
        trace = json.loads(buf)
        if (not isinstance(trace, dict) or not isinstance(trace.get("steps"), list)
                or len(trace["steps"]) > 600 or not isinstance(trace.get("output"), str)):
            raise ValueError("Invalid trace")
        return trace

    try:
        return await asyncio.wait_for(transact(), 10)
    finally:
        if proc.returncode is None:
            proc.kill()
            cleanup = await asyncio.create_subprocess_exec(
                "docker", "rm", "-f", name, stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL)
            await asyncio.wait_for(cleanup.wait(), 5)


@app.post("/api/run")
async def run(request: Request):
    data = await read_project(request)
    if slots.locked():
        raise HTTPException(429, "All runners busy")
    async with slots:
        try:
            return await sandbox(data)
        except OSError as exc:
            raise HTTPException(503, "Docker unavailable") from exc
        except (asyncio.TimeoutError, ValueError, RecursionError):
            return {"steps": [], "output": "", "error": "Runner failed or resource limit reached."}
