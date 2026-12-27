"""Optional sharing service. The server never executes project code."""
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


