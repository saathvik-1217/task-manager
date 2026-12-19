"""Load test: each simulated user registers, logs in, then works with their tasks."""
import random
import uuid

from locust import HttpUser, between, events, task

# Pass/fail limits for the whole run
MAX_FAILURE_RATIO = 0.01
MAX_P95_MS = 1000


class TaskUser(HttpUser):
    wait_time = between(0.5, 2)

    def on_start(self):
        tag = uuid.uuid4().hex[:10]
        user = {"email": f"load_{tag}@example.com", "username": f"load_{tag}", "password": "Load12345"}
        self.client.post("/auth/register", json=user)
        res = self.client.post("/auth/login", json={"email": user["email"], "password": user["password"]})
        self.client.headers["Authorization"] = f"Bearer {res.json()['access_token']}"
        self.ids = []
        self.create_task()

    @task(5)
    def list_tasks(self):
        self.client.get("/tasks")

    @task(3)
    def stats(self):
        self.client.get("/tasks/stats")

    @task(2)
    def search(self):
        self.client.get("/tasks?search=load&priority=High", name="/tasks?search&priority")

    @task(2)
    def create_task(self):
        body = {"title": "Load task", "priority": random.choice(["High", "Medium", "Low"])}
        self.ids.append(self.client.post("/tasks", json=body).json()["id"])

    @task(1)
    def update_task(self):
        if self.ids:
            self.client.put(f"/tasks/{random.choice(self.ids)}", json={"status": "In Progress"}, name="/tasks/{id}")

    @task(1)
    def delete_task(self):
        if self.ids:
            self.client.delete(f"/tasks/{self.ids.pop()}", name="/tasks/{id}")


@events.quitting.add_listener
def check_limits(environment, **_):
    total = environment.stats.total
    p95 = total.get_response_time_percentile(0.95)
    ok = total.num_requests > 0 and total.fail_ratio <= MAX_FAILURE_RATIO and p95 <= MAX_P95_MS
    print(f"PERFORMANCE {'PASS' if ok else 'FAIL'}: {total.num_requests} requests, "
          f"{total.fail_ratio:.2%} failed, p95 {p95:.0f} ms (limits: {MAX_FAILURE_RATIO:.0%}, {MAX_P95_MS} ms)")
    environment.process_exit_code = 0 if ok else 1
