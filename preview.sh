#!/bin/sh
set -eu
cd "$(dirname "$0")"
docker compose build runner
(cd frontend && npm install && npm run build)
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
exec .venv/bin/python -m uvicorn preview:app --host 127.0.0.1 --port 8080
