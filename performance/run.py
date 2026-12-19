"""Start a temporary backend (port 8200, throwaway database) and load test it.

    backend/venv/bin/python performance/run.py [users] [duration]     e.g. 50 60s
"""
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
URL = "http://localhost:8200"


def main():
    users = sys.argv[1] if len(sys.argv) > 1 else "50"
    duration = sys.argv[2] if len(sys.argv) > 2 else "60s"
    with tempfile.TemporaryDirectory() as tmp:
        env = {**os.environ, "DATABASE_URL": f"sqlite:///{tmp}/perf.db", "SECRET_KEY": "perf-only-secret"}
        server = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "main:app", "--port", "8200", "--log-level", "warning"],
            cwd=ROOT / "backend", env=env,
        )
        try:
            for _ in range(50):
                time.sleep(0.2)
                if server.poll() is not None:
                    sys.exit("Backend failed to start (is port 8200 in use?)")
                try:
                    requests.get(URL, timeout=1)
                    break
                except requests.ConnectionError:
                    pass
            result = subprocess.run(
                [sys.executable, "-m", "locust", "-f", str(ROOT / "performance" / "locustfile.py"),
                 "--headless", "-u", users, "-r", "10", "-t", duration, "--host", URL, "--only-summary"],
                cwd=ROOT,
            )
        finally:
            server.terminate()
            server.wait()
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
