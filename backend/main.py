from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from executor import execute_code
from fastapi.middleware.cors import CORSMiddleware
import concurrent.futures

app = FastAPI()

# Allow all origins, methods, and headers so the API can be called from any
# frontend origin (e.g. a local React dev server or a hosted web app).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class CodeRequest(BaseModel):
    # Raw Python source code submitted by the client; capped at 5 000 chars
    # to prevent oversized payloads from reaching the executor.
    code:   str       = Field(..., max_length=5000)
    # Optional list of stdin values fed to input() calls inside the user code.
    inputs: list[str] = Field(default=[])

@app.get("/")
def home():
    # Simple health-check endpoint to confirm the service is up.
    return {"message": "Code executor API running"}

@app.post("/execute")
def run_code(req: CodeRequest):
    try:
        # Run the user code in a separate thread so the 5-second timeout can be
        # enforced without blocking the main FastAPI event loop. A pool of up to
        # 4 workers allows a small number of concurrent execution requests.
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
            future = executor.submit(execute_code, req.code, req.inputs)
            try:
                # Block until the worker finishes or the deadline is reached.
                result = future.result(timeout=5)
                return {
                    "steps":  result.get("steps", []),
                    "output": result.get("output", ""),
                    "error":  result.get("error"),
                }
            except concurrent.futures.TimeoutError:
                # Execution ran too long; return a structured timeout response
                # instead of leaving the client waiting or raising a 500.
                return {"steps": [], "output": "", "error": "Execution timed out"}
    except Exception as e:
        # Catch any unexpected errors (e.g. executor setup failures) and return
        # a generic 500 so internal details are not leaked to the client.
        print("Backend error:", e)
        raise HTTPException(status_code=500, detail="Internal server error")

if __name__ == "__main__":
    # Entry point for running the server directly (e.g. `python main.py`).
    # Binds to all interfaces. Reads the PORT env var so this works both
    # locally (defaults to 8000) and on hosts like Render/Railway that
    # inject their own PORT value at runtime.
    import os
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)