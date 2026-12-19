"""User B must never see or change user A's tasks."""


def test_other_user_cannot_view_task(client, other_headers, make_task):
    task = make_task(title="Alice secret")
    assert client.get(f"/tasks/{task['id']}", headers=other_headers).status_code == 404


def test_other_user_cannot_edit_task(client, auth_headers, other_headers, make_task):
    task = make_task(title="Alice secret")
    res = client.put(f"/tasks/{task['id']}", json={"title": "hacked"}, headers=other_headers)
    assert res.status_code == 404
    # Still unchanged for Alice
    assert client.get(f"/tasks/{task['id']}", headers=auth_headers).json()["title"] == "Alice secret"


def test_other_user_cannot_complete_task(client, other_headers, make_task):
    task = make_task(title="Alice secret")
    assert client.patch(f"/tasks/{task['id']}/complete", headers=other_headers).status_code == 404


def test_other_user_cannot_delete_task(client, auth_headers, other_headers, make_task):
    task = make_task(title="Alice secret")
    assert client.delete(f"/tasks/{task['id']}", headers=other_headers).status_code == 404
    assert client.get(f"/tasks/{task['id']}", headers=auth_headers).status_code == 200


def test_other_user_list_and_stats_exclude_task(client, other_headers, make_task):
    make_task(title="Alice secret")
    assert client.get("/tasks", headers=other_headers).json() == []
    assert client.get("/tasks?search=secret", headers=other_headers).json() == []
    stats = client.get("/tasks/stats", headers=other_headers).json()
    assert stats == {"total": 0, "pending": 0, "in_progress": 0, "completed": 0}
