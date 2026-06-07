import sys
import threading
import traceback
import types
from sandbox import get_safe_builtins

# Maximum number of line-level execution steps before halting
MAX_STEPS = 1000
# Maximum number of output lines before truncating
MAX_OUTPUT_LINES = 1000


def safe_serialize(obj):
    # Convert any object to a string representation for safe display in step memory.
    # Strings use repr() to preserve quotes; all other types use str().
    # Falls back to a generic placeholder if serialization itself raises an error.
    try:
        val = repr(obj) if isinstance(obj, str) else str(obj)
        return f"<{type(obj).__name__}> {val}"
    except Exception:
        return f"<{type(obj).__name__} object (unserializable)>"


def execute_code(code: str, inputs: list[str] | None = None) -> dict:
    # Accumulated trace of each executed line: line number, source text, local vars, output so far
    steps = []
    # Collects all text emitted by print() or echoed by input()
    output_lines = []
    # Split source into lines so the tracer can look up text by line number
    lines = code.splitlines(keepends=True)
    # Pre-supplied stdin values consumed one-by-one by custom_input()
    input_queue = list(inputs) if inputs else []

    def custom_print(*args, sep=" ", end="\n", **kwargs):
        # Replaces the built-in print(); appends formatted output to output_lines.
        # Raises an exception to abort execution if the output cap is reached.
        line = sep.join(map(str, args)) + end
        output_lines.append(line)
        if len(output_lines) >= MAX_OUTPUT_LINES:
            output_lines.append("[OUTPUT TRUNCATED]\n")
            raise Exception("Output limit exceeded")

    def custom_input(prompt=""):
        # Replaces the built-in input(); echoes the prompt and returns the next
        # queued value. Returns an empty string when the queue is exhausted.
        if prompt:
            output_lines.append(prompt.rstrip())
        if input_queue:
            val = input_queue.pop(0)
            # Echo the consumed input so it appears in the output stream
            output_lines.append(val + "\n")
            return val
        return ""

    def trace_func(frame, event, arg):
        # sys.settrace callback — called by the interpreter for every event on every frame.
        # Ignore frames from modules other than the user-submitted code string.
        if frame.f_code.co_filename != "<string>":
            return trace_func

        if event == "line":
            # Abort if the step budget is exhausted (guards against infinite loops)
            if len(steps) >= MAX_STEPS:
                raise Exception(f"Maximum execution steps exceeded ({MAX_STEPS})")

            # Snapshot local variables, skipping dunder names, callables, and modules
            # so the memory view stays clean and JSON-serialisable.
            local_vars = {
                k: safe_serialize(v)
                for k, v in frame.f_locals.items()
                if not k.startswith("__")
                and not callable(v)
                and not isinstance(v, types.ModuleType)
            }

            line_num = frame.f_lineno
            # Retrieve the source text for this line (guard against out-of-range indices)
            line_text = (
                lines[line_num - 1].rstrip()
                if 0 <= line_num - 1 < len(lines)
                else ""
            )

            # Record the full snapshot for this execution step
            steps.append({
                "lineNumber": line_num,
                "line": line_text,
                "memory": local_vars,
                # Capture cumulative output up to this point in execution
                "output": "".join(output_lines),
            })

        # Return itself so the tracer stays active for all subsequent events
        return trace_func

    # Build a restricted builtins dict that replaces dangerous callables
    safe_builtins = get_safe_builtins(custom_print, custom_input)
    # Globals passed to exec(): only safe builtins plus our custom I/O functions
    safe_globals = {
        "__builtins__": safe_builtins,
        "__name__": "__main__",
        "print": custom_print,
        "input": custom_input,
    }

    # Preserve the caller's trace function so it can be restored in the finally block
    old_trace = sys.gettrace()
    try:
        # Install the tracer on both the main thread and any child threads
        threading.settrace(trace_func)
        sys.settrace(trace_func)
        user_locals = {}
        exec(code, safe_globals, user_locals)

        # Patch the final step's output snapshot to include anything printed
        # after the last traced line (e.g. output from the very last statement)
        if steps:
            steps[-1]["output"] = "".join(output_lines)

        return {"steps": steps, "output": "".join(output_lines), "error": None}

    except Exception as e:
        # Capture a concise traceback (max 3 levels) for display to the caller
        tb_str = traceback.format_exc(limit=3)

        # Ensure the last recorded step reflects output up to the point of failure
        if steps:
            steps[-1]["output"] = "".join(output_lines)

        return {
            "steps": steps,
            "output": "".join(output_lines),
            "error": {
                "type": type(e).__name__,
                "message": str(e),
                "traceback": tb_str,
            },
        }
    finally:
        # Always restore the original trace functions, even if exec() raised
        sys.settrace(old_trace)
        threading.settrace(old_trace)
