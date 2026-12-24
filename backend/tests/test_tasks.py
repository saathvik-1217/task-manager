"""Create, read, update, delete and validation of tasks."""
import time

import pytest


def test_create_task(client, auth_headers):
    body = {"title": "Write report", "description": "Q4", "priority": "High",
            "status": "In Progress", "due_date": "2030-01-15"}
    res = client.post("/tasks", json=body, headers=auth_headers)
    assert res.status_code == 201
    task = res.json()
    assert task["title"] == "Write report"
    assert task["priority"] == "High"
    assert task["status"] == "In Progress"
    assert task["due_date"] == "2030-01-15"
    assert task["created_at"] and task["updated_at"]


def test_create_task_defaults(client, auth_headers):
    task = client.post("/tasks", json={"title": "Just a title"}, headers=auth_headers).json()
    assert task["priority"] == "Medium"
    assert task["status"] == "To Do"
    assert task["due_date"] is None


def test_list_tasks(client, auth_headers, make_task):
    make_task(title="One")
    make_task(title="Two")
    res = client.get("/tasks", headers=auth_headers)
    assert res.status_code == 200
    assert {t["title"] for t in res.json()} == {"One", "Two"}


def test_get_one_task(client, auth_headers, make_task):
    task = make_task(title="Find me")
    res = client.get(f"/tasks/{task['id']}", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["title"] == "Find me"


def test_update_task(client, auth_headers, make_task):
    task = make_task(title="Old")
    res = client.put(f"/tasks/{task['id']}", json={"title": "New", "priority": "Low", "status": "Completed"},
                     headers=auth_headers)
    assert res.status_code == 200
    updated = res.json()
    assert updated["title"] == "New"
    assert updated["priority"] == "Low"
    assert updated["status"] == "Completed"


def test_partial_update_keeps_other_fields(client, auth_headers, make_task):
    task = make_task(title="Keep", description="original", priority="High")
    res = client.put(f"/tasks/{task['id']}", json={"description": "changed"}, headers=auth_headers)
    assert res.json()["title"] == "Keep"
    assert res.json()["priority"] == "High"
    assert res.json()["description"] == "changed"


def test_updated_at_changes_on_edit(client, auth_headers, make_task):
    task = make_task(title="Timestamp")
    time.sleep(0.01)
    updated = client.put(f"/tasks/{task['id']}", json={"title": "Timestamp 2"}, headers=auth_headers).json()
    assert updated["updated_at"] > task["updated_at"]
    assert updated["created_at"] == task["created_at"]


def test_mark_complete(client, auth_headers, make_task):
    task = make_task(title="Finish me")
    res = client.patch(f"/tasks/{task['id']}/complete", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "Completed"


def test_delete_task(client, auth_headers, make_task):
    task = make_task(title="Delete me")
    assert client.delete(f"/tasks/{task['id']}", headers=auth_headers).status_code == 204
    assert client.get(f"/tasks/{task['id']}", headers=auth_headers).status_code == 404


def test_missing_task_returns_404(client, auth_headers):
    assert client.get("/tasks/999", headers=auth_headers).status_code == 404
    assert client.put("/tasks/999", json={"title": "x"}, headers=auth_headers).status_code == 404
    assert client.patch("/tasks/999/complete", headers=auth_headers).status_code == 404
    assert client.delete("/tasks/999", headers=auth_headers).status_code == 404


def test_empty_title_rejected(client, auth_headers):
    assert client.post("/tasks", json={"title": ""}, headers=auth_headers).status_code == 422
    assert client.post("/tasks", json={"title": "   "}, headers=auth_headers).status_code == 422
    assert client.post("/tasks", json={}, headers=auth_headers).status_code == 422


def test_empty_title_rejected_on_update(client, auth_headers, make_task):
    task = make_task()
    assert client.put(f"/tasks/{task['id']}", json={"title": "  "}, headers=auth_headers).status_code == 422


def test_null_title_rejected_on_update(client, auth_headers, make_task):
    task = make_task()
    assert client.put(f"/tasks/{task['id']}", json={"title": None}, headers=auth_headers).status_code == 400


def test_invalid_priority_rejected(client, auth_headers):
    res = client.post("/tasks", json={"title": "x", "priority": "Urgent"}, headers=auth_headers)
    assert res.status_code == 422


def test_invalid_status_rejected(client, auth_headers):
    res = client.post("/tasks", json={"title": "x", "status": "Done"}, headers=auth_headers)
    assert res.status_code == 422


def test_invalid_date_rejected(client, auth_headers):
    res = client.post("/tasks", json={"title": "x", "due_date": "2030-13-45"}, headers=auth_headers)
    assert res.status_code == 422
    res = client.post("/tasks", json={"title": "x", "due_date": "tomorrow"}, headers=auth_headers)
    assert res.status_code == 422


def test_health_endpoint(client):
    assert client.get("/").json()["status"] == "ok"


@pytest.mark.parametrize("field", ["priority", "status"])
def test_null_priority_or_status_rejected_on_update(client, auth_headers, make_task, field):
    task = make_task()
    assert client.put(f"/tasks/{task['id']}", json={field: None}, headers=auth_headers).status_code == 400


@pytest.mark.parametrize("task_id", [2**63, -(2**70), 10**30])
def test_out_of_range_id_returns_404(client, auth_headers, task_id):
    assert client.get(f"/tasks/{task_id}", headers=auth_headers).status_code == 404


def test_description_length_limit(client, auth_headers, make_task):
    task = make_task(description="x" * 10_000)
    too_long = {"title": "x", "description": "x" * 10_001}
    assert client.post("/tasks", json=too_long, headers=auth_headers).status_code == 422
    assert client.put(f"/tasks/{task['id']}", json=too_long, headers=auth_headers).status_code == 422
