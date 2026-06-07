import subprocess
import os

BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR  = os.path.join(BASE_DIR, "backend")
BACKEND_PORT = 8000
BACKEND_CMD  = "python main.py"

def free_port(port):
    subprocess.run(f"fuser -k {port}/tcp", shell=True, capture_output=True)

def set_port_public(port):
    codespace = os.environ.get("CODESPACE_NAME", "")
    cmd = ["gh", "codespace", "ports", "visibility", f"{port}:public"]
    if codespace:
        cmd += ["-c", codespace]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(f"Could not set port {port} to public: {result.stderr.strip()}")
    else:
        print(f"🌐 Port {port} set to public")

print("Starting backend...\n")

free_port(BACKEND_PORT)
set_port_public(BACKEND_PORT)

codespace = os.environ.get("CODESPACE_NAME", "<your-codespace>")
print(f"Backend → https://{codespace}-{BACKEND_PORT}.app.github.dev\n")

os.chdir(BACKEND_DIR)    # ← cd into backend/ before running python
os.system(BACKEND_CMD)
