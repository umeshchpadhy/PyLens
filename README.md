# PyLens · Python execution visualizer

Download [PyLens.html](https://github.com/umeshchpadhy/PyLens/raw/refs/heads/main/PyLens.html) and open it in a current browser. Use the top-left menu for five animated lessons and six recorded CPython examples. Press Play or step with the arrows. Graph shows files and Output shows stdout. Edit code opens a working copy. ZIP imports require main.py and text files. Project JSON exports include source files and input. Keep them private if sensitive.

## Full-screen playback

Select **Full screen** beside the filename or press **F**. The diagram fits the available space automatically. Select **Code** or press **C** for an independently scrollable source pane. Use **Final result** to jump to the last step, or **Output** for printed text. Large traces use page buttons instead of a vertical scrollbar. Press **Esc** or **Exit** to return without losing the step. If the browser declines full screen, the presentation fills the current window.

## Explore a program

- **Code** fills the workspace with the current file. Select **Edit code** to change a lesson. The split automatically reserves most of the width for the visualizer.
- **Visualize** explains each step and highlights the corresponding line. Expand a collection to inspect its contents or select **Changes only** to focus on recent changes. A completed Python run can still be playing back.
- **Graph** opens the project map. Select a file to pause playback and inspect its source. Search appears for projects with more than four files.
- **Output** follows playback. Move the step slider to the end for the complete output.
- On a narrow screen, switch between views using the four buttons. On a keyboard, use Space to play or pause, arrows to step and Home to restart when focus is outside a control.
- **Export** saves a PNG snapshot, the current source, a complete project or Markdown notes. Local **Share** uses the device share sheet or downloads the project JSON. Import that file in another copy of PyLens.

The standalone file embeds all eleven lessons. Trusted code runs inside a Pyodide worker. The standalone HTML loads Python from jsDelivr after confirmation. The hosted production build serves its own runtime. Simple assignments and prints also have a limited offline preview. Browser policy or offline access can prevent loading. Never approve untrusted Python. Shared links load for review. Only the hosted edition provides link sharing. Multi-file links expire after 24 hours. Data is stored in SQLite without encryption, with expired records cleaned up on subsequent requests.

## Local preview and real Python recordings

For the 11 included examples, simply open PyLens.html. To build a local website with optional link sharing, install Node 24 and Python 3.12, then run `./preview.sh` and open http://127.0.0.1:8080. The server only hosts files and shares projects. It never executes uploaded Python.

For threads, asyncio and pytest, select **Local Python** to save a project. Review every file before proceeding. In the repository, run `python3 record.py project.pylens.json --trusted` with the actual file path, then import the resulting `.trace.json`. Add `--pytest` if pytest is installed and you want to run tests. This command executes code with your user permissions. Never run someone else's unreviewed project. Recordings can contain private input and variable values.

## Verification and release

Pushes to main run the [browser checks](https://github.com/umeshchpadhy/PyLens/actions/workflows/preview.yml) on a temporary runner. They compare Python traces with CPython, exercise the core lessons, build the app, test Chromium at multiple widths and check TypeScript. Deployment is disabled for push events. Only manual dispatch can publish a configured static preview.

Some advanced views infer semantics from source and snapshots. The recording timestamps and order reflect one run. The browser suite does not validate physical devices, Pyodide availability or production security.

For a configured GitHub repository, dispatch `gh workflow run preview.yml` to verify and publish the static preview. Set PYLENS_HOST to user@host, PYLENS_SSH_KEY and PYLENS_KNOWN_HOSTS as secrets and prepare /srv/pylens-preview on a dedicated static preview host. The workflow skips publishing without a host.
