# CODE(sy): Python Code Visualizer

#### Video Demo: https://youtu.be/Bfm4pKgUzqs

#### Description:

CODE(sy) is a full-stack web application that lets beginner-to-intermediate Python programmers **visualize their code as it executes** — step by step, line by line. As AI-assisted coding becomes the norm, a learner can easily receive working code without fully understanding the logic behind it. CODE(sy) bridges that gap by showing exactly what happens inside a program: which variables are alive in memory, what the output looks like at each moment, and how the control flow moves through the code — all rendered as an interactive graph.

---

## Project Structure

The project is split into two sub-directories that live inside a single parent folder:

```
project/
├── startfrontend.py      # Frontend launcher (port 5173)
├── startbackend.py       # Backend launcher (port 8000)
├── frontend/             # React + Vite application (port 5173)
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles.css
│       ├── components/
│       │   ├── CodeEditor.jsx
│       │   ├── Controls.jsx
│       │   ├── GraphView.jsx
│       │   ├── MemoryPanel.jsx
│       │   ├── OutputConsole.jsx
│       │   └── StepViewer.jsx
│       └── services/
│           └── api.js    # API URL lives here — must be updated manually
└── backend/              # FastAPI application (port 8000)
    ├── main.py           # FastAPI server entry point
    ├── executor.py       # Core code tracer using sys.settrace
    └── sandbox.py        # Restricted builtins for safe execution
```

---

## How to Run

All files must be in the same directory structure shown above. The project uses two separate launcher scripts — open two terminal windows and run one in each:

```bash
# Terminal 1 — start the backend first
cd project
python startbackend.py

# Terminal 2 — start the frontend
cd project
python startfrontend.py
```

> **Important — API URL:** Before running, open `frontend/src/services/api.js` and set `API_URL` to the correct backend URL. When running inside a GitHub Codespace, this will be the Codespace-generated public URL for port 8000 (e.g. `https://<codespace-name>-8000.app.github.dev`). This URL cannot be determined automatically, so it must be set manually before each session.

---

## Launcher Scripts

The project ships with two launcher scripts. Both share the same two helper functions: `free_port(port)`, which calls `fuser -k` to kill any process already occupying the target port before starting fresh, and `set_port_public(port)`, which invokes the GitHub CLI (`gh codespace ports visibility`) to make the port accessible from outside the Codespace. The helpers are duplicated across both scripts intentionally — each script is fully self-contained and runnable on its own without importing anything from elsewhere in the project.

### `startfrontend.py` — Frontend Launcher

This script starts the Vite dev server on port 5173. It calls `free_port(5173)` first to ensure the port is clear, then calls `set_port_public(5173)` so the Codespace URL for the frontend is immediately accessible from the browser, prints the frontend URL derived from `CODESPACE_NAME`, and finally uses `os.chdir(FRONTEND_DIR)` to change into the `frontend/` directory before calling `os.system("npm run dev")`. The `os.chdir` step is necessary because Vite reads `vite.config.js` relative to the working directory — running `npm run dev` from the project root would fail to find it.

### `startbackend.py` — Backend Launcher

This script starts the Uvicorn/FastAPI server on port 8000. It mirrors `startfrontend.py` exactly in structure: it frees port 8000, sets it public, prints the backend URL, then `os.chdir`s into `backend/` before calling `os.system("python main.py")`. Changing into `backend/` first ensures that `main.py`'s imports of `executor` and `sandbox` resolve correctly as local modules rather than requiring any package installation or path manipulation.

The choice to use `os.chdir` followed by `os.system` rather than passing `cwd=` to a `subprocess.Popen` call was deliberate. Each script only ever launches one process and has no need to track it, wait on it, or handle signals — so the simpler two-liner is more readable and appropriate for the task. A `Popen`-based approach would add complexity with no benefit in this context.

---

## Architecture & Data Flow

```
User clicks "Run"
       ↓
isRunning = true  (editor locked, spinner shown)
       ↓
POST https://<backend-url>/execute
  Body: { "code": "x = 5\ny = 10\nprint(x + y)" }
       ↓
FastAPI receives request → ThreadPoolExecutor runs execute_code()
       ↓
Python sys.settrace traces every line → builds steps array
       ↓
HTTP 200 returned with JSON:
{
  "steps": [
    { "lineNumber": 1, "memory": { "x": "5" }, "output": "" },
    { "lineNumber": 2, "memory": { "x": "5", "y": "10" }, "output": "" },
    { "lineNumber": 3, "memory": { "x": "5", "y": "10" }, "output": "15\n" }
  ],
  "error": null
}
       ↓
Frontend: setSteps(...), setCurrentStep(0), isRunning = false
       ↓
All six panels re-render to show Step 0
```

---

## Key Technologies

| Layer | Technology | Role |
|---|---|---|
| Frontend framework | React 18 | Component state and UI rendering |
| Graph rendering | React Flow | Node-and-edge graph visualisation |
| Code editor | Monaco Editor | Syntax-highlighted, line-highlighted editor |
| Frontend bundler | Vite | Fast dev server and build tool |
| Backend framework | FastAPI | HTTP API with Pydantic validation |
| ASGI server | Uvicorn | Production-grade async server for FastAPI |
| Code tracer | `sys.settrace` | Python-native line-level execution tracer |
| Concurrency | `ThreadPoolExecutor` | Runs user code off the event loop with a 5 s timeout |

---

## Feature Details

### Graph Visualisation

Every line of the submitted code becomes a **node** in a directed graph. Nodes are connected by edges that reflect the actual execution order — not just the source order. Each node displays:

