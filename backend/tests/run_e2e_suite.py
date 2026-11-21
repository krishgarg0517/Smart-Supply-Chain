import subprocess
import time
import urllib.request
import sys
import os

# Start uvicorn
print("Starting SupplyAI Uvicorn server on port 8000...", flush=True)
proc = subprocess.Popen(
    [sys.executable, "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000"],
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT
)

server_up = False
for i in range(25):
    time.sleep(1)
    try:
        with urllib.request.urlopen("http://127.0.0.1:8000/", timeout=2) as resp:
            if resp.status == 200:
                print(f"Uvicorn is UP and responding after {i+1} seconds!", flush=True)
                server_up = True
                break
    except Exception:
        pass

if not server_up:
    print("Failed to start Uvicorn server in 25 seconds.", flush=True)
    proc.terminate()
    sys.exit(1)

# Now run tests against the live server
test_proc = subprocess.run([sys.executable, "-u", "backend/tests/run_tests.py"])

# Cleanup
proc.terminate()
try:
    proc.wait(timeout=3)
except Exception:
    proc.kill()

sys.exit(test_proc.returncode)
