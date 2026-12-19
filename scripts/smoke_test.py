"""End-to-end smoke test against the LIVE servers.

Start the backend (port 8000) and frontend (port 5173) first, then run:
    python scripts/smoke_test.py
"""
import sys
import uuid

import requests

API = "http://localhost:8000"
FRONTEND = "http://localhost:5173"
results = []


def step(name, ok, info=""):
    results.append(ok)
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" - {info}" if info else ""))


def check(name, fn):
    try:
        ok, info = fn()
    except Exception as exc:  # report and keep going
        ok, info = False, f"error: {exc}"
    step(name, ok, info)


def register_and_login(prefix):
    tag = uuid.uuid4().hex[:8]
    user = {"email": f"{prefix}_{tag}@example.com", "username": f"{prefix}_{tag}", "password": "Smoke1234"}
    reg = requests.post(f"{API}/auth/register", json=user, timeout=10)
    login = requests.post(f"{API}/auth/login", json={"email": user["email"], "password": user["password"]}, timeout=10)
    return reg, login


def main():
    state = {}

    check("Backend /docs loads", lambda: (requests.get(f"{API}/docs", timeout=10).status_code == 200, ""))
    check("Frontend loads", lambda: (requests.get(FRONTEND, timeout=10).status_code == 200, ""))

    def demo_login():
        r = requests.post(f"{API}/auth/login", json={"email": "demo@example.com", "password": "Demo@1234"}, timeout=10)
        return r.status_code == 200, f"status {r.status_code}"
    check("Demo user can log in", demo_login)

    def register():
        reg, login = register_and_login("smoke")
        state["headers"] = {"Authorization": f"Bearer {login.json()['access_token']}"}
        return reg.status_code == 201, f"status {reg.status_code}"
    check("Register new user", register)

    check("Login returns a token", lambda: ("headers" in state, ""))
    h = lambda: state["headers"]  # noqa: E731

    def create():
        body = {"title": "Smoke test task", "priority": "High", "status": "To Do", "due_date": "2030-06-01"}
        r = requests.post(f"{API}/tasks", json=body, headers=h(), timeout=10)
        state["task_id"] = r.json()["id"]
        return r.status_code == 201, f"id {state['task_id']}"
    check("Create task", create)

    def search():
        r = requests.get(f"{API}/tasks", params={"search": "SMOKE"}, headers=h(), timeout=10)
        return [t["id"] for t in r.json()] == [state["task_id"]], f"{len(r.json())} result(s)"
    check("Search task by title", search)

    def filter_():
        r = requests.get(f"{API}/tasks", params={"status": "To Do", "priority": "High"}, headers=h(), timeout=10)
        miss = requests.get(f"{API}/tasks", params={"priority": "Low"}, headers=h(), timeout=10)
        return state["task_id"] in [t["id"] for t in r.json()] and miss.json() == [], ""
    check("Filter by status + priority", filter_)

    def complete():
        r = requests.patch(f"{API}/tasks/{state['task_id']}/complete", headers=h(), timeout=10)
        return r.json()["status"] == "Completed", r.json()["status"]
    check("Mark task complete", complete)

    def stats():
        s = requests.get(f"{API}/tasks/stats", headers=h(), timeout=10).json()
        return s == {"total": 1, "pending": 0, "in_progress": 0, "completed": 1}, str(s)
    check("Stats are correct", stats)

    def isolation():
        _, login = register_and_login("intruder")
        other = {"Authorization": f"Bearer {login.json()['access_token']}"}
        tid = state["task_id"]
        codes = [
            requests.get(f"{API}/tasks/{tid}", headers=other, timeout=10).status_code,
            requests.put(f"{API}/tasks/{tid}", json={"title": "hacked"}, headers=other, timeout=10).status_code,
            requests.delete(f"{API}/tasks/{tid}", headers=other, timeout=10).status_code,
        ]
        listed = requests.get(f"{API}/tasks", headers=other, timeout=10).json()
        return codes == [404, 404, 404] and listed == [], f"codes {codes}"
    check("Another user cannot access the task", isolation)

    def delete():
        r = requests.delete(f"{API}/tasks/{state['task_id']}", headers=h(), timeout=10)
        gone = requests.get(f"{API}/tasks/{state['task_id']}", headers=h(), timeout=10).status_code == 404
        return r.status_code == 204 and gone, f"status {r.status_code}"
    check("Delete task", delete)

    check("Unauthenticated request rejected", lambda: (requests.get(f"{API}/tasks", timeout=10).status_code == 401, ""))

    passed = sum(results)
    print(f"\n{passed}/{len(results)} steps passed")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