- The **line number**
- A **label** classifying the line (assignment, statement, print, conditional, loop, etc.)

When the user steps through execution:

- The **currently active node** is highlighted.
- The **edge leading to the active node** is also highlighted, making the flow visually obvious.
- **Loop back-edges** are rendered as **dashed edges** rather than solid ones. This is a deliberate design decision: instead of duplicating nodes for every loop iteration (which would make the graph enormous), the same node is re-visited and a dashed edge communicates "this path has been taken before." This keeps the graph readable for any loop length.

### Memory Panel

Below the graph, the Memory Panel shows a snapshot of all **local variables in scope at the current step**. As the user moves through steps, the panel updates in real time to reflect how values change. Variables that are functions, modules, or dunder attributes are filtered out to keep the display clean and useful for learners.

### Step Execution Log

Beneath the Memory Panel, the Step Execution section shows:

- The **current step number** and **total step count**
- The **exact source line** being executed at that step

This gives a plain-text companion to the graph for users who find the node view harder to follow.

### Output Console

The Output Console mimics a terminal window. It shows the **stdout accumulated up to the current step**, so as a user steps forward through a program that has several `print()` calls, they can watch the output grow line by line exactly as it would in a real interpreter. If execution raises an exception, the error type, message, and a truncated traceback are displayed in red.

### Code Editor

The editor is a full Monaco instance (the same editor that powers VS Code). While execution is in progress the editor is set to **read-only** to prevent the code from being changed mid-run. When the user edits the code after a run, the previous steps, memory snapshots, and output are **immediately cleared** — this prevents the UI from showing stale visualisation data against changed source code.

The **active line** is highlighted in the editor in sync with the current step, so users can follow along in the source at the same time as they watch the graph.

### Playback Controls

The controls bar spans the full width of the layout and provides:

- **Run** — sends the code to the backend and loads all steps.
- **Reset** — clears the editor back to the default example and wipes all execution state.
- **Previous / Next** — move one step at a time.
- **First / Last** — jump directly to the first or last step.
- **Step Slider** — a range input that allows jumping to any arbitrary step instantly. This was added because programs with loops can easily produce hundreds of steps, and clicking "Next" 200 times is not a usable experience.

---

## Backend: Safe Code Execution

User-submitted Python code is executed using `exec()`, but with several layers of safety:

**Restricted builtins (`sandbox.py`):** A custom builtins dictionary is constructed that replaces or removes dangerous built-in functions. `print` and `input` are substituted with custom versions that write to an internal buffer instead of the real stdout/stdin.

**Step budget:** The tracer raises an exception after 1,000 execution steps, preventing infinite loops from hanging the server.

**Output cap:** The `custom_print` function raises an exception after 1,000 output lines, preventing runaway output from consuming memory.

**Execution timeout:** `ThreadPoolExecutor.submit(...).result(timeout=5)` enforces a hard 5-second wall-clock limit on any single execution, regardless of what the user code does.

**Thread isolation:** User code runs in a worker thread, keeping the FastAPI async event loop responsive for other requests.

**`sys.settrace` tracer:** At every `line` event, the tracer captures a snapshot of local variables (serialised with `repr()` for strings and `str()` for everything else), the line number, the source text of that line, and the cumulative output so far. This snapshot becomes one entry in the `steps` array that is returned to the frontend.

---

## Design Decisions & Trade-offs

**Manual API URL configuration:** The `API_URL` constant in `frontend/src/services/api.js` must be set by hand before running in a new Codespace session. Several automatic alternatives were explored — injecting the URL via a Vite environment variable at build time, using Vite's built-in dev proxy (`/api` → `localhost:8000`), and reading the `CODESPACE_NAME` environment variable inside the browser — but none of these worked reliably within the Codespace port-forwarding model without adding significant build complexity. The manual approach is the most straightforward and least error-prone for a project intended to run in a constrained environment.

**Single graph per run (no per-iteration node duplication):** Generating a new node for every iteration of a loop would make the graph unreadable for even a modest `for i in range(100)` loop. The dashed back-edge approach keeps the graph compact while still conveying that a loop is executing.

**All steps returned at once (not streamed):** The backend collects the full trace before responding. This simplifies the frontend significantly — there is no need for WebSockets or server-sent events — and for the code sizes the tool is designed for (beginner scripts, 5,000 character cap) the latency is well within the 5-second timeout.

**Two separate launcher scripts instead of one unified launcher:** An earlier version of the project used a single `start.py` that launched both servers simultaneously via `subprocess.Popen` with signal handling and a startup delay. That was replaced with two dedicated scripts — `startfrontend.py` and `startbackend.py` — because the unified approach obscured what was actually happening and made debugging startup failures harder. With two scripts, each server's output goes to its own terminal, errors are immediately visible in context, and either server can be restarted independently without interrupting the other.

---

## Requirements

**Frontend:**
- Node.js (v18 or newer recommended)
- npm

**Backend:**
- Python 3.10 or newer
- `fastapi`, `uvicorn`, `pydantic`

Install backend dependencies:
```bash
pip install fastapi uvicorn pydantic
```

Install frontend dependencies (first time only):
```bash
cd frontend
npm install
```

**For GitHub Codespaces:** The GitHub CLI (`gh`) must be available in the environment (it is pre-installed in standard Codespace images) for `startfrontend.py` and `startbackend.py` to set ports to public automatically.

**Resources:** I used AI agent(claude.ai), python tutorials, Youtube videos(For React, FastAPI)

---
