# PyLens desktop preview

Download [PyLens.html](https://github.com/umeshchpadhy/PyLens/raw/refs/heads/main/PyLens.html) and open it in a current desktop browser. Use the top-left menu for five animated lessons and six recorded CPython examples. Press Play or step with the arrows. Graph shows files and Output shows stdout. Edit code opens a working copy. ZIP imports require main.py and text files. Project JSON exports include source files and input. Keep them private if sensitive.

The standalone file embeds all eleven lessons. Simple assignments and prints run in a limited JavaScript preview. Other trusted programs can use Pyodide, downloaded from jsDelivr after confirmation. Browser policy or offline access can prevent loading. Never approve untrusted Python. Shared links load for review. Only the hosted edition provides link sharing. Multi-file links expire after 24 hours. Data is stored in SQLite without encryption, with expired records cleaned up on subsequent requests.

## Local full preview

With Node 24, Python 3.12, Docker Compose and internet access, run `./preview.sh` from the extracted folder and open http://127.0.0.1:8080. This builds the disposable runner and serves the browser app and FastAPI together. For frontend-only use with prebuilt dist, run `docker compose up web`. To regenerate the teaching recordings from the bundled trusted samples, run `python3 frontend/examples.py` before rebuilding. Never pass untrusted projects to the tracer directly.

## Verification and release

16 frontend tests passed, including rendering all 73 core frames and comparing results with CPython. 13 Python tests passed and pytest mode was skipped. Six additional recordings contain 298 steps. The production bundle and TypeScript check passed with locally available packages. The local package cache lacked React type definitions. No complete lint or security audit. Browser smoke tests could not run here. Docker isolation, API integration, Pyodide, PNG capture, hosted sharing and live deployment remain unverified. Some advanced views infer semantics from source and snapshots. The recording timestamps and order reflect one run. Exact video timing has not been validated.

For a configured GitHub repository, dispatch `gh workflow run preview.yml` to verify and publish the static preview. Set PYLENS_HOST to user@host, PYLENS_SSH_KEY and PYLENS_KNOWN_HOSTS as secrets and prepare /srv/pylens-preview on a dedicated static preview host. The workflow skips publishing without a host. Keep the Docker API private. Public execution requires a separate isolated service with security review, authentication, rate limits and monitored resource quotas. Do not promote before a green live preview.
