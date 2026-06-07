import subprocess
import os

BASE_DIR      = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR  = os.path.join(BASE_DIR, "frontend")
FRONTEND_PORT = 5173
FRONTEND_CMD  = "npm run dev"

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

print("Starting frontend...\n")

free_port(FRONTEND_PORT)
set_port_public(FRONTEND_PORT)

codespace = os.environ.get("CODESPACE_NAME", "<your-codespace>")
print(f"Frontend → https://{codespace}-{FRONTEND_PORT}.app.github.dev\n")

os.chdir(FRONTEND_DIR)   # ← cd into frontend/ before running npm
os.system(FRONTEND_CMD)
